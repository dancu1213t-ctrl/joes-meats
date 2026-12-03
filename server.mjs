import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, extname, dirname } from 'node:path';
import { openDelivery, fail } from './delivery.mjs';

const root=dirname(fileURLToPath(import.meta.url));
const env=process.env, port=Number(env.PORT||8787);
const origin=new URL(env.PUBLIC_ORIGIN||'http://localhost:'+port).origin;
if(!origin.startsWith('https:')&&!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))throw new Error('Set PUBLIC_ORIGIN to the public HTTPS address.');
let pushSend;
if(env.VAPID_PUBLIC_KEY&&env.VAPID_PRIVATE_KEY&&env.VAPID_SUBJECT){
 const {default:push}=await import('web-push');
 push.setVapidDetails(env.VAPID_SUBJECT,env.VAPID_PUBLIC_KEY,env.VAPID_PRIVATE_KEY);
 pushSend=(subscription,payload)=>push.sendNotification(subscription,payload,{TTL:86400,timeout:12000});
}
const delivery=openDelivery(env.MESSAGING_DB||join(root,'messaging.sqlite'),{
 origin,emailKey:env.RESEND_API_KEY,emailFrom:env.WELCOME_FROM,accountSid:env.TWILIO_ACCOUNT_SID,
 twilioToken:env.TWILIO_AUTH_TOKEN,serviceSid:env.TWILIO_MESSAGING_SERVICE_SID,pushPublicKey:env.VAPID_PUBLIC_KEY
},fetch,pushSend);
const admin=env.MESSAGING_ADMIN_TOKEN||'';
if(admin&&admin.length<32)throw new Error('Set a messaging admin token of at least 32 random characters.');
function authorized(value){
 if(!admin||typeof value!=='string')return false;
 const want=Buffer.from('Bearer '+admin),actual=Buffer.from(value);
 return want.length===actual.length&&timingSafeEqual(want,actual);
}
const limits=new Map();
function checkRate(key,max){
 const now=Date.now();
 if(limits.size>4000)for(const [key,entry] of limits)if(entry.until<=now)limits.delete(key);
 const current=limits.get(key);
 if(current&&current.until>now){if(current.count>=max)fail(429,'Too many requests. Try again later.');current.count++;return;}
 if(limits.size>5000)fail(429,'Try again later.');
 limits.set(key,{until:now+60000,count:1});
}
async function jsonBody(req){
 if(!req.headers['content-type']?.startsWith('application/json'))fail(415,'Expected JSON.');
 const chunks=[];let size=0;
 for await(const chunk of req){
  size+=chunk.length;
  if(size>12000)fail(413,'Request is too large.');
  chunks.push(chunk);
 }
 try{
  const body=JSON.parse(Buffer.concat(chunks));
  if(body&&typeof body==='object'&&!Array.isArray(body))return body;
 }catch{}
 fail(400,'Invalid JSON.');
}
function json(res,status,value){
 res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});
 res.end(JSON.stringify(value));
}
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.webmanifest':'application/manifest+json'};
function startWorker(){delivery.drain().catch(()=>process.stderr.write('Messaging queue could not be processed.\n'));}
const worker=setInterval(startWorker,3500);
export const server=createServer(async (req,res)=>{
 try{
  const {pathname}=new URL(req.url,origin);
  const branch=['/join/belize-city','/join/san-pedro'].includes(pathname)?pathname.slice(6):null;
  if(branch&&['GET','HEAD'].includes(req.method)){
   res.writeHead(302,{location:'/?store='+branch+'#join','cache-control':'no-store'});
   return res.end();
  }
  if(pathname==='/api/messaging/config'&&req.method==='GET')return json(res,200,{...delivery.capabilities,liveCampaigns:Boolean(admin),publicOrigin:origin,branchRedirects:true});
  if(pathname.startsWith('/api/messaging/')){
   if(pathname==='/api/messaging/status'&&req.method==='GET'){
    if(!authorized(req.headers.authorization))fail(401,'Messaging staff authorization required.');
    return json(res,200,{jobs:delivery.summary()});
   }
   if(req.headers.origin!==origin)fail(403,'Open the app at its configured address.');
   if(req.method!=='POST')fail(405,'Method not allowed.');
   if(pathname==='/api/messaging/campaign'&&!authorized(req.headers.authorization))fail(401,'Messaging staff authorization required.');
   const ip=req.socket.remoteAddress||'unknown';
   checkRate(pathname+'|'+ip,pathname.endsWith('/join')?15:30);
   const body=await jsonBody(req);
   if(pathname==='/api/messaging/join'){
    const result=delivery.register(body);
    json(res,202,result);startWorker();return;
   }
   if(pathname==='/api/messaging/subscribe'){delivery.subscribe(body.key,body.subscription);return json(res,200,{subscribed:true});}
   if(pathname==='/api/messaging/unsubscribe'){delivery.unsubscribe(body.key,body.endpoint);return json(res,200,{subscribed:false});}
   if(pathname==='/api/messaging/campaign'){
    const queued=delivery.campaign(body);
    json(res,202,{queued});startWorker();return;
   }
   fail(404,'Unknown endpoint.');
  }
  if(!['GET','HEAD'].includes(req.method))fail(405,'Method not allowed.');
  const path=pathname==='/'?'/index.html':pathname;
  if(!/^\/(?:index\.html|app\.js|style\.css|sw\.js|manifest\.webmanifest|assets\/[a-z0-9-]+\.(?:jpg|png|js))$/i.test(path))fail(404,'Not found.');
  const file=join(root,path.slice(1)), info=await stat(file).catch(()=>null);
  if(!info?.isFile())fail(404,'Not found.');
  res.writeHead(200,{'content-type':mime[extname(file)],'content-length':info.size,'cache-control':'no-cache','x-content-type-options':'nosniff'});
  if(req.method==='HEAD')res.end();else createReadStream(file).pipe(res);
 }catch(error){
  if(res.headersSent){res.destroy();return;}
  json(res,error.status||500,{error:error.status?error.message:'Messaging service error.'});
 }
});
server.listen(port,env.HOST||'127.0.0.1',()=>process.stdout.write('Joe’s Meats is serving the app on port '+port+'.\n'));
server.on('close',()=>clearInterval(worker));
