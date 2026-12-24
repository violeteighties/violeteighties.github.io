(()=>{
  const root=document.documentElement, overlay=document.getElementById('portfolioIntro');
  if(!root.classList.contains('intro-pending')||!overlay)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let done=false;
  const finish=()=>{
    if(done)return;done=true;
    try{sessionStorage.setItem('portfolio-intro-seen','1')}catch(e){}
    overlay.classList.add('intro-complete');
    setTimeout(()=>{
      overlay.classList.add('intro-exit');
      setTimeout(()=>{root.classList.remove('intro-pending');overlay.remove()},reduced?0:360);
    },reduced?0:150);
  };
  const mobile=matchMedia('(max-width:800px)').matches;
  // The intro is a short brand transition, not a network barrier.
  setTimeout(finish,reduced?0:mobile?1100:1100);
  window.addEventListener('pageshow',event=>{if(event.persisted){root.classList.remove('intro-pending');overlay.remove();}});
})();
