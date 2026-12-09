/* FitSaathi assistant: works offline from your saved profile. Set window.FS_AI_URL to use a real LLM backend. */
(()=>{
let A={};try{A=JSON.parse(localStorage.getItem("fs")||"{}")}catch(e){}
let P=null;try{P=JSON.parse(localStorage.getItem("fs_plan")||"null")}catch(e){}
const w=+A.weight||0,C=A.cond||[],nm=A.name?A.name+", ":"";
const hiRe=/[\u0900-\u097F]|\b(kya|kaise|kaisa|kaisi|mujhe|mera|meri|mere|hai|hain|ho|hoga|karu|karo|karein|karna|karni|dard|khana|khane|peene|kitna|kitni|kitne|vajan|wazan|patla|mota|moti|chahiye|batao|bataiye|bataye|samjhao|pet|charbi|subah|shaam|raat|aaj|kal|din|sehat|ghutne|kamar|gardan|kasrat|paani|pani|namaste|bhai|yaar|theek|accha|achha|zyada|kam|bahut|nahi|nhi|haan|han|kahan|kaun|kyu|kyon)\b/i;
let voiceLang=localStorage.getItem("fs_ai_lang")||"auto"; // "auto" | "hi" | "en"
const pro=P?`${P.pro} g a day (your plan target)`:w?`about ${Math.round(w*1.2)} to ${Math.round(w*1.6)} g a day`:"about 1.2 to 1.6 g per kg of body weight";
const proH=P?`roz ${P.pro} gram (aapke plan ka target)`:w?`roz lagbhag ${Math.round(w*1.2)} se ${Math.round(w*1.6)} gram`:"body weight ke hisaab se 1.2 se 1.6 gram per kg";
const tn=new Date().toLocaleDateString("en-US",{weekday:"short"}),W=P?P.wk:[],td=W.find(x=>x.d==tn)||W.find(x=>x.d=="Daily"),nx=W[0],NP="Please build your plan first (tap Build my plan) so I can answer from your own data.",NPh="Pehle apna plan banayein (Build my plan) taaki main aapke apne data se jawab de sakoon.";
const tw=P?(td?`Today (${td.d}) is ${td.n}: ${td.x.filter(e=>!/Warm|Cool/.test(e)).slice(0,6).join(", ")}.`:`Today is a rest day. Your next session is ${nx.d}: ${nx.n}.`):NP,twh=P?(td?`Aaj (${td.d}) ${td.n} hai: ${td.x.filter(e=>!/Warm|Cool/.test(e)).slice(0,6).join(", ")}.`:`Aaj rest day hai. Agla session ${nx.d} ko hai: ${nx.n}.`):NPh;
const KB=[
[/chest pain|seene|dizz|chakkar|faint|behosh|saans|breathless|heart/i,"Please stop exercising and see a doctor now. Chest pain, dizziness or breathlessness should not be ignored.","Kripya exercise rok dijiye aur abhi doctor se milein. Seene mein dard, chakkar ya saans phoolna ignore nahi karna chahiye."],
[/bmi|overweight|underweight|obese|weight status|mota|patla|healthy weight|weight kaisa/i,P?`${nm}your BMI is ${P.bmi} (${P.ws.cat}). ${P.ws.msg}`:NP,P?`${nm}aapka BMI ${P.bmi} hai (${P.ws.cat}). Healthy weight aapki height ke liye ${P.ws.lo} se ${P.ws.hi} kg hai, ${P.ws.d?`aur ${P.ws.d} kg badlav ka target hai. `:"aap sahi range mein hain. "}Dhire dhire badlav karein.`:NPh],
[/calorie|kcal|macro|carb|fat\b/i,P?`Your daily target: ${P.kcal} kcal, ${P.pro} g protein, ${P.carb} g carbs, ${P.fat} g fat.`:NP,P?`Aapka roz ka target: ${P.kcal} kcal, ${P.pro} g protein, ${P.carb} g carbs, ${P.fat} g fat.`:NPh],
[/today|aaj|workout|exercise|plan|schedule|kasrat/i,tw,twh],
[/protein/i,`Protein target for you: ${pro}. Good Indian sources: dal, paneer, curd, soya chunks, sprouts, eggs, chicken or fish.`,`Aapka protein target: ${proH}. Achhe sources: dal, paneer, dahi, soya chunks, sprouts, ande, chicken ya machhli.`],
[/water|paani|pani/i,"Aim for 2.5 to 3 litres a day. Drink more on workout days and in summer.","Din mein 2.5 se 3 litre paani piyein. Workout wale din aur garmi mein aur zyada."],
[/knee|ghutn/i,"For knee pain: avoid jumping and deep lunges. Try glute bridges, step-ups and wall sits. If pain is sharp or swelling appears, see a doctor.","Ghutne ke dard mein jump aur deep lunges avoid karein. Glute bridge, step-ups aur wall sit karein. Tez dard ya sujan ho to doctor ko dikhayein."],
[/back|kamar|spine/i,"For back pain: skip heavy hinging and twists. Try bird dog, dead bug and glute bridge. Pain going down a leg means stop and see a doctor.","Kamar dard mein heavy hinge aur twist na karein. Bird dog, dead bug aur glute bridge karein. Dard pair tak jaye to rukein aur doctor se milein."],
[/squat/i,"Squat cues: feet shoulder-width, hips back then down, chest up, heels flat, knees follow toes. Use the camera coach above to check yourself.","Squat tips: pair kandhe jitne door, pehle hips peeche phir neeche, chhati upar, edi zameen par. Upar camera coach se check karein."],
[/lose|fat|weight loss|patla|vajan kam|motapa|belly|pet/i,"Fat loss: a small calorie deficit (about 300 to 450 kcal), enough protein, 7 to 8k steps or more daily and strength training 3 to 4 days. Aim for 0.25 to 0.5 kg loss per week.","Fat loss ke liye: halka calorie deficit (300 se 450 kcal), protein, roz 7 se 8 hazaar steps aur hafte mein 3 se 4 din strength training. Hafte mein 0.25 se 0.5 kg kam karna theek hai."],
[/muscle|bulk|gain|moti|mass/i,"Muscle gain: eat slightly above maintenance, get enough protein, increase weights or reps slowly and sleep 7 to 8 hours.","Muscle gain ke liye: maintenance se thoda zyada khayein, protein lein, weight ya reps dheere badhayein aur 7 se 8 ghante soyein."],
[/posture|desk|neck|gardan|sitting|baith/i,"For desk posture: every 45 minutes stand up, do chin tucks and wall angels, and raise your screen to eye level. Hip flexor stretches help too.","Desk posture ke liye: har 45 minute mein uthein, chin tucks aur wall angels karein, screen aankh ke level par rakhein. Hip flexor stretch bhi karein."],
[/sore|dukh|body pain|dard.*workout/i,"Mild soreness for 1 to 2 days is normal. Walk, stretch, drink water and sleep well. Sharp or joint pain is not normal, so stop.","1 se 2 din halka dukhna normal hai. Walk, stretching, paani aur neend lein. Tez ya jodon ka dard normal nahi hai, rukein."],
[/diet|meal|khana|food|eat/i,`${A.diet?`Your plan uses ${A.diet} Indian meals. `:""}Build each plate with protein, a roti or rice portion, sabzi and salad. Open "Build my plan" for exact options.`,`${A.diet?`Aapka plan ${A.diet} Indian khane par hai. `:""}Har plate mein protein, roti ya chawal, sabzi aur salad rakhein. Exact options ke liye "Build my plan" kholein.`],
[/hi\b|hello|namaste|hey/i,`Hi ${A.name||""}! I'm FitSaathi. Ask me about workouts, food, posture, pain or your plan.`,`Namaste ${A.name||""}! Main FitSaathi hoon. Workout, khana, posture, dard ya plan ke baare mein poochhein.`]
];
const safety={en:C.some(c=>c!="none")?"Note: you listed health conditions, so please confirm with your doctor.":"",hi:C.some(c=>c!="none")?"Dhyan rahe: aapne health conditions bataayi hain, doctor se zaroor poochhein.":""};
const hist=[];
const ctx=()=>{let L={};try{L=JSON.parse(localStorage.getItem("fs_log")||"{}")}catch(e){}return {healthFlag:window.FSHealth&&FSHealth.flag(),goal:A.goal,level:A.level,age:A.age,gender:A.gender,height:A.height,weight:A.weight,daysPerWeek:A.days,place:A.place,activity:A.activity,conditions:C,diet:A.diet,plan:P?{kcal:P.kcal,protein:P.pro,week:P.wk}:null,recentWorkouts:Object.keys(L).sort().slice(-7).map(k=>({date:k,done:Object.keys(L[k].x),kcal:Object.values(L[k].x).reduce((a,b)=>a+b,0)}))}};
async function reply(q){
  const hi=voiceLang==="hi"||(voiceLang==="auto"&&hiRe.test(q));
  if(window.FSLocalAI){try{if(!FSLocalAI.ready()&&FSLocalAI.wanted())await FSLocalAI.load();if(FSLocalAI.ready()){const t=await FSLocalAI.chat(q,hist.slice(-6),ctx());if(t){hist.push({role:"user",content:q},{role:"assistant",content:t});return t}}}catch(e){}}
  const aiUrl=window.FS_AI_URL||(window.FSSync&&FSSync.getConfig().aiEnabled?"/api/coach":"");
  if(aiUrl)try{
    const c=new AbortController(),t=setTimeout(()=>c.abort(),25000);
    const hdr={"Content-Type":"application/json"};
    const tok=window.FSSync&&FSSync.getToken();if(tok)hdr.Authorization="Bearer "+tok;
    const r=await fetch(aiUrl,{method:"POST",headers:hdr,signal:c.signal,body:JSON.stringify({message:q,history:hist.slice(-8),profile:ctx(),voiceLang})});
    clearTimeout(t);
    if(r.ok){const j=await r.json();if(j.reply){hist.push({role:"user",content:q},{role:"assistant",content:j.reply});return j.reply}}
  }catch(e){}
  const k=KB.find(x=>x[0].test(q));
  if(!k)return hi?`${nm}main workout, khana, protein, paani, posture aur dard ke sawaalon mein madad kar sakta hoon. Thoda aur detail mein poochhein.`:`${nm}I can help with workouts, food, protein, water, posture and pain. Could you ask in a bit more detail?`;
  return (hi?k[2]:k[1])+(k[0].source.startsWith("chest")?"":" "+(hi?safety.hi:safety.en));
}
function updAiQuota(){
  const sub=document.querySelector(".ai-subtitle");
  if(!sub)return;
  if(!window.FSPro){sub.textContent="Coach & Health Guide";return}
  sub.textContent=FSPro.isPro()?"Pro · Unlimited Voice AI":`Free: ${FSPro.aiRemaining()}/${FSPro.AI_FREE_LIMIT} chats left today`;
}
document.body.insertAdjacentHTML("beforeend",`<button id="aiB" class="aiB" aria-label="Open FitSaathi assistant" type="button">Ask AI</button><div id="aiP" class="aiP" hidden role="dialog" aria-label="FitSaathi assistant"><div class="aiH"><div class="aiH-title"><span class="ai-status-dot"></span><div><strong>FitSaathi AI</strong><span class="ai-subtitle">Coach &amp; Health Guide</span></div></div><div class="aiH-actions"><button id="aiSpeechTgl" type="button" class="ai-ico-btn" title="Toggle Voice Response Mode" aria-label="Voice Mode">🔊</button><button id="aiMax" type="button" class="ai-ico-btn" title="Toggle Fullscreen" aria-label="Toggle Fullscreen">⛶</button><button id="aiHb" type="button" class="ai-ico-btn" title="Online Doctors &amp; Trainers" aria-label="Doctors and Trainers">🩺</button><button id="aiLocal" type="button" class="ai-ico-btn" title="Free Browser AI (WebLLM)" aria-label="Free AI">⚡</button><button id="aiClr" type="button" class="ai-ico-btn" title="New chat" aria-label="New chat">↺</button><button id="aiX" type="button" class="ai-ico-btn close" aria-label="Close">×</button></div></div><div id="aiM" class="aiM" aria-live="polite"></div><div class="aiQ" id="aiQ"></div><form id="aiF"><input id="aiI" type="text" placeholder="Ask in English or Hinglish" autocomplete="off"><button type="button" id="aiMic" class="mic" aria-label="Speak your question">🎤</button><button class="btn" type="submit">Send</button></form></div>`);
const $=s=>document.querySelector(s),M=$("#aiM");
const esc=s=>s.replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c])),rich=s=>esc(s).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/^[-*] (.+)$/gm,"• $1").replace(/\n/g,"<br>");

