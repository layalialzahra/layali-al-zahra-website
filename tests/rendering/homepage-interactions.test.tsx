// @vitest-environment jsdom
import React from 'react';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import HomePage, { wrapIndex } from '../../src/components/HomePage';

beforeEach(() => {
  const originalRect = HTMLElement.prototype.getBoundingClientRect;
  vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(this:HTMLElement){
    if(this.matches('.lz-services__stage,.lz-packages__stage')) return new DOMRect(0,0,390,350);
    return originalRect.call(this);
  });
  vi.stubGlobal('IntersectionObserver', class { observe(){} unobserve(){} disconnect(){} });
  vi.stubGlobal('ResizeObserver', class { observe(){} unobserve(){} disconnect(){} });
  vi.stubGlobal('fetch', vi.fn(async () => ({ok:true, json:async()=>({success:true,enabled:false,items:[],pages:1})})));
});
const mount = () => render(<HomePage onNavigate={()=>{}} reviews={[]} disableInitialAnimations/>);
const centered = (selector:string) => document.querySelector(selector+' [aria-current="true"]')?.getAttribute('aria-label');
describe('original redesign carousel regression checks', () => {
  it('wraps safely for empty and shrinking CMS lists',()=>{
    expect(wrapIndex(-1,3)).toBe(2);
    expect(wrapIndex(-19,4)).toBe(1);
    expect(wrapIndex(10,3)).toBe(1);
    expect(wrapIndex(3,0)).toBe(0);
  });
  it('retains both original carousels and cycles the service cards in both directions',async()=>{
    mount();
    const start = centered('.lz-services__stage');
    expect(start).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Next service category'}));
    expect(centered('.lz-services__stage')).not.toBe(start);
    fireEvent.click(screen.getByRole('button',{name:'Previous service category'}));
    expect(centered('.lz-services__stage')).toBe(start);
    fireEvent.click(document.querySelector('.lz-services__stage [aria-current="true"]')!);
    expect(await screen.findByRole('dialog',{name:'Service menu'})).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Close dialog'}));
    await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
  it('ignores an immediate pointer click while a carousel card is transitioning',async()=>{
    mount();
    fireEvent.click(screen.getByRole('button',{name:'Next service category'}));
    const stage = document.querySelector('.lz-services__stage')!;
    expect(stage).toHaveAttribute('data-moving','true');
    fireEvent.click(stage.querySelector('[aria-current="true"]')!,{detail:1});
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(()=>expect(stage).toHaveAttribute('data-moving','false'),{timeout:1500});
    fireEvent.click(stage.querySelector('[aria-current="true"]')!,{detail:1});
    expect(await screen.findByRole('dialog',{name:'Service menu'})).toBeInTheDocument();
  });
  it('swipes the package carousel without triggering the detail popup',()=>{
    mount();
    const stage = screen.getByRole('group',{name:'Salon packages'});
    const start = centered('.lz-packages__stage');
    fireEvent.touchStart(stage,{touches:[{clientX:200,clientY:80}]});
    fireEvent.touchEnd(stage,{changedTouches:[{clientX:80,clientY:85}]});
    expect(centered('.lz-packages__stage')).not.toBe(start);
    fireEvent.click(stage.querySelector('[aria-current="true"]')!);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const next = centered('.lz-packages__stage');
    fireEvent.touchStart(stage,{touches:[{clientX:80,clientY:80}]});
    fireEvent.touchEnd(stage,{changedTouches:[{clientX:85,clientY:200}]});
    expect(centered('.lz-packages__stage')).toBe(next);
  });
  it('offers an explicit pause/play toggle and preserves the preview-only contact safeguard', async()=>{
    mount();
    fireEvent.click(screen.getByRole('button',{name:'Pause carousels'}));
    expect(screen.getByRole('button',{name:'Play carousels'})).toHaveAttribute('aria-pressed','true');
    fireEvent.change(screen.getByLabelText('Your name'),{target:{value:'QA Test'}});
    fireEvent.change(screen.getByLabelText('Email address'),{target:{value:'qa@example.com'}});
    fireEvent.change(screen.getByLabelText('How can we help?'),{target:{value:'Preview regression test only'}});
    fireEvent.click(screen.getByRole('button',{name:'Send an enquiry'}));
    expect(await screen.findByText('Preview only: enquiry validated. No email sent.')).toBeInTheDocument();
    expect(vi.mocked(fetch).mock.calls.some(([url])=>url==='/api/enquiry')).toBe(false);
  });
});
it('opens reviews in a dialog and gives packages a readable detail area',async()=>{
 render(<HomePage onNavigate={()=>{}} reviews={[{title:'First reviewer',initials:'FR',description:'First review text',rating:5},{title:'Second reviewer',initials:'SR',description:'Second review text',rating:4}]} disableInitialAnimations/>);
 expect(document.querySelector('.lz-package-detail h3')?.textContent).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Read all reviews'}));
 const dialog=screen.getByRole('dialog',{name:'Client reviews'});
 expect(within(dialog).getByText('Second review text')).toBeInTheDocument();
 fireEvent.click(within(dialog).getByRole('button',{name:'Close dialog'}));
 await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
 fireEvent.click(screen.getByRole('button',{name:'All questions'}));
 const faq=screen.getByRole('dialog',{name:'Frequently asked questions'});
 fireEvent.change(within(faq).getByRole('searchbox'),{target:{value:'zz-no-matching-faq'}});
 expect(within(faq).getByText('No matching questions.')).toBeInTheDocument();
});

it('keeps one price on each package and no long dashes on its visible label',()=>{
 mount();
 const selected=document.querySelector('.lz-package-circle[aria-current=true]')!;
 expect(selected.querySelectorAll('.lz-package-price')).toHaveLength(1);
 expect(selected.textContent).not.toMatch(/[—–]/);
 expect(document.querySelector('.lz-package-detail')?.textContent).not.toMatch(/AED/);
});

it('settles on one hero scene and does not flicker when scrolling around the threshold',async()=>{
 const {nextHeroScene}=await import('../../src/components/HomePage');
 expect(nextHeroScene(false,.32)).toBe(false);
 expect(nextHeroScene(false,.36)).toBe(true);
 expect(nextHeroScene(true,.32)).toBe(true);
 expect(nextHeroScene(true,.26)).toBe(false);
});


it('maps hero portraits to published service selections without inventing prices',async()=>{
 const {heroServiceSelection}=await import('../../src/components/HomePage');
 const cuts={id:'hair-cuts',title:'Hair Cuts',subservices:[{name:'Hair cut',price:'AED 99'}]};
 const hair={id:'hair-treatments',title:'Hair Treatments',subservices:[{name:'Blow Dry',price:'AED 110'},{name:'Upstyle Simple',price:'AED 351'},{name:'Hair Spa',price:'AED 200'}]};
 const makeup={id:'makeup',title:'Makeup Services',subservices:[{name:'Bridal Makeup',price:'AED 600'},{name:'Day Makeup',price:'AED 250'}]};
 const items=[cuts,hair,makeup];
 expect(heroServiceSelection(items,'hair')).toBe(cuts);
 expect(heroServiceSelection(items,'style')?.subservices).toEqual(hair.subservices.slice(0,2));
 expect(heroServiceSelection(items,'bridal')?.subservices).toEqual([makeup.subservices[0],hair.subservices[1]]);
 expect(heroServiceSelection([],'bridal')).toBeUndefined();
});
