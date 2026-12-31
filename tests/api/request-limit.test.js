import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequestLimiter} from '../../api/_lib/request-limit.js';
test('shared counter rejects requests beyond quota and resets in the next window',async()=>{
 const rows=new Map();let now=2000;
 const collection={createIndex:async()=>{},findOneAndUpdate:async(filter,update)=>{let row=rows.get(filter._id)||{count:0,...update.$setOnInsert};row.count+=update.$inc.count;rows.set(filter._id,row);return {...row};}};
 const allow=createRequestLimiter({clock:()=>now,secret:()=>'a'.repeat(32),db:async()=>({collection:()=>collection})});
 const req={headers:{'x-vercel-forwarded-for':'192.0.2.1'}};
 assert.deepEqual(await Promise.all([allow(req,'enquiry',2,1000),allow(req,'enquiry',2,1000),allow(req,'enquiry',2,1000)]),[true,true,false]);
 assert.ok([...rows.keys()].every(key=>!key.includes('192.0.2.1')));
 now+=1000;assert.equal(await allow(req,'enquiry',2,1000),true);
});
