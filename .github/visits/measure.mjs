const DAY = 86400000;
const OFFSET = 9 * 3600000;
const iso = time => new Date(time).toISOString().slice(0,19) + 'Z';
export const dayStart = time => Math.floor((time + OFFSET) / DAY) * DAY - OFFSET;
export const keyFor = time => 'visits-' + iso(dayStart(time) + OFFSET).slice(0,10);

const query = `query DailyVisits($account: String!, $since: Time!, $until: Time!) {
  viewer {
    accounts(filter: {accountTag: $account}) {
      totals: rumPageloadEventsAdaptiveGroups(
        limit: 1
        filter: {datetime_geq: $since, datetime_lt: $until, requestHost: "www.chafactory.jp"}
      ) { sum { visits } }
    }
  }
}`;

export async function measure(account, token, now = Date.now()) {
  const midnight = dayStart(now);
  if (now - midnight < 1000) return null;
  const variables = {account, since: iso(midnight), until: iso(now)};
  const body = JSON.stringify({query, variables});
  for (let attempt = 0; attempt < 3; attempt++) {
    let res;
    try {
      res = await fetch('https://api.cloudflare.com/client/v4/graphql', {
        // Older Worker runtimes reject redirect:'error' before the request is sent.
        // Do not follow redirects. The response check below rejects all 3xx.
        method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(12000),
        headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'},
        body
      });
    } catch {
      if (attempt === 2) throw Error('Analytics connection failed.');
    }
    if (res && res.status < 500) {
      if (!res.ok) throw Error('Analytics HTTP ' + res.status);
      const {data, errors} = await res.json();
      const accounts = data?.viewer?.accounts;
      const rows = accounts?.[0]?.totals;
      if (errors?.length || accounts?.length !== 1 || !Array.isArray(rows)) throw Error('Invalid Analytics response.');
      if (!rows.length) return null;
      const visits = rows[0]?.sum?.visits;
      if (!Number.isSafeInteger(visits) || visits < 0) throw Error('Invalid visit count.');
      return {asOf: variables.until, visits};
    }
    if (attempt < 2) await new Promise(resolve => setTimeout(resolve, (attempt + 1) * 2000));
  }
  throw Error('Analytics temporarily unavailable.');
}
