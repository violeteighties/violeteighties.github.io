(() => {
  const footer = document.querySelector('footer.bottom-bar');
  if (!footer) return;
  const root = document.documentElement;
  const mobile = matchMedia('(max-width:800px)');
  const tint = document.createElement('div');
  tint.className = 'footer-browser-tint';
  tint.setAttribute('aria-hidden', 'true');
  document.body.appendChild(tint);
  let pending = false;
  function update() {
    pending = false;
    const scroller = document.scrollingElement || root;
    const viewport = window.visualViewport;
    const layoutBottom = scroller.scrollTop + scroller.clientHeight;
    const visualBottom = viewport ? scroller.scrollTop + viewport.offsetTop + viewport.height : layoutBottom;
    const viewportBottom = Math.max(layoutBottom, visualBottom);
    const remaining = scroller.scrollHeight - viewportBottom;
    const visible = footer.getBoundingClientRect().top < root.clientHeight;
    root.classList.toggle('footer-at-bottom', mobile.matches && visible && remaining <= 24);
  }
  function schedule() {
    if (!pending) { pending = true; requestAnimationFrame(update); }
  }
  addEventListener('scroll', schedule, {passive:true});
  addEventListener('resize', schedule, {passive:true});
  addEventListener('pageshow', schedule);
  addEventListener('load', schedule);
  mobile.addEventListener('change', schedule);
  if (window.visualViewport) {
    visualViewport.addEventListener('resize', schedule, {passive:true});
    visualViewport.addEventListener('scroll', schedule, {passive:true});
  }
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(document.body);
  update();
})();
