import crypto from 'crypto';
import {S,save} from './store.js';
import {tms,idemKey} from './tms.js';

const T = {
 en:{start:'Hi! We could not deliver your order {awb} ({why}). Reply with a day and time (morning/afternoon/evening), send a new address with pincode, or say "prepaid". Reply STOP to opt out.',
  when:'Which day and slot? (today to 3 days ahead, no Sunday; morning/afternoon/evening)',addr:'Please send the full address: house/street, landmark, city, 6-digit pincode.',
  pin:'We cannot deliver to that pincode. Please send another address.',booked:'Done. Re-delivery is booked for {d}, {s}.',moved:'Done. Your address is updated.',
  askPre:'Switch this order to prepaid? (yes/no)',pre:'Done. The order is now marked prepaid.',askRto:'Do you want to cancel delivery and return the order? (yes/no)',rto:'Understood. The order will be returned. Thank you.',
  no:'I cannot offer refunds or discounts. I can rebook delivery or update your address.',off:'I can only help with this delivery: a new time, a new address, or prepaid.',
  bye:'Sorry for the trouble. A team member can follow up. Thank you.',stop:'You will not get more messages from us.',err:'I could not save that just now. A team member will check it.',remind:'Reminder: your order {awb} is still waiting. Reply with a day and slot.'},
 hinglish:{start:'Namaste! Aapka order {awb} deliver nahi ho paya ({why}). Din aur time batayein (morning/afternoon/evening), ya naya address pincode ke saath, ya "prepaid". Band karne ke liye STOP.',
  when:'Kaunsa din aur slot? (aaj se 3 din tak, Sunday nahi; morning/afternoon/evening)',addr:'Poora address bhejein: ghar/gali, landmark, city, 6-digit pincode.',pin:'Is pincode par delivery nahi hoti. Doosra address bhejein.',
  booked:'Ho gaya. Delivery {d}, {s} ko book hai.',moved:'Ho gaya. Address update ho gaya.',askPre:'Order ko prepaid karein? (haan/nahi)',pre:'Ho gaya. Order ab prepaid hai.',askRto:'Delivery cancel karke order wapas bhejein? (haan/nahi)',rto:'Theek hai. Order wapas bheja jayega. Dhanyavaad.',
  no:'Main refund ya discount nahi de sakta. Delivery dobara book ya address update kar sakta hoon.',off:'Main sirf is delivery mein madad kar sakta hoon.',bye:'Pareshani ke liye maafi. Team aapse baat kar sakti hai.',stop:'Ab aapko message nahi aayenge.',err:'Abhi save nahi ho paya. Team check karegi.',remind:'Reminder: order {awb} pending hai. Din aur slot batayein.'}};
T.hi={...T.hinglish,start:'नमस्ते! आपका ऑर्डर {awb} डिलीवर नहीं हो पाया ({why})। दिन और समय (सुबह/दोपहर/शाम), या पिनकोड के साथ नया पता, या "prepaid" भेजें। बंद करने के लिए STOP।',when:'किस दिन और किस समय? (आज से 3 दिन तक, रविवार नहीं)',addr:'पूरा पता भेजें: घर/गली, लैंडमार्क, शहर, पिनकोड।',booked:'हो गया। डिलीवरी {d}, {s} को तय है।',moved:'हो गया। पता बदल दिया गया है।'};
T.ta={...T.en,start:'வணக்கம்! உங்கள் ஆர்டர் {awb} டெலிவரி ஆகவில்லை ({why}). நாள் மற்றும் நேரம், அல்லது பின்கோடுடன் புதிய முகவரி, அல்லது "prepaid" அனுப்பவும். நிறுத்த STOP.',when:'எந்த நாள், எந்த நேரம்? (இன்று முதல் 3 நாட்கள், ஞாயிறு இல்லை)',addr:'முழு முகவரி மற்றும் பின்கோடு அனுப்பவும்.',booked:'சரி. {d}, {s} அன்று டெலிவரி பதிவு செய்யப்பட்டது.',moved:'சரி. முகவரி புதுப்பிக்கப்பட்டது.'};

const mask = s => s.replace(/\S+@\S+/g,'[EMAIL]').replace(/(\+?\d[\d\s-]{6,}\d)/g,'[NUMBER]').replace(/\b(flat|house|h\.?no)\W*\w+/gi,'[HOUSE]');
const ist = (n=0) => new Date(Date.now()+19800000+n*86400000).toISOString().slice(0,10);
const okDate = d => d>=ist() && d<=ist(3) && new Date(d).getUTCDay()!==0;

// used when the LLM is unavailable
function backup(text){
  const t=text.toLowerCase(), has=r=>r.test(t);
  return {
    intent: has(/^\s*(yes|haan|ha\b|ஆம்|हाँ)/)?'yes':has(/^\s*(no\b|nahi|இல்லை|नहीं)/)?'no':has(/prepaid|pay online/)?'prepaid':has(/cancel|refuse|nahi chahiye/)?'refuse':'other',
    date: has(/day after/)?ist(2):has(/tomorrow|\bkal\b/)?ist(1):has(/today|\baaj\b/)?ist():null,
    slot: has(/morning|subah/)?'morning':has(/afternoon|dopahar/)?'afternoon':has(/evening|shaam/)?'evening':null
  };
}

