import {readFile} from 'node:fs/promises';
import {measure, keyFor} from './measure.mjs';

const account = (process.env.CF_ACCOUNT_ID || '').trim();
const deployment = (process.env.CF_WORKERS_DEPLOY_TOKEN || '').trim();
const analytics = (process.env.CF_ANALYTICS_TOKEN || '').trim();
const worker = 'chafactory-jp-visits';
const kvTitle = 'chafactory-jp-visits-15m';
const base = 'https://api.cloudflare.com/client/v4/accounts/' + account;
const route = '/workers/scripts/' + worker;
const cron = '*/15 * * * *';

async function request(label, path, method = 'GET', body, type = 'application/json') {
  const headers = {Authorization:'Bearer ' + deployment};
  if (body && type) headers['Content-Type'] = type;
  const res = await fetch(base + path, {method, headers, body, redirect:'error', signal:AbortSignal.timeout(30000)});
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    const code = Number(data?.errors?.[0]?.code);
    throw Error(label + ': HTTP '+res.status + (code ? ' (Cloudflare '+code+')' : ''));
  }
  return data.result;
}
async function main() {
  if (!/^[a-f0-9]{32}$/i.test(account) || !analytics || !deployment) throw Error('Check the three required GitHub secrets.');
  if (deployment === analytics) throw Error('Use separate deploy and analytics tokens.');
  const {subdomain} = await request('Check account workers.dev address', '/workers/subdomain');
  if (!/^[a-z0-9-]{1,63}$/.test(subdomain || '')) throw Error('Configure the account workers.dev address first.');
  const scripts = await request('List workers','/workers/scripts');
  const existing = scripts.find(item=>item.id===worker);
  if (existing && !existing.tags?.includes('chafactory-visit-counter')) throw Error('Worker name is already in use. No changes made.');
  const seed = await measure(account, analytics);
  const namespaces = await request('List KV namespaces','/storage/kv/namespaces?per_page=100');
  let ns = namespaces.find(n=>n.title === kvTitle);
  if (!ns) ns = await request('Create visits KV', '/storage/kv/namespaces', 'POST',JSON.stringify({title:kvTitle}));
  if (!/^[a-f0-9]{32}$/i.test(ns?.id || '')) throw Error('Missing visits KV binding.');
  const form = new FormData();
  const metadata = {
    main_module:'worker.mjs', compatibility_date:'2025-09-01',
    tags:['chafactory-visit-counter'],
    bindings:[
      {type:'kv_namespace',name:'TOTALS',namespace_id:ns.id},
      {type:'secret_text',name:'CF_ACCOUNT_ID',text:account},
      {type:'secret_text',name:'CF_ANALYTICS_TOKEN',text:analytics}
    ]
  };
  form.set('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}),'metadata.json');
  for(const file of ['worker.mjs','measure.mjs']) {
    const code = await readFile(new URL(file,import.meta.url));
    form.set(file,new Blob([code],{type:'application/javascript+module'}),file);
  }
  await request('Install visits Worker',route,'PUT',form,null);
  if (seed) {
    await request('Seed public visit count','/storage/kv/namespaces/'+ns.id+'/values/'+keyFor(Date.parse(seed.asOf))+'?expiration_ttl=129600','PUT',JSON.stringify(seed),'application/octet-stream');
  }
  await request('Enable visits address',route+'/subdomain','POST',JSON.stringify({enabled:true,previews_enabled:false}));
  await request('Install schedule',route+'/schedules','PUT',JSON.stringify([{cron}]));
  const schedule = await request('Verify schedule',route+'/schedules');
  const records = Array.isArray(schedule) ? schedule : schedule.schedules;
  if (!records?.some(item => item.cron===cron)) throw Error('Schedule could not be verified.');
  console.log('Verified 15-minute schedule.');
  console.log('Visit feed: https://'+worker+'.'+subdomain+'.workers.dev/today.json');
}
main().catch(e=>{
  const safe = /^(Check |Use separate |Configure |Worker name |Missing visits |List |Create visits |Seed public |Enable visits |Install |Verify schedule|Schedule could|Analytics |Invalid visit |Invalid Analytics)/;
  console.error(safe.test(e.message) ? e.message : 'Cloudflare deployment failed. Check connectivity and permissions.');
  process.exitCode=1;
});
