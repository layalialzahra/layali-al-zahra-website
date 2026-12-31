import test from 'node:test';import assert from 'node:assert/strict';import {createEnquiryHandler} from '../../api/_lib/enquiry.js';
const response=()=>({status(n){this.code=n;return this},setHeader(){},json(body){this.body=body;return this}});
const req={method:'POST',headers:{host:'www.layalialzahra.com',origin:'https://www.layalialzahra.com'},body:{name:'Example',email:'test@example.com',message:'Test only'}};
test('preview and foreign origins cannot send an enquiry',async()=>{let sent=0;const h=createEnquiryHandler({rateLimit:async()=>true,env:{VERCEL_ENV:'preview',WEB3FORMS_ACCESS_KEY:'fixture'},fetchImpl:async()=>{sent++}});const r=response();await h(req,r);assert.equal(r.code,403);assert.equal(sent,0)});
test('production enquiry uses server secret and only reports verified provider success',async()=>{let payload;const h=createEnquiryHandler({rateLimit:async()=>true,env:{VERCEL_ENV:'production',WEB3FORMS_ACCESS_KEY:'fixture'},fetchImpl:async(_url,opts)=>{payload=JSON.parse(opts.body);return {ok:true,json:async()=>({success:true})}}});const r=response();await h(req,r);assert.equal(r.code,200);assert.equal(payload.access_key,'fixture');assert.equal(payload.message,'Test only');assert.doesNotMatch(JSON.stringify(r.body),/fixture/);});
test('missing key or provider failure fails closed',async()=>{for(const env of [{VERCEL_ENV:'production'},{VERCEL_ENV:'production',WEB3FORMS_ACCESS_KEY:'fixture'}]){const h=createEnquiryHandler({rateLimit:async()=>true,env,fetchImpl:async()=>({ok:false,json:async()=>({success:false})})});const r=response();await h(req,r);assert.equal(r.body.success,false);assert.ok(r.code>=500)}});

test('rate limited requests never reach the email provider',async()=>{const h=createEnquiryHandler({env:{VERCEL_ENV:'production',WEB3FORMS_ACCESS_KEY:'fixture'},rateLimit:async()=>false,fetchImpl:async()=>{throw Error('must not send')}});const r=response();await h(req,r);assert.equal(r.code,429);});

test('oversized raw payload, invalid addresses and header controls are rejected before sending',async()=>{
 const h=createEnquiryHandler({env:{VERCEL_ENV:'production',WEB3FORMS_ACCESS_KEY:'fixture'},rateLimit:async()=>true,fetchImpl:async()=>{throw Error('must not send')}});
 for(const body of ['x'.repeat(24001),{...req.body,email:'a@b@c.com'},{...req.body,name:'x\r\ny'}]){
  const r=response();await h({...req,body},r);assert.ok([400,413].includes(r.code));
 }
});
