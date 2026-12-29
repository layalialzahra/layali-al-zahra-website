import assert from 'node:assert/strict';
import {createSeoPageHandler} from '../api/_lib/seo-pages.js';
const sample={_id:'example',slug:'seo-smoke',title:'SEO smoke article',excerpt:'An example article.',body:'<p>Public article body</p>',publishDate:'2026-12-01T00:00:00Z'};
const handler=createSeoPageHandler({getItem:async()=>sample,getListing:async()=>({items:[sample],page:1,pages:2,total:13})});
async function get(route){
 const res={code:0,body:'',status(n){this.code=n;return this},setHeader(){},send(s){this.body=s;return this}};
 await handler({method:'GET',query:{route}},res);
 assert.equal(res.code,200,route);
 assert.match(res.body,/data-ssr="true"/,route);
 assert.equal((res.body.match(/rel="canonical"/g)||[]).length,1,route);
 return res.body;
}
assert.match(await get('blog/seo-smoke'),/Public article body/);
const listing=await get('blog');assert.match(listing,/SEO smoke article/);assert.match(listing,/\/blog\?page=2/);
for(const page of ['services','packages','offers','contact','terms-and-conditions'])await get(page);
console.log('SEO SSR smoke passed: article body, listing links, main routes and canonical metadata.');
