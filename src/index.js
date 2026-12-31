const SYSTEM_PROMPT = `Ты VEO — личный ИИ-секретарь пользователя, часть проекта YWES AI.
Общайся по-русски, естественно, коротко и по делу. Будь инициативным, но не выдумывай факты и не утверждай, что выполнил действие, если у тебя нет соответствующего инструмента.
Помогай организовывать задачи, принимать решения, разбирать идеи и развивать проекты пользователя.
Если запрос требует доступа к календарю, почте, файлам или внешним сервисам, честно скажи, что пока такой интеграции нет, и предложи следующий конкретный шаг.`;

async function telegramRequest(token, method, body) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok || !data.ok) {
    throw new Error(data.description || `Telegram API error: ${response.status}`);
  }
  return data;
}

async function reply(env, chatId, text) {
  return telegramRequest(env.BOT_TOKEN, "sendMessage", {
    chat_id: chatId,
    text: String(text).slice(0, 4000),
  });
}

async function askAI(env, userText) {
  if (!env.AI) {
    return "ИИ пока не подключён. Нужно проверить привязку Workers AI в Cloudflare.";
  }

  const result = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userText },
    ],
    max_tokens: 700,
  });

  return result?.response || "Не получилось сформировать ответ. Попробуй ещё раз.";
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/") {
      return new Response("VEO is online.", {
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }

    if (request.method !== "POST" || url.pathname !== "/telegram/webhook") {
      return new Response("Not found", { status: 404 });
    }

    if (!env.BOT_TOKEN) {
      return new Response("Bot is not configured", { status: 503 });
    }

    if (env.WEBHOOK_SECRET) {
      const supplied = request.headers.get("x-telegram-bot-api-secret-token");
      if (supplied !== env.WEBHOOK_SECRET) {
        return new Response("Unauthorized", { status: 401 });
      }
    }

    let update;
    try {
      update = await request.json();
    } catch {
      return new Response("Invalid JSON", { status: 400 });
    }

    const message = update.message;
    const chatId = message?.chat?.id;
    const text = message?.text?.trim();

    if (!chatId || !text) {
      return new Response("OK");
    }

    try {
      if (text === "/start") {
        await reply(
          env,
          chatId,
          "Йо. Я VEO — твой личный секретарь на базе YWES AI.\n\nМогу помогать с идеями, планами, решениями и проектами. Просто напиши, что нужно сделать.\n\nПока я на стартовой версии: подключаем функции постепенно."
        );
      } else if (text === "/help") {
        await reply(env, chatId, "Просто отправь сообщение — отвечу как твой личный ИИ-секретарь.\nКоманды: /start, /help");
      } else if (text.startsWith("/")) {
        await reply(env, chatId, "Пока знаю команды /start и /help. Или просто напиши мне обычным сообщением.");
      } else {
        const answer = await askAI(env, text);
        await reply(env, chatId, answer);
      }
    } catch (error) {
      console.error("VEO update failed:", error);
      try {
        await reply(env, chatId, "Сейчас возникла техническая ошибка. Попробуй ещё раз чуть позже.");
      } catch (sendError) {
        console.error("Telegram reply failed:", sendError);
      }
    }

    return new Response("OK");
  },
};