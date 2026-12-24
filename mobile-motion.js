/* Mobile listings: native swipe with a continuous, seamless auto-scroll. */
(() => {
  const mobile = matchMedia('(max-width: 800px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const strips = Array.from(document.querySelectorAll('.mobile-shell .works .strip'));
  if (!strips.length || !Element.prototype.animate) return;
  const states = new Map();
  const SPEED = 32; // CSS pixels per second.
  const RESUME_DELAY = 1500;
  const shift = x => `translate3d(${-x}px,0,0)`;
  const mod = (x, n) => ((x % n) + n) % n;

  function setup(strip) {
    const track = strip.firstElementChild;
    const first = track && track.firstElementChild;
    if (!first || !/-sequence(?:\s|$)/.test(first.className) || track.children.length < 2) return;
    const original = Array.from(track.children);
    const copy = () => {
      const node = first.cloneNode(true);
      node.classList.add('mobile-auto-copy');
      node.setAttribute('aria-hidden', 'true');
      for (const v of node.querySelectorAll('video')) {
        v.muted = v.defaultMuted = true;
        v.playsInline = true;
        v.controls = false;
      }
      return node;
    };
    const before = copy(), after = copy();
    strip.classList.add('mobile-auto-strip');
    track.classList.add('mobile-auto-track');
    track.replaceChildren(before, first, after);
    const s = {strip, track, first, after, original, period: 0, animation:null, phase:0,
      touching:false, manual:false, timer:0, disposed:false, visible:!('IntersectionObserver' in window)};
    states.set(strip, s);
    function phase() {
      if (!s.period) return 0;
      if (s.manual) return mod(strip.scrollLeft-s.period,s.period);
      const t=s.animation?.currentTime;
      return typeof t==='number' ? mod(t*SPEED/1000,s.period) : s.phase;
    }
    function cancel() { s.animation?.cancel(); s.animation=null; }
    function visibility() {
      if (!s.animation) return;
      if (s.visible && !document.hidden) s.animation.play(); else s.animation.pause();
    }
    function auto(p) {
      if (!s.period || s.disposed) return;
      clearTimeout(s.timer); cancel(); s.manual=false; s.phase=mod(p,s.period);
      strip.scrollLeft=0;
      s.animation=track.animate([{transform:shift(s.period)},{transform:shift(2*s.period)}],
        {duration:s.period/SPEED*1000,iterations:Infinity,easing:'linear'});
      s.animation.currentTime=s.phase/SPEED*1000;
      visibility();
    }
    function manual() {
      if (s.manual || !s.period) return;
      const p=phase(); cancel(); s.manual=true; strip.scrollLeft=s.period+p;
    }
    function schedule() {
      clearTimeout(s.timer);
      if (!s.touching && s.manual && !s.disposed) s.timer=setTimeout(()=>{
        if (!s.touching && s.manual) auto(phase());
      },RESUME_DELAY);
    }
    function measure() {
      const period=after.getBoundingClientRect().left-first.getBoundingClientRect().left;
      if (!(period>0) || Math.abs(period-s.period)<0.1) return;
      const fraction=s.period ? phase()/s.period : 0;
      s.period=period;
      if (s.manual) strip.scrollLeft=period+fraction*period; else auto(fraction*period);
    }
    s.measure=measure; s.visibility=visibility;
    measure();
    const start=()=>{s.touching=true;clearTimeout(s.timer);manual();};
    const end=()=>{s.touching=false;schedule();};
    const onScroll=()=>{if(s.manual && !s.touching) schedule();};
    const wheel=()=>{manual();schedule();};
    const down = e => { if (e.pointerType === 'mouse') start(); };
    const up = e => { if (e.pointerType === 'mouse' && s.touching) end(); };
    const listeners = [
      [strip, 'touchstart', start], [strip, 'touchend', end],
      [strip, 'touchcancel', end], [strip, 'scroll', onScroll],
      [strip, 'wheel', wheel], [strip, 'pointerdown', down],
      [window, 'pointerup', up], [window, 'pointercancel', up]
    ];
    for (const [el, type, fn] of listeners) el.addEventListener(type, fn, {passive: true});
    if ('ResizeObserver' in window) {
      s.resize = new ResizeObserver(measure);
      s.resize.observe(first);
      s.resize.observe(strip);
    }
    if ('IntersectionObserver' in window) {
      s.intersection = new IntersectionObserver(entries => {
        s.visible = entries[0].isIntersecting; visibility();
      });
      s.intersection.observe(strip);
    }
    s.cleanup = () => {
      s.disposed=true; clearTimeout(s.timer); cancel();
      for (const [el, type, fn] of listeners) el.removeEventListener(type, fn);
      s.resize?.disconnect();
      s.intersection?.disconnect();
      track.replaceChildren(...original);
      track.classList.remove('mobile-auto-track');
      strip.classList.remove('mobile-auto-strip');
      strip.scrollLeft = 0;
    };
  }
  function sync() {
    if (mobile.matches && !reduced.matches) {
      for (const strip of strips) if (!states.has(strip)) setup(strip);

    } else {

      for (const s of states.values()) s.cleanup();
      states.clear();
    }
  }
  for (const mq of [mobile, reduced]) {
    if (mq.addEventListener) mq.addEventListener('change', sync);
    else mq.addListener(sync);
  }
  window.addEventListener('resize', () => { for (const s of states.values()) s.measure(); });
  window.addEventListener('pageshow', () => { for (const s of states.values()) s.measure(); });
  document.addEventListener("visibilitychange",()=>{for(const s of states.values())s.visibility();});
  sync();
})();

/* Mobile video covers: a persistent poster, then decoded video or loaded animation. */
(() => {
  const mobile = matchMedia('(max-width:800px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const names = new Set(['zebra-hero','zebra-case','inni','filtr','yandex-01','hh-01','salmon-01','salmon-03','dream-pole','archive-05','inni-project','inni-gradient-1080']);
  const states = new Map(), targets = new Map(), preloads = new Map();
  function loadImage(src) {
    if (!preloads.has(src)) {
      const img = new Image(); img.decoding='async';
      const promise=new Promise(resolve=>{img.onload=()=>resolve(true);img.onerror=()=>resolve(false);img.src=src;});
      preloads.set(src,promise);
    }
    return preloads.get(src);
  }
  const active=s=>mobile.matches&&!reduced.matches&&s.visible&&!document.hidden&&s.frame.isConnected;
  const observer='IntersectionObserver' in window?new IntersectionObserver(entries=>{
    for(const e of entries){const s=targets.get(e.target);if(s){s.visible=e.isIntersecting&&e.intersectionRatio>0;update(s);}}
  },{threshold:[0,0.01]}):null;
  const warmObserver='IntersectionObserver' in window?new IntersectionObserver(entries=>{
    for(const e of entries){const s=targets.get(e.target);if(s&&e.isIntersecting&&!document.hidden&&!reduced.matches)prepare(s);}
  },{rootMargin:'320px 140px',threshold:0}):null;
  const clear=s=>{clearTimeout(s.timer);s.timer=0;};
  function prepare(s){if(s.started||!mobile.matches||reduced.matches)return;s.started=true;s.video.preload='auto';s.video.src='images/mobile-video/'+s.name+'.mp4';s.video.load();}
  function originalSource(s){
    const v=s.video,source=s.original;
    if(!source||s.triedOriginal)return false;
    s.triedOriginal=true;clear(s);s.pending=false;s.generation++;v.src=source;v.load();if(active(s))update(s);return true;
  }
  function showPoster(s) {s.frame.classList.remove('motion-playing');if(s.img.getAttribute('src')!==s.poster)s.img.src=s.poster;}
  function fallback(s) {
    clear(s);s.pending=false;s.blocked=true;s.generation++;s.frame.classList.remove('motion-playing');s.video.pause();
    if(!active(s))return;
    const generation=s.generation;
    loadImage(s.animation).then(ok=>{if(ok&&generation===s.generation&&active(s)&&s.blocked)s.img.src=s.animation;});
  }
  function update(s) {
    if(!active(s)){
      clear(s);s.pending=false;s.generation++;s.video.pause();
      if(s.blocked||reduced.matches)showPoster(s);
      return;
    }
    if(s.blocked){if(s.img.getAttribute('src')!==s.animation){const generation=s.generation;loadImage(s.animation).then(ok=>{if(ok&&generation===s.generation&&active(s))s.img.src=s.animation;});}return;}
    if(s.pending||(!s.video.paused&&s.frame.classList.contains('motion-playing')))return;
    const v=s.video,generation=++s.generation;
    s.pending=true;
    prepare(s);
    const fail=()=>{if(generation===s.generation&&active(s))fallback(s);};
    s.timer=setTimeout(fail,9000);
    try{Promise.resolve(v.play()).catch(fail);}catch(e){fail();}
  }
  function register(v) {
    if(states.has(v))return;
    const source=v.getAttribute('data-src')||v.getAttribute('src')||v.querySelector('source[data-src$="1080.mp4"],source[src$="1080.mp4"]')?.getAttribute('data-src')||v.querySelector('source[src$="1080.mp4"]')?.getAttribute('src');
    const name=source?.split('?')[0].split('/').pop().replace(/\.[^.]+$/,'');if(!names.has(name))return;
    const attrs={};for(const key of ['src','poster','preload','autoplay','webkit-playsinline'])attrs[key]=v.getAttribute(key);
    const frame=document.createElement('span');frame.className='motion-frame';
    if(v.hasAttribute('aria-hidden'))frame.setAttribute('aria-hidden',v.getAttribute('aria-hidden'));
    const poster=attrs.poster||'images/motion/'+name+'-still.webp';
    const img=document.createElement('img');img.className='motion-poster';img.alt=v.getAttribute('aria-label')||'';img.draggable=false;img.loading='lazy';img.decoding='async';img.src=poster;
    const s={video:v,frame,img,poster,animation:'images/motion/'+name+'.webp',name,attrs,original:source,triedOriginal:false,visible:!observer,blocked:false,started:false,pending:false,generation:0,timer:0};
    states.set(v,s);targets.set(frame,s);
    v.autoplay=false;v.pause();v.muted=v.defaultMuted=true;v.playsInline=true;v.loop=true;v.controls=false;v.preload='none';
    v.setAttribute('webkit-playsinline','');v.classList.add('mobile-managed-video');v.poster=poster;
    if(v.hasAttribute('src')){v.removeAttribute('src');v.load();}
    for(const source of v.querySelectorAll('source[data-src]'))source.removeAttribute('src');
    // Keep an actual image in the layout even if WebKit refuses to display a video frame.
    v.replaceWith(frame);frame.append(img,v);
    s.playing=()=>{
      if(!active(s)||s.blocked)return;
      const generation=s.generation;
      const reveal=()=>{if(generation===s.generation&&active(s)&&!s.blocked&&!v.paused&&v.readyState>=2){clear(s);s.pending=false;frame.classList.add('motion-playing');}};
      if(typeof v.requestVideoFrameCallback==='function')v.requestVideoFrameCallback(reveal);else reveal();
    };
    s.error=()=>{if(s.started&&!s.blocked&&!originalSource(s)&&active(s))fallback(s);};
    s.waiting=()=>{if(active(s)&&!s.blocked){clear(s);s.pending=true;const generation=s.generation;s.timer=setTimeout(()=>{if(generation===s.generation&&active(s))fallback(s);},9000);}};
    s.pause=()=>{if(active(s)&&!s.blocked&&!s.pending){frame.classList.remove('motion-playing');update(s);}};
    v.addEventListener('playing',s.playing);v.addEventListener('waiting',s.waiting);v.addEventListener('error',s.error);v.addEventListener('pause',s.pause);
    observer?.observe(frame);warmObserver?.observe(frame);update(s);
  }
  function restore(s){
    clear(s);s.generation++;observer?.unobserve(s.frame);warmObserver?.unobserve(s.frame);targets.delete(s.frame);
    const v=s.video;v.removeEventListener('playing',s.playing);v.removeEventListener('waiting',s.waiting);v.removeEventListener('error',s.error);v.removeEventListener('pause',s.pause);v.pause();
    if(s.frame.isConnected)s.frame.replaceWith(v);v.classList.remove('mobile-managed-video');
    for(const [key,val] of Object.entries(s.attrs)){if(val===null)v.removeAttribute(key);else v.setAttribute(key,val);}
    v.load();states.delete(v);
  }
  function sync(){
    if(!mobile.matches){for(const s of Array.from(states.values()))restore(s);return;}
    for(const s of Array.from(states.values()))if(!s.frame.isConnected)restore(s);
    for(const v of document.querySelectorAll('video[autoplay],video[data-portfolio-video]'))register(v);
    for(const s of states.values())update(s);
  }
  for(const mq of [mobile,reduced]){if(mq.addEventListener)mq.addEventListener('change',sync);else mq.addListener(sync);}
  document.addEventListener('visibilitychange',()=>{for(const s of states.values())update(s);});
  window.addEventListener('pageshow',sync);
  sync();
  window.portfolioMediaReady=()=>Promise.resolve();
})();
