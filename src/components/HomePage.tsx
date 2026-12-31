import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import heroPhoto from '../assets/hero-layali.jpg';
import haircutPhoto from '../assets/salon-haircut.jpg';
import washPhoto from '../assets/salon-wash.jpg';
import bridalPhoto from '../assets/salon-bridal.jpg';
import finishPhoto from '../assets/salon-finish.jpg';
import brandLogo from '../assets/logo-transparent.png';
import brandLogoLight from '../assets/logo-transparent-light.png';
import { legacyServicesData } from '../data/legacy-services.js';
import { legacyPackagesData } from '../data/legacy-packages.js';
import { legacyOffersData } from '../data/legacy-offers.js';
import { loadPublicOffers, loadPublicPackages, loadPublicServices } from '../data/managed-content-public';
import './homepage-editorial.css';
import { displayCopy, packageCopy, packageTitle } from '../data/display-copy';
import { CatalogDialog, JournalSection, FaqSection, EditorialDialog } from './EditorialSections';
import './editorial-sections.css';

export interface HomePageReview {
  title: string;
  initials: string;
  description: string;
  image?: string;
  isPublished?: boolean;
  rating?: number | null;
}

interface HomePageProps {
  onNavigate: (page: string) => void;
  reviews?: HomePageReview[];
  disableInitialAnimations?: boolean;
}

const bookingUrl = 'https://store.zylu.co/business/layali-al-zahra-beauty-salon-llc/services';
const menuItems = [
  { label: 'Services', href: '#services' },
  { label: 'Packages', href: '#packages' },
  { label: 'Offers', href: '#offers' },
  { label: 'Journal', href: '#journal' },
  { label: 'Find us', href: '#contact' },
];
interface ServiceCategoryCard {
  id: string;
  name: string;
  detail: string;
  image: string;
  alt: string;
}

function mapServiceCategories(items: any[]): ServiceCategoryCard[] {
  return items.map((item) => {
    const name = String(item.title || '').trim();
    const id = String(item.id || name);
    const legacy = legacyServicesData.find((service) => service.id === id || service.title === name);
    const count = Array.isArray(item.subservices) ? item.subservices.length : 0;
    return {
      id: id || name,
      name,
      detail: count ? `${count} ${count === 1 ? 'service' : 'services'}` : '',
      image: String(item.image || legacy?.image || ''),
      alt: `${name} at Layali Al Zahra Beauty Salon`,
    };
  }).filter((service) => service.name && service.image);
}

const fallbackServiceCategories = mapServiceCategories(legacyServicesData);

type HeroService = 'hair' | 'style' | 'bridal';

// Derive the shortcuts from the same published service data as the main menu.
export function heroServiceSelection(items: any[], kind: HeroService) {
  const category = (id: string, title: string) => items.find(item => String(item.id) === id || String(item.title).toLowerCase().trim() === title);
  const cuts = category('hair-cuts', 'hair cuts');
  if (kind === 'hair') return cuts;
  const hair = category('hair-treatments', 'hair treatments');
  const makeup = category('makeup', 'makeup services');
  const styling = (hair?.subservices || []).filter((item:any) => /blow\s*dry|up\s*style|restyle|hair\s*styl/i.test(item.name || ''));
  if (kind === 'style') return styling.length ? { id:'hero-styling', title:'Hair styling', image:hair?.image, subservices:styling } : hair;
  const bridal = (makeup?.subservices || []).filter((item:any) => /bridal/i.test(item.name || ''));
  const upstyles = styling.filter((item:any) => /up\s*style/i.test(item.name || ''));
  const options = [...bridal,...upstyles];
  return options.length ? { id:'hero-bridal', title:'Bridal makeup & hair styling', image:bridalPhoto, subservices:options } : makeup;
}

type HomePackage = (typeof legacyPackagesData)[number] & { bookingUrl?: string };
const packageCarouselItems = (items: HomePackage[]) => items.filter((item) => item?.title && item.image);
type HomeOffer = (typeof legacyOffersData)[number] & { bookingUrl?: string };
const offerCarouselItems = (items: HomeOffer[]) => items.filter((item) => item?.title && item.image);

// Wrap carousel indices safely even after a CMS list shrinks or becomes empty.
// Hysteresis prevents scroll jitter around the scene switch. Only one panel is visible.
export function nextHeroScene(active:boolean,progress:number){return active ? progress>.27 : progress>=.35;}

export function wrapIndex(index: number, length: number) {
  return length > 0 ? ((index % length) + length) % length : 0;
}

function useViewportWidth(ref: React.RefObject<HTMLDivElement>) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const stage = ref.current;
    if (!stage) return;
    const measure = () => setWidth(stage.getBoundingClientRect().width);
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

// Keep pointer targets stable while cards are physically crossing each other.
// Keyboard users retain access and the arrow controls can still be used.
function useCarouselTransition(index: number, reducedMotion: boolean) {
  const [moving, setMoving] = useState(false);
  const previous = useRef(index);
  useEffect(() => {
    if (reducedMotion) { previous.current = index; setMoving(false); return; }
    if (previous.current === index) return;
    previous.current = index;
    setMoving(true);
    const timer = window.setTimeout(() => setMoving(false), 520);
    return () => window.clearTimeout(timer);
  }, [index, reducedMotion]);
  return moving;
}

function useSwipe(move: (direction: number) => void) {
  const origin = useRef<{x:number;y:number}|null>(null);
  const lastSwipe = useRef(0);
  return {
    onTouchStart: (event: React.TouchEvent) => {
      const t = event.touches[0];
      origin.current = event.touches.length === 1 ? {x:t.clientX,y:t.clientY} : null;
    },
    onTouchEnd: (event: React.TouchEvent) => {
      const start = origin.current;
      origin.current = null;
      const t = event.changedTouches[0];
      if (!start || !t) return;
      const dx = t.clientX - start.x, dy = t.clientY - start.y;
      if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        lastSwipe.current = Date.now();
        move(dx < 0 ? 1 : -1);
      }
    },
    onTouchCancel: () => { origin.current = null; },
    onClickCapture: (event: React.MouseEvent) => {
      if (lastSwipe.current && Date.now() - lastSwipe.current < 350) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
  };
}

