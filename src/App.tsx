import React, { useState, useEffect, lazy, Suspense } from 'react';
import Header from './components/Header';
import Footer from './components/Footer';
import HomePage, { type HomePageReview } from './components/HomePage';
import './components/editorial-sections.css';
import { EditorialCatalogPage } from './components/EditorialSections';
import TipsPage from './components/TipsPage';
import ContentListingPage from './components/ContentListingPage';
import ContentDetailPage, { type Item as ContentItem } from './components/ContentDetailPage';
import ContactPage from './components/ContactPage';
import TermsPage from './components/TermsPage';
import PrivacyPage from './components/PrivacyPage';
const AdminPage = lazy(() => import('./components/AdminPage'));
import NotFoundPage from './components/NotFoundPage';
import CookieConsent from './components/CookieConsent';
import './content.css';

const pageTitles: Record<string, string> = {
  home: 'Layali Al Zahra Beauty Lounge | Luxury Ladies Salon in Dubai', services: 'Beauty Services in Al Barsha, Dubai | Layali Al Zahra', packages: 'Beauty Packages & Deals | Layali Al Zahra Dubai', offers: 'Special Offers & Promotions | Layali Al Zahra Beauty Lounge', tips: 'Beauty Tips & Hair Care Advice | Layali Al Zahra Dubai', blog: 'Beauty Journal | Layali Al Zahra Dubai', news: 'Salon News | Layali Al Zahra Beauty Lounge', contact: 'Contact Us & Book Appointment | Layali Al Zahra Dubai', terms: 'Terms & Conditions | Layali Al Zahra Beauty Lounge', privacy: 'Privacy Policy | Layali Al Zahra Beauty Lounge', admin: 'Admin | Layali Al Zahra Beauty Lounge',
};
const cleanPath = (path: string) => path.replace(/\/+$/, '') || '/';
const routeToPage = (pathname: string, hash = '') => { const path = cleanPath(pathname); if (path === '/admin') return 'admin'; if (path === '/beauty-tips') return 'tips'; if (path.startsWith('/beauty-tips/')) return `tip:${decodeURIComponent(path.slice('/beauty-tips/'.length))}`; if (path === '/blog') return 'blog'; if (path.startsWith('/blog/')) return `blog:${decodeURIComponent(path.slice('/blog/'.length))}`; if (path === '/news') return 'news'; if (path.startsWith('/news/')) return `news:${decodeURIComponent(path.slice('/news/'.length))}`; if (path === '/services') return 'services'; if (path === '/packages') return 'packages'; if (path === '/offers') return 'offers'; if (path === '/contact') return 'contact'; if (path === '/privacy-policy') return 'privacy'; if (path === '/terms-and-conditions') return 'terms'; if (path === '/' || path === '/home') return 'home'; return hash || '404'; };

interface AppProps {
  initialPathname?: string;
  initialReviews?: HomePageReview[];
  initialContent?: ContentItem;
  initialList?: {items:any[];page:number;pages:number;total:number};
  initialSSR?: boolean;
}

export default function App({ initialPathname, initialReviews, initialContent, initialList, initialSSR = false }: AppProps = {}) {
  const [currentPage, setCurrentPage] = useState(() => {
    const pathname = initialPathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
    const hash = typeof window !== 'undefined' ? window.location.hash.slice(1) : '';
    return routeToPage(pathname, hash);
  });
  useEffect(() => {
    const handleLocationChange = (event?: Event) => {
      if (window.location.hash === '#terms') { window.location.replace('/terms-and-conditions' + window.location.search); return; }
      if (window.location.hash === '#privacy') {
        window.location.replace('/privacy-policy' + window.location.search); return;
      }

      const page = routeToPage(window.location.pathname, window.location.hash.slice(1));
      setCurrentPage(page);
      const staticTitle = pageTitles[page] || pageTitles[page.split(':')[0]];
      if (staticTitle && !page.includes(':')) document.title = staticTitle;
      // Native anchor navigation already scrolls; do not restart it on hashchange.
      if (!event && page === 'home' && window.location.hash) {
        const id = window.location.hash.slice(1);
        requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'}));
      } else if (!event && !window.location.hash) window.scrollTo({ top: 0, behavior: 'instant' });
    };

    window.addEventListener('hashchange', handleLocationChange);
    window.addEventListener('popstate', handleLocationChange);
    handleLocationChange();
    return () => {
      window.removeEventListener('hashchange', handleLocationChange);
      window.removeEventListener('popstate', handleLocationChange);
    };
  }, []);
  useEffect(() => {
    if (currentPage !== 'admin') return;
    const style = document.createElement('style');
    style.setAttribute('data-admin-cleanup', 'true');
    style.textContent = `
      a[href*="wa.me" i], a[href*="whatsapp" i], iframe[src*="whatsapp" i],
      [id*="whatsapp" i], [class*="whatsapp" i], [aria-label*="whatsapp" i],
      [title*="whatsapp" i], [class*="joinchat" i], [class*="eapps-whatsapp" i],
      [class*="wa__btn" i] { display: none !important; visibility: hidden !important; pointer-events: none !important; }
    `;
    document.head.appendChild(style);
    return () => style.remove();
  }, [currentPage]);
  const handleNavigate = (page: string) => { const paths: Record<string, string> = { home: '/', services: '/services', packages: '/packages', offers: '/offers', tips: '/beauty-tips', blog: '/blog', news: '/news', contact: '/contact', terms: '/terms-and-conditions', privacy: '/privacy-policy' }; if (paths[page]) window.location.assign(paths[page]); };
  const renderPage = () => { if (currentPage.startsWith('tip:')) return <ContentDetailPage type="tip" slug={currentPage.slice(4)} initialItem={initialContent} />; if (currentPage.startsWith('blog:')) return <ContentDetailPage type="blog" slug={currentPage.slice(5)} initialItem={initialContent} />; if (currentPage.startsWith('news:')) return <ContentDetailPage type="news" slug={currentPage.slice(5)} initialItem={initialContent} />; switch (currentPage) { case 'home': return <HomePage onNavigate={handleNavigate} reviews={initialReviews} disableInitialAnimations={initialSSR} />; case 'services': return <EditorialCatalogPage mode="services" />; case 'packages': return <EditorialCatalogPage mode="packages" />; case 'offers': return <EditorialCatalogPage mode="offers" />; case 'tips': return <TipsPage initialList={initialList} />; case 'blog': return <ContentListingPage type="blog" initialList={initialList} />; case 'news': return <ContentListingPage type="news" initialList={initialList} />; case 'contact': return <ContactPage onNavigate={handleNavigate} />; case 'terms': return <TermsPage />; case 'privacy': return <PrivacyPage />; case 'admin': return <Suspense fallback={null}><AdminPage /></Suspense>; default: return <NotFoundPage onNavigate={handleNavigate} />; } };
  const showHeaderFooter = currentPage !== 'home' && currentPage !== 'admin' && currentPage !== '404' && !currentPage.startsWith('error');
  return <div className={currentPage==="home"?"min-h-screen layali-home-active":currentPage==="admin"?"min-h-screen":"min-h-screen lz-secondary"}>{showHeaderFooter && <Header currentPage={currentPage} onNavigate={handleNavigate} />}{currentPage==="home"?renderPage():<main>{renderPage()}</main>}{showHeaderFooter && <Footer />}{currentPage !== 'admin' && <CookieConsent />}</div>;
}
