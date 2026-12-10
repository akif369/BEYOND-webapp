export async function onRequest({ request, env }) {
  const noStore = { "Cache-Control": "private, no-store" };
  if (!env.BEYOND_API_ORIGIN || !env.BEYOND_EDGE_PROXY_TOKEN) {
    return Response.json({ error: "UNAVAILABLE" }, { status: 503, headers: noStore });
  }
  if (!["GET", "POST"].includes(request.method)) {
    return Response.json({ error: "METHOD_NOT_ALLOWED" }, { status: 405, headers: { ...noStore, Allow: "GET, POST" } });
  }
  const url = new URL(request.url);
  const upstream = new URL(env.BEYOND_API_ORIGIN);
  if (upstream.protocol !== "https:" || upstream.origin === url.origin) {
    return Response.json({ error: "UNAVAILABLE" }, { status: 503, headers: noStore });
  }
  upstream.pathname = url.pathname;
  upstream.search = url.search;
  const headers = new Headers({ "X-Beyond-Edge-Token": env.BEYOND_EDGE_PROXY_TOKEN });
  for (const name of ["cookie", "origin", "content-type"]) {
    if (request.headers.has(name)) headers.set(name, request.headers.get(name));
  }
  const clientIp = request.headers.get("CF-Connecting-IP");
  if (clientIp) headers.set("X-Beyond-Client-IP", clientIp);
  try {
    const response = await fetch(upstream, {
      method: request.method, headers, body: request.body, redirect: "manual",
      signal: AbortSignal.timeout(12_000),
    });
    if (response.status >= 300 && response.status < 400) throw new Error("Unexpected redirect");
    const output = new Headers(response.headers);
    output.set("Cache-Control", "private, no-store");
    output.set("Cloudflare-CDN-Cache-Control", "no-store");
    output.set("X-Content-Type-Options", "nosniff");
    return new Response(response.body, { status: response.status, headers: output });
  } catch {
    return Response.json({ error: "UNAVAILABLE" }, { status: 503, headers: noStore });
  }
}
