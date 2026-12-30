import React from 'react';
import logo from '../assets/logo-transparent-light.png';
export default function Header({currentPage,onNavigate}:{currentPage:string;onNavigate:(page:string)=>void}) {
 return <header className="lz-direct-header"><a href="/" aria-label="Layali Al Zahra home"><img src={logo} alt="Layali Al Zahra Beauty Lounge"/></a><nav aria-label="Main navigation">{[['Services','services'],['Packages','packages'],['Offers','offers'],['Journal','journal'],['Find us','contact']].map(([label,id])=><a key={id} href={'/#'+id}>{label}</a>)}</nav><a className="lz-primary-action" href="https://store.zylu.co/business/layali-al-zahra-beauty-salon-llc/services" target="_blank" rel="noreferrer">Book a visit</a></header>;
}
