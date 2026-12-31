import crypto from 'node:crypto';
import { getDb } from './mongodb.js';

// A shared, atomic counter works even when requests hit different serverless instances.
// Store only a keyed digest of the caller address, never the raw address.
export function createRequestLimiter({db=getDb,clock=Date.now,secret=()=>process.env.ADMIN_SESSION_SECRET}={}) {
 let indexed;
 return async function allow(req, scope, max, windowMs) {
  const key=secret();
  if(!key||key.length<32)throw new Error('Rate limit configuration unavailable');
  const ip=String(req.headers?.['x-vercel-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim().slice(0,128);
  const now=clock(),bucket=Math.floor(now/windowMs);
  const id=crypto.createHmac('sha256',key).update(scope+'|'+ip+'|'+bucket).digest('hex');
  const collection=(await db()).collection('request_rate_limits');
  if(!indexed)indexed=collection.createIndex({expiresAt:1},{expireAfterSeconds:0}).catch(error=>{indexed=undefined;throw error});
  await indexed;
  const result=await collection.findOneAndUpdate({_id:id},{$inc:{count:1},$setOnInsert:{expiresAt:new Date((bucket+2)*windowMs)}},{upsert:true,returnDocument:'after'});
  return Boolean(result&&result.count<=max);
 };
}
export const allowRequest=createRequestLimiter();
