import {dayStart, keyFor, measure} from './measure.mjs';

const cors = {
  'Access-Control-Allow-Origin': 'https://www.chafactory.jp',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store'
};
export default {
  async scheduled(event, env) {
    const now = Date.now();
    if (dayStart(event.scheduledTime) !== dayStart(now)) return;
    const total = await measure(env.CF_ACCOUNT_ID, env.CF_ANALYTICS_TOKEN, now);
    if (total && dayStart(Date.now()) === dayStart(now)) {
      await env.TOTALS.put(keyFor(now), JSON.stringify(total), {expirationTtl: 129600});
    }
  },
  async fetch(request, env) {
    const {pathname} = new URL(request.url);
    const reply = status => new Response(null, {status, headers: cors});
    if (pathname !== '/today.json') return reply(404);
    if (request.method === 'OPTIONS') return reply(204);
    if (!['GET','HEAD'].includes(request.method)) return reply(405);
    try {
      const row = await env.TOTALS.get(keyFor(Date.now()), 'json');
      if (!row) return reply(204);
      const {asOf, visits} = row;
      const now = Date.now(), stamp = Date.parse(asOf);
      if (!Number.isSafeInteger(visits) || visits < 0 || !Number.isFinite(stamp) || stamp > now + 60000) return reply(503);
      if (dayStart(stamp) !== dayStart(now)) return reply(204);
      const data = JSON.stringify({asOf: new Date(stamp).toISOString().slice(0,19)+'Z', visits});
      return new Response(request.method === 'HEAD' ? null : data, {
        headers: {...cors, 'Content-Type':'application/json; charset=utf-8'}
      });
    } catch {
      return reply(503);
    }
  }
};
