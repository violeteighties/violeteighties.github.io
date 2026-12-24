(() => {
  'use strict';
  const key='portfolio_analytics_consent_v1', tabKey='portfolio_analytics_tab_v1';
  const pageFor=path=>{const name=path.split('/').filter(Boolean).pop() || 'index.html'; return name.endsWith('.html')?name:name+'.html';}; const page=pageFor(location.pathname);
  const pages=['index.html','branding.html','projects.html','ai.html','archive.html','cv.html','zebra.html','inni.html'];
  if(!pages.includes(page)||!/^https?:$/.test(location.protocol))return;
  // Local preview keeps its same-origin Python endpoint. The published site uses the Cloudflare Worker.
  const localPreview=location.hostname==='localhost'||location.hostname==='127.0.0.1'||location.hostname==='[::1]'||location.hostname.endsWith('.local')||/^192\.168\.|^10\.|^172\.(1[6-9]|2[0-9]|3[01])\./.test(location.hostname);
  const remote=!localPreview;
  let remoteApi;
  if(remote){
    try{
      remoteApi=new URL(window.PORTFOLIO_ANALYTICS_ENDPOINT);
      if(remoteApi.protocol!=='https:'||remoteApi.username||remoteApi.password||remoteApi.pathname!=='/api/portfolio-analytics'||remoteApi.search||remoteApi.hash)return;
    }catch{return;}
  }
  function sendRemote(payload){
    // No cookies, referrer, or browser-generated user identifier in anonymous page-load events.
    return fetch(remoteApi.href,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(payload),keepalive:true,credentials:'omit',referrerPolicy:'no-referrer',mode:'cors'}).catch(()=>{});
  }
  if(remote){
    const countLoad=()=>sendRemote({kind:'page_load',page});
    if(document.prerendering)document.addEventListener('prerenderingchange',countLoad,{once:true});else countLoad();
  }
  const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch{}};
  const uid=()=>{const a=new Uint8Array(16);crypto.getRandomValues(a);return Array.from(a,x=>x.toString(16).padStart(2,'0')).join('');};
  let consent=store(key), running=false, session, view, started=0, active=0, lastTick=0, depth=0, lastSection='start', queue=[], interval, obs, seen=new Set(), actions=new Map(), listeners=[], sendTimer, lastActivity=0;
  const now=()=>Date.now();
  function tab(){let t;try{t=JSON.parse(sessionStorage.getItem(tabKey)||'null');}catch{}if(!t||now()-t.time>1800000)t={id:uid(),time:now()};try{sessionStorage.setItem(tabKey,JSON.stringify(t));}catch{}return t.id;}
  function touch(){if(now()-lastActivity>1800000 && running){flush(true);stop();start();}lastActivity=now();try{sessionStorage.setItem(tabKey,JSON.stringify({id:session,time:lastActivity}));}catch{}}
  function add(kind,label,value=0){if(!running)return;queue.push({kind,label,value});if(queue.length>=20)flush();else if(!sendTimer)sendTimer=setTimeout(()=>{sendTimer=null;flush();},1000);}
  function flush(beacon=false){clearTimeout(sendTimer);sendTimer=null;if(!queue.length||!session)return;const batch=queue.splice(0,40);const data={session,view,page,events:batch};if(remote){sendRemote(data);return;}const payload=JSON.stringify(data);if(beacon&&navigator.sendBeacon&&navigator.sendBeacon('/api/portfolio-analytics',new Blob([payload],{type:'application/json'})))return;fetch('/api/portfolio-analytics',{method:'POST',headers:{'Content-Type':'application/json'},body:payload,keepalive:true,credentials:'same-origin'}).catch(()=>{});}
  const on=(el,type,fn,opts)=>{el.addEventListener(type,fn,opts);listeners.push(()=>el.removeEventListener(type,fn,opts));};
  const action=(label)=>{if(!running)return;touch();if(now()-(actions.get(label)||0)<1500)return;actions.set(label,now());add('action',label);};
  const sectionName=(el)=>{const copy=el.querySelector('.zebra-section-name, h2');return (el.dataset.analyticsSection||copy?.textContent||el.id||el.getAttribute('aria-label')||'').trim().replace(/[^a-zA-Z0-9 _-]/g,'').replace(/\s+/g,' ').slice(0,70);};
  const selectors={
    'zebra.html':'.zebra-case-film,.zebra-copy,.zebra-moodboard-grid,.zebra-logo-references,.zebra-badge-showcase,.zebra-stamp-interactive,.zebra-font-tester,.zebra-dna-showcase,.zebra-dna-mobile,.zebra-vimeo-case',
    'inni.html':'.inni-hero,.inni-overview,.inni-pearl,.inni-case-copy,.inni-moodboard,.inni-gradient,.inni-colors,.inni-type-custom,.inni-type-secondary,.inni-campaign,.inni-hanger-drawing,.inni-hanger,.inni-after-hanger'};
  const named={'.zebra-case-film':'Opening film','.zebra-moodboard-grid':'Moodboard','.zebra-logo-references':'Logo references','.zebra-badge-showcase':'Badges','.zebra-stamp-interactive':'Stamps interactive','.zebra-font-tester':'Typeface interactive','.zebra-dna-showcase':'DNA photos','.zebra-dna-mobile':'DNA photos','.zebra-vimeo-case':'Case film','.inni-hero':'Opening film','.inni-overview':'Introduction','.inni-pearl':'Association map','.inni-moodboard':'Moodboard','.inni-gradient':'Pattern film','.inni-colors':'Color palette','.inni-type-custom':'Custom Typeface','.inni-type-secondary':'Secondary Typeface','.inni-campaign':'Campaign posters','.inni-hanger-drawing':'Hanger drawing','.inni-hanger':'360 hanger','.inni-after-hanger':'Merch after hanger'};
  let sections=[];
  function sample(){if(!running||document.hidden)return;let h=window.innerHeight||1, total=Math.max(1,document.documentElement.scrollHeight-h);let d=Math.min(100,Math.max(0,Math.round(window.scrollY/total*100)));depth=Math.max(depth,d);let best=null,area=0;for(const el of sections){if(!el.getClientRects().length)continue;const r=el.getBoundingClientRect();const visible=Math.max(0,Math.min(h,r.bottom)-Math.max(0,r.top));if(visible>area){area=visible;best=el;}}if(best&&area>=Math.min(80,h*.15)){const label=sectionName(best);if(label&&label!==lastSection){lastSection=label;add('section',label);seen.add(label);}}}
  function checkpoint(){if(!running)return;const n=performance.now();if(!document.hidden)active+=Math.min(15000,Math.max(0,n-lastTick));lastTick=n;sample();add('progress',lastSection,depth);add('time','visible_seconds',Math.min(7200,Math.round(active/1000)));flush(true);}
  function start(){if(running)return;running=true;session=tab();view=uid();started=now();lastActivity=started;active=0;lastTick=performance.now();depth=0;lastSection='start';seen.clear();actions.clear();sections=[...document.querySelectorAll(selectors[page]||'main article, main section, article.work')];for(const el of sections){for(const [sel,label] of Object.entries(named))if(el.matches(sel)){el.dataset.analyticsSection=label;break;}}
    add('view',window.matchMedia('(max-width:800px)').matches?'mobile':'desktop');sample();
    let raf=0;on(window,'scroll',()=>{touch();if(!raf)raf=requestAnimationFrame(()=>{raf=0;sample();});},{passive:true});
    on(document,'visibilitychange',()=>{if(document.hidden){active+=Math.min(15000,Math.max(0,performance.now()-lastTick));checkpoint();}else{lastTick=performance.now();touch();sample();}});
    on(window,'pagehide',()=>checkpoint());on(window,'pageshow',e=>{if(e.persisted){stop();start();}});
    on(document,'click',e=>{if(!e.isTrusted)return;const el=e.target instanceof Element?e.target:null;if(!el||el.closest('#pa-consent,#pa-settings'))return;touch();const a=el.closest('a[href]');if(a){const raw=a.getAttribute('href')||'';if(raw.startsWith('mailto:'))action('Contact email');else if(/^https:\/\/t\.me\//.test(raw))action('Contact Telegram');else {const dest=new URL(a.href,location.href);if(dest.origin===location.origin&&pages.includes(pageFor(dest.pathname)))action('Open '+pageFor(dest.pathname).replace('.html',''));}}if(el.closest('.zebra-stamp-interactive'))action('Stamp click');if(el.closest('.zebra-font-palette'))action('Typeface color');if(el.closest('.inni-moodboard-thumb'))action('Moodboard select');if(el.closest('.inni-pearl'))action('Pearl interaction');},true);
    on(document,'input',e=>{if(!e.isTrusted||!(e.target instanceof Element))return;if(e.target.closest('.zebra-font-editor'))action('Typeface input');if(e.target.closest('.zebra-font-size-control'))action('Typeface size');},true);
    on(document,'pointerover',e=>{if(!e.isTrusted||!(e.target instanceof Element))return;const el=e.target.closest('.inni-moodboard-thumb,.zebra-moodboard-grid figure,.zebra-dna-card,.inni-pearl');if(!el||el.contains(e.relatedTarget))return;if(el.matches('.inni-pearl'))action('Pearl hover');else if(el.matches('.zebra-dna-card'))action('DNA hover');else action('Moodboard hover');},true);
    let drag=null, hoverX=null, hoverY=null;on(document,'pointerdown',e=>{if(e.isTrusted&&e.target instanceof Element&&e.target.closest('.inni-hanger'))drag={x:e.clientX,id:e.pointerId};},true);on(document,'pointermove',e=>{if(!e.isTrusted)return;if(drag&&e.pointerId===drag.id&&Math.abs(e.clientX-drag.x)>12){action('Hanger rotate');drag=null;}else if(e.pointerType==='mouse'&&e.target instanceof Element&&e.target.closest('.inni-hanger')){if(hoverX!==null&&Math.hypot(e.clientX-hoverX,e.clientY-hoverY)>15){action('Hanger rotate');hoverX=e.clientX;hoverY=e.clientY;}else if(hoverX===null){hoverX=e.clientX;hoverY=e.clientY;}}else{hoverX=hoverY=null;}},{passive:true});on(document,'pointerup',()=>{drag=null;});on(document,'pointercancel',()=>{drag=null;});on(document,'keydown',e=>{if(e.isTrusted&&e.target instanceof Element&&e.target.closest('.inni-hanger')&&['ArrowLeft','ArrowRight'].includes(e.key))action('Hanger rotate');});
    on(document,'wheel',e=>{if(e.isTrusted&&e.target instanceof Element){if(e.target.closest('.inni-moodboard-strip'))action('Moodboard scroll');if(e.target.closest('.zebra-badge-marquee-desktop,.zebra-badge-marquee-mobile'))action('Badge scroll');}},{passive:true});
    interval=setInterval(()=>{if(!document.hidden)checkpoint();},10000);
  }
  function stop(){running=false;clearInterval(interval);clearTimeout(sendTimer);sendTimer=null;listeners.forEach(f=>f());listeners=[];queue=[];}
  const css=document.createElement('style');css.textContent="#pa-consent{position:fixed;z-index:2147483640;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));width:min(480px,calc(100% - 24px));max-height:calc(100dvh - 24px);overflow:auto;display:grid;grid-template-columns:34% minmax(0,1fr);background:#fff;color:#000;border:1px solid #e8e8e8;border-radius:0;box-shadow:none;padding:0;box-sizing:border-box;text-align:left;font:400 15px/1.35 Inter,Arial,sans-serif;container-type:inline-size}#pa-consent *{box-sizing:border-box}#pa-consent .pa-art{display:grid;place-items:center;background:#E89BC5;min-width:0}#pa-consent .pa-art img{display:block;width:100%;height:auto;max-height:100%;object-fit:contain;pointer-events:none}#pa-consent .pa-content{position:relative;min-width:0;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding:clamp(14px,4cqw,20px);padding-top:clamp(25px,6cqw,29px);padding-bottom:clamp(14px,4cqw,20px)}#pa-consent h2{margin:0;color:#000;font:500 clamp(21px,5.8cqw,28px)/.99 Inter,Arial,sans-serif;letter-spacing:-.045em;background:none;padding:0;border:0;text-transform:none}#pa-consent .pa-description{margin:clamp(8px,2cqw,10px) 0 0;padding:0;color:#000;font:400 clamp(11px,2.5cqw,12px)/1.35 Inter,Arial,sans-serif;max-width:43em}#pa-consent .pa-buttons{display:flex;flex-wrap:wrap;gap:clamp(14px,4cqw,20px);margin-top:clamp(10px,3cqw,14px);border:0}#pa-consent button{appearance:none;display:inline-block;width:auto;min-width:0;margin:0;padding:0;border:0;border-radius:0;box-shadow:none;background:transparent;color:#000;cursor:pointer;font:400 clamp(16px,4cqw,20px)/1.2 Inter,Arial,sans-serif;text-align:left;text-decoration:underline;text-underline-offset:.18em;text-decoration-thickness:1px}#pa-consent .pa-close{position:absolute;top:clamp(6px,1.5cqw,13px);right:clamp(6px,1.5cqw,13px);width:25px;height:25px;text-align:center;text-decoration:none;font:500 23px/1 Inter,Arial,sans-serif}#pa-consent button:focus-visible{outline:2px solid #000;outline-offset:3px} @media(hover:hover){#pa-consent button:hover{background:#01AB3F}}#pa-settings{appearance:none;font:inherit;letter-spacing:inherit;text-decoration:none;color:inherit;background:transparent;border:0;border-radius:0;padding:0;cursor:pointer;display:block;margin:0;text-align:right}#pa-settings:focus-visible{outline:2px solid currentColor;outline-offset:3px}@media(hover:hover){#pa-settings:hover{opacity:.75;text-decoration:underline;text-underline-offset:.15em}}@media(max-width:600px){#pa-consent{right:max(8px,env(safe-area-inset-right));bottom:max(8px,env(safe-area-inset-bottom));width:min(360px,calc(100% - 16px));grid-template-columns:29% minmax(0,1fr)}#pa-consent .pa-content{padding:28px 12px 15px 14px}#pa-consent h2{font-size:clamp(18px,5.8cqw,23px);line-height:1.04}#pa-consent .pa-description{font-size:11px}#pa-consent .pa-buttons{gap:16px;margin-top:14px}#pa-consent button{font-size:17px}#pa-consent .pa-close{top:3px;right:3px;font-size:23px}}";css.textContent += "html.intro-pending #pa-consent{display:none!important}@media(prefers-reduced-motion:no-preference){#pa-consent{animation:pa-enter 240ms ease-out both}@keyframes pa-enter{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}}";css.textContent += "@media(min-width:601px){#pa-consent{width:min(600px,calc(100% - 24px));grid-template-columns:29.84375% minmax(0,1fr);min-height:187.5px}#pa-consent .pa-content{padding:12px 16px 13px 15px;justify-content:center}#pa-consent h2{font-size:25px;line-height:1;letter-spacing:-.04em;max-width:calc(100% - 28px)}#pa-consent .pa-title-tail{display:block}#pa-consent .pa-description{font-size:13px;line-height:1.33;margin-top:8px;max-width:none}#pa-consent .pa-buttons{gap:20px;margin-top:9px}#pa-consent button{font-size:16px;line-height:1.2}#pa-consent .pa-close{top:5px;right:8px;font-size:21px;line-height:1;width:25px;height:25px}#pa-consent .pa-art img{width:100%;height:auto;max-height:100%}}";document.head.append(css);
  function choose(v){consent=v;store(key,v);document.getElementById('pa-consent')?.remove();if(v==='yes')start();else{stop();try{sessionStorage.removeItem(tabKey);}catch{}}}
  function show(){if(document.getElementById('pa-consent'))return;const box=document.createElement('aside');box.id='pa-consent';box.setAttribute('aria-labelledby','pa-title');box.innerHTML="<div class=\"pa-art\" aria-hidden=\"true\"><img src=\"images/analytics-illustration.svg\" alt=\"\"></div><div class=\"pa-content\"><button type=\"button\" class=\"pa-close\" aria-label=\"Close and decline analytics\">×</button><h2 id=\"pa-title\">Wait! Can I collect <span class=\"pa-title-tail\">some analytics?</span></h2><p class=\"pa-description\">I count page loads anonymously. With your permission, I also collect scroll progress, viewing time and interactions for up to 90 days. No typed text or recordings. Change your choice in Analytics preferences.</p><div class=\"pa-buttons\"><button type=\"button\" data-choice=\"yes\">Allow</button><button type=\"button\" data-choice=\"no\">Decline</button></div></div>";box.querySelector('[data-choice=yes]').onclick=()=>choose('yes');box.querySelector('[data-choice=no]').onclick=()=>choose('no');box.querySelector('.pa-close').onclick=()=>choose('no');document.body.append(box);}
  const settings=document.createElement('button');settings.id='pa-settings';settings.type='button';settings.textContent='Analytics preferences';settings.onclick=show;(document.querySelector('.footer-analytics')||document.querySelector('footer')||document.body).append(settings);
  // Match the visible Archive link's right edge in every header layout.
  const footer=settings.closest('footer.bottom-bar');
  if(footer){
    const archiveLinks=[...document.querySelectorAll('header a[href="archive.html"]')];
    function alignFooter(){
      const link=archiveLinks.find(a=>a.getBoundingClientRect().width>0&&a.getClientRects().length);
      if(!link)return;
      const right=Math.max(0,footer.getBoundingClientRect().right-link.getBoundingClientRect().right);
      footer.style.setProperty('--footer-right',right+'px');
    }
    alignFooter();window.addEventListener('resize',alignFooter,{passive:true});window.addEventListener('pageshow',alignFooter);window.addEventListener('load',alignFooter);
    if(document.fonts)document.fonts.ready.then(alignFooter);
    if('ResizeObserver' in window){const ro=new ResizeObserver(alignFooter);ro.observe(document.documentElement);archiveLinks.forEach(a=>ro.observe(a));}
  }

  window.addEventListener('storage',e=>{if(e.key!==key)return;consent=e.newValue;if(consent==='yes'){document.getElementById('pa-consent')?.remove();start();}else{stop();try{sessionStorage.removeItem(tabKey);}catch{}if(consent==='no')document.getElementById('pa-consent')?.remove();else show();}});
  if(consent==='yes')start();else if(consent!=='no'){
    const root=document.documentElement;
    if(root.classList.contains('intro-pending')){
      const observer=new MutationObserver(()=>{
        if(root.classList.contains('intro-pending'))return;
        observer.disconnect();
        if(consent!=='yes'&&consent!=='no')show();
      });
      observer.observe(root,{attributes:true,attributeFilter:['class']});
    }else show();
  }
})();
