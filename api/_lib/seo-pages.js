import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { escapeAttribute } from './homepage-renderer.js';

export const ORIGIN = 'https://www.layalialzahra.com';
export const SITE = 'Layali Al Zahra Beauty Lounge';
export const PAGES = {
  '/': [SITE + ' | Luxury Ladies Salon in Dubai', 'Premium ladies beauty salon in Al Barsha 1, Dubai. Hair, nails, bridal makeup, facials, waxing and more.'],
  '/services': ['Beauty Services in Al Barsha, Dubai | Layali Al Zahra', 'Explore hair styling and colour, nail services, facials, lashes, massage and more at our ladies salon in Al Barsha 1.'],
  '/packages': ['Beauty Packages & Deals | Layali Al Zahra Dubai', 'Explore beauty combinations and salon packages for hair, nails, facials and pampering in Al Barsha 1, Dubai.'],
  '/offers': ['Special Offers & Promotions | Layali Al Zahra Dubai', 'Discover current offers and promotions at Layali Al Zahra Beauty Lounge in Al Barsha 1, Dubai.'],
  '/beauty-tips': ['Beauty Tips & Hair Care Advice | Layali Al Zahra Dubai', 'Practical beauty, hair, nail and skin care tips from salon professionals for Dubai and the UAE.'],
  '/blog': ['Beauty Journal | Layali Al Zahra Dubai', 'Read beauty, hair, nail and salon guides for life in Dubai and the UAE.'],
  '/news': ['Salon News | Layali Al Zahra Beauty Lounge', 'Read the latest beauty industry news and salon updates from Layali Al Zahra Beauty Lounge.'],
  '/contact': ['Contact Us & Book Appointment | Layali Al Zahra Dubai', 'Contact our ladies beauty salon in Al Barsha 1, Dubai, for opening hours, directions, enquiries and appointments.'],
  '/privacy-policy': ['Privacy Policy | Layali Al Zahra Beauty Lounge', 'Read the Privacy Policy for Layali Al Zahra Beauty Lounge in Al Barsha, Dubai.'],
  '/terms-and-conditions': ['Terms & Conditions | Layali Al Zahra Beauty Lounge', 'Read the appointment and service terms for Layali Al Zahra Beauty Lounge in Al Barsha, Dubai.'],
};
const TYPES = {'blog':'blog','news':'news','beauty-tips':'tip'};
const ROUTES = {blog:'blog',news:'news',tip:'beauty-tips'};
const ROOT = '<div id="root"></div>';
const publicFilter = now => ({$or:[{status:'published',$or:[{publishDate:null},{publishDate:{$lte:now}}]},{status:'scheduled',publishDate:{$lte:now}}]});
async function collection() {
  const {getDb} = await import('./mongodb.js');
  return (await getDb()).collection('content');
}
async function findPublic(type, slug, now) {
  const {serializeContent} = await import('./content.js');
  const doc=await (await collection()).findOne({...publicFilter(now),type,slug});
  return doc ? serializeContent(doc,{publicOnly:true}) : null;
}
async function findListing(type,page,now) {
  const {serializeContent}=await import('./content.js');
  const col=await collection();
  const filter={...publicFilter(now),type};
  const [docs,total]=await Promise.all([col.find(filter).sort({publishDate:-1,createdAt:-1}).skip((page-1)*12).limit(12).toArray(),col.countDocuments(filter)]);
  return {items:docs.map(doc=>serializeContent(doc,{publicOnly:true})),total,page,pages:Math.ceil(total/12)};
}
async function findUrls(now) {
  return (await collection()).find({...publicFilter(now),type:{$in:['blog','news','tip']}},{projection:{type:1,slug:1,publishDate:1,updatedAt:1}}).toArray();
}
const xml = escapeAttribute;
const safeJson = value => JSON.stringify(value).replace(/</g,'\\u003c');
export function sitemap(items, now=new Date()) {
  const urls=Object.keys(PAGES).map(path=>({loc:ORIGIN+path}));
  for(const item of items) {
    if(!ROUTES[item.type] || !item.slug) continue;
    const date=new Date(item.updatedAt || item.publishDate || '');
    urls.push({loc:ORIGIN+'/'+ROUTES[item.type]+'/'+encodeURIComponent(item.slug),lastmod:!Number.isNaN(+date)&&date<=now?date.toISOString():null});
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+[...new Map(urls.map(u=>[u.loc,u])).values()].map(u=>'<url><loc>'+xml(u.loc)+'</loc>'+(u.lastmod?'<lastmod>'+xml(u.lastmod)+'</lastmod>':'')+'</url>').join('\n')+'\n</urlset>';
}
export function metadata(path, item, type, noindex=false) {
  const pair=PAGES[path] || ['Page not found | '+SITE,'The requested page is unavailable.'];
  const title=item ? (item.seoTitle||item.title) : pair[0];
  const image=item?.socialImage||item?.featuredImage||'/og-image.jpg';
  let imageUrl=ORIGIN+'/og-image.jpg';
  try {const u=new URL(image,ORIGIN); if(u.protocol==='https:') imageUrl=u.href;}catch{}
  return {title:item && !title.includes(SITE) ? title+' | '+SITE : title,description:item?.metaDescription||item?.excerpt||pair[1],canonical:ORIGIN+path,image:imageUrl,type:item?'article':'website',noindex, schema:item?{'@context':'https://schema.org','@type':type==='news'?'NewsArticle':type==='blog'?'BlogPosting':'Article',headline:item.title,description:item.metaDescription||item.excerpt,url:ORIGIN+path,image:[imageUrl],datePublished:item.publishDate||undefined,author:{'@type':item.author&&!/layali|salon|editorial|team/i.test(item.author)?'Person':'Organization',name:item.author||SITE},publisher:{'@type':'Organization',name:SITE},articleSection:item.category||undefined}:null};
}
export function applyMeta(html,m) {
  const a=escapeAttribute;
  // Replace the homepage-specific head rather than adding duplicate tags.
  html=html.replace(/<title>[^<]*<\/title>/,()=>'<title>'+a(m.title)+'</title>')
    .replace(/<meta\s+(?:name="(?:description|robots|keywords|keywords:ar|twitter:[^"]+)"|property="og:[^"]+")[^>]*>\s*/gi,'')
    .replace(/<link\s+rel="canonical"[^>]*>\s*/gi,'')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/g,'');
  const tags={'name:description':m.description,'name:robots':m.noindex?'noindex, follow':'index, follow','property:og:title':m.title,'property:og:description':m.description,'property:og:url':m.canonical,'property:og:type':m.type,'property:og:image':m.image,'property:og:site_name':SITE,'property:og:locale':'en_AE','name:twitter:card':'summary_large_image','name:twitter:title':m.title,'name:twitter:description':m.description,'name:twitter:image':m.image};
  const head=Object.entries(tags).map(([key,value])=>{const [attr,...rest]=key.split(':');return '<meta '+attr+'="'+rest.join(':')+'" content="'+a(value)+'" />';}).join('\n')+'\n<link rel="canonical" href="'+a(m.canonical)+'" />'+(m.schema?'<script type="application/ld+json">'+safeJson(m.schema)+'</script>':'');
  return html.replace('</head>',()=>head+'\n</head>');
}
export function createSeoSitemapHandler({getUrls=findUrls,clock=()=>new Date()}={}) {
  return async (req,res)=>{
    if (!['GET','HEAD'].includes(req.method)) {res.setHeader('Allow','GET, HEAD');return res.status(405).send('Method not allowed');}
    try {const now=clock();const body=sitemap(await getUrls(now),now);res.setHeader('Content-Type','application/xml; charset=utf-8');res.setHeader('Cache-Control','public, max-age=0, s-maxage=300');return res.status(200).send(req.method==='HEAD'?'':body);}
    catch {res.setHeader('Cache-Control','no-store');return res.status(503).send('Sitemap temporarily unavailable');}
  };
}
// Vercel can preserve the original public pathname when rewriting to a
// catch-all function. Resolve that pathname before the normal API routing,
// without allowing a public query string to override direct API endpoints.
export function resolveSeoRewrite(req) {
  let url;
  try { url=new URL(req.url || '/', 'https://www.layalialzahra.com'); }
  catch { return null; }
  const path=url.pathname.replace(/\/+$/, '')||'/';
  if(path==='/sitemap.xml')return {handler:'sitemap'};
  if(path==='/admin'||(path!=='/'&&Object.hasOwn(PAGES,path)&&path!=='/privacy-policy')||/^\/(blog|news|beauty-tips)\/[^/]+$/.test(path)) {
    return {handler:'seo-page',route:path.slice(1),page:url.searchParams.get('page')||req.query?.page};
  }
  return null;
}
export function createSeoPageHandler({readTemplate=()=>readFile(resolve(process.cwd(),'dist/index.html'),'utf8'),getItem=findPublic,getListing=findListing,clock=()=>new Date()}={}) {
  return async (req,res)=>{
    if (!['GET','HEAD'].includes(req.method)) {res.setHeader('Allow','GET, HEAD');return res.status(405).send('Method not allowed');}
    const path='/'+String(req.query?.route||'').replace(/^\/+|\/+$/g,'');
    let item=null,type=null,listing=null,status=200;
    const match=path.match(/^\/(blog|news|beauty-tips)\/([^/]+)$/);
    try {
      if(match){type=TYPES[match[1]];item=await getItem(type,decodeURIComponent(match[2]),clock());if(!item)status=404;}
      else if(!PAGES[path] && path!=='/admin')status=404;
      let meta=metadata(path,item,type,status!==200||path==='/admin');
      if(path==='/admin')meta.title='Admin | '+SITE;
      const rawPage=Number(req.query?.page||1);
      const page=Number.isSafeInteger(rawPage)&&rawPage>0&&rawPage<=10000?rawPage:1;
      if(TYPES[path.slice(1)]&&!match){listing=await getListing(TYPES[path.slice(1)],page,clock());if(page>1 && page>listing.pages){status=404;meta.noindex=true;}}
      if(!item && ['/blog','/news','/beauty-tips'].includes(path) && Number.isInteger(page) && page>1) {meta.canonical+='?page='+page;meta.title+=' — Page '+page;}
      let html=applyMeta(await readTemplate(),meta);
      if(!html.includes(ROOT))throw new Error('Invalid template');
      if(item || listing || ['/services','/packages','/offers','/contact','/terms-and-conditions'].includes(path)) {
        try {
          const server=await import(pathToFileURL(resolve(process.cwd(),'server-dist/entry-server.js')).href);
          const markup=server.render(path,undefined,item||undefined,listing||undefined);
          const data=item?' data-initial-content="'+escapeAttribute(JSON.stringify(item))+'"':listing?' data-initial-list="'+escapeAttribute(JSON.stringify(listing))+'"':'';
          const root='<div id="root" data-ssr="true"'+data+'>'+markup+'</div>';
          html=html.replace(ROOT,()=>root);
        }catch(error) { console.error('Article SSR unavailable',error?.name||'Error'); }
      }
      res.setHeader('Content-Type','text/html; charset=utf-8');
      res.setHeader('Cache-Control','no-store');
      if(status===404||path==='/admin')res.setHeader('X-Robots-Tag','noindex');
      return res.status(status).send(req.method==='HEAD'?'':html);
    }catch {res.setHeader('Cache-Control','no-store');return res.status(503).send('Page temporarily unavailable');}
  };
}