const mapUrl = 'https://www.google.com/maps/place/Layali+Al+Zahra+Beauty+Lounge/@25.1060274,55.1981324,18z/data=!4m6!3m5!1s0x3e5f6b605b77aaa5:0x61889b1cddafac75!8m2!3d25.1067745!4d55.1988388!16s%2Fg%2F11xzsd5pcx';



function selectReviewExcerpt(text: string) {
  const normalized = text.trim().replace(/\s+/g, ' ');
  if (!normalized) return '';
  const sentences = normalized.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map((part) => part.trim()) || [];
  const excerpt = sentences.find((part) => part.length >= 34 && part.length <= 100) || sentences.find((part) => part.length > 18 && part.length <= 100);
  if (excerpt) return excerpt;
  if (normalized.length <= 100) return normalized;
  return `${normalized.slice(0, 97).replace(/\s+\S*$/, '')}…`;
}

function Wordmark({ inverse = false }: { inverse?: boolean }) {
  return <a className={`lz-wordmark${inverse ? ' lz-wordmark--inverse' : ''}`} href="#top" aria-label="Layali Al Zahra home">
    <img src={inverse ? brandLogoLight : brandLogo} alt="Layali Al Zahra Beauty Salon" />
  </a>;
}

function PanelHeader({ inverse = false, menuOpen, setMenuOpen, reducedMotion }: {
  inverse?: boolean;
  menuOpen: boolean;
  reducedMotion: boolean;
  setMenuOpen: (open: boolean) => void;
}) {
  return <div className={`lz-panel-header${inverse ? ' lz-panel-header--inverse' : ''}`}>
    <Wordmark inverse={inverse} />
    <nav className="lz-panel-nav" aria-label="Main navigation">
      {menuItems.map((item) => <a key={item.href} href={item.href}>{item.label}</a>)}
    </nav>
    <a className="lz-panel-book" href={bookingUrl} target="_blank" rel="noreferrer">Book a visit</a>
    <button className={`lz-menu-toggle${menuOpen ? ' is-open' : ''}`} onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} aria-controls={`lz-mobile-nav${inverse ? '-open' : ''}`}>
      <svg viewBox="0 0 44 34" aria-hidden="true" focusable="false">
        <defs><linearGradient id={`lz-ribbon${inverse ? '-light' : ''}`} x1="0" x2="1"><stop stopColor="#245a86" /><stop offset="1" stopColor="#c63f78" /></linearGradient></defs>
        <path d="M4 10C12 2 23 5 40 13" stroke={`url(#lz-ribbon${inverse ? '-light' : ''})`} />
        <path d="M4 18C14 26 26 25 40 18" stroke={`url(#lz-ribbon${inverse ? '-light' : ''})`} />
        <path d="M10 27C19 31 29 29 37 24" stroke={`url(#lz-ribbon${inverse ? '-light' : ''})`} />
      </svg>
    </button>
    <AnimatePresence>
    {menuOpen && <motion.nav className="lz-mobile-nav" id={`lz-mobile-nav${inverse ? '-open' : ''}`} aria-label="Mobile navigation" initial={{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }} animate={{ opacity: 1, clipPath: 'inset(0 0 0% 0)' }} exit={{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }} transition={{ duration: reducedMotion ? 0 : 0.32, ease: [0.7, 0, 0.2, 1] }}>
      {menuItems.map((item) => <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>{item.label}</a>)}
      <a href={bookingUrl} target="_blank" rel="noreferrer" onClick={() => setMenuOpen(false)}>Book a visit</a>
    </motion.nav>}
    </AnimatePresence>
  </div>;
}

