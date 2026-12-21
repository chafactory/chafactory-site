import worker from './worker.mjs';

export default {
  async scheduled(...args) { return worker.scheduled(...args); },
  async fetch(req, env, ctx) {
    if (req.method !== 'POST' || new URL(req.url).pathname !== '/install-test' ||
        Date.now() >= Number(env.TEST_EXPIRY) || !env.TEST_KEY ||
        req.headers.get('Authorization') !== 'Bearer ' + env.TEST_KEY) {
      return worker.fetch(req, env, ctx);
    }
    const status = code => new Response(code, {headers:{'Cache-Control':'no-store'}});
    if (!env.CF_ACCOUNT_ID || !env.CF_ANALYTICS_TOKEN || !env.TOTALS) return status('binding-missing');
    try {
      await worker.scheduled({scheduledTime: Date.now()}, env, ctx);
      return status('ok');
    } catch (e) {
      const message = String(e?.message || '');
      if (/^Analytics HTTP [0-9]{3}$/.test(message)) return status('analytics-'+message.slice(-3));
      if (/^Analytics connection failed/.test(message)) return status('connection');
      if (/^Invalid Analytics response/.test(message)) return status('graphql');
      if (/^Invalid visit count/.test(message)) return status('visits');
      if (/temporarily unavailable/.test(message)) return status('upstream');
      if (/KV PUT|KV put|key-value/i.test(message)) return status('storage');
      if (/JSON|unexpected token/i.test(message)) return status('json');
      if (/time|clock/i.test(message)) return status('clock');
      if (/secret|binding/i.test(message)) return status('binding');
      const line=String(e.stack||'').match(/(worker|measure)\.mjs:(\d+):/);
      return status('exception-'+(line ? line[1]+'-'+line[2] : 'other'));
    }
  }
};