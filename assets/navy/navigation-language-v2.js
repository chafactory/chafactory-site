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
  // Read the visible section at the time of the switch. The hash may be stale after scrolling.
  const mast = document.querySelector('.mast');
  const sections = Array.from(document.querySelectorAll(
    'main section[id], #hp-album-title, #brand-details article[id], details[id]'
  ));
  function currentSection() {
    const top = mast ? mast.getBoundingClientRect().bottom : 0;
    const mark = top + Math.min(130, (innerHeight - top) * .2);
    const stacked = matchMedia('(max-width:780px)').matches;
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    let id = 'top', best = -Infinity;
    for (const el of sections) {
      if (el.tagName === 'DETAILS' && !el.open) continue;
      if (!stacked && el.id === 'hp-album-title') continue;
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
      const limit = Math.max(mark, top+margin+24);
      // On desktop two columns can be in view at once. Prefer an explicit jump
      // only while the linked section is still aligned under the header.
      if (location.hash === '#' + el.id && Math.abs(box.top - top - margin - 12) < 20) {
        id = el.id;
        break;
      }
      if (box.top <= limit && box.top > best) {
        best = box.top;
        id = el.id;
      }
    }
    // Policy sections may be shorter than the viewport at the very end of the page.
    for (const policy of document.querySelectorAll('#legal[open], #privacy[open]')) {
      const rect = policy.getBoundingClientRect();
      if (rect.bottom > top && rect.top < innerHeight &&
          (rect.top <= mark || location.hash === '#' + policy.id)) id = policy.id;
    }
    if (atEnd && !document.querySelector('#legal[open], #privacy[open]')) {
      if (location.hash === '#company' && document.getElementById('company').getBoundingClientRect().bottom > top) return 'company';
      return 'contact';
    }
    if (id === 'support') return 'contact';
    if (id === 'about' || id === 'sales') return 'business';
    return id;
  }
  for (const a of links) {
    if (a.dataset.lang !== document.documentElement.lang) {
      const syncTarget = () => { a.hash = currentSection(); };
      for (const type of ['focus', 'pointerdown', 'contextmenu', 'click']) {
        a.addEventListener(type, syncTarget);
      }
    }
    a.addEventListener('click',event => {
      try { localStorage.setItem('chafactory-lang', a.dataset.lang); } catch {}
      if (a.dataset.lang === document.documentElement.lang && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        if (location.hash !== '#top') history.replaceState(history.state, '', '#top');
        window.scrollTo({top:0,left:0,behavior:'instant'});
      }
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
  window.addEventListener('hashchange', reveal);
  if(location.hash) reveal();
})();
