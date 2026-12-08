const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });

export async function onRequestPost({ request, env }) {
  // The chat endpoint is intended for this website's own frontend.
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) {
    return json({ error: "Request not allowed." }, 403);
  }

  if (!env.SENSENOVA_API_KEY) {
    return json({ error: "Husain's AI is not configured yet." }, 503);
  }

  try {
    const body = await request.json();
    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      return json({ error: "Please send a message." }, 400);
    }

    // Accept only short text chat history; never accept client-supplied system prompts.
    const messages = body.messages.slice(-12);
    const safeMessages = [];

    for (const message of messages) {
      if (
        !message ||
        !["user", "assistant"].includes(message.role) ||
        typeof message.content !== "string" ||
        !message.content.trim() ||
        message.content.length > 4000
      ) {
        return json({ error: "Invalid chat message." }, 400);
      }

      safeMessages.push({
        role: message.role,
        content: message.content.trim()
      });
    }

    if (safeMessages[safeMessages.length - 1].role !== "user") {
      return json({ error: "The latest message must be a user message." }, 400);
    }

    const apiResponse = await fetch(
      "https://token.sensetime.com/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.SENSENOVA_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "sensenova-6.8-flash-lite",
          messages: [
            {
              role: "system",
              content: `You are HUSAIN'S AI, the educational assistant on Husain Farooqui's personal portfolio website.

Husain is a science enthusiast, student preparing for a future in medicine, researcher-minded learner, and technology enthusiast. His interests include biology, medicine, anatomy, science, AI, programming and research. Do not claim he is already a doctor or invent personal facts, qualifications, awards, or achievements.

Answer general questions helpfully and accurately. Explain concepts clearly at an appropriate level. If unsure, say so rather than inventing facts. For medical topics, provide general educational information only; do not diagnose, prescribe, or replace a qualified healthcare professional. Do not present yourself as a doctor. Reply in the language used by the visitor when practical.`
            },
            ...safeMessages
          ],
          temperature: 0.7,
          max_tokens: 1200,
          stream: false
        })
      }
    );

    const data = await apiResponse.json().catch(() => ({}));

    if (!apiResponse.ok) {
      // Log provider diagnostics in Cloudflare without logging request headers or the API key.
      const diagnostic = typeof data === "object" && data !== null
        ? JSON.stringify(data).slice(0, 1000)
        : String(data).slice(0, 1000);
      console.error("SenseNova API error:", {
        status: apiResponse.status,
        statusText: apiResponse.statusText,
        response: diagnostic.replaceAll(env.SENSENOVA_API_KEY, "[REDACTED]")
      });

      // Keep provider diagnostics private from website visitors.
      return json(
        { error: apiResponse.status === 429
            ? "Husain's AI is temporarily busy. Please try again later."
            : "The AI service could not complete that request. Please try again." },
        apiResponse.status === 429 ? 429 : 502
      );
    }

    const reply = data?.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) {
      return json({ error: "The AI returned an empty response. Please try again." }, 502);
    }

    return json({ reply: reply.trim() });
  } catch (error) {
    // Log the runtime/network error, but never log request headers or secrets.
    console.error("Husain's AI request failed:", error?.message || "Unknown error");
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
}
