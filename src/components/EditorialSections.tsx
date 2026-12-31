import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X, Search } from 'lucide-react';
import { legacyFaqs } from '../data/legacy-faqs.js';
import { legacyServicesData } from '../data/legacy-services.js';
import { legacyPackagesData } from '../data/legacy-packages.js';
import { legacyOffersData } from '../data/legacy-offers.js';
import { loadPublicServices, loadPublicPackages, loadPublicOffers, loadPublicFaqs } from '../data/managed-content-public';
import ContentDetailPage from './ContentDetailPage';
import { displayCopy, packageCopy } from '../data/display-copy';
export const BOOK = 'https://store.zylu.co/business/layali-al-zahra-beauty-salon-llc/services';
export const PRICE = 'https://drive.google.com/file/d/1nakcllVMlJWBZr5ZLhyQuw2W2Ua93ZF0/view?usp=sharing';
export const book = (value?: string) => {
 try {const url=new URL(value||BOOK);return url.protocol==='https:'&&url.hostname==='store.zylu.co'&&!url.username&&!url.password&&!url.port&&url.pathname.startsWith('/business/layali-al-zahra-beauty-salon-llc/')?url.href:BOOK;}catch{return BOOK;}
};
export function EditorialDialog({ title, children, onClose, wide = false, returnFocus, scrollKey }: { title:string; children:React.ReactNode; onClose:()=>void; wide?:boolean; returnFocus?:HTMLElement|null; scrollKey?:string }) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => { if (body.current) body.current.scrollTop = 0; }, [scrollKey]);
  const trigger = useRef<HTMLElement|null>(typeof document!=='undefined'?document.activeElement as HTMLElement:null);
  return <Dialog.Root open onOpenChange={open=>{if(!open)onClose()}}>
    <Dialog.Portal><Dialog.Overlay className="lz-dialog-overlay"/><Dialog.Content className={'lz-dialog'+(wide?' lz-dialog-wide':'')} aria-describedby={undefined} onCloseAutoFocus={e=>{e.preventDefault();const target=returnFocus||trigger.current;if(target?.isConnected)target.focus()}}>
      <div className="lz-dialog-header"><Dialog.Title>{title}</Dialog.Title><Dialog.Close className="lz-dialog-close" aria-label="Close dialog"><X size={22}/></Dialog.Close></div>
      <div className="lz-dialog-body" ref={body}>{children}</div>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}
