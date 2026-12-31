// @vitest-environment jsdom
import React from 'react';
import {render,screen,fireEvent,waitFor,within} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import {CatalogDialog,JournalSection,categoryFor,EditorialDialog} from '../../src/components/EditorialSections';
import {legacyServicesData} from '../../src/data/legacy-services';
import {legacyPackagesData} from '../../src/data/legacy-packages';
import {packageCopy,displayCopy} from '../../src/data/display-copy';
import {legacyOffersData} from '../../src/data/legacy-offers';
describe('single-page salon experience',()=>{
 it('keeps brow and lash threading together in the service filter',()=>{
  expect(categoryFor('Eyelash, Brow & Threading')).toBe('Lashes & brows');
  expect(categoryFor('Hair Removal')).toBe('Skin & body');
 });
 it('returns keyboard focus to the exact dialog trigger even if opening did not focus it',async()=>{
  function Harness(){const [trigger,setTrigger]=React.useState<HTMLElement|null>(null);return <><button onClick={e=>setTrigger(e.currentTarget)}>Launch menu</button>{trigger&&<EditorialDialog title="Menu" returnFocus={trigger} onClose={()=>setTrigger(null)}>Content</EditorialDialog>}</>}
  render(<Harness/>);
  const launch=screen.getByRole('button',{name:'Launch menu'});fireEvent.click(launch);
  fireEvent.keyDown(screen.getByRole('dialog'),{key:'Escape'});
  await waitFor(()=>expect(launch).toHaveFocus());
 });

 it('opens every legacy service in a searchable catalog, preserves price list and closes with Escape',()=>{
  const close=vi.fn();render(<CatalogDialog mode="services" items={legacyServicesData} onClose={close}/>);
  const dialog=screen.getByRole('dialog');expect(within(dialog).getByText('View price list')).toHaveAttribute('href',expect.stringContaining('drive.google.com'));
  expect(within(dialog).getAllByRole('button').filter(b=>b.classList.contains('lz-catalog-card'))).toHaveLength(legacyServicesData.length);
  fireEvent.change(within(dialog).getByRole('searchbox'),{target:{value:legacyServicesData[0].title}});
  fireEvent.click(within(dialog).getByRole('button',{name:new RegExp(legacyServicesData[0].title,'i')}));
  expect(within(dialog).getByText(legacyServicesData[0].subservices[0].name)).toBeInTheDocument();
  expect(within(dialog).getByText(legacyServicesData[0].subservices[0].price)).toBeInTheDocument();
  fireEvent.keyDown(dialog,{key:'Escape'});expect(close).toHaveBeenCalled();
 });
 it.each([['packages',legacyPackagesData],['offers',legacyOffersData]] as const)('displays all %s and opens selected details with booking', (mode,items)=>{
  render(<CatalogDialog mode={mode} items={items as any[]} onClose={()=>{}}/>);
  expect(screen.getAllByRole('button').filter(b=>b.classList.contains('lz-catalog-card'))).toHaveLength(items.length);
  fireEvent.click(screen.getAllByRole('button').find(b=>b.classList.contains('lz-catalog-card'))!);
  expect(screen.getByText(mode==='packages'?packageCopy(items[0].description):displayCopy(items[0].description))).toBeInTheDocument();
  expect(screen.getByRole('link',{name:/book this/i})).toHaveAttribute('href',expect.stringContaining('store.zylu.co'));
 });
 it('reads only public journal endpoints, opens article in dialog and retains shareable URL',async()=>{
  const article={_id:'sample',title:'Published article',slug:'sample',excerpt:'Test excerpt',body:'<p>Verified article body</p>'};
  const fetchMock=vi.fn(async(url:string)=>({ok:true,json:async()=>url.includes('slug=')?{success:true,item:article}:{success:true,items:[article],pages:2}}));
  vi.stubGlobal('fetch',fetchMock);
  render(<JournalSection/>);
  await waitFor(()=>expect(screen.getByRole('link',{name:/Published article/})).toHaveAttribute('href','/blog/sample'));
  fireEvent.click(screen.getByRole('link',{name:/Published article/}));
  const dialog=await screen.findByRole('dialog');await waitFor(()=>expect(within(dialog).getByText('Verified article body')).toBeInTheDocument());
  expect(within(dialog).getByRole('link',{name:/Open article page/})).toHaveAttribute('href','/blog/sample');
  expect(fetchMock.mock.calls.every(([url])=>url.startsWith('/api/content?'))).toBe(true);
 });
});
it('prefetches journal categories and changes tabs without another request',async()=>{
 const fetchMock=vi.fn(async(url:string)=>({ok:true,json:async()=>({success:true,items:[{_id:url,title:url.includes('type=news')?'News example':url.includes('type=tip')?'Tip example':'Blog example',slug:'sample'}],pages:1})}));
 vi.stubGlobal('fetch',fetchMock);render(<JournalSection/>);
 await screen.findByRole('link',{name:/Blog example/});
 await waitFor(()=>expect(fetchMock).toHaveBeenCalledTimes(3));
 fireEvent.click(screen.getByRole('button',{name:'Beauty news'}));expect(screen.getByRole('link',{name:/News example/})).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Beauty tips'}));expect(screen.getByRole('link',{name:/Tip example/})).toBeInTheDocument();
 expect(fetchMock).toHaveBeenCalledTimes(3);
});

it('removes both types of long dash and separates package label from treatment',async()=>{
 const {packageTitle}=await import('../../src/data/display-copy');
 expect(displayCopy('Midday Glow – Wash, Cut & Blow Dry')).toBe('Midday Glow: Wash, Cut & Blow Dry');
 expect(displayCopy('Care — advice, tips, and booking')).toBe('Care: advice, tips and booking');
 expect(packageTitle('Midday Glow – Wash, Cut & Blow Dry','Midday Glow')).toBe('Wash, Cut & Blow Dry');
});
it('booking links fall back to the salon for unrelated or deceptive destinations',async()=>{
 const {book,BOOK}=await import('../../src/components/EditorialSections');
 for(const value of ['https://example.com/','https://store.zylu.co.example.com/','https://store.zylu.co@evil.example/','javascript:alert(1)','https://store.zylu.co/business/other/services'])expect(book(value)).toBe(BOOK);
 expect(book(BOOK)).toBe(BOOK);
});
