/* Mobile section selector: the active page is the closed selector. */
(()=>{
  const button=document.querySelector('.mobile-menu-toggle');
  const nav=document.querySelector('.mobile-section-nav');
  if(!button||!nav)return;
  const mobile=matchMedia('(max-width:800px)');
  function setOpen(open){button.setAttribute('aria-expanded',String(open));nav.classList.toggle('mobile-menu-open',open);}
  button.addEventListener('click',()=>setOpen(button.getAttribute('aria-expanded')!=='true'));
  nav.addEventListener('click',e=>{const link=e.target.closest('a');if(mobile.matches&&link){setOpen(false);if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&e.button===0){e.preventDefault();const url=new URL(link.href,location.href);url.searchParams.set('mobile','5');location.href=url.href;}}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&button.getAttribute('aria-expanded')==='true'){setOpen(false);button.focus();}});
  window.addEventListener('pageshow',()=>setOpen(false));
  const onResize=()=>{if(!mobile.matches)setOpen(false);};
  if(mobile.addEventListener)mobile.addEventListener('change',onResize);else mobile.addListener(onResize);
})();