async function understand(text){
  const sys=`Classify one message from an Indian delivery customer. Today is ${ist()} IST. Return only JSON {"lang":"en|hi|hinglish|ta","intent":"reschedule|address|prepaid|refuse|yes|no|abuse|refund|other","date":"YYYY-MM-DD or null","slot":"morning|afternoon|evening|null"}. Romanised Hindi is hinglish. Never guess a date or slot.`;
  try{
    const r=await fetch(process.env.LLM_BASE_URL+'/chat/completions',{method:'POST',signal:AbortSignal.timeout(15000),
      headers:{Authorization:'Bearer '+process.env.LLM_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({model:process.env.LLM_MODEL,temperature:0,messages:[{role:'system',content:sys},{role:'user',content:mask(text)}]})});
    if(!r.ok) throw new Error('LLM '+r.status);
    const u=JSON.parse((await r.json()).choices[0].message.content.match(/\{[\s\S]*\}/)[0]);
    if(u.date==='null') u.date=null;
    if(u.slot==='null') u.slot=null;
    return u;
  }catch(e){ console.error(e.message); return backup(text); }
}

export const log=(c,type,detail)=>c.events.push({at:Date.now(),type,detail});
export const say=(c,k,v={})=>{ const text=(T[c.lang]||T.en)[k].replace(/\{(\w+)\}/g,(_,n)=>v[n]??''); log(c,'agent',text); return {text}; };

export async function start(key,awb){
  const sh=await tms(key,`/v1/shipments/${encodeURIComponent(awb)}`);
  const list=await tms(key,`/v1/ndr?awb=${encodeURIComponent(awb)}`);
  const n=(list.data||[])[0]||{};
  const pref=String(n.customer?.preferred_language||'en').toLowerCase();
  const lang={english:'en',hindi:'hi',tamil:'ta'}[pref]||pref;
  const old=Object.values(S.convs).find(c=>c.awb===awb&&c.key===key);
  const c=old||{id:crypto.randomUUID(),awb,key,events:[],seq:0,created:Date.now()};
  Object.assign(c,{lang:T[lang]?lang:'en',city:sh.city||sh.address?.city,why:String(n.reason_code||'delivery failed').replaceAll('_',' ').toLowerCase(),pending:null,takeover:false,status:c.optedOut?'opted_out':'open'});
  S.convs[c.id]=c;
  const messages=c.optedOut?[]:[say(c,'start',{awb,why:c.why})];
  await save(); return {conversation_id:c.id,messages};
}

async function write(c,action,body,outcome){
  const sig=JSON.stringify([action,body]);
  if(c.lastWrite===sig) return;
  await tms(c.key,`/v1/shipments/${encodeURIComponent(c.awb)}/${action}`,{method:'POST',body,idem:idemKey(c.id,c.seq,action,body)});
  c.lastWrite=sig; c.seq++; log(c,'tms_write',{action,body});
  if(outcome){c.status=outcome==='rto'?'closed':outcome==='opted_out'?outcome:'resolved'; c.outcome=outcome; c.resolvedAt=Date.now();}
}

async function handle(c,text){
  log(c,'customer',text); c.replied=true;
  if(c.optedOut) return [];
  if(/^\s*(stop|unsubscribe)\b/i.test(text)){ c.optedOut=true; c.status='opted_out'; await write(c,'opt-out',{},'opted_out'); return [say(c,'stop')]; }
  if(c.takeover) return [];
  const pin=text.match(/\b[1-9]\d{5}\b/)?.[0];
  // addresses are parsed locally and never sent to the LLM
  if(pin){
    const info=await tms(c.key,`/v1/pincodes/${pin}`).catch(e=>{if(e.status===404)return{serviceable:false};throw e;});
    if(info.serviceable===false) return [say(c,'pin')];
    const parts=text.replace(pin,'').split(',').map(s=>s.trim().replace(/[-–.\s]+$/,'')).filter(Boolean);
    if(parts.length<2) return [say(c,'addr')];
    const city=info.city||parts.at(-1)||c.city, rest=parts.filter(p=>p.toLowerCase()!==String(city).toLowerCase());
    const landmark=rest.find(p=>/near|opp|behind|paas|அருகில்|के पास/i.test(p))||'';
    await write(c,'address',{line1:rest.filter(p=>p!==landmark).join(', '),landmark,city,pincode:pin},'address_updated');
    return [say(c,'moved'),say(c,'when')];
  }
  const u=await understand(text);
  if(T[u.lang]) c.lang=u.lang;
  const p=c.pending; if(!['other','reschedule'].includes(u.intent)) c.pending=null;
  if(u.intent==='yes'&&p==='prepaid'){ await write(c,'payment-mode',{mode:'prepaid'},'prepaid'); return [say(c,'pre')]; }
  if(u.intent==='yes'&&p==='rto'){ await write(c,'rto',{reason:'customer confirmed refusal'},'rto'); return [say(c,'rto')]; }
  if(u.intent==='reschedule'||u.date||u.slot){
    c.date=u.date||c.date; c.slot=u.slot||c.slot; c.pending=null;
    if(!c.date||!okDate(c.date)||!['morning','afternoon','evening'].includes(c.slot)){ if(c.date&&!okDate(c.date))c.date=null; return [say(c,'when')]; }
    await write(c,'reattempt',{date:c.date,slot:c.slot,note:'Booked by chat agent'},'rescheduled');
    return [say(c,'booked',{d:c.date,s:c.slot})];
  }
  if(u.intent==='prepaid'){c.pending='prepaid';return [say(c,'askPre')];}
  if(u.intent==='refuse'){c.pending='rto';return [say(c,'askRto')];}
  if(u.intent==='address') return [say(c,'addr')];
  if(u.intent==='refund') return [say(c,'no')];
  if(u.intent==='abuse'){c.takeover=true;return [say(c,'bye')];}
  return [say(c,'off')];
}

const locks={};
export function receive(c,text){
  return locks[c.id]=(locks[c.id]||Promise.resolve()).then(async()=>{
    try{ return await handle(c,text); }
    catch(e){ log(c,'error',e.message); c.takeover=true; return [say(c,'err')]; }
    finally{ await save(); }
  });
}