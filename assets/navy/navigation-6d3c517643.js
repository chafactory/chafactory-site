(function () {
  'use strict';
  const toggle = document.querySelector('.hamburger');
  const drawer = document.getElementById('mobile-nav');
  function expand(open) {
    drawer.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  }
  function reveal() {
    const section = document.getElementById(location.hash.slice(1));
    if (!section || (!section.matches('details') && !section.closest('details'))) return;
    let el = section;
    while (el) {
      if (el.tagName === 'DETAILS') el.open = true;
      el = el.parentElement;
    }
    section.scrollIntoView({block:'start'});
  }
  const links = Array.from(document.querySelectorAll('.language a[data-lang]'));
  function setDestinations() {
    for (const a of links) {
      const target = a.dataset.lang;
      let hash = location.hash;
      if ((target === 'ja' && hash === '#sales') || (target === 'ko' && hash === '#support')) hash = '#business';
      a.href = '/' + target + '/' + hash;
    }
  }
  for (const a of links) {
    a.addEventListener('click',() => {
      try { localStorage.setItem('chafactory-lang', a.dataset.lang); } catch {}
    });
  }
  toggle.addEventListener('click',()=>expand(drawer.hidden));
  document.addEventListener('click',event=>{
    if (!drawer.hidden && !toggle.contains(event.target)) expand(false);
    const link = event.target.closest('a[href^="#"]');
    if (link && link.hash && link.hash === location.hash) reveal();
  });
  document.addEventListener('keydown',event=>{
    if (event.key === 'Escape' && !drawer.hidden) {expand(false);toggle.focus();}
  });
  window.addEventListener('resize',()=>{if (window.innerWidth>780) expand(false);});
  window.addEventListener('hashchange',()=>{setDestinations();reveal();});
  setDestinations();
  if(location.hash) reveal();
})();
