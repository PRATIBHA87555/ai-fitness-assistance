/* Light / dark theme toggle. Remembers the choice; follows the device setting until you pick one. */
(()=>{const r=document.documentElement,k="fs_theme";let t;try{t=localStorage.getItem(k)}catch(e){}
if(t)r.dataset.theme=t;
const dark=()=>r.dataset.theme?r.dataset.theme=="dark":matchMedia("(prefers-color-scheme:dark)").matches;
const A='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
const ic=()=>dark()?A+'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>':A+'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
addEventListener("DOMContentLoaded",()=>{const nav=document.querySelector("nav");if(!nav)return;
  let box=nav.querySelector(".nav-r");if(!box){box=document.createElement("div");box.className="nav-r";box.append(...[...nav.children].slice(1));nav.append(box)}
  const b=document.createElement("button");b.className="tgl";b.type="button";b.setAttribute("aria-label","Toggle dark mode");
  const u=()=>{b.innerHTML=ic();b.title=dark()?"Switch to light mode":"Switch to dark mode"};u();
  b.onclick=()=>{const n=dark()?"light":"dark";r.dataset.theme=n;try{localStorage.setItem(k,n)}catch(e){}u()};
  box.append(b);

  // Highlight active navigation link
  const curFile=(location.pathname.split("/").pop()||"index.html").replace(/\.html$/,"")||"index";
  box.querySelectorAll("a.h").forEach(a=>{
    const href=(a.getAttribute("href")||"").replace(/^\//,"").replace(/\.html$/,"")||"index";
    if(href===curFile)a.setAttribute("aria-current","page");
  });

  // Mobile slide-down menu drawer (only displayed <= 860px)
  const mb=document.createElement("button");mb.className="fs-mob-btn";mb.type="button";
  mb.setAttribute("aria-label","Open navigation menu");mb.setAttribute("aria-expanded","false");
  mb.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  box.append(mb);

  const drawer=document.createElement("div");drawer.id="fsMobDrawer";drawer.className="fs-mob-drawer";drawer.hidden=true;
  drawer.innerHTML=`
    <a href="index.html">Home</a>
    <a href="plan.html">Workout &amp; Meal Plan</a>
    <a href="scanner.html">AI Meal Photo Scanner</a>
    <a href="progress.html">Progress &amp; Hydration</a>
    <a href="nutrition.html">Indian Nutrition Guide</a>
    <a href="calculator.html">Body &amp; TDEE Calculator</a>
    <a href="demos.html">Exercise Videos (27)</a>
    <a href="experts.html">Nearby Specialists &amp; Gyms</a>
    <a href="pricing.html" class="fs-mob-pro">FitSaathi Pro &amp; Pricing</a>
  `;
  nav.insertAdjacentElement("afterend",drawer);
  const toggleDrawer=force=>{
    const open=force!=null?force:drawer.hidden;
    drawer.hidden=!open;
    mb.setAttribute("aria-expanded",String(open));
    mb.innerHTML=open
      ?'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>'
      :'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  };
  mb.onclick=e=>{e.stopPropagation();toggleDrawer()};
  drawer.onclick=e=>{if(e.target.tagName==="A")toggleDrawer(false)};
  document.addEventListener("click",e=>{if(!drawer.hidden&&!drawer.contains(e.target)&&!mb.contains(e.target))toggleDrawer(false)});

  // Smooth scroll-reveal animations
  const rev=[...document.querySelectorAll(".fs-reveal")];
  if(rev.length){
    const reduce=matchMedia("(prefers-reduced-motion:reduce)").matches||!("IntersectionObserver" in window);
    if(reduce){rev.forEach(el=>el.classList.add("is-in"))}
    else{
      const io=new IntersectionObserver(entries=>{
        entries.forEach(en=>{if(en.isIntersecting){en.target.classList.add("is-in");io.unobserve(en.target)}});
      },{threshold:0.08,rootMargin:"0px 0px -32px 0px"});
      rev.forEach((el,idx)=>{if(idx===0)el.classList.add("is-in");else io.observe(el)});
    }
  }
})})();
