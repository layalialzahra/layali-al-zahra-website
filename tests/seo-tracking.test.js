import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {metadata,applyMeta,sitemap,createSeoSitemapHandler,createSeoPageHandler,resolveSeoRewrite} from '../api/_lib/seo-pages.js';
const template=await readFile(new URL('../index.html',import.meta.url),'utf8');
const count=(s,regex)=>(s.match(regex)||[]).length;
const sample={_id:'demo',type:'blog',title:'Title & example',slug:'demo',metaDescription:'Description & detail',excerpt:'Published content',body:'<p>Article body.</p>',author:'Layali Al Zahra Team',publishDate:'2026-12-01T00:00:00Z'};
function response(){return {code:0,headers:{},body:'',status(code){this.code=code;return this},setHeader(k,v){this.headers[k]=v},send(s){this.body=s;return this}}}
test('metadata is unique, correctly escaped and route-specific',()=>{
 const html=applyMeta(template,metadata('/blog/demo',sample,'blog'));
 assert.equal(count(html,/rel="canonical"/g),1);
 assert.equal(count(html,/name="description"/g),1);
 assert.equal(count(html,/property="og:url"/g),1);
 assert.match(html,/https:\/\/www\.layalialzahra\.com\/blog\/demo/);
 assert.match(html,/Description &amp; detail/);
 assert.match(html,/"@type":"BlogPosting"/);
 assert.match(html,/"@type":"Organization","name":"Layali Al Zahra Team"/);
 assert.doesNotMatch(html,/"@type": "FAQPage"/);
});
test('sitemap includes public article types and core routes, escapes URLs, deduplicates',()=>{
 const xml=sitemap([{type:'blog',slug:'example & demo',publishDate:'2026-12-01'},{type:'blog',slug:'example & demo'},{type:'tip',slug:'tip'},{type:'news',slug:'news'},{type:'private',slug:'secret'}],new Date('2026-12-29'));
 assert.equal(count(xml,/blog\/example%20%26%20demo/g),1);
 assert.match(xml,/\/beauty-tips\/tip/);assert.match(xml,/\/news\/news/);assert.match(xml,/\/services/);
 assert.doesNotMatch(xml,/secret|\/admin/);
});
test('sitemap endpoint fails safely instead of serving incomplete sitemap',async()=>{
 const res=response();await createSeoSitemapHandler({getUrls:async()=>{throw Error('test')}})({method:'GET'},res);assert.equal(res.code,503);
 const ok=response();await createSeoSitemapHandler({getUrls:async()=>[sample]})({method:'GET'},ok);assert.equal(ok.code,200);assert.match(ok.body,/blog\/demo/);
});
test('invalid article is HTTP 404, unpublished item never appears, admin stays 200 noindex',async()=>{
 const handler=createSeoPageHandler({readTemplate:async()=>template,getItem:async()=>null});
 const bad=response();await handler({method:'GET',query:{route:'blog/missing'}},bad);assert.equal(bad.code,404);assert.equal(bad.headers['X-Robots-Tag'],'noindex');
 const admin=response();await handler({method:'GET',query:{route:'admin'}},admin);assert.equal(admin.code,200);assert.equal(admin.headers['X-Robots-Tag'],'noindex');
});
test('analytics requires explicit acceptance, records one page view and separates clicks from leads',async()=>{
 const script=await readFile(new URL('../public/tracking.js',import.meta.url),'utf8');
 let pref=null;const scripts=[];const events={};const window={addEventListener:(name,fn)=>events[name]=fn};
 const document={head:{appendChild:s=>scripts.push(s.src)},createElement:()=>({}),addEventListener(){},title:'Salon',cookie:''};
 const loc={href:'https://www.layalialzahra.com/contact?utm_source=test&email=private',pathname:'/contact',origin:'https://www.layalialzahra.com'};
 vm.runInNewContext(script,{window,document,location:loc,localStorage:{getItem:()=>pref},URL,Element:class{}});
 assert.equal(scripts.length,0);window.layaliTrack('generate_lead');assert.equal(scripts.length,0);
 pref='rejected';events['layali-consent-change']();assert.equal(scripts.length,0);
 pref='accepted';events['layali-consent-change']();assert.equal(scripts.length,2);
 window.layaliTrackLink('https://store.zylu.co/business/example/services');window.layaliTrackLink('https://wa.me/971523706025?text=private');window.layaliTrack('generate_lead');
 const ga=window.dataLayer.map(a=>Array.from(a));
 assert.equal(ga.filter(a=>a[1]==='page_view').length,1);
 assert.equal(ga.filter(a=>a[1]==='booking_click').length,1);
 assert.equal(ga.filter(a=>a[1]==='whatsapp_click').length,1);
 assert.equal(ga.filter(a=>a[1]==='generate_lead').length,1);
 assert.doesNotMatch(JSON.stringify(ga),/email=private|971523706025/);
});
test('unchanged contact form success dialog records a lead once, not before success',async()=>{
 const script=await readFile(new URL('../public/tracking.js',import.meta.url),'utf8');
 let mutate;let dialogs=[];const handlers={};const window={addEventListener(){}};
 class Observer{constructor(fn){mutate=fn;}observe(){}}
 const document={head:{appendChild(){}},body:{},createElement:()=>({}),addEventListener:(n,fn)=>handlers[n]=fn,querySelectorAll:()=>dialogs,title:'Contact',cookie:''};
 const location={href:'https://www.layalialzahra.com/contact',pathname:'/contact',origin:'https://www.layalialzahra.com'};
 vm.runInNewContext(script,{window,document,location,localStorage:{getItem:()=> 'accepted'},URL,MutationObserver:Observer,Element:class{}});
 mutate(); assert.equal(window.dataLayer.filter(e=>e[1]==='generate_lead').length,0);
 dialogs=[{querySelectorAll:()=>[{textContent:'Choose a Number to Call'}]}];mutate();assert.equal(window.dataLayer.filter(e=>e[1]==='generate_lead').length,0);
 dialogs=[{querySelectorAll:()=>[{textContent:'Message Sent!'}]}];mutate();mutate();assert.equal(window.dataLayer.filter(e=>e[1]==='generate_lead').length,1);
});

test('public rewrites retain original pathname without intercepting direct API calls',()=>{
  for(const path of ['/services','/packages','/offers','/contact','/admin','/terms-and-conditions','/blog','/news','/beauty-tips','/blog/test-slug']) {
    assert.equal(resolveSeoRewrite({url:path,query:{route:'wrong'}})?.route,path.slice(1));
  }
  assert.equal(resolveSeoRewrite({url:'/blog?page=2'}).page,'2');
  assert.equal(resolveSeoRewrite({url:'/sitemap.xml'}).handler,'sitemap');
  for(const path of ['/api/services','/api/admin/services','/api/seo-page?route=services','/api/render-home','/','/privacy-policy','/home'])assert.equal(resolveSeoRewrite({url:path,query:{route:'services'}}),null);
});
