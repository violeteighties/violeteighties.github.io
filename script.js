const text=document.getElementById('aboutText');
const weight=document.getElementById('weight');
const size=document.getElementById('size');
// Keep the About me viewport above the fixed typography controls.
const controls=document.querySelector('.type-controls');
const profile=document.querySelector('.profile');
const controlsToggle=document.querySelector('.mobile-controls-toggle');
let sizeTouched=false;
let aboutMeasure=null;
function setAboutViewport(){
  const mobile=matchMedia('(max-width:800px)').matches;
  const scale=mobile?Math.max(.85,Math.min(1.25,window.innerWidth/411)):window.innerWidth/1920;
  let safeTop=controls.getBoundingClientRect().top;
  if(controlsToggle&&controlsToggle.getClientRects().length&&getComputedStyle(controlsToggle).visibility!=='hidden'){
    safeTop=Math.min(safeTop,controlsToggle.getBoundingClientRect().top);
  }
  const available=Math.max(0,safeTop-text.getBoundingClientRect().top-Math.max(16,16*scale));
  text.style.setProperty('--about-viewport-height',available+'px');
  text.classList.add('about-safe-zone-ready');
  return available;
}
function updateAboutScrollAccess(){
  if(text.scrollHeight>text.clientHeight+1)text.tabIndex=0;
  else text.removeAttribute('tabindex');
}
function fitAboutText(){
  const mobile=matchMedia('(max-width:800px)').matches;
  const selectedMobile=mobile&&document.body.classList.contains('mobile-shell');
  const scale=selectedMobile?Math.max(.85,Math.min(1.25,window.innerWidth/411)):mobile?1:window.innerWidth/1920;
  const requested=selectedMobile?(sizeTouched?Number(size.value):46.09)*scale:mobile&&!sizeTouched?Math.max(28,Math.min(46,window.innerWidth*.08)):Number(size.value)*scale;
  const available=setAboutViewport();
  // After a deliberate Size input, use the requested font size instead of
  // squeezing the entire paragraph into the viewport. It can scroll independently.
  if(sizeTouched){
    text.classList.add('about-user-size');
    text.style.fontSize=requested+'px';
    updateAboutScrollAccess();
    return;
  }
  function fits(px){
    text.style.fontSize=px+'px';
    const measured=aboutMeasure||text;
    if(aboutMeasure){measured.style.fontSize=px+'px';measured.style.fontWeight=text.style.fontWeight;}
    return measured.scrollHeight<=Math.ceil(available)+1&&measured.scrollWidth<=measured.clientWidth+1;
  }
  if(!fits(requested)){
    let low=1,high=requested;
    for(let i=0;i<16;i++){
      const mid=(low+high)/2;
      if(fits(mid))low=mid;else high=mid;
    }
    text.style.fontSize=low+'px';
  }
  updateAboutScrollAccess();
}
weight.addEventListener('change',()=>{text.style.fontWeight=weight.value;fitAboutText();});
size.addEventListener('input',()=>{sizeTouched=true;fitAboutText();});
window.addEventListener('resize',fitAboutText);
if(document.fonts)document.fonts.ready.then(fitAboutText);
if('ResizeObserver' in window){
  const resizeObserver=new ResizeObserver(fitAboutText);
  resizeObserver.observe(profile);
  resizeObserver.observe(controls);
}
fitAboutText();
// Missing media are left blank until the original assets are supplied.
for(const slot of document.querySelectorAll('[data-file]')){const img=new Image();img.onload=()=>{slot.append(img);slot.classList.add('loaded')};img.alt='';img.src='images/'+slot.dataset.file;}
// This review build only includes Main. Other links work when those pages are added.
for(const a of document.querySelectorAll('[data-unavailable]')){a.addEventListener('click',e=>{e.preventDefault();});a.setAttribute('aria-disabled','true');}
if(matchMedia('(prefers-reduced-motion: reduce)').matches)for(const v of document.querySelectorAll('video')){v.autoplay=false;v.pause();}

// Carousel wheel navigation. Seek the existing loop instead of restarting it.
for (const strip of document.querySelectorAll('.strip')) {
  const track = strip.querySelector('.slavmo-track, .sos-track, .yandex-track, .hh-track, .salmon-track, .pari-track, .pik-track, .generative-track');
  strip.addEventListener('wheel', event => {
    // Leave browser zoom and already handled gestures alone.
    if (event.ctrlKey || event.metaKey || event.defaultPrevented || !event.cancelable) return;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const pixels = delta * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? strip.clientWidth : 1);
    if (!pixels) return;
    const animation = track && typeof track.getAnimations === 'function'
      ? track.getAnimations().find(a => a.animationName === 'slavmo-loop' || a.animationName === 'sos-loop' || a.animationName === 'salmon-loop' || a.animationName === 'pari-loop' || a.animationName === 'pik-loop' || a.animationName === 'generative-loop')
      : null;
    if (animation && animation.effect) {
      const duration = Number(animation.effect.getTiming().duration);
      const distance = track.getBoundingClientRect().width / 2;
      if (duration > 0 && distance > 0) {
        event.preventDefault();
        const time = Number(animation.currentTime) || 0;
        const next = time + pixels / distance * duration;
        // Wrap in either direction without jumping at the end of the sequence.
        animation.currentTime = ((next % duration) + duration) % duration;
        return;
      }
    }
    // Native strips (including reduced-motion mode) remain manually scrollable.
    const max = strip.scrollWidth - strip.clientWidth;
    if (max > 0 && ((pixels > 0 && strip.scrollLeft < max - 1) ||
                    (pixels < 0 && strip.scrollLeft > 1))) {
      event.preventDefault();
      strip.scrollLeft += pixels;
    }
  }, { passive: false });
}


