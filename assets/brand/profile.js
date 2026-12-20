const box=document.querySelector('dialog'), links=[...document.querySelectorAll('.gallery a')], image=box.querySelector('img'), count=box.querySelector('output');let pos=0,trigger;
function draw(){const link=links[pos];image.src=link.href;image.alt=link.getAttribute('aria-label');count.textContent=(pos+1)+' / '+links.length;}
function step(x){pos=(pos+x+links.length)%links.length;draw();}
links.forEach((link,i)=>link.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||typeof box.showModal!=='function')return;e.preventDefault();trigger=link;pos=i;draw();box.showModal();}));
box.querySelector('[data-prev]').onclick=()=>step(-1);box.querySelector('[data-next]').onclick=()=>step(1);
box.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1);}});
box.addEventListener('close',()=>trigger?.focus());