export function categoryFor(title:string) {
  const v=title.toLowerCase();
  if(/lash|brow|threading/.test(v))return 'Lashes & brows';
  if(/hair removal|wax|bleach/.test(v))return 'Skin & body';
  if(/nail|manicure|pedicure|polish|acrylic|gel|hand.*foot/.test(v))return 'Nails';
  if(/facial|skin|cleanse|peel|aesthetic/.test(v))return 'Skin & body';
  if(/massage|body|scrub|spa/.test(v))return 'Wellbeing';
  if(/make.?up|bridal|henna/.test(v))return 'Occasion';
  if(/hair|colour|color|blow.?dry|styling|cut|keratin|treatment|extension/.test(v))return 'Hair';
  return 'Other services';
}
export function CatalogDialog({ mode, items, selected, onClose, returnFocus }: { mode:'services'|'packages'|'offers';items:any[];selected?:any;onClose:()=>void;returnFocus?:HTMLElement|null }) {
  const [item,setItem]=useState<any>(selected||null),[query,setQuery]=useState(''),[group,setGroup]=useState('All');
  const svc=mode==='services';
  const title=mode==='services'?'Service menu':mode==='packages'?'Packages':'Current offers';
  const grouping=(row:any)=>svc?categoryFor(row.title):mode==='packages'?(row.category||'Other'):'All';
  const categories=['All',...Array.from(new Set(items.map(grouping))).filter(c=>c!=='All')];
  const matches=items.filter(row=>(group==='All'||group===grouping(row))&&[row.title,row.description,...(row.subservices||[]).map((s:any)=>s.name)].join(' ').toLowerCase().includes(query.toLowerCase().trim()));
  return <EditorialDialog title={title} onClose={onClose} returnFocus={returnFocus} scrollKey={item ? String(item.id || item.title) : "list"} wide>
    {item?<><button className="lz-text-action" onClick={()=>setItem(null)}>All {mode}</button><div className="lz-catalog-detail">{item.image&&<img src={item.image} alt={item.title}/>}<div><h3>{displayCopy(item.title)}</h3>{item.description&&<p>{mode==="packages"?packageCopy(item.description):displayCopy(item.description)}</p>}<strong className="lz-price">{item.price||item.badge}</strong>{item.validUntil&&<p className="lz-conditions">Valid: {displayCopy(item.validUntil)}. Confirm availability and conditions before booking.</p>}
    {svc&&<div className="lz-treatment-list">{(item.subservices||[]).map((s:any,i:number)=><div key={s.id||i}><div><strong>{displayCopy(s.name)}</strong>{s.description&&<p>{displayCopy(s.description)}</p>}</div><span>{s.price}</span>{s.bookingUrl&&<a href={book(s.bookingUrl)} target="_blank" rel="noreferrer" aria-label={'Book '+s.name}>Book</a>}</div>)}</div>}
    <a className="lz-primary-action" href={book(item.bookingUrl)} target="_blank" rel="noreferrer">Book {svc?'a visit':mode==='packages'?'this package':'this offer'}</a></div></div></>:<>
    <div className="lz-catalog-controls"><label className="lz-search"><Search size={17}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={'Search '+mode} aria-label={'Search '+mode}/></label>{svc&&<a className="lz-text-action" href={PRICE} target="_blank" rel="noreferrer">View price list</a>}</div>
    <div className="lz-pills" aria-label="Filter categories">{categories.map(c=><button key={c} aria-pressed={group===c} onClick={()=>setGroup(c)}>{c}</button>)}</div>
    <div className="lz-catalog-grid">{matches.map(row=><button className="lz-catalog-card" key={row.id} onClick={()=>setItem(row)}>{row.image&&<img src={row.image} alt="" loading="lazy"/>}<div><strong>{displayCopy(row.title)}</strong><small>{svc?((row.subservices?.length||0)+' treatments'):row.price||row.badge||row.validUntil}</small></div></button>)}</div>
    {!matches.length&&<p role="status">No {mode} match your search.</p>}</>}
  </EditorialDialog>;
}
type Type = 'blog'|'news'|'tip';
type Article = { _id:string; slug:string; title:string; excerpt?:string; featuredImage?:string; altText?:string; publishDate?:string; category?:string };
const labels:Record<Type,string>={blog:'Beauty blogs',news:'Beauty news',tip:'Beauty tips'};
const route=(type:Type)=>type==='tip'?'beauty-tips':type;
export function JournalSection() {
 const [type,setType]=useState<Type>('blog');
 const [page,setPage]=useState(1),[expanded,setExpanded]=useState(false),[article,setArticle]=useState<{type:Type;item:Article;trigger:HTMLElement}|null>(null);
 type Result={items:Article[];pages:number;error?:boolean};
 const [cache,setCache]=useState<Record<string,Result>>({});
 const requests=useRef(new Set<string>());
 const preloadedImages=useRef(new Map<string,HTMLImageElement>());
 const journalTrigger=useRef<HTMLElement|null>(null);
 const mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 const load=(t:Type,n:number)=>{
   const key=t+':'+n;
   if(requests.current.has(key))return;
   requests.current.add(key);
   fetch('/api/content?type='+t+'&page='+n+'&limit=12&summary=1').then(async r=>{
     const d=await r.json();if(!r.ok||!d.success||!Array.isArray(d.items))throw Error();
     return {items:d.items as Article[],pages:d.pages||1};
   }).then(result=>{
     if(!mounted.current)return;
     setCache(prev=>({...prev,[key]:result}));
     if(n===1&&typeof Image!=='undefined')result.items.slice(0,3).forEach(item=>{if(item.featuredImage&&!preloadedImages.current.has(item.featuredImage)){const image=new Image();image.decoding='async';image.src=item.featuredImage;preloadedImages.current.set(item.featuredImage,image);}});
   }).catch(()=>{if(mounted.current)setCache(prev=>({...prev,[key]:{items:[],pages:1,error:true}}));})
   .finally(()=>requests.current.delete(key));
 };
 useEffect(()=>{(['blog','news','tip'] as Type[]).forEach(t=>load(t,1))},[]);
 useEffect(()=>{if(page!==1&&!cache[type+':'+page])load(type,page)},[type,page]);
 const result=cache[type+':'+page],previewResult=cache[type+':1'];
 const change=(t:Type)=>{setType(t);setPage(1)};
 const nav=<div className="lz-pills" aria-label="Article types">{(Object.keys(labels) as Type[]).map(t=><button key={t} aria-pressed={t===type} onClick={()=>change(t)}>{labels[t]}</button>)}</div>;
 const cards=(rows:Article[],preview=false)=><div className="lz-journal-grid">{rows.map(item=><article key={item._id||item.slug}><a href={'/'+route(type)+'/'+encodeURIComponent(item.slug)} onClick={e=>{if(e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();setArticle({type,item,trigger:e.currentTarget});}}}>{item.featuredImage&&<img src={item.featuredImage} alt={item.altText||item.title} loading={preview?"eager":"lazy"} decoding="async"/>}<div>{item.publishDate&&<time dateTime={item.publishDate}>{new Date(item.publishDate).toLocaleDateString('en-GB',{timeZone:'Asia/Dubai'})}</time>}<h3>{displayCopy(item.title)}</h3>{item.excerpt&&<p>{displayCopy(item.excerpt)}</p>}<span>Read more</span></div></a></article>)}</div>;
 const state=(data:Result|undefined,n:number)=>!data?<p className="lz-journal-status" role="status">Loading articles…</p>:data.error?<p role="alert">Articles are temporarily unavailable. <button className="lz-text-action" onClick={()=>{setCache(prev=>{const next={...prev};delete next[type+':'+n];return next});load(type,n)}}>Try again</button></p>:!data.items.length?<p>No articles are published in this category yet.</p>:null;
 return <section id="journal" className="lz-journal"><div className="lz-section-head"><h2>Beauty journal</h2><button className="lz-outline" onClick={e=>{journalTrigger.current=e.currentTarget;setExpanded(true)}}>Browse the journal</button></div>{nav}{state(previewResult,1)||cards(previewResult!.items.slice(0,3),true)}
 {expanded&&<EditorialDialog title="Beauty journal" onClose={()=>{setExpanded(false);setPage(1)}} returnFocus={journalTrigger.current} scrollKey={type + ":" + page} wide>{nav}{state(result,page)||cards(result!.items)}{result&&!result.error&&result.pages>1&&<div className="lz-page-controls"><button disabled={page<=1} onClick={()=>setPage(n=>n-1)}>Previous</button><span>Page {page} of {result.pages}</span><button disabled={page>=result.pages} onClick={()=>setPage(n=>n+1)}>Next</button></div>}</EditorialDialog>}
 {article&&<EditorialDialog title={labels[article.type]} onClose={()=>setArticle(null)} returnFocus={article.trigger} wide><ContentDetailPage key={article.item.slug} type={article.type} slug={article.item.slug} embedded onRelatedService={()=>{setArticle(null);setExpanded(false);requestAnimationFrame(()=>document.getElementById("services")?.scrollIntoView({behavior:"smooth"}))}}/><a className="lz-text-action" href={'/'+route(article.type)+'/'+encodeURIComponent(article.item.slug)} >Open article page</a></EditorialDialog>}
 </section>;
}
export function FaqSection(){
 const [faqs,setFaqs]=useState<any[]>(Object.values(legacyFaqs).flat());
 useEffect(()=>{let active=true;Promise.all((Object.keys(legacyFaqs) as (keyof typeof legacyFaqs)[]).map(k=>loadPublicFaqs(k))).then(items=>{if(active)setFaqs(items.flat())});return()=>{active=false}},[]);
 const unique=useMemo(()=>Array.from(new Map(faqs.map(f=>[f.q,f])).values()),[faqs]);
 const [open,setOpen]=useState(false),[query,setQuery]=useState('');
 const trigger=useRef<HTMLElement|null>(null);
 const matches=unique.filter(f=>[f.q,f.a].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 const rows=(items:any[])=>items.map(f=><details key={f.q}><summary>{displayCopy(f.q)}</summary><p>{displayCopy(f.a)}</p></details>);
 return <section className="lz-faq" id="faq"><div className="lz-section-head"><h2>Frequently asked questions</h2><button className="lz-outline" onClick={e=>{trigger.current=e.currentTarget;setQuery('');setOpen(true)}}>All questions</button></div>{rows(unique.slice(0,4))}
 {open&&<EditorialDialog title="Frequently asked questions" onClose={()=>setOpen(false)} returnFocus={trigger.current} wide><label className="lz-search"><Search size={17}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search questions" aria-label="Search questions"/></label><div className="lz-faq-dialog">{rows(matches)}{!matches.length&&<p role="status">No matching questions.</p>}</div></EditorialDialog>}</section>;

}

export function EditorialCatalogPage({mode}:{mode:'services'|'packages'|'offers'}) {
 const defaults={services:legacyServicesData,packages:legacyPackagesData,offers:legacyOffersData};
 const loaders={services:loadPublicServices,packages:loadPublicPackages,offers:loadPublicOffers};
 const [items,setItems]=useState<any[]>(defaults[mode]),[faqs,setFaqs]=useState<any[]>(legacyFaqs[mode]),[selected,setSelected]=useState<any>(null),[open,setOpen]=useState(false);
 useEffect(()=>{let active=true;setItems(defaults[mode]);setFaqs(legacyFaqs[mode]);Promise.all([loaders[mode](),loadPublicFaqs(mode)]).then(([data,questions])=>{if(active){setItems(data);setFaqs(questions)}});return()=>{active=false}},[mode]);
 const directTrigger=useRef<HTMLElement|null>(null);
 const titles={services:'Beauty services',packages:'Beauty packages',offers:'Special offers'};
 return <section className="lz-direct-catalog"><div className="lz-direct-catalog-heading"><a className="lz-text-action" href={'/#'+mode}>Back to home</a><h1>{titles[mode]}</h1><p>Layali Al Zahra Beauty Lounge · Al Barsha, Dubai</p><div className="lz-direct-actions"><button className="lz-primary-action" onClick={e=>{directTrigger.current=e.currentTarget;setSelected(null);setOpen(true)}}>Explore {mode}</button>{mode==='services'&&<a className="lz-text-action" href={PRICE} target="_blank" rel="noreferrer">View price list</a>}<a className="lz-text-action" href={BOOK} target="_blank" rel="noreferrer">Book a visit</a></div></div><div className="lz-catalog-grid">{items.map(item=><button key={item.id} className="lz-catalog-card" onClick={e=>{directTrigger.current=e.currentTarget;setSelected(item);setOpen(true)}}>{item.image&&<img src={item.image} alt="" loading="lazy"/>}<div><strong>{displayCopy(item.title)}</strong><small>{displayCopy(item.price||item.badge||item.description)}</small></div></button>)}</div>{!items.length&&<p>No {mode} are currently available. Please contact the lounge.</p>}<section className="lz-direct-faq"><h2>Frequently asked questions</h2>{faqs.map(f=><details key={f.q}><summary>{displayCopy(f.q)}</summary><p>{displayCopy(f.a)}</p></details>)}</section>{open&&<CatalogDialog mode={mode} items={items} selected={selected} returnFocus={directTrigger.current} onClose={()=>setOpen(false)}/>}</section>
}
