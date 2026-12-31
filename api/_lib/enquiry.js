import { allowRequest } from './request-limit.js';
// Never expose provider credentials to the frontend or send preview enquiries.
export function createEnquiryHandler({fetchImpl=globalThis.fetch,env=process.env,rateLimit=allowRequest}={}) {
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  const reply=(status,success,message)=>res.status(status).json({success,message});
  if(req.method!=='POST'){res.setHeader('Allow','POST');return reply(405,false,'Method not allowed');}
  const host=String(req.headers?.host||'').toLowerCase();
  if(env.VERCEL_ENV!=='production'||!['www.layalialzahra.com','layalialzahra.com'].includes(host)||req.headers?.origin!=='https://'+host)return reply(403,false,'Preview does not send email.');
  const key=env.WEB3FORMS_ACCESS_KEY;
  if(!key)return reply(503,false,'Enquiry temporarily unavailable. Please contact the salon directly.');
  let body=req.body;
  if(typeof body==='string'&&Buffer.byteLength(body,'utf8')>24000)return reply(413,false,'Enquiry too large.');
  if(typeof body==='string'){try{body=JSON.parse(body)}catch{return reply(400,false,'Invalid enquiry.');}}
  const name=typeof body?.name==='string'?body.name.trim():'',email=typeof body?.email==='string'?body.email.trim():'',message=typeof body?.message==='string'?body.message.trim():'';
  if(!name||/[\r\n\u0000]/.test(name)||name.length>160||email.length>254||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)||!message||message.length>4000||message.includes('\u0000')||body?.botcheck)return reply(400,false,'Please enter valid enquiry details.');
  try{
   if(!(await rateLimit(req,'enquiry',8,15*60*1000))){res.setHeader('Retry-After','900');return reply(429,false,'Too many enquiries. Please try again later.');}
   const r=await fetchImpl('https://api.web3forms.com/submit',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({access_key:key,subject:'New enquiry from Layali Al Zahra website',from_name:name,name,email,message}),signal:AbortSignal.timeout(10000)});
   const result=await r.json();
   if(!r.ok||result.success!==true)return reply(502,false,'Enquiry could not be sent.');
   return reply(200,true,'Enquiry sent.');
  }catch{return reply(502,false,'Enquiry could not be sent.');}
 };
}
