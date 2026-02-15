export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    if (url.pathname !== "/lead" || request.method !== "POST") {
      return new Response("Not Found", { status: 404, headers: cors });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return new Response(JSON.stringify({ ok: false, error: "invalid_json" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...cors },
      });
    }

    const email = String(body.email || "").trim().toLowerCase();
    if (!email) {
      return new Response(JSON.stringify({ ok: false, error: "email_required" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...cors },
      });
    }

    const result = await env.ghat_leads
      .prepare(`
        INSERT OR IGNORE INTO leads
        (email, captured_at, source, extension_version, locale, timezone)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6)
      `)
      .bind(
        email,
        body.capturedAt || new Date().toISOString(),
        body.source || "github-absolute-time-extension",
        body.extensionVersion || null,
        body.locale || null,
        body.timezone || null
      )
      .run();

    return new Response(JSON.stringify({ ok: true, changes: result.meta?.changes ?? 0 }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...cors },
    });
  },
};