export default function HomePage({ onNavigate, reviews, disableInitialAnimations = false }: HomePageProps) {
  const openingTrack = useRef<HTMLElement>(null);
  const serviceStage = useRef<HTMLDivElement>(null);
  const packageStage = useRef<HTMLDivElement>(null);
  const reducedMotion = Boolean(useReducedMotion());
  const servicesInView = useInView(serviceStage, { amount: 0.12 });
  const packagesInView = useInView(packageStage, { amount: 0.12 });
  const reviewStage = useRef<HTMLElement>(null);
  const reviewsInView = useInView(reviewStage, { amount: 0.12 });
  const [autoPlay, setAutoPlay] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  useEffect(() => {
    const update = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', update);
    update();
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pastHero, setPastHero] = useState(false);
  useEffect(() => {
    const update = () => setPastHero((openingTrack.current?.getBoundingClientRect().bottom ?? window.innerHeight) < 88);
    window.addEventListener('scroll', update, {passive:true});
    window.addEventListener('resize', update);
    update();
    return () => { window.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, []);
  const [featureActive, setFeatureActive] = useState(false);
  useEffect(() => { setMenuOpen(false); }, [featureActive, pastHero]);
  useEffect(() => { if (!menuOpen) return; const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); }; window.addEventListener('keydown', close);return () => window.removeEventListener('keydown', close); }, [menuOpen]);
  const [services, setServices] = useState<ServiceCategoryCard[]>(fallbackServiceCategories);
  const [serviceData, setServiceData] = useState<any[]>(legacyServicesData);
  const [catalog, setCatalog] = useState<{mode:'services'|'packages'|'offers';selected?:any;trigger:HTMLElement}|null>(null);
  const [packages, setPackages] = useState<HomePackage[]>(legacyPackagesData);
  const [offers, setOffers] = useState<HomeOffer[]>(legacyOffersData);
  
  const [packageIndex, setPackageIndex] = useState(0);
  const [packageDirection, setPackageDirection] = useState(1);
  const packageStageWidth = useViewportWidth(packageStage);
  const [packagePaused, setPackagePaused] = useState(false);
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactStatus, setContactStatus] = useState<{ message: string; success: boolean } | null>(null);
  const [publicReviews, setPublicReviews] = useState<HomePageReview[] | undefined>(reviews);
  const [reviewsOpen,setReviewsOpen] = useState(false);
  const reviewsTrigger=useRef<HTMLElement|null>(null);
  const offerTrack=useRef<HTMLDivElement>(null);
  const [offerBounds,setOfferBounds]=useState({previous:false,next:true});
  const [reviewIndex, setReviewIndex] = useState(0);
  const [reviewPaused, setReviewPaused] = useState(false);
  const [reviewDirection, setReviewDirection] = useState(1);
  const [serviceIndex, setServiceIndex] = useState(0);
  const [serviceDirection, setServiceDirection] = useState(1);
  const [servicePaused, setServicePaused] = useState(false);
  const [serviceRevealPlayed, setServiceRevealPlayed] = useState(false);
  const serviceStageWidth = useViewportWidth(serviceStage);
  const serviceMoving = useCarouselTransition(serviceIndex, reducedMotion);
  const packageMoving = useCarouselTransition(packageIndex, reducedMotion);
  const compactServiceStage = serviceStageWidth > 0 && serviceStageWidth <= 1000;
  const serviceOffsets = !serviceStageWidth ? [0] : compactServiceStage && services.length >= 5 ? [-2, -1, 0, 1, 2] : services.length >= 9 ? [-4, -3, -2, -1, 0, 1, 2, 3, 4] : services.length >= 7 ? [-3, -2, -1, 0, 1, 2, 3] : services.length >= 5 ? [-2, -1, 0, 1, 2] : services.map((_, index) => index - Math.floor((services.length - 1) / 2));
  const serviceStep = serviceStageWidth * (serviceStageWidth <= 700 ? 0.44 : compactServiceStage ? 0.27 : 0.132);
  const visibleServiceCards = serviceOffsets.map((offset) => ({
    offset,
    index: wrapIndex(serviceIndex + offset, services.length),
    service: services[wrapIndex(serviceIndex + offset, services.length)],
  })).filter((entry) => entry.service);
  const { scrollYProgress } = useScroll({ target: openingTrack, offset: ['start start', 'end end'] });
  const easedProgress = useSpring(scrollYProgress, { stiffness: 130, damping: 28, mass: .55 });
  const sceneProgress = useTransform(easedProgress, (value) => (reducedMotion ? 0 : value));
  const cardScale = useTransform(sceneProgress, [0, 0.9], [0.975, 1]);
  const cardLift = useTransform(sceneProgress, [0, 0.9], [5, 0]);
  const cardRadius = useTransform(sceneProgress, [0, 0.9], [24, 14]);
  const coverPhotoScale = useTransform(sceneProgress, [0, 0.43], [1, 1.055]);
  const coverCopyY = useTransform(sceneProgress, [0, 0.4], [0, -12]);
  const featureY = useTransform(sceneProgress, [0.2, 0.43], [18, 0]);
  const portraitOneY = useTransform(sceneProgress, [0.23, 0.44], [20, 0]);
  const portraitTwoY = useTransform(sceneProgress, [0.23, 0.46], [28, 0]);
  const portraitThreeY = useTransform(sceneProgress, [0.23, 0.45], [14, 0]);

  useMotionValueEvent(easedProgress, 'change', (value) => {
    if (!reducedMotion) {
      setFeatureActive(current=>nextHeroScene(current,value));
    }
  });

  useEffect(() => {
    let active = true;
    void loadPublicServices().then((items) => {
      if (active) { setServiceData(items); setServices(mapServiceCategories(items)); }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    void loadPublicOffers().then((items) => {
      if (active) setOffers(items as HomeOffer[]);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    void loadPublicPackages().then((loadedPackages) => {
      if (!active) return;
      setPackages(loadedPackages as HomePackage[]);
    });
    return () => { active = false; };
  }, []);

  const featuredPackages = useMemo(() => packageCarouselItems(packages), [packages]);
  const featuredOffers = useMemo(() => offerCarouselItems(offers), [offers]);
  useEffect(()=>{
    const track=offerTrack.current;
    if(!track)return;
    const update=()=>setOfferBounds({previous:track.scrollLeft>2,next:track.scrollLeft+track.clientWidth<track.scrollWidth-2});
    update();track.addEventListener("scroll",update,{passive:true});
    const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(update):null;
    observer?.observe(track);
    window.addEventListener("resize",update);
    return()=>{track.removeEventListener("scroll",update);observer?.disconnect();window.removeEventListener("resize",update)};
  },[featuredOffers]);
  const moveOffer = (direction: number) => {
    const track=offerTrack.current;
    if(!track)return;
    const card=track.querySelector('.lz-offer-card');
    if(card)track.scrollBy({left:direction*(card.getBoundingClientRect().width+Number.parseFloat(getComputedStyle(track).columnGap||'0')),behavior:reducedMotion?'instant':'smooth'});
  };

  const compactPackageCarousel = packageStageWidth > 0 && packageStageWidth <= 700;
  const packageCardCount = compactPackageCarousel ? 3 : 5;
  const packageOffsets = !packageStageWidth ? [0] : featuredPackages.length < packageCardCount
    ? Array.from({ length: featuredPackages.length }, (_, index) => index - Math.floor((featuredPackages.length - 1) / 2))
    : compactPackageCarousel ? [-1, 0, 1] : [-2, -1, 0, 1, 2];
  const packageStep = compactPackageCarousel ? packageStageWidth * 0.34 : Math.min(packageStageWidth * 0.2, 244);
  const visiblePackageCards = packageOffsets.map((offset) => ({
    offset,
    item: featuredPackages[wrapIndex(packageIndex + offset, featuredPackages.length)],
  })).filter(({ item }) => item);

  useEffect(() => { setPackageIndex(0); }, [featuredPackages.length]);

  useEffect(() => {
    if (!autoPlay || !pageVisible || !packagesInView || featuredPackages.length < 2 || packagePaused || reducedMotion || catalog) return;
    const timer = window.setInterval(() => movePackageRef.current(1), 6500);
    return () => window.clearInterval(timer);
  }, [autoPlay, pageVisible, packagesInView, featuredPackages.length, packagePaused, reducedMotion, catalog]);

  useEffect(() => {
    setServiceIndex(0);
  }, [services.length]);

  useEffect(() => {
    if (servicesInView) setServiceRevealPlayed(true);
  }, [servicesInView]);

  useEffect(() => {
    if (reviews !== undefined) { setPublicReviews(reviews); return; }
    let active = true;
    fetch('/api/published-google-reviews')
      .then((response) => response.json())
      .then((data) => {
        if (!active) return;
        const items = Array.isArray(data.items) ? data.items : [];
        setPublicReviews(items.map((item: any) => {
          const title = typeof item.authorName === 'string' && item.authorName.trim() ? item.authorName.trim() : 'Client';
          const initials = title.split(/\s+/).slice(0, 2).map((part: string) => part[0] || '').join('').toUpperCase();
          return { title, initials, description: String(item.reviewText || ''), rating: Number.isInteger(item.rating) ? item.rating : null, isPublished: true };
        }));
      })
      .catch(() => { if (active) setPublicReviews([]); });
    return () => { active = false; };
  }, [reviews]);

  const visibleReviews = (publicReviews || []).filter((review) => review.isPublished !== false && review.description.trim());
  useEffect(() => {
    setReviewIndex(0);
  }, [visibleReviews.length]);
  useEffect(() => {
    if (reviewsOpen || !autoPlay || !pageVisible || !reviewsInView || visibleReviews.length < 2 || reviewPaused || reducedMotion || catalog) return;
    const timer = window.setInterval(() => setReviewIndex((index) => (index + 1) % visibleReviews.length), 7000);
    return () => window.clearInterval(timer);
  }, [reviewsOpen, autoPlay, pageVisible, reviewsInView, visibleReviews.length, reviewPaused, reducedMotion, catalog]);
  useEffect(() => {
    if (!autoPlay || !pageVisible || !servicesInView || services.length < 2 || servicePaused || reducedMotion || catalog) return;
    const timer = window.setInterval(() => {
      moveServiceRef.current(1);
    }, 6400);
    return () => window.clearInterval(timer);
  }, [autoPlay, pageVisible, servicesInView, services.length, servicePaused, reducedMotion, catalog]);
  const moveReview = (direction: number) => {
    if (visibleReviews.length < 2) return;
    setReviewDirection(direction);
    setReviewIndex((index) => wrapIndex(index + direction, visibleReviews.length));
  };
  const moveService = (direction: number) => {
    if (services.length < 2) return;
    setServiceDirection(direction);
    setServiceIndex((index) => wrapIndex(index + direction, services.length));
  };
  const movePackage = (direction: number) => {
    if (featuredPackages.length < 2) return;
    setPackageDirection(direction || 1);
    setPackageIndex((index) => wrapIndex(index + direction, featuredPackages.length));
  };
  const movePackageRef = useRef(movePackage);
  movePackageRef.current = movePackage;
  const moveServiceRef = useRef(moveService);
  moveServiceRef.current = moveService;
  const serviceSwipe = useSwipe(moveService);
  const packageSwipe = useSwipe(movePackage);
  const activePackage = featuredPackages[wrapIndex(packageIndex,featuredPackages.length)];
  const featuredReview = visibleReviews[wrapIndex(reviewIndex, visibleReviews.length)];
  const reviewExcerpt = selectReviewExcerpt(featuredReview?.description || '');
  const backgroundStyle = { '--lz-backdrop': `url(${heroPhoto})`, '--lz-page-backdrop': `url(${washPhoto})` } as React.CSSProperties;
  const servicePose = (offset: number) => {
    const distance = Math.abs(offset);
    const opacity = compactServiceStage ? (distance <= 1 ? (distance === 0 ? 1 : 0.86) : 0) : distance <= 2 ? (distance === 0 ? 1 : 0.94 - distance * 0.04) : distance === 3 ? 0.62 : 0;
    return {
      x: offset * serviceStep,
      y: compactServiceStage ? distance * 9 : distance * 13,
      scale: compactServiceStage ? (distance === 0 ? 1 : 0.78) : distance === 0 ? 1 : distance === 1 ? 0.9 : distance === 2 ? 0.78 : distance === 3 ? 0.65 : 0.52,
      rotateY: compactServiceStage ? -offset * 12 : -offset * 9,
      rotateZ: compactServiceStage ? -offset * 1.2 : -offset * 1.7,
      opacity,
    };
  };
  const packagePose = (offset: number) => {
    const distance = Math.abs(offset);
    return {
      x: offset * packageStep,
      y: distance * (compactPackageCarousel ? 13 : 20),
      scale: distance === 0 ? 1 : compactPackageCarousel ? .72 : distance === 1 ? .84 : .68,
      rotateZ: compactPackageCarousel ? -offset * 2.3 : -offset * 2.8,
      rotateY: -offset * 7,
      opacity: distance === 0 ? 1 : compactPackageCarousel ? .76 : distance === 1 ? .94 : .78,
    };
  };

  return (
    <div className="layali-home-page" id="top" style={backgroundStyle}>
      {pastHero&&<nav className="lz-floating-nav" aria-label="Quick navigation">{menuItems.map(item=><a key={item.href} href={item.href}>{item.label}</a>)}<a className="lz-floating-book" href={bookingUrl} target="_blank" rel="noreferrer">Book</a></nav>}
      <section className="lz-opening-track" ref={openingTrack} aria-label="Layali Al Zahra Beauty Lounge">
        <div className="lz-opening-stage">
          <div className="lz-atmosphere" aria-hidden="true" />
          <div className="lz-atmosphere-word" aria-hidden="true">LAYALI AL ZAHRA</div>
          <motion.article className="lz-scene-card" style={{ scale: cardScale, y: cardLift, borderRadius: cardRadius }}>
            <motion.section className="lz-cover" initial={false} style={{ visibility: featureActive ? 'hidden' : 'visible' }} animate={{opacity:featureActive?0:1}} transition={{duration:reducedMotion?0:.22}} aria-hidden={featureActive} {...(featureActive ? { inert: '' } : {})}>
              <motion.img className="lz-cover__photo" src={heroPhoto} alt="A guest enjoying a quiet moment in a warm, softly lit salon" fetchpriority="high" style={{ scale: coverPhotoScale }} />
              <div className="lz-cover__shade" aria-hidden="true" />
              <PanelHeader menuOpen={menuOpen} setMenuOpen={setMenuOpen} reducedMotion={reducedMotion} />
              <div className="lz-cover__copy"><motion.div style={{ y: coverCopyY }}>
                <h1>Beauty salon in <br />Al Barsha<span className="lz-sr-only">, Dubai | Layali Al Zahra Beauty Lounge</span></h1>
                <p className="lz-cover__intro">Hair, nails, skin care, makeup and bridal services for women.</p>
                <div className="lz-hero-actions"><a className="lz-cover__cta" href={bookingUrl} target="_blank" rel="noreferrer">Book an appointment</a><a className="lz-hero-explore" href="#services">Explore services</a></div>
              </motion.div></div>
            </motion.section>

            <motion.section className="lz-fit-panel" initial={false} style={{ y: featureY, visibility: featureActive ? 'visible' : 'hidden' }} animate={{opacity:featureActive?1:0}} transition={{duration:reducedMotion?0:.22}} aria-hidden={!featureActive} {...(!featureActive ? { inert: '' } : {})}>
              <PanelHeader inverse menuOpen={menuOpen} setMenuOpen={setMenuOpen} reducedMotion={reducedMotion} />
              <div className="lz-fit-panel__body">
                <div className="lz-fit-panel__copy">
                  <h2>Hair, beauty<br />&amp; bridal</h2>
                  <a className="lz-fit-panel__cta" href="#services">Explore our services</a>
                </div>
                <div className="lz-fit-panel__portraits" aria-label="Hair styling and bridal services">
                  <motion.figure style={{ y: portraitOneY }}>
                    <button type="button" className="lz-portrait-action" aria-label="Explore haircuts" aria-haspopup="dialog" onClick={e=>setCatalog({mode:'services',selected:heroServiceSelection(serviceData,'hair'),trigger:e.currentTarget})}><img src={haircutPhoto} alt="" /></button>
                    <figcaption aria-hidden="true">Hair</figcaption>
                  </motion.figure>
                  <motion.figure style={{ y: portraitTwoY }}>
                    <button type="button" className="lz-portrait-action" aria-label="Explore hair styling" aria-haspopup="dialog" onClick={e=>setCatalog({mode:'services',selected:heroServiceSelection(serviceData,'style'),trigger:e.currentTarget})}><img src={finishPhoto} alt="" /></button>
                    <figcaption aria-hidden="true">Style</figcaption>
                  </motion.figure>
                  <motion.figure style={{ y: portraitThreeY }}>
                    <button type="button" className="lz-portrait-action" aria-label="Explore bridal makeup and hair styling" aria-haspopup="dialog" onClick={e=>setCatalog({mode:'services',selected:heroServiceSelection(serviceData,'bridal'),trigger:e.currentTarget})}><img src={bridalPhoto} alt="" /></button>
                    <figcaption aria-hidden="true">Bridal</figcaption>
                  </motion.figure>
                </div>
              </div>
            </motion.section>
          </motion.article>
        </div>
      </section>

      <main className="lz-main">
        <section className="lz-services" id="services">
          <motion.div className="lz-services__heading" initial={false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: [0.2, 0.75, 0.2, 1] }}>
            <h2>Services</h2>
            <div className="lz-service-actions"><button onClick={() => setAutoPlay(v=>!v)} aria-pressed={!autoPlay} className="lz-motion-toggle">{autoPlay ? "Pause carousels" : "Play carousels"}</button><button onClick={e => setCatalog({mode:'services',trigger:e.currentTarget})}>See all services</button></div>
          </motion.div>
          {visibleServiceCards.length > 0 && <motion.div className="lz-services__carousel" role="group" aria-roledescription="carousel" aria-label="Service categories" initial={reducedMotion || disableInitialAnimations ? false : { opacity: 0, y: 55 }} animate={serviceRevealPlayed ? { opacity: 1, y: 0 } : reducedMotion || disableInitialAnimations ? { opacity: 1, y: 0 } : { opacity: 0, y: 34 }} transition={{ duration: 0.88, delay: 0.08, ease: [0.2, 0.75, 0.2, 1] }} onMouseEnter={() => setServicePaused(true)} onMouseLeave={e => setServicePaused(e.currentTarget.contains(document.activeElement))} onFocus={() => setServicePaused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setServicePaused(false); }} onKeyDown={(event) => { if (event.key === 'ArrowLeft') { event.preventDefault(); moveService(-1); } if (event.key === 'ArrowRight') { event.preventDefault(); moveService(1); } }}>
            <div className="lz-services__stage" ref={serviceStage} data-moving={serviceMoving} data-float={autoPlay && pageVisible && servicesInView && !catalog && !reducedMotion} {...serviceSwipe}>
              {visibleServiceCards.map(({ service, offset }) => {
                const pose = servicePose(offset);
                const entryOffset = serviceRevealPlayed && Math.abs(offset) === (compactServiceStage ? 2 : 3) && Math.sign(offset) === serviceDirection ? offset + serviceDirection : offset;
                const initialPose = serviceRevealPlayed
                  ? { ...pose, x: entryOffset * serviceStep, opacity: entryOffset === offset ? pose.opacity : 0 }
                  : { ...pose, y: 72, scale: 0.78, opacity: 0, rotateY: -offset * 4, rotateZ: 0 };
                return <motion.div className="lz-service-slot" data-offset={offset} key={service.id} style={{ zIndex: 10 - Math.abs(offset), pointerEvents: pose.opacity === 0 ? "none" : undefined }} aria-hidden={pose.opacity === 0} initial={reducedMotion || disableInitialAnimations ? false : initialPose} animate={serviceRevealPlayed ? pose : reducedMotion || disableInitialAnimations ? pose : { ...pose, y: pose.y + 18, opacity: 0 }} transition={{ x: { duration: reducedMotion ? 0.01 : 0.46, ease: [0.22, 1, 0.36, 1] }, y: { duration: reducedMotion ? 0.01 : 0.52, ease: [0.22, 1, 0.36, 1] }, scale: { duration: reducedMotion ? 0.01 : 0.52, ease: [0.22, 1, 0.36, 1] }, rotateY: { duration: reducedMotion ? 0.01 : 0.52, ease: [0.22, 1, 0.36, 1] }, rotateZ: { duration: reducedMotion ? 0.01 : 0.52, ease: [0.22, 1, 0.36, 1] }, opacity: { duration: reducedMotion ? 0.01 : 0.4, ease: [0.22, 1, 0.36, 1] } }}>
                  <motion.button className="lz-service-card" type="button" tabIndex={pose.opacity === 0 ? -1 : 0} disabled={pose.opacity === 0} onClick={e => { if (serviceMoving && e.detail > 0) return; if (offset === 0) setCatalog({mode:'services',trigger:e.currentTarget,selected:serviceData.find(item=>String(item.id)===service.id)}); else { setServiceDirection(Math.sign(offset)); setServiceIndex((index) => wrapIndex(index + offset, services.length)); } }} aria-current={offset === 0 ? 'true' : undefined} aria-label={offset === 0 ? `Explore ${service.name} services` : `Bring ${service.name} to the centre`}
                    transition={{ duration: reducedMotion ? 0 : .22 }}
                    whileHover={reducedMotion ? undefined : { y: -10, scale: 1.06, transition: { duration: 0.24, ease: [0.2, 0.75, 0.2, 1] } }}
                    whileFocus={reducedMotion ? undefined : { y: -7, scale: 1.02 }}
                    whileTap={reducedMotion ? undefined : { scale: 0.985 }}>
                    <img className="lz-service-card__photo" src={service.image} alt={service.alt} loading="lazy" />
                    <span className="lz-service-card__shade" aria-hidden="true" />
                    <span className="lz-service-card__caption">{service.detail && <small>{service.detail}</small>}<strong>{service.name}</strong></span>
                  </motion.button>
                </motion.div>;
              })}
            </div>
            {services.length > 1 && <div className="lz-services__controls" aria-label="Carousel controls">
              <button className="lz-service-arrow lz-service-arrow--previous" type="button" onClick={() => moveService(-1)} aria-label="Previous service category"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13 10H6m0 0 3.5-3.5M6 10l3.5 3.5" /></svg></button>
              <button className="lz-service-arrow lz-service-arrow--next" type="button" onClick={() => moveService(1)} aria-label="Next service category"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 10h7m0 0-3.5-3.5M14 10l-3.5 3.5" /></svg></button>
            </div>}
          </motion.div>}
        </section>

        <section className="lz-packages" id="packages" aria-labelledby="lz-packages-title">
          <div className="lz-packages__heading">
            <h2 id="lz-packages-title">Packages</h2><button className="lz-outline" onClick={e=>setCatalog({mode:"packages",trigger:e.currentTarget})}>All packages</button>
          </div>
          {featuredPackages.length === 0 && <p className="lz-empty">Contact the lounge for available packages.</p>}
          <div className="lz-packages__stage" hidden={!featuredPackages.length} ref={packageStage} data-moving={packageMoving} data-float={autoPlay && pageVisible && packagesInView && !catalog && !reducedMotion} {...packageSwipe} role="group" aria-roledescription="carousel" aria-label="Salon packages" onMouseEnter={() => setPackagePaused(true)} onMouseLeave={e => setPackagePaused(e.currentTarget.contains(document.activeElement))} onFocus={() => setPackagePaused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setPackagePaused(false); }} onKeyDown={(event) => { if (event.key === 'ArrowLeft') { event.preventDefault(); movePackage(-1); } if (event.key === 'ArrowRight') { event.preventDefault(); movePackage(1); } }}>
            <div className="lz-packages__circles">
              <AnimatePresence custom={packageDirection} initial={false}>
                {visiblePackageCards.map(({ offset, item }) => {
                  const itemIndex = featuredPackages.findIndex((candidate) => candidate.id === item.id);
                  const priorCenter = wrapIndex(packageIndex - packageDirection, featuredPackages.length);
                  let priorOffset = (itemIndex - priorCenter + featuredPackages.length) % featuredPackages.length;
                  if (priorOffset > Math.floor(featuredPackages.length / 2)) priorOffset -= featuredPackages.length;
                  const distance = Math.abs(offset);
                  const pose = packagePose(offset);
                  const previousPose = packagePose(priorOffset);
                  const initialPose = priorOffset > Math.max(...packageOffsets) || priorOffset < Math.min(...packageOffsets)
                    ? { ...previousPose, opacity: 0 }
                    : previousPose;
                  return <motion.div className="lz-package-orbit" key={item.id} role="listitem" aria-label={item.title} initial={reducedMotion || packageIndex === 0 && !packageMoving ? false : initialPose} animate={pose} variants={{ leave: (direction: number) => ({ x: (offset - direction) * packageStep, opacity: 0, scale: .5, transition: { duration: reducedMotion ? .01 : .35 } }) }} exit="leave" transition={reducedMotion ? { duration: .01 } : { duration: .48, ease: [0.22,1,0.36,1] }} style={{ zIndex: 10 - distance }}>
                    <motion.button className="lz-package-circle" type="button" onClick={e => { if (packageMoving && e.detail > 0) return; offset === 0 ? setCatalog({mode:'packages',selected:item,trigger:e.currentTarget}) : movePackage(offset); }} transition={{ duration: reducedMotion ? 0 : .22 }} whileHover={reducedMotion ? undefined : { scale: 1.06, y: -10 }} whileTap={reducedMotion ? undefined : { scale: .98 }} aria-current={offset === 0 ? 'true' : undefined} aria-label={offset === 0 ? `View ${item.title}, ${item.price}` : `Show ${item.title} in the centre`} style={{ backgroundImage: `url("${item.image}")` }}>
                      <strong>{packageTitle(item.title,item.category)}</strong>{item.price && <span className="lz-package-price">{item.price}</span>}
                    </motion.button>
                  </motion.div>;
                })}
              </AnimatePresence>
            </div>
          </div>
          {activePackage&&<div className="lz-package-detail" onMouseEnter={()=>setPackagePaused(true)} onMouseLeave={e=>setPackagePaused(e.currentTarget.contains(document.activeElement))} onFocus={()=>setPackagePaused(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setPackagePaused(false)}}><h3>{displayCopy(activePackage.category)}</h3><p>{packageCopy(activePackage.description)}</p><button className="lz-outline" onClick={e=>setCatalog({mode:'packages',selected:activePackage,trigger:e.currentTarget})}>View package</button></div>}
          {featuredPackages.length > 1 && <div className="lz-packages__controls" aria-label="Package carousel controls">
            <button className="lz-package-arrow" type="button" onClick={() => movePackage(-1)} aria-label="Previous package"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13 10H6m0 0 3.5-3.5M6 10l3.5 3.5" /></svg></button>
            <button className="lz-package-arrow" type="button" onClick={() => movePackage(1)} aria-label="Next package"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 10h7m0 0-3.5-3.5M14 10l-3.5 3.5" /></svg></button>
          </div>}
        </section>

        {featuredOffers.length > 0 && <section className="lz-offers" id="offers" aria-labelledby="lz-offers-title" onKeyDown={(event) => { if (event.key === 'ArrowLeft') { event.preventDefault(); moveOffer(-1); } if (event.key === 'ArrowRight') { event.preventDefault(); moveOffer(1); } }}>
          <div className="lz-offers__content">
            <div className="lz-offers__heading"><h2 id="lz-offers-title">Offers</h2><div className="lz-offers__controls">
              <button className="lz-outline" onClick={e=>setCatalog({mode:"offers",trigger:e.currentTarget})}>All offers</button>
              {(offerBounds.previous||offerBounds.next)&&<><button className="lz-offers__arrow" type="button" onClick={() => moveOffer(-1)} aria-label="Previous offers" disabled={!offerBounds.previous}>‹</button>
              <button className="lz-offers__arrow" type="button" onClick={() => moveOffer(1)} aria-label="Next offers" disabled={!offerBounds.next}>›</button></>}
            </div></div>
            <div ref={offerTrack} className="lz-offer-strip" role="group" aria-label="Salon offers">
              {featuredOffers.map(item=><button type="button" className="lz-offer-card" key={item.id} onClick={e=>setCatalog({mode:"offers",selected:item,trigger:e.currentTarget})}>
                <div className="lz-offer-image"><img src={item.image} alt="" loading="eager" decoding="async"/></div>
                <div className="lz-offer-info"><span className="lz-offer-valid">{displayCopy(item.validUntil)}</span><strong>{displayCopy(item.title.replace(/^((Monday|Midday) Offer\s*[–—-]\s*)/i,''))}</strong><span className="lz-offer-price">{displayCopy(item.badge)}</span><span className="lz-offer-view">View offer</span></div>
              </button>)}
            </div>
          </div>
        </section>}

        <JournalSection />
        {featuredReview && <section className="lz-review" ref={reviewStage} aria-label="Guest reviews" onMouseEnter={() => setReviewPaused(true)} onMouseLeave={e => setReviewPaused(e.currentTarget.contains(document.activeElement))} onFocus={() => setReviewPaused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setReviewPaused(false); }}>
          <div className="lz-review__scrim" aria-hidden="true" />
          <div className="lz-review__content"><h2 className="lz-review-title">Client reviews</h2>
            <AnimatePresence mode="wait">
              <motion.div key={`${reviewIndex}-${featuredReview.title}`} className="lz-review__quote" initial={reducedMotion ? false : { opacity: 0, x: reviewDirection * 20 }} animate={{ opacity: 1, x: 0 }} exit={reducedMotion ? undefined : { opacity: 0, x: reviewDirection * -20 }} transition={{ duration: reducedMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}>
                <span className="lz-review__rating" aria-label={featuredReview.rating ? `${featuredReview.rating} out of 5 stars` : undefined}>{'★'.repeat(Math.max(0, Math.min(5, featuredReview.rating ?? 0)))}</span>
                <blockquote>“{reviewExcerpt}”</blockquote>
                <p className="lz-review__author">{featuredReview.title}</p>
              </motion.div>
            </AnimatePresence>
          {visibleReviews.length>1&&<div className="lz-all-reviews"><button className="lz-outline" onClick={e=>{reviewsTrigger.current=e.currentTarget;setReviewsOpen(true)}}>Read all reviews</button></div>}
          </div>
          {visibleReviews.length > 1 && <><button className="lz-review__arrow lz-review__arrow--prev" onClick={() => moveReview(-1)} aria-label="Previous review">‹</button><button className="lz-review__arrow lz-review__arrow--next" onClick={() => moveReview(1)} aria-label="Next review">›</button></>}
        </section>}
        
        {reviewsOpen&&<EditorialDialog title="Client reviews" onClose={()=>setReviewsOpen(false)} returnFocus={reviewsTrigger.current} wide><div className="lz-review-list">{visibleReviews.map((r,i)=><blockquote key={i}><span aria-label={r.rating? r.rating+' out of 5 stars':undefined}>{r.rating?'★'.repeat(Math.max(0,Math.min(5,r.rating))):null}</span><p>{r.description}</p><cite>{r.title}</cite></blockquote>)}</div></EditorialDialog>}
        <FaqSection />
      </main>

      <footer className="lz-footer" id="contact">
        <section className="lz-contact" aria-labelledby="lz-contact-title">
          <div className="lz-contact__intro">
            <img className="lz-footer__logo" src={brandLogoLight} alt="Layali Al Zahra Beauty Salon" />
            <h2 id="lz-contact-title">Contact us</h2>
            <p>Contact us for appointments, service enquiries and availability.</p>
            <div className="lz-contact__meta">
              <div id="lounge"><span>VISIT THE LOUNGE</span><a href={mapUrl} target="_blank" rel="noreferrer">Shop 1, Al Telal 11<br />Near Westzone Supermarket, Al Barsha 1, Dubai</a></div>
              <div><span>CALL OR WRITE</span><a href="tel:+971523706025">+971 52 370 6025</a><a href="tel:+97143475545">+971 4 347 5545</a><a href="tel:+97143571060">+971 4 357 1060</a><a href="mailto:info@layalialzahra.com">info@layalialzahra.com</a></div>
              <div><span>OPENING HOURS</span><p>Daily, 10 am to 9 pm<br />Friday, 1 pm to 8:30 pm</p></div>
              <div><span>DIRECT MESSAGE</span><a href="https://wa.me/971523706025" target="_blank" rel="noreferrer">WhatsApp</a></div>
            </div>
          </div>
          <form className="lz-contact__form" onSubmit={async (event) => {
            event.preventDefault();
            if (contactSubmitting) return;
            if (!["www.layalialzahra.com","layalialzahra.com"].includes(window.location.hostname)) {setContactStatus({message:"Preview only: enquiry validated. No email sent.",success:true});return;}
            setContactSubmitting(true);
            setContactStatus(null);
            try {
              const response = await fetch('/api/enquiry', {
                method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ subject: 'New enquiry from Layali Al Zahra website', from_name: contactForm.name, ...contactForm }),
              });
              const result = await response.json();
              if (!response.ok || !result.success) throw new Error('Submission failed');
              (window as any).layaliTrack?.('generate_lead');
              setContactStatus({ message: 'Thank you. Your message has been sent.', success: true });
              setContactForm({ name: '', email: '', message: '' });
            } catch {
              setContactStatus({ message: 'We could not send that just now. Please contact us by WhatsApp or phone.', success: false });
            } finally { setContactSubmitting(false); }
          }}>
            <label htmlFor="lz-contact-name">Your name<input id="lz-contact-name" name="name" maxLength={160} autoComplete="name" placeholder="Name" required value={contactForm.name} onChange={(event) => setContactForm({ ...contactForm, name: event.target.value })} /></label>
            <label htmlFor="lz-contact-email">Email address<input id="lz-contact-email" name="email" maxLength={254} type="email" autoComplete="email" placeholder="you@example.com" required value={contactForm.email} onChange={(event) => setContactForm({ ...contactForm, email: event.target.value })} /></label>
            <label htmlFor="lz-contact-message">How can we help?<textarea id="lz-contact-message" name="message" maxLength={4000} rows={3} placeholder="Your message" required value={contactForm.message} onChange={(event) => setContactForm({ ...contactForm, message: event.target.value })} /></label>
            {contactStatus && <p className={`lz-contact__status${contactStatus.success ? ' lz-contact__success' : ''}`} role="status">{contactStatus.message}</p>}
            <p className="lz-contact-privacy">By sending, you agree to our <a href="/privacy-policy">Privacy Policy</a>.</p><button className="lz-contact__send" type="submit" disabled={contactSubmitting}>{contactSubmitting ? 'Sending…' : 'Send an enquiry'}</button>
          </form>
        </section>
        <div className="lz-footer__bottom"><span>© {new Date().getFullYear()} Layali Al Zahra Beauty Salon LLC</span><div className="lz-footer-links"><a href="/privacy-policy">Privacy</a><a href="/terms-and-conditions">Terms</a><button onClick={()=>window.dispatchEvent(new Event("layali-cookie-settings"))}>Cookie preferences</button><a href="https://www.instagram.com/alzahrabeauty.dubai/" target="_blank" rel="noreferrer">Instagram</a><a href="https://www.facebook.com/profile.php?id=61582104334753" target="_blank" rel="noreferrer">Facebook</a><a href="#top">Back to top</a></div></div>
      </footer>
      {catalog&&<CatalogDialog mode={catalog.mode} items={catalog.mode==="services"?serviceData:catalog.mode==="packages"?packages:offers} selected={catalog.selected} returnFocus={catalog.trigger} onClose={()=>setCatalog(null)}/> }
    </div>
  );
}


