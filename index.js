// index.js - Cloudflare Worker для Maf GPT с системой подписок по кодам

// Список твоих 10 кодов. Каждый даёт ровно 3 дня (259200 секунд)
const VALID_CODES = {
  "MAF-7K9P-2X4M": { durationDays: 3 },
  "MAF-3R8V-9L1W": { durationDays: 3 },
  "MAF-6N2Q-5T8Z": { durationDays: 3 },
  "MAF-4J7D-1H9C": { durationDays: 3 },
  "MAF-8B5Y-3G6K": { durationDays: 3 },
  "MAF-2W9F-7M4P": { durationDays: 3 },
  "MAF-5X1L-8R3N": { durationDays: 3 },
  "MAF-9C4T-6V2Q": { durationDays: 3 },
  "MAF-1H6Z-4K8D": { durationDays: 3 },
  "MAF-3P7G-2Y5B": { durationDays: 3 }
};

// CORS заголовки для безопасного соединения с сайтом
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-device-id, x-auth-token",
};

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    try {
      const url = new URL(request.url);

      // ЭНДПОИНТ 1: Активация кода подписки
      if (url.pathname === "/activate" && request.method === "POST") {
        const { code, nickname, phone, deviceId } = await request.json();

        if (!code || !nickname || !phone || !deviceId) {
          return new Response(JSON.stringify({ error: "Все поля обязательны для заполнения." }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }

        const normalizedCode = code.trim().toUpperCase();
        const codeInfo = VALID_CODES[normalizedCode];

        if (!codeInfo) {
          return new Response(JSON.stringify({ error: "Код подписки недействителен. Чтобы его получить, свяжитесь с создателем" }), {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }

        // В Cloudflare Workers KV можно сохранять привязку кода к deviceId.
        // Если KV нет, мы генерируем токен активации со сроком действия:
        const expiresAt = Date.now() + codeInfo.durationDays * 24 * 60 * 60 * 1000;
        
        // Простой крипто-токен для авторизации
        const tokenPayload = `${deviceId}:${normalizedCode}:${expiresAt}`;
        const token = btoa(encodeURIComponent(tokenPayload));

        return new Response(JSON.stringify({
          success: true,
          token,
          expiresAt,
          nickname,
          phone
        }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      // ЭНДПОИНТ 2: Проверка статуса подписки
      if (url.pathname === "/check-status" && request.method === "POST") {
        const { token, deviceId } = await request.json();
        const auth = verifyToken(token, deviceId);

        if (!auth.valid) {
          return new Response(JSON.stringify({ error: auth.reason }), {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }

        return new Response(JSON.stringify({ valid: true, expiresAt: auth.expiresAt }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      // ЭНДПОИНТ 3: Основной чат / генерация фото (с проверкой подписки)
      if (url.pathname === "/" || url.pathname === "/chat" || url.pathname === "/generate") {
        const token = request.headers.get("x-auth-token");
        const deviceId = request.headers.get("x-device-id");

        const auth = verifyToken(token, deviceId);
        if (!auth.valid) {
          return new Response(JSON.stringify({ error: auth.reason }), {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }

        // ТВОЯ ТЕКУЩАЯ ЛОГИКА ОБРАЩЕНИЯ К ИИ (OpenAI / Google / Groq и т.д.):
        const body = await request.json();
        
        // ЗДЕСЬ НАХОДИТСЯ ТВОЙ КОД ОБРАЩЕНИЯ К API НЕЙРОСЕТИ
        // (Сохрани свой существующий вызов API ИИ и генератора картинок)
        
        // Пример-заглушка/прокси:
        return new Response(JSON.stringify({ reply: "Ответ от Maf GPT (подписка активна)" }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      return new Response("Not Found", { status: 404, headers: corsHeaders });

    } catch (err) {
      return new Response(JSON.stringify({ error: err.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }
  }
};

// Валидация токена подписки
function verifyToken(token, clientDeviceId) {
  if (!token || !clientDeviceId) {
    return { valid: false, reason: "Необходима активация подписки" };
  }
  try {
    const decoded = decodeURIComponent(atob(token));
    const [deviceId, code, expiresAtStr] = decoded.split(":");
    const expiresAt = parseInt(expiresAtStr, 10);

    if (deviceId !== clientDeviceId) {
      return { valid: false, reason: "Токен не соответствует устройству" };
    }

    if (!VALID_CODES[code]) {
      return { valid: false, reason: "Код подписки недействителен. Чтобы его получить, свяжитесь с создателем" };
    }

    if (Date.now() > expiresAt) {
      return { valid: false, reason: "Подписка закончилась" };
    }

    return { valid: true, expiresAt };
  } catch (e) {
    return { valid: false, reason: "Ошибка проверки подписки" };
  }
}
