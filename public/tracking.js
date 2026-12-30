/* Consent-controlled analytics; no personal form data is sent. */
(function () {
  if (!['www.layalialzahra.com','layalialzahra.com'].includes(new URL(location.href).hostname)) return;
  var KEY = 'layali-cookie-preferences-v2';
  var active = false;
  function preference() { try { return localStorage.getItem(KEY); } catch (_) { return null; } }
  function enabled() { return preference() === 'accepted' && location.pathname !== '/admin'; }
  function pageUrl() {
    var url=new URL(location.href);
    for (var key of Array.from(url.searchParams.keys())) {
      if (!/^(utm_(source|medium|campaign|term|content|id)|gclid|fbclid)$/i.test(key)) url.searchParams.delete(key);
    }
    url.hash=''; return url.href;
  }
  function start() {
    if (active || !enabled()) return;
    active=true;
    window.dataLayer=window.dataLayer||[];
    window.gtag=function(){window.dataLayer.push(arguments);};
    window.gtag('js',new Date());
    window.gtag('config','G-V3MD9PPDX4',{send_page_view:false, page_location:pageUrl()});
    var ga=document.createElement('script'); ga.async=true;
    ga.src='https://www.googletagmanager.com/gtag/js?id=G-V3MD9PPDX4'; document.head.appendChild(ga);
    if(!window.fbq) {
      var n=window.fbq=function(){if(n.callMethod)n.callMethod.apply(n,arguments);else n.queue.push(arguments);};
      window._fbq=n;n.push=n;n.loaded=true;n.version='2.0';n.queue=[];
      var fb=document.createElement('script');fb.async=true;fb.src='https://connect.facebook.net/en_US/fbevents.js';document.head.appendChild(fb);
      n('init','1373529641289790');
    }
    window.gtag('event','page_view',{page_location:pageUrl(),page_title:document.title});
    window.fbq('track','PageView');
  }
  function track(name) {
    if(!enabled())return;
    start();
    if(!active)return;
    window.gtag('event',name,{page_location:pageUrl(),page_title:document.title});
    if(name==='generate_lead')window.fbq('track','Lead');
    else if(name==='whatsapp_click'||name==='phone_click'||name==='email_click')window.fbq('track','Contact',{method:name});
    else window.fbq('trackCustom',name);
  }
  function trackLink(href) {
    if(!href)return;
    var url;try{url=new URL(href,location.origin);}catch(_){return;}
    if(url.protocol==='tel:')track('phone_click');
    else if(url.protocol==='mailto:')track('email_click');
    else if(/(^|\.)wa\.me$|(^|\.)whatsapp\.com$/.test(url.hostname))track('whatsapp_click');
    else if(url.hostname==='store.zylu.co'||/(^|\.)fresha\.com$/.test(url.hostname))track('booking_click');
    else if(/(^|\.)maps\.google\.com$|(^|\.)maps\.app\.goo\.gl$/.test(url.hostname)||url.hostname==='www.google.com'&&url.pathname.startsWith('/maps'))track('directions_click');
  }
  window.layaliTrack=track;
  window.layaliTrackLink=trackLink;
  document.addEventListener('click',function(e){
    var anchor=e.target instanceof Element&&e.target.closest('a[href]');
    if(anchor)trackLink(anchor.href);
    else if(location.pathname==='/contact' && e.target instanceof Element && e.target.closest('button')?.textContent?.trim()==='WhatsApp Chat')track('whatsapp_click');
  },true);
  // The existing form opens this specific success dialog only after a successful response.
  // Observe the dialog without modifying or reading any contact form values.
  if(location.pathname==='/contact' && typeof MutationObserver!=='undefined') {
    var seen=new WeakSet();
    var observer=new MutationObserver(function(){
      document.querySelectorAll('[role=dialog][data-state=open]').forEach(function(dialog){
        if(!seen.has(dialog)&&Array.from(dialog.querySelectorAll('h2')).some(function(h){return h.textContent.trim()==='Message Sent!';})){seen.add(dialog);track('generate_lead');}
      });
    });
    observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-state']});
  }
  window.addEventListener('layali-consent-change',function(){
    if(!enabled()&&active){
      window['ga-disable-G-V3MD9PPDX4']=true;
      if(window.fbq)window.fbq('consent','revoke');
      // Remove first-party analytics cookies and reload to unload vendor scripts.
      for(var cookie of document.cookie.split(';')){
        var name=cookie.split('=')[0].trim();
        if(/^(_ga|_gid|_gat|_fbp|_fbc)/.test(name)){
          document.cookie=name+'=; Max-Age=0; path=/';
          document.cookie=name+'=; Max-Age=0; path=/; domain=.layalialzahra.com';
        }
      }
      location.reload();
    }else start();
  });
  start();
})();
