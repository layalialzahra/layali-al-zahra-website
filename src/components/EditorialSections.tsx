import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X, ArrowUpRight, Search, ArrowLeft } from 'lucide-react';
import { legacyFaqs } from '../data/legacy-faqs.js';
import { legacyServicesData } from '../data/legacy-services.js';
import { legacyPackagesData } from '../data/legacy-packages.js';
import { legacyOffersData } from '../data/legacy-offers.js';
import { loadPublicServices, loadPublicPackages, loadPublicOffers, loadPublicFaqs } from '../data/managed-content-public';
import ContentDetailPage from './ContentDetailPage';
export const BOOK = 'https://store.zylu.co/business/layali-al-zahra-beauty-salon-llc/services';
export const PRICE = 'https://drive.google.com/file/d/1nakcllVMlJWBZr5ZLhyQuw2W2Ua93ZF0/view?usp=sharing';
const book = (value?: string) => value && /^https:\/\//i.test(value) ? value : BOOK;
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
  return 'Little luxuries';
}
export function CatalogDialog({ mode, items, selected, onClose, returnFocus }: { mode:'services'|'packages'|'offers';items:any[];selected?:any;onClose:()=>void;returnFocus?:HTMLElement|null }) {
  const [item,setItem]=useState<any>(selected||null),[query,setQuery]=useState(''),[group,setGroup]=useState('All');
  const svc=mode==='services';
  const title=mode==='services'?'Service menu':mode==='packages'?'Packages':'Current offers';
  const grouping=(row:any)=>svc?categoryFor(row.title):mode==='packages'?(row.category||'Other'):'All';
  const categories=['All',...Array.from(new Set(items.map(grouping))).filter(c=>c!=='All')];
  const matches=items.filter(row=>(group==='All'||group===grouping(row))&&[row.title,row.description,...(row.subservices||[]).map((s:any)=>s.name)].join(' ').toLowerCase().includes(query.toLowerCase().trim()));
  return <EditorialDialog title={title} onClose={onClose} returnFocus={returnFocus} scrollKey={item ? String(item.id || item.title) : "list"} wide>
    {item?<><button className="lz-text-action" onClick={()=>setItem(null)}><ArrowLeft size={15}/> All {mode}</button><div className="lz-catalog-detail">{item.image&&<img src={item.image} alt={item.title}/>}<div><h3>{item.title}</h3>{item.description&&<p>{item.description}</p>}<strong className="lz-price">{item.price||item.badge}</strong>{item.validUntil&&<p className="lz-conditions">Valid: {item.validUntil}. Confirm availability and conditions before booking.</p>}
    {svc&&<div className="lz-treatment-list">{(item.subservices||[]).map((s:any,i:number)=><div key={s.id||i}><div><strong>{s.name}</strong>{s.description&&<p>{s.description}</p>}</div><span>{s.price}</span>{s.bookingUrl&&<a href={book(s.bookingUrl)} target="_blank" rel="noreferrer" aria-label={'Book '+s.name}>Book <ArrowUpRight size={12}/></a>}</div>)}</div>}
    <a className="lz-primary-action" href={book(item.bookingUrl)} target="_blank" rel="noreferrer">Book {svc?'a visit':mode==='packages'?'this package':'this offer'} <ArrowUpRight size={15}/></a></div></div></>:<>
    <div className="lz-catalog-controls"><label className="lz-search"><Search size={17}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={'Search '+mode} aria-label={'Search '+mode}/></label>{svc&&<a className="lz-text-action" href={PRICE} target="_blank" rel="noreferrer">View price list <ArrowUpRight size={14}/></a>}</div>
    <div className="lz-pills" aria-label="Filter categories">{categories.map(c=><button key={c} aria-pressed={group===c} onClick={()=>setGroup(c)}>{c}</button>)}</div>
    <div className="lz-catalog-grid">{matches.map(row=><button className="lz-catalog-card" key={row.id} onClick={()=>setItem(row)}>{row.image&&<img src={row.image} alt="" loading="lazy"/>}<div><strong>{row.title}</strong><small>{svc?((row.subservices?.length||0)+' treatments'):row.price||row.badge||row.validUntil}</small></div><ArrowUpRight size={17}/></button>)}</div>
    {!matches.length&&<p role="status">No {mode} match your search.</p>}</>}
  </EditorialDialog>;
}
type Type = 'blog'|'news'|'tip';
type Article = { _id:string; slug:string; title:string; excerpt?:string; featuredImage?:string; altText?:string; publishDate?:string; category?:string };
const labels:Record<Type,string>={blog:'Beauty blogs',news:'Beauty news',tip:'Beauty tips'};
const route=(type:Type)=>type==='tip'?'beauty-tips':type;
export function JournalSection() {
 const [type,setType]=useState<Type>('blog');
 const [items,setItems]=useState<Article[]>([]);
 const [page,setPage]=useState(1),[pages,setPages]=useState(1),[loading,setLoading]=useState(true),[error,setError]=useState(false);
 const [retry,setRetry]=useState(0),[expanded,setExpanded]=useState(false),[article,setArticle]=useState<{type:Type;item:Article;trigger:HTMLElement}|null>(null);
 const journalTrigger=useRef<HTMLElement|null>(null);
 useEffect(()=>{let active=true;setLoading(true);setError(false);fetch('/api/content?type='+type+'&page='+page+'&limit=12',{cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok||!d.success||!Array.isArray(d.items))throw Error();return d}).then(d=>{if(active){setItems(d.items);setPages(d.pages||1)}}).catch(()=>{if(active){setError(true);setItems([])}}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[type,page,retry]);
 const change=(t:Type)=>{if(t===type&&page===1)return;setLoading(true);setError(false);setType(t);setPage(1);setItems([]);setPages(1);};
 const nav=<div className="lz-pills" aria-label="Article types">{(Object.keys(labels) as Type[]).map(t=><button key={t} aria-pressed={t===type} onClick={()=>change(t)}>{labels[t]}</button>)}</div>;
 const cards=(rows:Article[])=><div className="lz-journal-grid">{rows.map(item=><article key={item._id||item.slug}><a href={'/'+route(type)+'/'+encodeURIComponent(item.slug)} onClick={e=>{if(e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();setArticle({type,item,trigger:e.currentTarget});}}}>{item.featuredImage&&<img src={item.featuredImage} alt={item.altText||item.title} loading="lazy"/>}<div>{item.publishDate&&<time dateTime={item.publishDate}>{new Date(item.publishDate).toLocaleDateString('en-GB',{timeZone:'Asia/Dubai'})}</time>}<h3>{item.title}</h3>{item.excerpt&&<p>{item.excerpt}</p>}<span>Read more <ArrowUpRight size={15}/></span></div></a></article>)}</div>;
 const state=loading?<p role="status">Loading articles…</p>:error?<p role="alert">Articles are temporarily unavailable. <button className="lz-text-action" onClick={()=>setRetry(n=>n+1)}>Try again</button></p>:!items.length?<p>No articles are published in this category yet.</p>:null;
 return <section id="journal" className="lz-journal"><div className="lz-section-head"><div><p className="lz-eyebrow">THE JOURNAL</p><h2>Beauty, in good company.</h2></div><button className="lz-outline" onClick={e=>{journalTrigger.current=e.currentTarget;setExpanded(true)}}>Browse the journal <ArrowUpRight size={16}/></button></div>{nav}{state||cards(items.slice(0,3))}<div className="lz-journal-links">{(Object.keys(labels) as Type[]).map(t=><a key={t} href={'/'+route(t)} onClick={e=>{if(e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();journalTrigger.current=e.currentTarget;change(t);setExpanded(true)}}}>{labels[t]}</a>)}</div>
 {expanded&&<EditorialDialog title="The beauty journal" onClose={()=>{setExpanded(false);if(page!==1){setLoading(true);setPage(1)}}} returnFocus={journalTrigger.current} scrollKey={type + ":" + page} wide>{nav}{state||cards(items)}{!loading&&!error&&pages>1&&<div className="lz-page-controls"><button disabled={page<=1} onClick={()=>{setLoading(true);setPage(n=>n-1)}}>Previous</button><span>Page {page} of {pages}</span><button disabled={page>=pages} onClick={()=>{setLoading(true);setPage(n=>n+1)}}>Next</button></div>}</EditorialDialog>}
 {article&&<EditorialDialog title={labels[article.type]} onClose={()=>setArticle(null)} returnFocus={article.trigger} wide><ContentDetailPage key={article.item.slug} type={article.type} slug={article.item.slug} embedded onRelatedService={()=>{setArticle(null);setExpanded(false);requestAnimationFrame(()=>document.getElementById("services")?.scrollIntoView({behavior:"smooth"}))}}/><a className="lz-text-action" href={'/'+route(article.type)+'/'+encodeURIComponent(article.item.slug)} >Open shareable article page <ArrowUpRight size={15}/></a></EditorialDialog>}
 </section>;
}
export function FaqSection(){
 const [faqs,setFaqs]=useState<any[]>(Object.values(legacyFaqs).flat());
 useEffect(()=>{let active=true;Promise.all((Object.keys(legacyFaqs) as (keyof typeof legacyFaqs)[]).map(k=>loadPublicFaqs(k))).then(items=>{if(active)setFaqs(items.flat())});return()=>{active=false}},[]);
 const unique=useMemo(()=>Array.from(new Map(faqs.map(f=>[f.q,f])).values()),[faqs]);
 return <section className="lz-faq" id="faq"><h2>Good to know.</h2>{unique.map(f=><details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</section>;
}

export function EditorialCatalogPage({mode}:{mode:'services'|'packages'|'offers'}) {
 const defaults={services:legacyServicesData,packages:legacyPackagesData,offers:legacyOffersData};
 const loaders={services:loadPublicServices,packages:loadPublicPackages,offers:loadPublicOffers};
 const [items,setItems]=useState<any[]>(defaults[mode]),[faqs,setFaqs]=useState<any[]>(legacyFaqs[mode]),[selected,setSelected]=useState<any>(null),[open,setOpen]=useState(false);
 useEffect(()=>{let active=true;setItems(defaults[mode]);setFaqs(legacyFaqs[mode]);Promise.all([loaders[mode](),loadPublicFaqs(mode)]).then(([data,questions])=>{if(active){setItems(data);setFaqs(questions)}});return()=>{active=false}},[mode]);
 const directTrigger=useRef<HTMLElement|null>(null);
 const titles={services:'Beauty services',packages:'Beauty packages',offers:'Special offers'};
 return <section className="lz-direct-catalog"><div className="lz-direct-catalog-heading"><a className="lz-text-action" href={'/#'+mode}>← Back to the lounge</a><h1>{titles[mode]}</h1><p>Layali Al Zahra Beauty Lounge · Al Barsha, Dubai</p><div className="lz-direct-actions"><button className="lz-primary-action" onClick={e=>{directTrigger.current=e.currentTarget;setSelected(null);setOpen(true)}}>Explore {mode}</button>{mode==='services'&&<a className="lz-text-action" href={PRICE} target="_blank" rel="noreferrer">View price list</a>}<a className="lz-text-action" href={BOOK} target="_blank" rel="noreferrer">Book a visit</a></div></div><div className="lz-catalog-grid">{items.map(item=><button key={item.id} className="lz-catalog-card" onClick={e=>{directTrigger.current=e.currentTarget;setSelected(item);setOpen(true)}}>{item.image&&<img src={item.image} alt="" loading="lazy"/>}<div><strong>{item.title}</strong><small>{item.price||item.badge||item.description}</small></div><ArrowUpRight size={17}/></button>)}</div>{!items.length&&<p>No {mode} are currently available. Please contact the lounge.</p>}<section className="lz-direct-faq"><h2>Good to know.</h2>{faqs.map(f=><details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</section>{open&&<CatalogDialog mode={mode} items={items} selected={selected} returnFocus={directTrigger.current} onClose={()=>setOpen(false)}/>}</section>
}
