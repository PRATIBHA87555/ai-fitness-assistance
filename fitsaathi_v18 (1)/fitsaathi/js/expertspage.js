/* Doctors and Trainers page: filters FS_EXPERTS (js/experts.js) by concern and shows cards from health.js */
(()=>{
const $=s=>document.querySelector(s),H=window.FSHealth,M=q=>"https://www.google.com/maps/search/"+encodeURIComponent(q+" near me");
let A={},P=null;try{A=JSON.parse(localStorage.getItem("fs")||"{}");P=JSON.parse(localStorage.getItem("fs_plan")||"null")}catch(e){}
const G=[["All",null,null],["Knee, back or shoulder pain",["ortho","physio"],["rehab"]],["Heart or BP",["card","gp"],["medical"]],["Diabetes or thyroid",["diab","thy","diet"],["medical"]],["Breathing or asthma",["pulm"],["medical"]],["Weight or diet",["diet","gp"],["weight"]],["Pregnancy or surgery",["gyn","gp"],["medical","general"]],["General fitness",["gp"],["general"]]];
const CL={knee:"knee pain",back:"back pain",shoulder:"shoulder injury",bp:"high BP",diabetes:"diabetes",thyroid:"thyroid",asthma:"asthma",dr:"heart condition, pregnancy or surgery"};
let tab="d",gi=0;
const pr=H.profile(A,P&&P.ws&&P.ws.cat),cs=(A.cond||[]).filter(c=>CL[c]);
if(pr){const i=G.findIndex((g,j)=>j&&g[1]&&g[1].some(s=>pr.doc.includes(s)));if(i>0)gi=i}
$("#forYou").innerHTML=pr?`<b>Suggested for you</b><p>${cs.length?"Based on your profile ("+cs.map(c=>CL[c]).join(", ")+"), ":"Based on your profile, "}we picked the matching filter below. Please check with a doctor before intense exercise. This is not a diagnosis.</p>`:`<b>Choose your concern</b><p>Build your plan first for personal suggestions, or pick a concern below. This is not a diagnosis.</p>`;
$("#gr").innerHTML=G.map((g,i)=>`<button class="chip" type="button" data-i="${i}" aria-pressed="${i==gi}">${g[0]}</button>`).join("");
function draw(){
  const g=G[gi],X=window.FS_EXPERTS||{},d=tab=="d";
  const L=d?(X.doctors||[]).filter(e=>!g[1]||e.sp.some(s=>g[1].includes(s))):(X.trainers||[]).filter(e=>!g[2]||e.sp.some(s=>g[2].includes(s)||s=="general"));
  const isPro=window.FSPro&&FSPro.isPro(),fee=isPro?239:299;
  $("#list").innerHTML=L.map((e,idx)=>{
    const card=H.ec(e,d?e.sp.map(s=>H.DOC[s]).filter(Boolean).slice(0,2).join(", "):"Online trainer");
    return card.replace("</div></div>",`</div><div class="hbs" style="margin-top:8px"><button type="button" class="hb fs-book-btn" data-name="${e.n.replace(/"/g,"&quot;")}" data-role="${d?"Doctor":"Trainer"}">📅 Book Video Slot · ₹${fee}${isPro?" (Pro 20% off)":""}</button></div></div>`);
  }).join("")||"<p>No listed experts for this concern yet.</p>";
  $("#near").innerHTML=d?(g[1]||["gp"]).slice(0,3).map(k=>`<a class="hb" target="_blank" rel="noopener" href="${M(H.DOC[k])}">Find ${H.DOC[k]} near me</a>`).join(""):`<a class="hb" target="_blank" rel="noopener" href="${M(g[2]&&g[2][0]=="rehab"?"physiotherapist":"certified fitness trainer")}">Find a trainer near me</a>`;
  $("#tD").setAttribute("aria-pressed",d);$("#tT").setAttribute("aria-pressed",!d);
  document.querySelectorAll("#gr .chip").forEach(b=>b.setAttribute("aria-pressed",+b.dataset.i==gi));
  renderBookings();
}
function renderBookings(){
  let box=document.getElementById("fsBookingsBox");
  if(!box){box=document.createElement("div");box.id="fsBookingsBox";$("#near").insertAdjacentElement("afterend",box)}
  let list=[];try{list=JSON.parse(localStorage.getItem("fs_bookings")||"[]")}catch{}
  if(!list.length){box.innerHTML="";return}
  box.innerHTML=`<div class="card" style="margin-top:20px"><h3>Your Scheduled Consultations</h3>${list.map(b=>`<div class="row"><div><strong>${b.expert}</strong><br><small style="color:var(--muted)">${b.slot} · ₹${b.amount}</small></div><span class="tag">${b.status}</span></div>`).join("")}</div>`;
}
$("#list").onclick=e=>{
  const bk=e.target.closest(".fs-book-btn");
  if(!bk)return;
  const isPro=window.FSPro&&FSPro.isPro();
  const planId=isPro?"expert_consult_pro":"expert_consult";
  const fee=isPro?239:299;
  const slot=prompt(`Choose preferred slot for ${bk.dataset.name}:`, "Tomorrow, 11:00 AM IST");
  if(!slot)return;
  if(window.FSPro){
    FSPro.startCheckout(planId, async (res)=>{
      let list=[];try{list=JSON.parse(localStorage.getItem("fs_bookings")||"[]")}catch{}
      list.unshift({expert:bk.dataset.name,slot,amount:fee,status:"Confirmed"});
      try{localStorage.setItem("fs_bookings",JSON.stringify(list))}catch{}
      try{
        const hdr={"Content-Type":"application/json"};
        const tok=window.FSSync&&FSSync.getToken();if(tok)hdr.Authorization="Bearer "+tok;
        await fetch("/api/book-expert",{method:"POST",headers:hdr,body:JSON.stringify({expertName:bk.dataset.name,slotTime:slot,amountInr:fee,paymentId:res?.razorpay_payment_id||""})});
      }catch{}
      renderBookings();
    });
  }
};
$("#tD").onclick=()=>{tab="d";draw()};$("#tT").onclick=()=>{tab="t";draw()};
$("#gr").onclick=e=>{const b=e.target.closest(".chip");if(b){gi=+b.dataset.i;draw()}};
$("#askAi").onclick=()=>$("#aiB").click();
document.addEventListener("fs-pro-updated",draw);
draw();
})();
