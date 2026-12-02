import { assets } from './assets.mjs';

const prices = { 3: 120, 6: 240, 9: 360 };
const products = ['Палички', 'Сердечка', 'Мікс'];
const reply = (body, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store' },
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/orders') {
      if (request.method !== 'POST') return reply({ ok: false }, 405);
      if (request.headers.get('Origin') !== url.origin ||
          request.headers.get('Content-Type') !== 'application/json') return reply({ ok: false }, 403);
      if (!env.ORDER_SECRET || !env.ORDER_WEBHOOK_URL) return reply({ ok: false }, 503);
      const raw = await request.text();
      if (raw.length > 12000) return reply({ ok: false }, 413);
      let data;
      try { data = JSON.parse(raw); } catch { return reply({ ok: false }, 400); }
      if (!data || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(data.id) ||
          typeof data.name !== 'string' || !data.name.trim() || data.name.length > 50 ||
          typeof data.phone !== 'string' || data.phone.length > 30 ||
          !/^\+?[0-9 ().-]+$/.test(data.phone) || !/^\d{9,15}$/.test(data.phone.replace(/\D/g, '')) ||
          typeof data.gift !== 'boolean' || typeof data.note !== 'string' || data.note.length > 160 ||
          !Array.isArray(data.items) || data.items.length < 1 || data.items.length > 60) {
        return reply({ ok: false }, 400);
      }
      let total = 0;
      const lines = [];
      for (const item of data.items) {
        if (!item || !products.includes(item.product) || !Object.hasOwn(prices, item.size) ||
            !Number.isInteger(item.count) || item.count < 1 || item.count > 500) return reply({ ok: false }, 400);
        const size = Number(item.size);
        let mix = '';
        if (item.product === 'Мікс' && item.sticks != null) {
          if (!Number.isInteger(item.sticks) || item.sticks < 1 || item.sticks >= size) return reply({ ok: false }, 400);
          mix = ` (палички: ${item.sticks}, сердечка: ${size - item.sticks})`;
        }
        const subtotal = prices[size] * item.count;
        total += subtotal;
        lines.push(`${item.product}, ${size} шт.${mix} × ${item.count} — ${subtotal} грн`);
      }
      try {
        const response = await fetch(env.ORDER_WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            secret: env.ORDER_SECRET, id: data.id, name: data.name.trim(), phone: data.phone.trim(),
            items: lines.join('\n'), total, gift: data.gift, note: data.gift ? data.note.trim() : '',
          }),
          signal: AbortSignal.timeout(12000),
        });
        const result = response.ok ? await response.json() : null;
        if (result?.ok === true && result.id === data.id) return reply({ ok: true, id: data.id });
      } catch {
        // The storefront keeps the order available to retry.
      }
      return reply({ ok: false }, 502);
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
    const asset = assets[url.pathname === '/' ? '/index.html' : url.pathname];
    if (!Array.isArray(asset)) return new Response('Not found', { status: 404 });
    const [type, encoded] = asset;
    const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
    const html = type.startsWith('text/html');
    return new Response(request.method === 'HEAD' ? null : bytes, {
      headers: { 'Content-Type': type, 'Cache-Control': html ? 'no-store' : 'public, max-age=300' },
    });
  },
};
