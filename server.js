import express from 'express';
import {S,save} from './store.js';
import {tms} from './tms.js';
import {start,receive,say,log} from './agent.js';
const app=express(); app.use(express.json({limit:'20kb'})); app.use(express.static('public'));
const {TMS_KEY,CONSOLE_TOKEN,EVAL_HOOKS,REMINDER_MIN=60}=process.env;
const wrap=f=>(q,r)=>f(q,r).catch(e=>{console.error(e.message);r.status(502).json({error:e.message});});
const conv=(q,r)=>Object.hasOwn(S.convs,q.params.id)?S.convs[q.params.id]:(r.status(404).json({error:'not found'}),null);
if(EVAL_HOOKS==='true'){
  app.post('/api/ops/sync',wrap(async(q,r)=>{await sync();r.json({ok:true});}));
  app.post('/api/eval/conversations',wrap(async(q,r)=>r.json(await start(q.body.tms_api_key,q.body.awb))));
  app.post('/api/eval/conversations/:id/messages',wrap(async(q,r)=>{const c=conv(q,r); if(c) r.json({messages:await receive(c,String(q.body.text||''))});}));
}
// customer chat
app.get('/api/chat/:id',(q,r)=>{const c=conv(q,r); if(c) r.json(c.events.filter(e=>['agent','customer','human'].includes(e.type)));});
app.post('/api/chat/:id',wrap(async(q,r)=>{const c=conv(q,r); if(c) r.json(await receive(c,String(q.body.text||'')));}));
// ops console
app.use('/api/ops',(q,r,n)=>CONSOLE_TOKEN&&q.get('x-token')===CONSOLE_TOKEN?n():r.status(401).json({error:'unauthorised'}));
app.get('/api/ops',(q,r)=>{
  const all=Object.values(S.convs), contacted=all.length, done=all.filter(c=>c.resolvedAt&&!['rto','opted_out'].includes(c.outcome));
  r.json({metrics:{contacted,resolved:all.filter(c=>c.resolvedAt).length,rescued_pct:contacted?Math.round(100*done.length/contacted):0,
    avg_minutes:done.length?Math.round(done.reduce((s,c)=>s+c.resolvedAt-c.created,0)/done.length/60000):0},
    list:all.map(({key,...c})=>c)});
});
app.post('/api/ops/:id',wrap(async(q,r)=>{const c=conv(q,r); if(!c)return;
  if('takeover' in q.body){c.takeover=!!q.body.takeover;log(c,'takeover',c.takeover);}
  if(q.body.text&&c.takeover&&!c.optedOut) log(c,'human',String(q.body.text));
  await save(); r.json({ok:true});}));
async function sync(){ if(!TMS_KEY) return; let added=0;
  for(let page=1; page && added<5;){
    const r=await tms(TMS_KEY,`/v1/ndr?status=open&page=${page}&per_page=50`);
    for(const n of r.data){
      if(added>=5) break;
      if(!Object.values(S.convs).some(c=>c.awb===n.awb&&c.key===TMS_KEY)){ await start(TMS_KEY,n.awb); added++; }
    }
    page=r.next_page;
  }
}
app.post('/api/ops/sync',wrap(async(q,r)=>{await sync();r.json({ok:true});}));
app.post('/webhook/ndr',(q,r)=>{ if(q.query.secret!==CONSOLE_TOKEN) return r.sendStatus(401);
  r.sendStatus(202); const awb=q.body.awb||q.body.data?.awb; if(awb&&TMS_KEY) start(TMS_KEY,awb).catch(e=>console.error(e.message)); });
setInterval(()=>{ for(const c of Object.values(S.convs))
  if(c.status==='open'&&!c.replied&&!c.reminded&&!c.takeover&&Date.now()-c.created>REMINDER_MIN*60000){c.reminded=true;say(c,'remind',{awb:c.awb});save();}
},60000);
app.listen(process.env.PORT||3000,()=>console.log('running'));