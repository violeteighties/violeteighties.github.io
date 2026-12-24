/* Portfolio: load moving media near the viewport and pause it outside the viewport. */
(()=>{
  'use strict';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const hasIO='IntersectionObserver' in window;
  const videos=new Map(), tracks=new Map();
  const active=()=>!document.hidden&&!reduced.matches;
  const managed=v=>v.isConnected&&!v.classList.contains('mobile-managed-video');
  function prepare(v,s){
    if(!managed(v)||!active()||!s.near&&!s.visible)return;
    const src=v.getAttribute('data-src');
    let changed=false;
    v.autoplay=false;v.muted=v.defaultMuted=true;v.playsInline=true;
    v.preload='auto';
    if(src&&v.getAttribute('src')!==src){v.setAttribute('src',src);changed=true;}
    for(const source of v.querySelectorAll('source[data-src]')){
      const url=source.getAttribute('data-src');
      if(source.getAttribute('src')!==url){source.setAttribute('src',url);changed=true;}
    }
    if(changed)v.load();
  }
  function syncVideo(v,s,manual=false){
    if(!managed(v))return;
    if(s.near||s.visible||manual)prepare(v,s);
    if((s.visible||manual)&&active()){
      if(v.paused&&!s.pending&&(!s.denied||manual)){
        s.pending=true;
        let result;
        try{result=v.play();}catch(e){s.denied=true;s.pending=false;return;}
        Promise.resolve(result).catch(e=>{if(e?.name==='NotAllowedError')s.denied=true;}).finally(()=>{s.pending=false;if(managed(v)&&(!s.visible||!active()))v.pause();});
      }
    }else if(!v.paused)v.pause();
  }
  const nearObserver=hasIO?new IntersectionObserver(es=>{for(const e of es){const s=videos.get(e.target);if(s){s.near=e.isIntersecting;syncVideo(e.target,s);}}},{rootMargin:'320px 140px',threshold:0}):null;
  const playObserver=hasIO?new IntersectionObserver(es=>{for(const e of es){const s=videos.get(e.target);if(s){s.visible=e.isIntersecting&&e.intersectionRatio>0;if(s.visible)s.denied=false;syncVideo(e.target,s);}}},{threshold:[0,0.01]}):null;
  function registerVideo(v){
    if(videos.has(v))return;
    const s={near:!hasIO,visible:!hasIO,pending:false,denied:false};videos.set(v,s);
    if(managed(v))v.autoplay=false;
    nearObserver?.observe(v);playObserver?.observe(v);syncVideo(v,s);
    if(v.id==='inniWebFilm'){
      const play=()=>{s.near=true;s.visible=true;syncVideo(v,s,true);};
      v.addEventListener('click',play);v.addEventListener('touchend',play,{passive:true});
    }
  }
  function syncTrack(track,s){
    // Remove our override when visible, preserving the original hover and reduced-motion CSS.
    if(!s.visible||!active()){track.style.animationPlayState='paused';track.style.willChange='auto';}
    else{track.style.removeProperty('animation-play-state');track.style.removeProperty('will-change');}
  }
  const trackObserver=hasIO?new IntersectionObserver(es=>{for(const e of es){for(const [track,s] of tracks)if(s.target===e.target){s.visible=e.isIntersecting;syncTrack(track,s);}}}):null;
  function scan(){
    for(const [v] of videos)if(!v.isConnected){nearObserver?.unobserve(v);playObserver?.unobserve(v);videos.delete(v);}
    for(const v of document.querySelectorAll('video[data-portfolio-video]'))registerVideo(v);
    for(const track of document.querySelectorAll('.sos-track,.slavmo-track,.yandex-track,.hh-track,.salmon-track,.pari-track,.pik-track,.generative-track,.zebra-badge-track')){
      if(tracks.has(track))continue;
      const target=track.closest('.strip,.zebra-badge-marquee,.zebra-badge-marquee-mobile')||track.parentElement;
      const s={target,visible:!hasIO};tracks.set(track,s);syncTrack(track,s);trackObserver?.observe(target);
    }
  }
  function refresh(){scan();for(const [v,s] of videos)syncVideo(v,s);for(const [track,s] of tracks)syncTrack(track,s);}
  scan();
  // The mobile carousel creates and removes clones at breakpoints. Observe only its video additions.
  const shell=document.querySelector('.works');
  if(shell&&'MutationObserver' in window)new MutationObserver(records=>{
    if(records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches('video,.motion-frame')||n.querySelector('video')))))scan();
  }).observe(shell,{childList:true,subtree:true});
  const mobile=matchMedia('(max-width:800px)');
  for(const mq of [mobile,reduced]){if(mq.addEventListener)mq.addEventListener('change',()=>requestAnimationFrame(refresh));else mq.addListener(()=>requestAnimationFrame(refresh));}
  document.addEventListener('visibilitychange',refresh);window.addEventListener('pageshow',refresh);

  function loadScript(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.head.append(s);});}
  function whenNear(selector,job,margin='650px'){
    const target=document.querySelector(selector);if(!target)return;
    let started=false;
    const start=()=>{if(started||!target.getClientRects().length)return;started=true;observer?.disconnect();Promise.resolve().then(job).catch(e=>console.warn('Optional portfolio media:',e));};
    const observer=hasIO?new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting))start();},{rootMargin:margin}):null;
    if(observer)observer.observe(target);else start();
    // A mobile-only/desktop-only section can become visible after a resize.
    target.addEventListener('pointerdown',start,{once:true,passive:true});
  }
  whenNear('.inni-pearl',()=>loadScript('inni-pearl.js?v=water-sphere-9'));
  whenNear('.inni-hanger',()=>Promise.all([loadScript('inni-hanger-data.js?v=2'),loadScript('inni-hanger.js?v=4')]),'850px');

  const game=document.querySelector('.inni-curator-world iframe');
  if(game){
    let visible=!hasIO;
    const send=()=>{try{game.contentWindow?.postMessage({type:'inni-game-visibility',visible:visible&&!document.hidden},location.origin);}catch(e){}};
    game.addEventListener('load',send);
    window.addEventListener('message',e=>{if(e.source===game.contentWindow&&e.origin===location.origin&&e.data?.type==='inni-game-ready')send();});
    if(hasIO)new IntersectionObserver(([e])=>{visible=e.isIntersecting;send();}).observe(game);
    document.addEventListener('visibilitychange',send);window.addEventListener('pageshow',send);send();
  }
})();