// About me: show the greeting on page entry and on a return to the top.
if (text && profile && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const originalMarkup = text.innerHTML;
  const originalLines = Array.from(text.querySelectorAll('span'), span => span.textContent);
  const greetingLines = ["Hi, I'm Vitya.", 'Nice to meet you!'];
  const lengthOf = lines => lines.reduce((total, line) => total + line.length, 0);
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  let run = 0;

  function renderLines(lines, count) {
    const fragment = document.createDocumentFragment();
    let remaining = count;
    for (const line of lines) {
      if (remaining <= 0) break;
      const span = document.createElement('span');
      span.textContent = line.slice(0, remaining);
      fragment.append(span);
      remaining -= line.length;
    }
    text.replaceChildren(fragment);
  }
  async function erase(lines, id) {
    for (let n = lengthOf(lines) - 1; n >= 0; n--) {
      if (id !== run) return;
      renderLines(lines, n);
      await delay(18);
    }
  }
  async function write(lines, id) {
    for (let n = 1; n <= lengthOf(lines); n++) {
      if (id !== run) return;
      renderLines(lines, n);
      await delay(32);
    }
  }
  function waitForIntro() {
    const root = document.documentElement;
    if (!root.classList.contains('intro-pending')) return Promise.resolve();
    return new Promise(resolve => {
      const observer = new MutationObserver(() => {
        if (!root.classList.contains('intro-pending')) {
          observer.disconnect();
          resolve();
        }
      });
      observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    });
  }
  async function greet(animateEntry = false) {
    const id = ++run;
    text.scrollTop = 0;
    const visibleLines = Array.from(text.querySelectorAll('span'), span => span.textContent);
    // Keep font fitting based on the approved, complete description.
    if (!aboutMeasure) {
      aboutMeasure = text.cloneNode(false);
      aboutMeasure.innerHTML = originalMarkup;
      aboutMeasure.removeAttribute('id');
      aboutMeasure.setAttribute('aria-hidden', 'true');
      aboutMeasure.style.visibility = 'hidden';
      aboutMeasure.style.pointerEvents = 'none';
      profile.append(aboutMeasure);
    }
    if (!animateEntry) renderLines(greetingLines, lengthOf(greetingLines));
    fitAboutText();
    try {
      await waitForIntro();
      if (id !== run) return;
      if (animateEntry) {
        await erase(visibleLines, id);
        await delay(120);
        if (id !== run) return;
        await write(greetingLines, id);
        if (id !== run) return;
      }
      await delay(1500);
      if (id !== run) return;
      await erase(greetingLines, id);
      await delay(120);
      if (id !== run) return;
      await write(originalLines, id);
    } finally {
      if (id === run) {
        text.innerHTML = originalMarkup;
        aboutMeasure.remove();
        aboutMeasure = null;
        fitAboutText();
      }
    }
  }
  // Re-arm only after leaving the very top; prevent repeated scroll/hover triggers.
  let awayFromTop = window.scrollY > 24;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (y > 24) awayFromTop = true;
    else if (y <= 1 && awayFromTop) {
      awayFromTop = false;
      greet(true);
    }
  }, { passive: true });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      awayFromTop = window.scrollY > 24;
      greet();
    }
  });
  greet();
}

// Coming soon: toggle only the explicitly marked project covers.
(()=>{
  const covers=[...document.querySelectorAll('.coming-soon-media')];
  if(!covers.length)return;
  const set=(cover,open)=>{cover.classList.toggle('is-coming-soon',open);cover.setAttribute('aria-pressed',String(open));};
  const toggle=cover=>{const open=!cover.classList.contains('is-coming-soon');covers.forEach(item=>set(item,item===cover&&open));};
  for(const cover of covers){
    cover.setAttribute('role','button');
    cover.setAttribute('aria-label',(cover.closest('.work')?.querySelector('h2')?.innerText||'Project').trim()+': Coming soon');
    set(cover,false);
    cover.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();if(!event.repeat)toggle(cover);}});
  }
  document.addEventListener('click',event=>{
    const cover=event.target.closest('.coming-soon-media');
    if(cover&&covers.includes(cover)){toggle(cover);return;}
    covers.forEach(item=>set(item,false));
  });
  document.addEventListener('keydown',event=>{if(event.key==='Escape')covers.forEach(item=>set(item,false));});
})();
