import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const stores={'belize-city':'Belize City','san-pedro':'San Pedro'};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const hash=value=>createHash('sha256').update(value).digest('hex');
const clean=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
export function fail(status,message){throw Object.assign(new Error(message),{status});}
export function phoneNumber(value){
 const raw=clean(value,40).replace(/[\s().-]/g,'');
 if(/^\d{7}$/.test(raw))return '+501'+raw;
 if(/^501\d{7}$/.test(raw))return '+'+raw;
 return /^\+[1-9]\d{7,14}$/.test(raw)?raw:'';
}
export function brandedWelcome({name,store},origin){
 const branch=stores[store]||stores['belize-city'];
 const first=clean(name,70).split(/\s+/)[0];
 const url=new URL('/?store='+encodeURIComponent(store)+'#rewards',origin).href;
 const logo=new URL('/assets/logo.png',origin).href;
 const reward='Your one-time welcome offer is in the app. Apply it at checkout for pickup or delivery within 14 days.';
 return {
  subject:'Welcome to Joe’s Meats Club',
  text:'Welcome, '+first+'! You joined Joe’s Meats Club at '+branch+'. '+reward+'\n\nView your rewards: '+url,
  html:'<!doctype html><html lang="en"><body style="margin:0;background:#f4f4f4;color:#181818;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f4f4"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fff;border:1px solid #e4e4e4;border-radius:16px"><tr><td align="center" style="padding:24px 24px 12px"><img src="'+esc(logo)+'" alt="Joe’s Meats" width="92" height="92" style="display:block"></td></tr><tr><td style="padding:12px 28px 32px"><p style="margin:0 0 8px;color:#9a1721;font-size:12px;font-weight:bold;letter-spacing:1px">JOE’S MEATS CLUB · '+esc(branch.toUpperCase())+'</p><h1 style="margin:0 0 12px;font-size:30px;line-height:1.1">Welcome, '+esc(first)+'!</h1><p style="font-size:16px;line-height:1.55">You’re in the Club. Earn points when Joe’s Meats completes your orders and look out for member offers.</p>'
   +'<p style="background:#f6f6f6;border-radius:9px;padding:13px;font-size:14px;line-height:1.45">'+esc(reward)+'</p>'
   +'<a href="'+esc(url)+'" style="display:inline-block;background:#171717;color:white;padding:12px 17px;border-radius:8px;text-decoration:none;font-weight:bold">View My Rewards</a></td></tr></table></td></tr></table></body></html>'
 };
}
function validSubscription(value){
 if(!value||typeof value.endpoint!=='string'||value.endpoint.length>2048||!value.keys)return false;
 try{
  const url=new URL(value.endpoint),host=url.hostname;
  const accepted=['fcm.googleapis.com','updates.push.services.mozilla.com','push.services.mozilla.com'].includes(host)||host.endsWith('.push.apple.com')||host.endsWith('.notify.windows.com')||host.endsWith('.wns.windows.com');
  return accepted&&url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&/^[\w-]{80,100}$/.test(value.keys.p256dh)&&/^[\w-]{20,30}$/.test(value.keys.auth);
 }catch{return false;}
}
export function openDelivery(filename,config,request=fetch,pushSend){
 const {origin,emailKey,emailFrom,accountSid,twilioToken,serviceSid,pushPublicKey}=config;
 const capabilities={email:Boolean(emailKey&&emailFrom),sms:Boolean(accountSid&&twilioToken&&serviceSid),push:Boolean(pushPublicKey&&pushSend),pushPublicKey:pushPublicKey||''};
 const db=new DatabaseSync(filename);
 db.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, phone TEXT NOT NULL, store TEXT NOT NULL, sms INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS subscriptions (endpoint TEXT PRIMARY KEY, member_id TEXT NOT NULL, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, channel TEXT NOT NULL, member_id TEXT NOT NULL, target TEXT NOT NULL, payload TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'queued', attempts INTEGER NOT NULL DEFAULT 0, next_at INTEGER NOT NULL DEFAULT 0, provider TEXT); CREATE TABLE IF NOT EXISTS campaigns (id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, totals TEXT NOT NULL);");
 // Mail retries are idempotent. Ambiguous SMS and Push attempts require manual review.
 db.exec("UPDATE jobs SET status=CASE WHEN channel='email' THEN 'queued' ELSE 'uncertain' END WHERE status='sending'");
 const member=db.prepare('SELECT * FROM members WHERE id=?');
 const putJob=db.prepare('INSERT OR IGNORE INTO jobs(id,channel,member_id,target,payload) VALUES(?,?,?,?,?)');
 const transaction=fn=>{
  db.exec('BEGIN IMMEDIATE');
  try{const value=fn();db.exec('COMMIT');return value;}
  catch(error){db.exec('ROLLBACK');throw error;}
 };
 const identity=key=>typeof key==='string'&&/^[a-f0-9-]{36,64}$/i.test(key)?hash(key):fail(400,'Invalid messaging key.');
 function register(data){
  const id=identity(data.key),email=clean(data.email,254).toLowerCase(),name=clean(data.name,100);
  const phone=phoneNumber(data.phone),store=Object.hasOwn(stores,data.store)?data.store:'belize-city';
  if(!name||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail(400,'Enter a valid email address.');
  if(data.smsOpt===true&&!phone)fail(400,'Use a Belize phone number or include the international country code for SMS offers.');
  return transaction(()=>{
   if(db.prepare('SELECT 1 FROM members WHERE email=? AND id<>?').get(email,id))fail(409,'Messaging is already registered for this address.');
   db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET email=excluded.email, name=excluded.name, phone=excluded.phone, store=excluded.store, sms=excluded.sms')
    .run(id,email,name,phone,store,data.smsOpt===true?1:0);
   if(capabilities.email)putJob.run('welcome-'+id,'email',id,email,JSON.stringify(brandedWelcome({name,store},origin)));
   const welcome=db.prepare('SELECT status FROM jobs WHERE id=?').get('welcome-'+id);
   return {welcome:welcome?.status||'unconfigured'};
  });
 }
 function subscribe(key,subscription){
  const id=identity(key);
  if(!member.get(id))fail(404,'Complete messaging setup first.');
  if(!capabilities.push)fail(503,'Web push is not configured.');
  if(!validSubscription(subscription))fail(400,'Unsupported push subscription.');
  db.prepare('INSERT INTO subscriptions VALUES(?,?,?) ON CONFLICT(endpoint) DO UPDATE SET member_id=excluded.member_id,data=excluded.data')
   .run(subscription.endpoint,id,JSON.stringify(subscription));
 }
 function unsubscribe(key,endpoint){
  db.prepare('DELETE FROM subscriptions WHERE member_id=? AND endpoint=?').run(identity(key),clean(endpoint,2048));
 }
 function campaign(data){
  const campaignId=identity(data.id),title=clean(data.title,70),body=clean(data.body,280);
  const sms=data.sms===true,push=data.push===true,store=Object.hasOwn(stores,data.store)?data.store:'';
  if(!title||!body||(!sms&&!push))fail(400,'Enter an offer and choose SMS or push.');
  if((sms&&!capabilities.sms)||(push&&!capabilities.push))fail(503,'A selected channel is not configured.');
  const fingerprint=hash(JSON.stringify({title,body,sms,push,store}));
  return transaction(()=>{
   const prior=db.prepare('SELECT * FROM campaigns WHERE id=?').get(campaignId);
   if(prior){if(prior.fingerprint!==fingerprint)fail(409,'Retry the same offer or start a new send.');return JSON.parse(prior.totals);}
   const members=db.prepare('SELECT * FROM members WHERE ? = ? OR store = ?').all(store,'',store);
   const sent={sms:0,push:0};
   const smsTargets=new Set();
   for(const row of members){
    if(sms&&row.sms&&row.phone&&!smsTargets.has(row.phone)){
     smsTargets.add(row.phone);
     sent.sms+=Number(putJob.run(campaignId+'-sms-'+hash(row.phone),'sms',row.id,row.phone,JSON.stringify({body:'Joe’s Meats: '+title+' — '+body+' Reply STOP to opt out.'})).changes);
    }
    if(push)for(const sub of db.prepare('SELECT * FROM subscriptions WHERE member_id=?').all(row.id)){
     sent.push+=Number(putJob.run(campaignId+'-push-'+hash(sub.endpoint),'push',row.id,sub.endpoint,JSON.stringify({title:'Joe’s Meats · '+title,body,url:'/#rewards'})).changes);
    }
   }
   db.prepare('INSERT INTO campaigns VALUES(?,?,?)').run(campaignId,fingerprint,JSON.stringify(sent));
   return sent;
  });
 }
 function summary(){
  return db.prepare('SELECT channel,status,COUNT(*) AS count FROM jobs GROUP BY channel,status ORDER BY channel,status').all();
 }
 async function providerResponse(url,options){
  const response=await request(url,{...options,signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Object.assign(new Error('Provider did not accept the message.'),{providerStatus:response.status});
  return response.json();
 }
 let busy=false;
 async function drain(limit=8){
  if(busy)return;
  busy=true;
  try{
   for(const job of db.prepare("SELECT * FROM jobs WHERE status='queued' AND next_at<=? ORDER BY rowid LIMIT ?").all(Date.now(),limit)){
    const recipient=member.get(job.member_id),payload=JSON.parse(job.payload);
    const sub=job.channel==='push'?db.prepare('SELECT * FROM subscriptions WHERE endpoint=? AND member_id=?').get(job.target,job.member_id):null;
    if(!recipient||(job.channel==='sms'&&(!recipient.sms||recipient.phone!==job.target))||(job.channel==='push'&&!sub)){
     db.prepare("UPDATE jobs SET status='skipped' WHERE id=?").run(job.id);continue;
    }
    if(!capabilities[job.channel])continue;
    db.prepare("UPDATE jobs SET status='sending',attempts=attempts+1 WHERE id=?").run(job.id);
    try{
     let provider='';
     if(job.channel==='email'){
      const result=await providerResponse('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+emailKey,'Content-Type':'application/json','Idempotency-Key':job.id},body:JSON.stringify({from:emailFrom,to:[job.target],...payload})});
      provider=result.id||'';
     }else if(job.channel==='sms'){
      const result=await providerResponse('https://api.twilio.com/2010-04-01/Accounts/'+accountSid+'/Messages.json',{method:'POST',headers:{Authorization:'Basic '+Buffer.from(accountSid+':'+twilioToken).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({To:job.target,MessagingServiceSid:serviceSid,Body:payload.body})});
      provider=result.sid||'';
     }else await pushSend(JSON.parse(sub.data),JSON.stringify(payload));
     db.prepare("UPDATE jobs SET status='accepted',provider=? WHERE id=?").run(provider,job.id);
    }catch(error){
     const status=error.providerStatus||error.statusCode;
     if(job.channel==='push'&&[404,410].includes(status))db.prepare('DELETE FROM subscriptions WHERE endpoint=? AND member_id=?').run(job.target,job.member_id);
     const retry=job.channel==='email'&&job.attempts<4&&(!status||status===429||status>=500);
     const state=retry?'queued':!status&&job.channel!=='email'?'uncertain':'failed';
     db.prepare('UPDATE jobs SET status=?,next_at=? WHERE id=?').run(state,retry?Date.now()+60000*2**job.attempts:0,job.id);
    }
   }
  }finally{busy=false;}
 }
 return {capabilities,register,subscribe,unsubscribe,campaign,summary,drain,close:()=>db.close()};
}
