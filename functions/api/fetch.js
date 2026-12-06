// Cloudflare Pages Function: /api/fetch?mode=redirect|html|headers&url=...
const bad = h => /^(localhost|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1)/.test(h) || h.endsWith('.local') || h.endsWith('.internal');
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
const UA = { 'user-agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36' };
const ok = u => /^https?:$/.test(u.protocol) && !bad(u.hostname);

export async function onRequest({ request }) {
  const q = new URL(request.url).searchParams, mode = q.get('mode');
  try {
    let u = new URL(q.get('url'));
    if (!ok(u)) return json({ error: 'URL tidak diizinkan' }, 400);

    if (mode === 'redirect') {
      const chain = [];
      for (let i = 0; i < 15; i++) {
        const r = await fetch(u, { redirect: 'manual', headers: UA });
        chain.push({ url: u.href, status: r.status });
        const loc = r.headers.get('location');
        let next = loc && new URL(loc, u);
        if (!next && r.status === 200 && (r.headers.get('content-type') || '').includes('html')) {
          const t = (await r.text()).slice(0, 100000);
          const m = t.match(/<meta[^>]+http-equiv=["']?refresh["']?[^>]+content=["'][^"']*url=([^"'>\s]+)/i);
          if (m) next = new URL(m[1], u);
        }
        if (!next || !ok(next)) break;
        u = next;
      }
      return json({ chain, final: u.href });
    }

    const r = await fetch(u, { headers: UA });
    if (mode === 'headers') return json({ status: r.status, url: r.url, headers: Object.fromEntries(r.headers) });
    if (mode === 'html') {
      const b = await r.text();
      return json({ status: r.status, final: r.url, type: r.headers.get('content-type'), body: b.slice(0, 3e6) });
    }
    return json({ error: 'mode tidak dikenal' }, 400);
  } catch (e) {
    return json({ error: String(e.message || e) }, 500);
  }
}