let autoVoice = true; // Enabled by default for interactive speech
let cachedVoices = [];
let ttsRunId = 0;
let curAudio = null;
function loadVoices(){if(window.speechSynthesis)cachedVoices=speechSynthesis.getVoices()||[]}
if(window.speechSynthesis){loadVoices();speechSynthesis.onvoiceschanged=loadVoices}
function pickVoice(langCode){
  if(!cachedVoices.length)loadVoices();
  const isHi=langCode.startsWith("hi");
  if(isHi){
    return cachedVoices.find(v=>/google.*हिन्दी|google.*hindi|lekha|swara|madhur|kalpana|hemant/i.test(v.name))
      || cachedVoices.find(v=>/^hi[-_]?/i.test(v.lang))
      || cachedVoices.find(v=>/hindi|हिन्दी/i.test(v.name))
      || null;
  }
  return cachedVoices.find(v=>/en[-_]IN/i.test(v.lang)&&/rishi|veena|neerja|google|india/i.test(v.name))
    || cachedVoices.find(v=>/en[-_]IN/i.test(v.lang))
    || cachedVoices.find(v=>/^en/i.test(v.lang))
    || null;
}
function chunkText(str){
  const parts=str.split(/(?<=[।.!?])\s+/).filter(Boolean);
  const out=[];let cur="";
  for(const p of parts){
    if((cur+" "+p).length>160){if(cur)out.push(cur);cur=p}
    else cur=cur?cur+" "+p:p;
  }
  if(cur)out.push(cur);
  return out.length?out:[str];
}
function speakBrowserFallback(clean, isHi, runId){
  if(!window.speechSynthesis||runId!==ttsRunId)return;
  window.speechSynthesis.cancel();
  const lang=isHi?"hi-IN":"en-IN";
  const chosen=pickVoice(lang);
  const btn=$("#aiSpeechTgl");
  if(btn)btn.classList.add("speaking");
  const chunks=chunkText(clean);
  chunks.forEach((chunk,idx)=>{
    const u=new SpeechSynthesisUtterance(chunk);
    u.lang=lang;
    if(chosen)u.voice=chosen;
    u.rate=isHi?0.96:1.0;
    if(idx===chunks.length-1){
      u.onend=u.onerror=()=>{if(btn&&runId===ttsRunId)btn.classList.remove("speaking")};
    }
    window.speechSynthesis.speak(u);
  });
}
async function speak(text){
  stopSpeech();
  const clean=text.replace(/<[^>]*>/g,"").replace(/\*\*(.*?)\*\*/g,"$1").replace(/[#*•]/g,"").replace(/\s+/g," ").trim();
  if(!clean)return;
  const runId=++ttsRunId;
  const isHi=voiceLang==="hi"||(voiceLang==="auto"&&(/[\u0900-\u097F]/.test(clean)||hiRe.test(clean)));
  const tl=isHi?"hi":"en-IN";
  const btn=$("#aiSpeechTgl");
  if(btn)btn.classList.add("speaking");

  // Preload and play crisp neural-quality MP3 via /api/tts at natural speed (1.18x)
  const chunks=chunkText(clean);
  const makeAudio=txt=>{const a=new Audio(`/api/tts?tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(txt.slice(0,200))}`);a.preload="auto";return a};
  try{
    let nextAudio=chunks.length?makeAudio(chunks[0]):null;
    for(let i=0;i<chunks.length;i++){
      if(runId!==ttsRunId)return;
      const a=nextAudio||makeAudio(chunks[i]);
      nextAudio=i+1<chunks.length?makeAudio(chunks[i+1]):null;
      await new Promise((resolve,reject)=>{
        curAudio=a;
        a.playbackRate=1.18;
        a.onended=()=>resolve();
        a.onerror=()=>reject(new Error("tts_err"));
        const p=a.play();
        if(p&&p.catch)p.catch(()=>reject(new Error("play_blocked")));
      });
    }
    if(btn&&runId===ttsRunId)btn.classList.remove("speaking");
  }catch{
    if(runId===ttsRunId)speakBrowserFallback(clean,isHi,runId);
  }
}
function stopSpeech(){
  ttsRunId++;
  if(curAudio){try{curAudio.pause();curAudio.src=""}catch{}curAudio=null}
  if(window.speechSynthesis)window.speechSynthesis.cancel();
  const btn=$("#aiSpeechTgl");
  if(btn)btn.classList.remove("speaking");
}

const add=(t,c)=>{
  const d=document.createElement("div");
  d.className="aiMsg "+c;
  if(c=="b"){
    d.innerHTML=`<div class="aiMsg-body">${rich(t)}</div><button type="button" class="ai-bubble-speak" title="Listen / Read aloud" aria-label="Read aloud">🔊</button>`;
  } else {
    d.textContent=t;
  }
  M.appendChild(d);
  M.scrollTop=M.scrollHeight;
  return d;
};

const langLabel=()=>voiceLang==="hi"?"Language: हिंदी":voiceLang==="en"?"Language: English":"Language: Auto";
$("#aiQ").innerHTML=`<button type="button" class="chip ai-lang-chip" id="aiLangTgl" title="Switch AI Voice Language">${langLabel()}</button>`+["Today's workout","My calories","Knee pain kya karu?","आज का वर्कआउट बताओ","Find online doctor"].map(q=>`<button type="button" class="chip">${q}</button>`).join("");
const SYM=["I have chest pain","I feel breathless","I feel dizzy","My knee hurts a lot","I have back pain","I have swelling after exercise","My BP or sugar is high"];
const addH=h=>{const d=document.createElement("div");d.className="aiMsg b hwrap";d.innerHTML=h;M.appendChild(d);M.scrollTop=M.scrollHeight;return d};
function healthMenu(){add("Tell me what you feel, or tap one. I will suggest the right doctor and trainer. I am not a doctor and this is not a diagnosis.","b");const t=FSHealth.profile(A,P&&P.ws&&P.ws.cat);if(t)addH(FSHealth.card(t,0));else addH(FSHealth.card({lv:"consult",doc:["gp"]},0));const d=document.createElement("div");d.className="aiQ";d.innerHTML=SYM.map(q=>`<button type="button" class="chip">${q}</button>`).join("");M.appendChild(d);M.scrollTop=M.scrollHeight}
function matchEx(q){const l=(window.FSDemo&&FSDemo.names)||["Bodyweight squat","Reverse lunge","Plank","Glute bridge","Incline push-ups (hands on a table)","One-arm dumbbell row"];return l.find(n=>new RegExp(n.replace(/\(.*?\)/g,"").trim().split(" ")[0],"i").test(q))}

let askLock=0;
async function ask(q, fromMic=false){
  const cleanQ=String(q||"").trim();
  if(!cleanQ)return;
  const now=Date.now();
  if(now-askLock<400)return;
  askLock=now;
  stopSpeech();
  add(cleanQ,"u");
  const t=window.FSHealth&&FSHealth.triage(cleanQ);
  if(t){addH(FSHealth.card(t,hiRe.test(cleanQ)));if(t.now||t.mind)return}
  else if(/doctor|trainer|physio|video call|consult/i.test(cleanQ)){addH(FSHealth.card(FSHealth.profile(A,P&&P.ws&&P.ws.cat)||{lv:"consult",doc:/trainer/i.test(cleanQ)?["physio"]:["gp"]},hiRe.test(cleanQ)));return}
  if(window.FSPro&&!FSPro.recordAiUse()){
    updAiQuota();
    addH(`<div class="hcard consult"><b>Daily free AI limit reached (3/3)</b><p>Upgrade to <strong>FitSaathi Pro</strong> for unlimited Hinglish &amp; English Voice AI coaching, all 27 demos, and full Posture AI.</p><div class="hbs"><button type="button" class="btn" id="aiProUnlockBtn" style="padding:8px 16px;font-size:0.85rem">Unlock Pro · ₹149/mo</button></div></div>`);
    const ub=M.querySelector("#aiProUnlockBtn");if(ub)ub.onclick=()=>FSPro.openUpgrade("ai");
    return;
  }
  updAiQuota();
  const botBubble=add("...","b");
  const r=await reply(cleanQ);
  const exFound=matchEx(cleanQ);
  let cardHtml="";
  if(exFound){
    cardHtml+=`<div class="ai-media-card"><div class="ai-media-info"><strong>Exercise Video Tutorial</strong><span>${esc(exFound)}</span></div><div class="ai-media-actions"><button type="button" class="camb" data-open-vid="${esc(exFound)}">Play Video</button><button type="button" class="camb" data-open-cam="${esc(exFound)}">Form Check</button></div></div>`;
  }
  cardHtml+=`<div class="ai-search-link"><a href="https://www.google.com/search?q=${encodeURIComponent(cleanQ+' fitness')}" target="_blank" rel="noopener">Search Google &rarr;</a><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(cleanQ+' exercise form')}" target="_blank" rel="noopener" style="margin-left:6px">Search YouTube &rarr;</a></div>`;
  botBubble.innerHTML=`<div class="aiMsg-body">${rich(r)}</div>${cardHtml}<button type="button" class="ai-bubble-speak" title="Listen / Read aloud" aria-label="Read aloud">🔊</button>`;
  M.scrollTop=M.scrollHeight;
  if(fromMic || autoVoice){
    speak(r);
  }
}

$("#aiB").onclick=()=>{$("#aiP").hidden=false;updAiQuota();if(!M.children.length)add(`Hi ${A.name||"there"}! I can help with your workout, food and posture, and suggest an online doctor or trainer when you need one. Write in English or Hinglish, or tap the mic to speak with me!`,"b");$("#aiI").focus()};
document.addEventListener("fs-pro-updated",updAiQuota);
document.addEventListener("fs-auth-change",updAiQuota);
$("#aiMax").onclick=()=>{const p=$("#aiP");p.classList.toggle("fullscreen");$("#aiMax").textContent=p.classList.contains("fullscreen")?"🗗":"⛶"};
$("#aiSpeechTgl").onclick=()=>{
  autoVoice=!autoVoice;
  if(!autoVoice)stopSpeech();
  $("#aiSpeechTgl").textContent=autoVoice?"🔊":"🔇";
  $("#aiSpeechTgl").title=autoVoice?"Voice Responses: ON":"Voice Responses: OFF";
};
$("#aiHb").onclick=healthMenu;
$("#aiLocal").onclick=async()=>{
  if(!FSLocalAI.supported()){add("Free AI needs WebGPU (latest Chrome or Edge on a laptop, or a recent Android Chrome). Offline answers keep working.","b");return}
  if(FSLocalAI.ready()){add("Free AI is already on.","b");return}
  const d=add("Loading free AI model (about 1 GB, only the first time). Keep this tab open...","b");
  try{await FSLocalAI.load(p=>{d.textContent="Loading free AI: "+Math.round(p*100)+"%"});d.textContent="Free AI is ready. Ask me anything."}catch(e){d.textContent="Could not load the AI model. Offline answers will still work."}
};
$("#aiClr").onclick=()=>{stopSpeech();M.innerHTML="";hist.length=0;$("#aiB").onclick()};

const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let activeRec=null;
$("#aiMic").onclick=()=>{
  if(!SR){add("Voice input is not supported in this browser. Please type your question.","b");return}
  const b=$("#aiMic");
  if(activeRec){
    try{activeRec.stop()}catch{}
    activeRec=null;
    b.classList.remove("recording");b.textContent="🎤";
    return;
  }
  stopSpeech();
  const r=new SR();
  activeRec=r;
  let micSent=false;
  r.lang=voiceLang==="hi"?"hi-IN":"en-IN";
  r.continuous=false;
  r.interimResults=false;
  r.maxAlternatives=1;
  b.classList.add("recording");
  b.textContent="🔴";
  r.onresult=e=>{
    if(micSent)return;
    const lastRes=e.results[e.results.length-1];
    if(!lastRes||lastRes.isFinal===false)return;
    const spoken=String(lastRes[0]?.transcript||"").trim();
    if(!spoken)return;
    micSent=true;
    activeRec=null;
    try{r.stop()}catch{}
    b.classList.remove("recording");b.textContent="🎤";
    if(voiceLang==="auto"&&/[\u0900-\u097F]/.test(spoken)){voiceLang="hi";try{localStorage.setItem("fs_ai_lang","hi")}catch{}const lb=$("#aiLangTgl");if(lb)lb.textContent=langLabel()}
    ask(spoken, true);
  };
  r.onerror=()=>{
    activeRec=null;
    b.classList.remove("recording");b.textContent="🎤";
    if(!micSent)add(voiceLang==="hi"?"माफ़ कीजिए, आवाज़ साफ नहीं आई। कृपया फिर से बोलें या टाइप करें।":"I could not hear you clearly. Please try again or type.","b");
  };
  r.onend=()=>{
    activeRec=null;
    b.classList.remove("recording");b.textContent="🎤";
  };
  r.start();
};

M.onclick=e=>{
  const spk=e.target.closest(".ai-bubble-speak");
  if(spk){
    const msg=spk.closest(".aiMsg");
    if(msg){
      const txt=msg.querySelector(".aiMsg-body")?msg.querySelector(".aiMsg-body").textContent:msg.textContent;
      speak(txt);
    }
    return;
  }
  const ov=e.target.closest("[data-open-vid]");if(ov&&window.FSDemo){FSDemo.open(ov.dataset.openVid);return}
  const oc=e.target.closest("[data-open-cam]");if(oc&&window.FSCoach){FSCoach.open(oc.dataset.openCam);return}
  const a=e.target.dataset&&e.target.dataset.ask;if(a)ask(a);else if(e.target.classList.contains("chip"))ask(e.target.textContent)
};
$("#aiX").onclick=()=>{stopSpeech();$("#aiP").hidden=true};
$("#aiQ").onclick=e=>{
  if(e.target.id==="aiLangTgl"){
    voiceLang=voiceLang==="auto"?"hi":voiceLang==="hi"?"en":"auto";
    try{localStorage.setItem("fs_ai_lang",voiceLang)}catch{}
    e.target.textContent=langLabel();
    if(window.FSToast)FSToast.show(`AI Voice: ${langLabel()}`, "🗣️", "good", 2200);
    return;
  }
  if(e.target.classList.contains("chip"))ask(e.target.textContent);
};
$("#aiF").onsubmit=e=>{e.preventDefault();const i=$("#aiI");ask(i.value);i.value=""};
})();
