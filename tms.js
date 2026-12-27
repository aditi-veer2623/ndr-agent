import crypto from 'crypto';
const BASE = process.env.TMS_URL, hits = {};
const sleep = ms => new Promise(r=>setTimeout(r,ms));
async function throttle(key){ const h = hits[key] ||= [];
  for(;;){ const now=Date.now(); while(h.length && now-h[0]>60000) h.shift();
    if(h.length<29){h.push(now);return;} await sleep(60000-(now-h[0])+50); } }
export async function tms(key, path, {method='GET', body, idem}={}){
  let last;
  for(let i=0;i<6;i++){
    await throttle(key);
    try{
      const r = await fetch(BASE+path,{method, signal:AbortSignal.timeout(8000),
        headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json',...(idem&&{'Idempotency-Key':idem})},
        body: body && JSON.stringify(body)});
      if(r.ok) return await r.json().catch(()=>({}));
      console.log(method, path, r.status);
      last = Object.assign(new Error(`TMS ${r.status}`),{status:r.status});
      if(r.status===429) await sleep(1000*(+r.headers.get('retry-after')||5));
      else if(r.status<500) throw last;
      else await sleep(300*2**i);
    }catch(e){ if(e.status && e.status<500 && e.status!==429) throw e; last=e; await sleep(300*2**i); }
  }
  throw last;
}
// Same shipment + same change number + same payload = same key, so retries never double-apply
export const idemKey = (...p) => crypto.createHash('sha256').update(JSON.stringify(p)).digest('hex');
export async function openNdrs(key){ const all=[];
  for(let page=1; page;){ const r=await tms(key,`/v1/ndr?status=open&page=${page}&per_page=50`);
    all.push(...(r.data||r.items||r.events||r.results||[])); page=r.next_page; }
  return all; }
