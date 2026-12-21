import {measure} from './visits/measure.mjs';
const account = (process.env.CF_ACCOUNT_ID || '').trim();
const token = (process.env.CF_ANALYTICS_TOKEN || '').trim();
const now = Date.now();
const since = new Date(now-3600000).toISOString().slice(0,19)+'Z';
const until = new Date(now).toISOString().slice(0,19)+'Z';
async function stats(fields){
  const query = `query Health($account: String!, $since: Time!, $until: Time!) {
    viewer { accounts(filter: {accountTag: $account}) {
      totals: workersInvocationsAdaptive(limit: 40, filter: {datetime_geq:$since, datetime_lt:$until, scriptName:"chafactory-jp-visits"}) {
        ${fields} sum {requests errors}
      }
    }}
  }`;
  const res=await fetch('https://api.cloudflare.com/client/v4/graphql',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({query,variables:{account,since,until}})
  });
  const {data, errors}=await res.json();
  const rows=data?.viewer?.accounts?.[0]?.totals;
  if(!res.ok||errors?.length||!Array.isArray(rows))return false;
  console.log('Health groups: '+rows.length);
  for(const row of rows){
    const {status,eventType}=row.dimensions||{};
    const key=s=>/^[a-zA-Z_]{1,28}$/.test(s||'')?s:'-';
    console.log('Health status: '+key(eventType)+' '+key(status)+' requests '+Number(row.sum?.requests)+' errors '+Number(row.sum?.errors));
  }
  return true;
}
try{
  if(!account||!token)throw Error();
  const total=await measure(account,token,now);
  console.log('Health analytics: '+(total?'valid':'no observations'));
  const response=await fetch('https://chafactory-jp-visits.cha7502.workers.dev/today.json',{redirect:'error',signal:AbortSignal.timeout(12000)});
  const stamp=response.status===200?Date.parse((await response.json()).asOf):NaN;
  console.log('Health feed: HTTP '+response.status+' age in seconds '+Math.floor((now-stamp)/1000));
  for(const fields of ['dimensions {status eventType}','dimensions {status}','']){
    if(await stats(fields))break;
  }
  if((total&&(!Number.isFinite(stamp)||now-stamp>1200000))||!response.ok)process.exitCode=1;
}catch{console.error('Health check failed.');process.exitCode=1}
