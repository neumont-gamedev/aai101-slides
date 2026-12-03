(() => {
"use strict";
const Y="#ffc20e", BLUE="#6ab8ff", GREEN="#5fd68a", RED="#ff5a4e", AMBER="#ff8a1f", PURPLE="#b18cff", INK="#f3f1ea", MUTE="#9b988f", LINE="#2e2e35";
const stage=document.getElementById("stage");
const slides=[...document.querySelectorAll(".slide")];
const $=id=>document.getElementById(id);
const NS="http://www.w3.org/2000/svg";
const svgEl=(tag,attrs={},parent)=>{ const e=document.createElementNS(NS,tag); for(const k in attrs) e.setAttribute(k,attrs[k]); if(parent) parent.appendChild(e); return e; };
const rnd=(a,b)=>a+Math.random()*(b-a), pick=a=>a[(Math.random()*a.length)|0];
const ease=t=>1-Math.pow(1-Math.min(1,Math.max(0,t)),3);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
// seeded random, so demos look the same every class
function srand(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const gauss=r=>{ let u=0,v=0; while(!u) u=r(); while(!v) v=r(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); };
const fmt=(v,d=2)=>{ const s=(+v).toFixed(d); return s.replace(/\.?0+$/,"")||"0"; };
let cur=-1;

/* ---------- stage + canvas sizing ---------- */
function fitStage(){
  const s=Math.min(innerWidth/1600,innerHeight/900);
  stage.style.transform=`translate(-50%,-50%) scale(${s})`;
  document.querySelectorAll("canvas").forEach(fitCanvas);
}
function fitCanvas(c){
  if(!c.offsetWidth) return;
  const r=c.getBoundingClientRect(), dpr=devicePixelRatio||1;
  const w=Math.max(1,Math.round(r.width*dpr)), h=Math.max(1,Math.round(r.height*dpr));
  if(c.width!==w||c.height!==h){ c.width=w; c.height=h; }
  c._k=c.width/c.offsetWidth;
}
function ctxOf(c){ const x=c.getContext("2d"); x.setTransform(c._k||1,0,0,c._k||1,0,0); return x; }
// pointer position in an element's own (unscaled) pixels
function localXY(e,el){ const r=el.getBoundingClientRect(), k=r.width/el.offsetWidth; return [(e.clientX-r.left)/k,(e.clientY-r.top)/k]; }
function svgXY(e,svg){ const p=svg.createSVGPoint(); p.x=e.clientX; p.y=e.clientY; const q=p.matrixTransform(svg.getScreenCTM().inverse()); return [q.x,q.y]; }
function tabs(el,cb){ el.querySelectorAll("button").forEach(b=>b.onclick=()=>{ set(b.dataset.k); cb(b.dataset.k); }); function set(k){ el.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.k===k)); } return set; }
const A={};

/* shared canvas helpers */
function axes(x,L,T,R,B){ x.strokeStyle=LINE; x.lineWidth=2; x.beginPath(); x.moveTo(L,T); x.lineTo(L,B); x.lineTo(R,B); x.stroke(); }
function label(x,t,px,py,col=MUTE,size=14,align="left",font="JetBrains Mono"){ x.fillStyle=col; x.font=`${size}px "${font}",monospace`; x.textAlign=align; x.fillText(t,px,py); x.textAlign="left"; }
function dot(x,px,py,r,fill,stroke){ x.beginPath(); x.arc(px,py,r,0,7); if(fill){ x.fillStyle=fill; x.fill(); } if(stroke){ x.strokeStyle=stroke; x.lineWidth=2; x.stroke(); } }

/* ---------- shared network helpers ---------- */
// node positions for layers of sizes[] between x0..x1, centered in y0..y1
function netPos(sizes,x0,x1,y0,y1,maxGap=110){
  return sizes.map((n,i)=>{ const x=sizes.length>1?x0+(x1-x0)*i/(sizes.length-1):x0;
    const gap=n>1?Math.min(maxGap,(y1-y0)/(n-1)):0, tot=gap*(n-1);
    return Array.from({length:n},(_,j)=>[x,(y0+y1)/2-tot/2+j*gap]); });
}
const layerCol=(i,L)=>i===0?BLUE:i===L-1?PURPLE:Y;
const relu=z=>Math.max(0,z), sig=z=>1/(1+Math.exp(-z));
function hexA(h,a){ const n=parseInt(h.slice(1),16); return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`; }
function plot(cv,xr,yr,pad=[70,30,30,60]){
  const W=cv.offsetWidth, H=cv.offsetHeight, [L,T,R,B]=[pad[0],pad[1],W-pad[2],H-pad[3]];
  const px=v=>L+(v-xr[0])/(xr[1]-xr[0])*(R-L), py=v=>B-(v-yr[0])/(yr[1]-yr[0])*(B-T);
  const ix=p=>xr[0]+(p-L)/(R-L)*(xr[1]-xr[0]), iy=p=>yr[0]+(B-p)/(B-T)*(yr[1]-yr[0]);
  return {W,H,L,T,R,B,px,py,ix,iy,xr,yr};
}
function frame(x,P,xt,yt,xl,yl,xf=v=>v,yf=v=>v){
  x.lineWidth=1; x.strokeStyle="rgba(255,255,255,.05)";
  for(const v of xt){ x.beginPath(); x.moveTo(P.px(v),P.T); x.lineTo(P.px(v),P.B); x.stroke(); }
  for(const v of yt){ x.beginPath(); x.moveTo(P.L,P.py(v)); x.lineTo(P.R,P.py(v)); x.stroke(); }
  axes(x,P.L,P.T,P.R,P.B);
  for(const v of xt) label(x,xf(v),P.px(v),P.B+22,MUTE,14,"center");
  for(const v of yt) label(x,yf(v),P.L-10,P.py(v)+5,MUTE,14,"right");
  if(xl) label(x,xl,(P.L+P.R)/2,P.H-12,INK,16,"center");
  if(yl){ x.save(); x.translate(18,(P.T+P.B)/2); x.rotate(-Math.PI/2); label(x,yl,0,0,INK,16,"center"); x.restore(); }
}
// zero lines through the origin, for plots that cross it
function zeroAxes(x,P){ x.strokeStyle="rgba(255,255,255,.18)"; x.lineWidth=1.5; x.beginPath();
  if(P.yr[0]<0&&P.yr[1]>0){ x.moveTo(P.L,P.py(0)); x.lineTo(P.R,P.py(0)); }
  if(P.xr[0]<0&&P.xr[1]>0){ x.moveTo(P.px(0),P.T); x.lineTo(P.px(0),P.B); } x.stroke(); }
function dashed(x,x1,y1,x2,y2,col,w=1.5,d=[5,5]){ x.save(); x.strokeStyle=col; x.lineWidth=w; x.setLineDash(d); x.beginPath(); x.moveTo(x1,y1); x.lineTo(x2,y2); x.stroke(); x.restore(); }
function curve(x,P,f,col,w=3,n=300){ x.strokeStyle=col; x.lineWidth=w; x.beginPath();
  for(let i=0;i<=n;i++){ const v=P.xr[0]+(P.xr[1]-P.xr[0])*i/n, y=clamp(P.py(f(v)),P.T-2000,P.B+2000); i?x.lineTo(P.px(v),y):x.moveTo(P.px(v),y); } x.stroke(); }
function clipTo(x,P){ x.save(); x.beginPath(); x.rect(P.L,P.T,P.R-P.L,P.B-P.T); x.clip(); }
const ARROW=`<marker id="__ID__" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker>`;
function defs(svg,id){ const d=svgEl("defs",{},svg); d.innerHTML=ARROW.replace("__ID__",id); return d; }

/* ---------- title / network / recap backgrounds: signals flowing through a network ---------- */
function netBg(id,sizes=[5,7,7,7,4]){
  const cv=$(id); let P=[], glow=[], pos=[], last=0, r;
  return {
    enter(){ r=srand(7); pos=netPos(sizes,140,1460,110,790,120); glow=sizes.map(n=>Array(n).fill(0)); P=[]; last=0; },
    tick(dt,now){
      const x=ctxOf(cv); x.fillStyle="#121214"; x.fillRect(0,0,1600,900);
      if(now-last>260){ last=now; P.push({l:0,i:(r()*sizes[0])|0,j:(r()*sizes[1])|0,t:0}); }
      x.lineWidth=1; x.strokeStyle="rgba(255,255,255,.06)";
      for(let l=0;l<sizes.length-1;l++) for(const a of pos[l]) for(const b of pos[l+1]){ x.beginPath(); x.moveTo(a[0],a[1]); x.lineTo(b[0],b[1]); x.stroke(); }
      const nx=[];
      for(const p of P){ p.t+=dt/900; const a=pos[p.l][p.i], b=pos[p.l+1][p.j], c=layerCol(p.l+1,sizes.length);
        if(p.t>=1){ glow[p.l+1][p.j]=1; if(p.l+2<sizes.length){ const k=r()<.6?2:1; for(let q=0;q<k;q++) nx.push({l:p.l+1,i:p.j,j:(r()*sizes[p.l+2])|0,t:0}); } continue; }
        const e=p.t, px=lerp(a[0],b[0],e), py=lerp(a[1],b[1],e);
        x.strokeStyle=hexA(c,.35); x.lineWidth=2; x.beginPath(); x.moveTo(lerp(a[0],b[0],Math.max(0,e-.15)),lerp(a[1],b[1],Math.max(0,e-.15))); x.lineTo(px,py); x.stroke();
        dot(x,px,py,3.5,c); nx.push(p); }
      P=nx.slice(-140);
      pos.forEach((L,l)=>L.forEach(([a,b],j)=>{ const g=glow[l][j]; glow[l][j]=Math.max(0,g-dt/700); const c=layerCol(l,sizes.length);
        x.globalAlpha=.25+g*.6; dot(x,a,b,15+g*5,"#1c1c20",c); x.globalAlpha=1; if(g>0){ x.globalAlpha=g*.5; dot(x,a,b,8,c); x.globalAlpha=1; } }));
    }
  };
}
A.title=netBg("bgNN"); A.network=netBg("bgNet",[3,6,6,2]); A.recap=netBg("bgRecap");
$("rcChips").innerHTML=["neuron","input","weight","bias","parameters","scaling","perceptron","step function","linear vs. non-linear","activation function","ReLU · sigmoid · tanh","neural network","input · hidden · output layers","one-hot encoding","word embedding","fully connected","forward pass","backpropagation","train → validate → adjust","validation data","hyperparameters","epoch","batch size","optimizer","gradient descent","error landscape · local minimum","learning rate"]
  .map(t=>`<span class="tag t-y" style="font-size:20px;padding:8px 16px">${t}</span>`).join("");

/* ---------- ML > NN > DL ---------- */
(() => {
  const svg=$("nestSvg"), defsEl=[...$("nestDefs").children]; let k=1;
  const R=[[380,350,300,BLUE,"MACHINE LEARNING",100],[400,400,205,Y,"NEURAL NETWORKS",240],[410,450,105,GREEN,"DEEP LEARNING",458]];
  const G=R.map(([cx,cy,r,c,t,ty])=>{ const g=svgEl("g",{style:"transition:opacity .5s"},svg);
    svgEl("circle",{cx,cy,r,fill:hexA(c,.07),stroke:c,"stroke-width":3},g);
    const tx=svgEl("text",{x:cx,y:ty,"text-anchor":"middle",fill:c,"font-family":"JetBrains Mono","font-size":20,"font-weight":600,"letter-spacing":"2"},g); tx.textContent=t; return g; });
  function draw(){ G.forEach((g,i)=>g.style.opacity=i<k?1:0); defsEl.forEach((d,i)=>{ d.classList.toggle("on",i<k); d.classList.toggle("hi",i===k-1); }); }
  svg.closest(".slide").addEventListener("click",e=>{ if(e.target.closest("button,a")) return; k=k<3?k+1:1; draw(); });
  A.nest={ enter(){ k=1; draw(); }, step(){ if(k<3){ k++; draw(); return true; } return false; }, back(){ if(k>1){ k--; draw(); return true; } return false; } };
})();

/* ---------- three kinds of ai: reveal left to right ---------- */
(() => {
  const row=$("aiRow"), cols=[...row.children], svg=$("aiNet");
  const L=[[3,60],[4,150],[2,240]].map(([n,x])=>Array.from({length:n},(_,i)=>[x,48+(i-(n-1)/2)*22]));
  for(let l=0;l<2;l++) for(const a of L[l]) for(const b of L[l+1]) svgEl("line",{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:Y,"stroke-opacity":.35,"stroke-width":1.5},svg);
  L.flat().forEach(([x,y])=>svgEl("circle",{cx:x,cy:y,r:7,fill:"#2a2410",stroke:Y,"stroke-width":2},svg));
  let k=1;
  const show=()=>cols.forEach((c,i)=>c.classList.toggle("off",i>2*(k-1)));
  A.aitypes={ enter(dir){ k=dir<0?3:1; show(); }, step(){ if(k<3){ k++; show(); return true; } return false; }, back(){ if(k>1){ k--; show(); return true; } return false; } };
  row.closest(".slide").addEventListener("click",()=>{ if(k<3){ k++; show(); } });
})();

/* ---------- a biological neuron: hover parts, send a signal ---------- */
(() => {
  const svg=$("brSvg"), list=$("brParts"), cx=330, cy=430;
  const COL={den:BLUE,body:Y,axon:AMBER,syn:PURPLE};
  const g={}; for(const k in COL) g[k]=svgEl("g",{class:"part","data-p":k,style:"transition:opacity .3s"},svg);
  const dpaths=["M330,430 C290,400 250,360 200,330 C180,318 160,300 150,280","M200,330 C190,350 170,360 140,365","M330,430 C280,440 230,450 170,470 C150,477 130,490 115,505","M170,470 C160,450 140,440 120,438","M330,430 C310,480 290,520 270,580 C265,595 255,610 240,620","M270,580 C285,600 300,612 315,630","M330,430 C330,380 320,330 330,280 C333,265 340,250 352,240","M330,280 C310,265 295,258 280,255"];
  const dens=dpaths.map(d=>svgEl("path",{d,fill:"none",stroke:BLUE,"stroke-width":7,"stroke-linecap":"round"},g.den));
  svgEl("circle",{cx,cy,r:58,fill:"#2a2410",stroke:Y,"stroke-width":4},g.body);
  svgEl("circle",{cx:cx-8,cy:cy-4,r:20,fill:Y,opacity:.8},g.body);
  const soma=svgEl("circle",{cx,cy,r:58,fill:Y,opacity:0},g.body);
  const axonD="M388,430 C470,425 540,440 620,430 C680,422 720,430 760,430";
  const axon=svgEl("path",{d:axonD,fill:"none",stroke:AMBER,"stroke-width":9,"stroke-linecap":"round"},g.axon);
  const AL=axon.getTotalLength();
  for(let i=0;i<5;i++){ const p=axon.getPointAtLength(AL*(.12+i*.17)); svgEl("rect",{x:p.x-26,y:p.y-12,width:52,height:24,rx:12,fill:"#3a2610",stroke:AMBER,"stroke-width":2},g.axon); }
  const term=[[760,430,830,360],[760,430,850,430],[760,430,830,500]];
  const syn=term.map(([a,b,c,d])=>{ svgEl("path",{d:`M${a},${b} Q${(a+c)/2+10},${(b+d)/2} ${c},${d}`,fill:"none",stroke:AMBER,"stroke-width":6,"stroke-linecap":"round"},g.axon);
    return svgEl("circle",{cx:c,cy:d,r:13,fill:"#2a1f3a",stroke:PURPLE,"stroke-width":3},g.syn); });
  const lab=(t,x,y,c,a="middle")=>{ const e=svgEl("text",{x,y,"text-anchor":a,fill:c,"font-family":"JetBrains Mono","font-size":18},svg); e.textContent=t; e.style.pointerEvents="none"; };
  lab("dendrites",150,262,BLUE); lab("cell body",cx+64,cy+84,Y,"start"); lab("axon",570,395,AMBER); lab("synapses",850,565,PURPLE);
  const pulse=svgEl("circle",{r:9,fill:"#fff",opacity:0},svg), pulse2=svgEl("circle",{r:9,fill:"#fff",opacity:0},svg);
  let hov=null, t=-1;
  function hl(k){ hov=k; for(const p in g) g[p].style.opacity=!k||p===k?1:.2; [...list.children].forEach(it=>it.classList.toggle("on",it.dataset.p===k)); list.classList.toggle("dim",!!k); }
  for(const p in g){ g[p].onmouseenter=()=>hl(p); g[p].onmouseleave=()=>hl(null); }
  [...list.children].forEach(it=>{ it.onmouseenter=()=>hl(it.dataset.p); it.onmouseleave=()=>hl(null); });
  $("brFire").onclick=()=>{ t=0; };
  A.brain={ enter(){ hl(null); t=0; },
    tick(dt){ if(t<0) return; t+=dt/2600; const d0=dens[0], d2=dens[2];
      const ph=(a,b)=>clamp((t-a)/(b-a),0,1);
      if(t<.3){ const k=ph(0,.3); for(const [pp,dd] of [[pulse,d0],[pulse2,d2]]){ const L=dd.getTotalLength(), q=dd.getPointAtLength(L*(1-k)); pp.setAttribute("cx",q.x); pp.setAttribute("cy",q.y); pp.setAttribute("fill",BLUE); pp.setAttribute("opacity",1); } }
      else { pulse2.setAttribute("opacity",0); }
      soma.setAttribute("opacity",t>=.28&&t<.5?.55*(1-ph(.28,.5)):0);
      if(t>=.4&&t<.85){ const q=axon.getPointAtLength(AL*ph(.4,.85)); pulse.setAttribute("cx",q.x); pulse.setAttribute("cy",q.y); pulse.setAttribute("fill","#fff"); pulse.setAttribute("opacity",1); }
      else if(t>=.3) pulse.setAttribute("opacity",0);
      const f=t>=.85&&t<1.1?1-ph(.85,1.1):0; syn.forEach(s=>s.setAttribute("fill",f>0?hexA(PURPLE,.3+.7*f):"#2a1f3a"));
      if(t>1.15) t=-1; }
  };
})();

/* ---------- biological → artificial ---------- */
(() => {
  const svg=$("b2Svg"), rows=[...$("b2Rows").querySelectorAll(".mapRow")], C=[BLUE,GREEN,Y,RED,PURPLE];
  defs(svg,"b2Hd");
  const m=[0,1,2,3,4].map(i=>svgEl("g",{style:"transition:opacity .4s"},svg));
  const t=(s,x,y,c,sz=18,a="middle",p=svg)=>{ const e=svgEl("text",{x,y,"text-anchor":a,fill:c,"font-family":"JetBrains Mono","font-size":sz},p); e.textContent=s; return e; };
  // biological (left)
  const sx=190, sy=290;
  [[sx,sy,90,200],[sx,sy,70,300],[sx,sy,95,390],[sx,sy,150,150],[sx,sy,150,440]].forEach(([a,b,c,d])=>{
    svgEl("path",{d:`M${a},${b} Q${(a+c)/2},${(b+d)/2-20} ${c},${d}`,fill:"none",stroke:BLUE,"stroke-width":6,"stroke-linecap":"round"},m[0]);
    svgEl("circle",{cx:c,cy:d,r:8,fill:GREEN},m[1]); });
  svgEl("circle",{cx:sx,cy:sy,r:42,fill:hexA(Y,.15),stroke:Y,"stroke-width":4},m[2]);
  svgEl("path",{d:`M${sx+30},${sy-34} l-8,20 h12 l-8,20`,fill:"none",stroke:RED,"stroke-width":4,"stroke-linejoin":"round"},m[3]);
  svgEl("circle",{cx:sx+48,cy:sy,r:10,fill:RED},m[3]);
  svgEl("path",{d:`M${sx+58},${sy} C${sx+120},${sy-10} ${sx+170},${sy+10} ${sx+220},${sy}`,fill:"none",stroke:PURPLE,"stroke-width":7,"stroke-linecap":"round"},m[4]);
  t("biological neuron",sx+40,520,MUTE,16);
  svgEl("line",{x1:450,y1:290,x2:510,y2:290,stroke:MUTE,"stroke-width":3,"marker-end":"url(#b2Hd)"},svg);
  // artificial (right)
  const ins=[[580,170],[580,290],[580,410]], S=[770,290];
  ins.forEach(([a,b],i)=>{ svgEl("line",{x1:a+28,y1:b,x2:S[0]-44,y2:S[1]+(b-S[1])*.25,stroke:GREEN,"stroke-width":4,"marker-end":"url(#b2Hd)"},m[1]);
    t(`w${"₁₂₃"[i]}`,(a+S[0])/2-10,(b+S[1])/2-12,GREEN,18,"middle",m[1]);
    svgEl("circle",{cx:a,cy:b,r:28,fill:hexA(BLUE,.15),stroke:BLUE,"stroke-width":3},m[0]); t(`x${"₁₂₃"[i]}`,a,b+7,BLUE,22,"middle",m[0]); });
  svgEl("circle",{cx:S[0],cy:S[1],r:44,fill:hexA(Y,.15),stroke:Y,"stroke-width":3},m[2]); t("Σ",S[0],S[1]+12,Y,36,"middle",m[2]);
  svgEl("line",{x1:S[0]+44,y1:S[1],x2:845,y2:S[1],stroke:INK,"stroke-width":3},svg);
  svgEl("rect",{x:845,y:S[1]-26,width:52,height:52,rx:8,fill:hexA(RED,.15),stroke:RED,"stroke-width":3},m[3]); t("f",871,S[1]+9,RED,26,"middle",m[3]);
  svgEl("line",{x1:897,y1:S[1],x2:950,y2:S[1],stroke:PURPLE,"stroke-width":4,"marker-end":"url(#b2Hd)"},m[4]); t("y",935,S[1]-16,PURPLE,22,"middle",m[4]);
  t("artificial neuron",760,520,MUTE,16);
  let k=-1;
  function draw(){ rows.forEach((r,i)=>{ r.classList.toggle("on",i<=k); r.classList.toggle("cur",i===k); }); m.forEach((g,i)=>g.style.opacity=k<0?.55:i===k?1:i<k?.6:.15); $("b2Hint").style.opacity=k<4?1:0; }
  A.bio2art={ enter(){ k=-1; draw(); }, step(){ if(k<4){ k++; draw(); return true; } return false; }, back(){ if(k>-1){ k--; draw(); return true; } return false; } };
})();

/* ---------- one neuron = y = mx + b ---------- */
(() => {
  const svg=$("lnSvg"), cv=$("lnCv"); defs(svg,"lnHd");
  const t=(x,y,c,sz,a="middle")=>{ const e=svgEl("text",{x,y,"text-anchor":a,fill:c,"font-family":"JetBrains Mono","font-size":sz},svg); return e; };
  svgEl("circle",{cx:90,cy:140,r:44,fill:hexA(BLUE,.15),stroke:BLUE,"stroke-width":3},svg);
  svgEl("line",{x1:134,y1:140,x2:356,y2:140,stroke:GREEN,"stroke-width":4,"marker-end":"url(#lnHd)"},svg);
  svgEl("circle",{cx:400,cy:140,r:44,fill:hexA(Y,.12),stroke:Y,"stroke-width":3},svg);
  svgEl("line",{x1:400,y1:46,x2:400,y2:90,stroke:AMBER,"stroke-width":3,"marker-end":"url(#lnHd)"},svg);
  svgEl("line",{x1:444,y1:140,x2:600,y2:140,stroke:PURPLE,"stroke-width":4,"marker-end":"url(#lnHd)"},svg);
  const tx=t(90,150,BLUE,26), tw=t(245,125,GREEN,22), tb=t(400,36,AMBER,20), ts=t(400,150,Y,22), ty=t(680,150,PURPLE,30), tf=t(380,225,MUTE,20);
  t(90,215,BLUE,15).textContent="input x"; t(245,170,GREEN,15).textContent="× weight m"; t(560,215,PURPLE,15).textContent="output y";
  const X=$("lnX"), M=$("lnM"), B=$("lnB");
  function draw(){ const x=+X.value, m=+M.value, b=+B.value, y=m*x+b;
    $("lnXv").textContent=fmt(x); $("lnMv").textContent=fmt(m); $("lnBv").textContent=fmt(b);
    tx.textContent=fmt(x); tw.textContent="× "+fmt(m); tb.textContent="+ "+fmt(b); ts.textContent="Σ"; ty.textContent=fmt(y);
    tf.textContent=`y = ${fmt(m)} × ${fmt(x)} + ${fmt(b)} = ${fmt(y)}`;
    const c=ctxOf(cv), P=plot(cv,[-5,5],[-16,16],[60,20,20,60]); c.clearRect(0,0,P.W,P.H);
    frame(c,P,[-4,-2,0,2,4],[-15,-10,-5,0,5,10,15],"input x","output y"); zeroAxes(c,P);
    clipTo(c,P); curve(c,P,v=>m*v+b,GREEN,3); c.restore();
    if(Math.abs(y)<=16){ dashed(c,P.px(x),P.py(0),P.px(x),P.py(y),BLUE,2); dashed(c,P.px(0),P.py(y),P.px(x),P.py(y),PURPLE,2); dot(c,P.px(x),P.py(y),9,PURPLE,"#fff"); }
    dot(c,P.px(0),P.py(b),6,AMBER); }
  [X,M,B].forEach(e=>e.oninput=draw);
  A.ymxb={ enter(){ X.value=2; M.value=1.5; B.value=1; draw(); } };
  addEventListener("resize",()=>{ if(cv.offsetWidth) draw(); });
})();

/* ---------- knobs: fit by hand, then let it train ---------- */
(() => {
  const cv=$("kbCv"), W=$("kbW"), Bk=$("kbB"); let D=[], auto=false, e0=1, done=false;
  { const r=srand(21); for(let i=0;i<14;i++){ const x=.3+i*.55+r()*.2; D.push([x,1.2*x+1+gauss(r)*.8]); } }
  const err=(w,b)=>D.reduce((s,[x,y])=>s+(w*x+b-y)**2,0)/D.length;
  function sync(){ $("kbWv").textContent=fmt(+W.value); $("kbBv").textContent=fmt(+Bk.value); }
  function draw(){ const w=+W.value, b=+Bk.value, e=err(w,b); sync();
    $("kbErr").textContent=e.toFixed(2); $("kbBar").style.width=clamp(e/e0*100,1,100)+"%"; $("kbBar").style.background=e<1?GREEN:Y;
    if(e<.9&&!done){ done=true; $("kbMsg").innerHTML=auto?"It found the knobs by itself: <b>guess → measure the error → adjust → repeat</b>. That is training.":"Nice! Now imagine doing that for <b>billions</b> of knobs. Try <b>Let it train itself</b>."; }
    const c=ctxOf(cv), P=plot(cv,[0,8.5],[-2,14]); c.clearRect(0,0,P.W,P.H);
    frame(c,P,[0,2,4,6,8],[0,4,8,12],"hours studied","quiz score (0–14)");
    clipTo(c,P); for(const [x,y] of D) dashed(c,P.px(x),P.py(y),P.px(x),P.py(w*x+b),hexA(RED,.6),1.5,[4,4]);
    curve(c,P,v=>w*v+b,Y,4); c.restore();
    for(const [x,y] of D) dot(c,P.px(x),P.py(y),7,BLUE,"#0d0d0f");
    label(c,`y = ${fmt(w)}·x + ${fmt(b)}`,P.R-10,P.T+24,Y,18,"right"); label(c,"red dashes = error",P.R-10,P.T+48,RED,14,"right"); }
  function reset(){ auto=false; done=false; W.value=-.5; Bk.value=5; e0=err(-.5,5); $("kbAuto").textContent="Let it train itself"; $("kbMsg").innerHTML="Turn the knobs until the yellow line runs through the dots."; draw(); }
  W.oninput=Bk.oninput=()=>{ auto=false; $("kbAuto").textContent="Let it train itself"; draw(); };
  $("kbReset").onclick=reset;
  $("kbAuto").onclick=()=>{ auto=!auto; if(auto){ done=false; $("kbMsg").innerHTML="Training: each frame nudges both knobs a little <b>downhill</b> on the error."; } $("kbAuto").textContent=auto?"Pause":"Let it train itself"; };
  A.knobs={ enter(){ reset(); },
    tick(){ if(!auto) return; let w=+W.value, b=+Bk.value, gw=0, gb=0;
      for(const [x,y] of D){ const d=w*x+b-y; gw+=2*d*x/D.length; gb+=2*d/D.length; }
      w-=.012*gw; b-=.12*gb; W.value=w; Bk.value=b; draw();
      if(Math.abs(gw)<.01&&Math.abs(gb)<.01){ auto=false; $("kbAuto").textContent="Let it train itself"; } }
  };
})();

/* ---------- scaling ---------- */
(() => {
  const bars=[...$("scBars").children]; let k=0;
  function draw(){ bars.forEach((b,i)=>{ b.classList.toggle("on",i<k); const f=b.querySelector(".fill"); f.style.width=i<k?f.dataset.w+"%":"0"; });
    $("scIdea").classList.toggle("on",k>3); $("scHint").style.opacity=k>3?0:1; }
  A.scaling={ enter(){ k=0; draw(); }, step(){ if(k<4){ k++; draw(); return true; } return false; }, back(){ if(k>0){ k--; draw(); return true; } return false; } };
})();

/* ---------- perceptron ---------- */
(() => {
  const cv=$("pcCv"), w1=$("pcW1"), w2=$("pcW2"), b=$("pcB"); let D=[], run=false, idx=0, tAcc=0, hi=-1;
  { const r=srand(5); for(let i=0;i<10;i++) D.push([.58+r()*.37,.1+r()*.62,1]); for(let i=0;i<10;i++) D.push([.05+r()*.37,.1+r()*.62,0]); }
  const out=(p)=>(+w1.value*(p[0]-.5)+ +w2.value*(p[1]-.5)+ +b.value)>=0?1:0;
  function draw(){ $("pcW1v").textContent=(+w1.value).toFixed(2); $("pcW2v").textContent=(+w2.value).toFixed(2); $("pcBv").textContent=(+b.value).toFixed(2);
    const ok=D.filter(p=>out(p)===p[2]).length; $("pcScore").innerHTML=`<span style="color:${ok===D.length?GREEN:Y}">${ok} / ${D.length} correct</span>`;
    const c=ctxOf(cv), P=plot(cv,[0,1],[0,1],[70,30,30,60]); c.clearRect(0,0,P.W,P.H);
    const s=12; for(let X=P.L;X<P.R;X+=s) for(let Yy=P.T;Yy<P.B;Yy+=s){ const o=out([P.ix(X+s/2),P.iy(Yy+s/2)]); c.fillStyle=o?"rgba(255,194,14,.14)":"rgba(106,184,255,.12)"; c.fillRect(X,Yy,s,s); }
    frame(c,P,[0,.2,.4,.6,.8,1],[0,.2,.4,.6,.8,1],"sweetness (0–10)","crunchiness (0–10)",v=>v*10,v=>v*10);
    // boundary line
    const a=+w1.value, bb=+w2.value, cc=+b.value; clipTo(c,P); c.strokeStyle=INK; c.lineWidth=3; c.beginPath();
    if(Math.abs(bb)>1e-3){ const f=u=>.5+(-(a*(u-.5))-cc)/bb; c.moveTo(P.px(0),P.py(f(0))); c.lineTo(P.px(1),P.py(f(1))); } else if(Math.abs(a)>1e-3){ const u=.5-cc/a; c.moveTo(P.px(u),P.T); c.lineTo(P.px(u),P.B); } c.stroke(); c.restore();
    c.font='30px "Segoe UI Emoji","Apple Color Emoji",sans-serif'; c.textAlign="center"; c.textBaseline="middle";
    D.forEach((p,i)=>{ const X=P.px(p[0]), Yy=P.py(p[1]); if(out(p)!==p[2]){ c.strokeStyle=RED; c.lineWidth=3; c.beginPath(); c.arc(X,Yy,22,0,7); c.stroke(); }
      if(i===hi){ c.strokeStyle="#fff"; c.lineWidth=3; c.beginPath(); c.arc(X,Yy,27,0,7); c.stroke(); } c.fillText(p[2]?"🍎":"🥕",X,Yy+1); });
    c.textBaseline="alphabetic"; c.textAlign="left";
    label(c,"yellow side → output 1 (apple)",P.L+14,P.T+22,Y,15); label(c,"blue side → output 0 (carrot)",P.L+14,P.T+44,BLUE,15); label(c,"red ring = wrong",P.L+14,P.T+66,RED,15); }
  function reset(){ run=false; hi=-1; idx=0; w1.value=-.4; w2.value=1; b.value=0; $("pcLearn").textContent="Learning rule ▶"; draw(); }
  [w1,w2,b].forEach(e=>e.oninput=draw);
  $("pcReset").onclick=reset;
  $("pcLearn").onclick=()=>{ run=!run; $("pcLearn").textContent=run?"Pause":"Learning rule ▶"; };
  A.perceptron={ enter(){ reset(); },
    tick(dt){ if(!run) return; tAcc+=dt; if(tAcc<160) return; tAcc=0;
      if(D.every(p=>out(p)===p[2])){ run=false; hi=-1; $("pcLearn").textContent="Learning rule ▶"; draw(); return; }
      const p=D[idx%D.length]; idx++; hi=D.indexOf(p); const e=p[2]-out(p), lr=.25;
      if(e){ w1.value=clamp(+w1.value+lr*e*(p[0]-.5),-2,2); w2.value=clamp(+w2.value+lr*e*(p[1]-.5),-2,2); b.value=clamp(+b.value+lr*e*.5,-2,2); }
      draw(); }
  };
})();

/* ---------- data patterns: the best single straight line on four datasets ---------- */
(() => {
  const cvs=[...document.querySelectorAll("[data-ds]")], btn=$("dsBtn"), idea=$("dsIdea");
  const N=200, MAKE={
    circle(r){ const D=[]; for(let i=0;i<N;i++){ const inner=i<N/2, a=r()*Math.PI*2, d=inner?Math.sqrt(r())*.38:.62+r()*.3; D.push([d*Math.cos(a),d*Math.sin(a),inner?1:0]); } return D; },
    spiral(r){ const D=[]; for(let i=0;i<N;i++){ const c=i%2, t=(i>>1)/(N/2), a=t*3.2*Math.PI+c*Math.PI, d=.06+t*.86; D.push([d*Math.cos(a)+(r()-.5)*.05,d*Math.sin(a)+(r()-.5)*.05,c]); } return D; },
    gauss(r){ const D=[]; for(let i=0;i<N;i++){ const c=i%2, m=c?.42:-.42; D.push([clamp(m+gauss(r)*.17,-.95,.95),clamp(m+gauss(r)*.17,-.95,.95),c]); } return D; },
    xor(r){ const D=[]; while(D.length<N){ const x=r()*1.9-.95, y=r()*1.9-.95; if(Math.abs(x)<.06||Math.abs(y)<.06) continue; D.push([x,y,x*y>0?1:0]); } return D; },
  };
  // best straight line: try every direction, then the best cut along it (exact for that direction)
  function bestLine(D){ let best={acc:0};
    for(let deg=0;deg<180;deg++){ const a=deg*Math.PI/180, nx=Math.cos(a), ny=Math.sin(a);
      const s=D.map(p=>[p[0]*nx+p[1]*ny,p[2]]).sort((p,q)=>p[0]-q[0]);
      let ones=s.reduce((t,p)=>t+p[1],0), lo1=0;   // class-1 count below the cut
      for(let i=0;i<=s.length;i++){ const below=i, above=s.length-i, hi1=ones-lo1;
        const accA=(below-lo1+hi1)/s.length, accB=(lo1+above-hi1)/s.length;   // A: below=0/above=1, B: the other way round
        const c=i===0?s[0][0]-.01:i===s.length?s[i-1][0]+.01:(s[i-1][0]+s[i][0])/2;
        if(accA>best.acc) best={acc:accA,nx,ny,c,up:1}; if(accB>best.acc) best={acc:accB,nx,ny,c,up:0};
        if(i<s.length) lo1+=s[i][1]; } }
    return best; }
  const sets=cvs.map((cv,i)=>{ const D=MAKE[cv.dataset.ds](srand(40+i)); return {cv,D,L:bestLine(D),cap:cv.nextElementSibling}; });
  let on=false, t=1;
  const side=(L,x,y)=>((x*L.nx+y*L.ny>L.c)?L.up:1-L.up);
  function draw(){ for(const S of sets){ const {cv,D,L}=S; fitCanvas(cv); const x=ctxOf(cv), W=cv.offsetWidth, m=16;
      const px=v=>m+(v+1)/2*(W-2*m), py=v=>W-m-(v+1)/2*(W-2*m); x.clearRect(0,0,W,W);
      const k=on?ease(t):0;
      if(k>0){ const g=8; for(let a=0;a<W;a+=g) for(let b=0;b<W;b+=g){ const vx=(a+g/2-m)/(W-2*m)*2-1, vy=(W-m-(b+g/2))/(W-2*m)*2-1;
          x.fillStyle=hexA(side(L,vx,vy)?AMBER:BLUE,.13*k); x.fillRect(a,b,g,g); } }
      x.strokeStyle="rgba(255,255,255,.07)"; x.lineWidth=1; x.beginPath(); x.moveTo(px(0),m); x.lineTo(px(0),W-m); x.moveTo(m,py(0)); x.lineTo(W-m,py(0)); x.stroke();
      for(const p of D){ const wrong=k>0&&side(L,p[0],p[1])!==p[2]; dot(x,px(p[0]),py(p[1]),4.2,p[2]?AMBER:BLUE);
        if(wrong){ x.globalAlpha=k; dot(x,px(p[0]),py(p[1]),7.5,null,RED); x.globalAlpha=1; } }
      if(k>0){ // line through the closest point to the origin, grown out from the middle
        const cx=L.nx*L.c, cy=L.ny*L.c, dx=-L.ny, dy=L.nx, len=3*k;
        x.save(); x.beginPath(); x.rect(m-6,m-6,W-2*m+12,W-2*m+12); x.clip();
        x.strokeStyle=INK; x.lineWidth=3; x.beginPath(); x.moveTo(px(cx-dx*len),py(cy-dy*len)); x.lineTo(px(cx+dx*len),py(cy+dy*len)); x.stroke(); x.restore(); }
      const pct=Math.round(L.acc*100), ok=pct>=95;
      S.cap.innerHTML=on?`best line: <b style="color:${ok?GREEN:RED}">${pct}% right</b>${ok?" ✓":""}`:"&nbsp;"; }
    btn.classList.toggle("on",on); btn.textContent=on?"Hide the line":"Try the best straight line"; idea.classList.toggle("on",on); }
  function set(v){ on=v; t=0; draw(); }
  btn.onclick=e=>{ e.stopPropagation(); set(!on); };
  btn.closest(".slide").addEventListener("click",e=>{ if(!e.target.closest("button")&&!on) set(true); });
  A.patterns={ enter(dir){ on=dir<0; t=1; draw(); }, step(){ if(!on){ set(true); return true; } return false; }, back(){ if(on){ on=false; draw(); return true; } return false; },
    tick(dt){ if(on&&t<1){ t=Math.min(1,t+dt/700); draw(); } } };
  addEventListener("resize",()=>{ if(slides[cur]&&slides[cur].dataset.id==="patterns") draw(); });
})();

/* ---------- many inputs ---------- */
(() => {
  const svg=$("miSvg"); defs(svg,"miHd"); let k=1;
  const S=[560,330], ys=[[330],[230,430],[150,330,510],[110,240,370,560]];
  const g=svgEl("g",{},svg);
  function draw(){ g.innerHTML=""; const n=Math.min(k,4), Ys=ys[n-1];
    const t=(s,x,y,c,sz=20)=>{ const e=svgEl("text",{x,y,"text-anchor":"middle",fill:c,"font-family":"JetBrains Mono","font-size":sz},g); e.textContent=s; };
    Ys.forEach((y,i)=>{ const last=n===4&&i===3, sub=last?"ₙ":"₁₂₃"[i];
      if(n===4&&i===3) t("⋮",150,y-62,MUTE,40);
      const x1=190, x2=S[0]-54, y2=S[1]+(y-S[1])*.25;
      svgEl("line",{x1,y1:y,x2,y2,stroke:GREEN,"stroke-width":4,"marker-end":"url(#miHd)"},g);
      // label sits at the line's midpoint, lifted along the line's upward normal and tilted to match it
      const dx=x2-x1, dy=y2-y, len=Math.hypot(dx,dy), ang=Math.atan2(dy,dx)*180/Math.PI;
      const lx=(x1+x2)/2+14*dy/len, ly=(y+y2)/2-14*dx/len;
      t("w"+sub,lx,ly,GREEN,22); g.lastChild.setAttribute("transform",`rotate(${ang.toFixed(1)} ${lx.toFixed(1)} ${ly.toFixed(1)})`);
      svgEl("circle",{cx:150,cy:y,r:40,fill:hexA(BLUE,.15),stroke:BLUE,"stroke-width":3},g); t("x"+sub,150,y+8,BLUE,24); });
    svgEl("line",{x1:S[0],y1:120,x2:S[0],y2:S[1]-58,stroke:AMBER,"stroke-width":3,"marker-end":"url(#miHd)"},g); t("bias b",S[0],106,AMBER,20);
    svgEl("circle",{cx:S[0],cy:S[1],r:54,fill:hexA(Y,.12),stroke:Y,"stroke-width":3},g); t("Σ",S[0],S[1]+14,Y,40);
    svgEl("line",{x1:S[0]+54,y1:S[1],x2:820,y2:S[1],stroke:PURPLE,"stroke-width":4,"marker-end":"url(#miHd)"},g); t("y",780,S[1]-18,PURPLE,26); t("output",780,S[1]+40,PURPLE,15);
    const terms=Ys.map((_,i)=>{ const s=n===4&&i===3?"ₙ":"₁₂₃"[i]; return `<span class="cW">w${s}</span><span class="cIn">x${s}</span>`; });
    if(n===4) terms.splice(3,0,"…");
    $("miEq").innerHTML=`<span class="cOut">y</span> = ${terms.join(" + ")} + <span class="cB">b</span>`;
    $("miHint").style.opacity=k<4?1:0; }
  A.multi={ enter(){ k=1; draw(); }, step(){ if(k<4){ k++; draw(); return true; } return false; }, back(){ if(k>1){ k--; draw(); return true; } return false; } };
})();

/* ---------- lines + lines = a line ---------- */
(() => {
  const cv=$("slCv"), F=[[1,0,BLUE],[-.5,1,GREEN],[2,-1,AMBER]], boxes=[...$("slChecks").querySelectorAll("input")];
  function draw(){ const on=boxes.map(b=>b.checked), m=F.reduce((s,f,i)=>s+(on[i]?f[0]:0),0), b=F.reduce((s,f,i)=>s+(on[i]?f[1]:0),0), n=on.filter(Boolean).length;
    $("slEq").textContent=n?`sum: y = ${fmt(m)}x ${b<0?"−":"+"} ${fmt(Math.abs(b))}`:"";
    $("slIdea").classList.toggle("on",n>=2);
    const c=ctxOf(cv), P=plot(cv,[-3,3],[-8,8]); c.clearRect(0,0,P.W,P.H);
    frame(c,P,[-3,-2,-1,0,1,2,3],[-8,-4,0,4,8],"x","y"); zeroAxes(c,P); clipTo(c,P);
    F.forEach((f,i)=>{ if(on[i]){ c.globalAlpha=n>1?.45:1; curve(c,P,v=>f[0]*v+f[1],f[2],3); c.globalAlpha=1; } });
    if(n>1) curve(c,P,v=>m*v+b,PURPLE,6); c.restore();
    if(n>1) label(c,"purple = the sum: still a straight line",P.L+14,P.T+22,PURPLE,16); }
  boxes.forEach(b=>b.onchange=draw);
  A.stacklin={ enter(){ boxes.forEach((b,i)=>b.checked=i===0); draw(); },
    step(){ const nx=boxes.find(b=>!b.checked); if(nx){ nx.checked=true; draw(); return true; } return false; },
    back(){ const on=boxes.filter(b=>b.checked); if(on.length>1){ on[on.length-1].checked=false; draw(); return true; } return false; } };
})();

/* ---------- linear vs non-linear ---------- */
(() => {
  const cv=$("nlCv"); let D=[], on=false, k=0, lin, crv;
  { const r=srand(3); for(let i=0;i<28;i++){ const x=-3+i*6/27+(r()-.5)*.1; D.push([x,1.4*Math.sin(1.05*x+.35)+gauss(r)*.16]); } }
  // least squares on a basis, by normal equations
  function lsq(basis){ const n=basis(0).length, M=Array.from({length:n},()=>Array(n+1).fill(0));
    for(const [x,y] of D){ const f=basis(x); for(let i=0;i<n;i++){ for(let j=0;j<n;j++) M[i][j]+=f[i]*f[j]; M[i][n]+=f[i]*y; } }
    for(let i=0;i<n;i++) M[i][i]+=1e-4;
    for(let i=0;i<n;i++){ let p=i; for(let r=i+1;r<n;r++) if(Math.abs(M[r][i])>Math.abs(M[p][i])) p=r; [M[i],M[p]]=[M[p],M[i]];
      for(let r=0;r<n;r++) if(r!==i){ const q=M[r][i]/M[i][i]; for(let c=i;c<=n;c++) M[r][c]-=q*M[i][c]; } }
    const w=M.map((row,i)=>row[n]/row[i]); return x=>basis(x).reduce((s,f,i)=>s+f*w[i],0); }
  lin=lsq(x=>[1,x]);
  const knots=[-2.4,-1.7,-1,-.3,.4,1.1,1.8,2.5];
  crv=lsq(x=>[1,x,...knots.map(c=>relu(x-c))]);
  const mse=f=>D.reduce((s,[x,y])=>s+(f(x)-y)**2,0)/D.length;
  function set(v){ on=v; $("nlOff").classList.toggle("on",!v); $("nlOn").classList.toggle("on",v);
    $("nlMsg").innerHTML=v?`8 neurons with <b>ReLU</b>: each one adds a bend. The network can now follow the curve. Error: <b>${mse(crv).toFixed(2)}</b>`
      :`Without activation, the best the network can do is a <b>straight line</b>, however many layers it has. Error: <b>${mse(lin).toFixed(2)}</b>`; }
  $("nlOff").onclick=()=>set(false); $("nlOn").onclick=()=>set(true);
  A.nonlin={ enter(){ k=0; set(false); },
    step(){ if(!on){ set(true); return true; } return false; }, back(){ if(on){ set(false); return true; } return false; },
    tick(dt){ k=clamp(k+(on?1:-1)*dt/600,0,1); const e=ease(k);
      const c=ctxOf(cv), P=plot(cv,[-3.2,3.2],[-2.5,2.5]); c.clearRect(0,0,P.W,P.H);
      frame(c,P,[-3,-2,-1,0,1,2,3],[-2,-1,0,1,2],"x","y"); clipTo(c,P);
      curve(c,P,v=>lerp(lin(v),crv(v),e),RED,4); c.restore();
      for(const [x,y] of D) dot(c,P.px(x),P.py(y),7,BLUE,"#0d0d0f");
      label(c,"● data points",P.L+14,P.T+22,BLUE,15); label(c,on?"— network output (with activation)":"— network output (no activation)",P.L+14,P.T+44,RED,15);
      if(e>.98) knots.forEach(cn=>{ c.strokeStyle="rgba(255,194,14,.35)"; c.setLineDash([3,5]); c.beginPath(); c.moveTo(P.px(cn),P.B); c.lineTo(P.px(cn),P.B-18); c.stroke(); c.setLineDash([]); }); }
  };
})();

/* ---------- activation functions ---------- */
(() => {
  const cv=$("acCv"), Z=$("acZ"); let f="relu";
  const FN={
    relu:{f:relu,yr:[-1,5],yt:[-1,0,1,2,3,4,5],eq:"max(0, z)",info:"<b>ReLU</b> · max(0, z)<br>Negative sums become <b>0</b>; positive sums pass straight through. Simple and fast, the most popular choice for <b>hidden layers</b>."},
    sig:{f:sig,yr:[-1.2,1.2],yt:[-1,-.5,0,.5,1],eq:"1 / (1 + e⁻ᶻ)",info:"<b>Sigmoid</b> · 1 / (1 + e⁻ᶻ)<br>Squashes any number into <b>0 to 1</b>. Good for a <b>probability</b>, like “how sure is it this is spam?”"},
    tanh:{f:Math.tanh,yr:[-1.2,1.2],yt:[-1,-.5,0,.5,1],eq:"tanh(z)",info:"<b>Tanh</b> · tanh(z)<br>Like sigmoid, but squashes into <b>−1 to 1</b>, centered on zero."},
    lin:{f:z=>z,yr:[-5,5],yt:[-4,-2,0,2,4],eq:"z",info:"<b>Linear</b> · f(z) = z<br>Changes nothing: <b>no bend</b>. Using it everywhere is the “without activation” case from the last slide."}
  };
  const btns=[...$("acBtns").children];
  btns.forEach(b=>b.onclick=()=>{ f=b.dataset.f; btns.forEach(o=>o.classList.toggle("on",o===b)); draw(); });
  function draw(){ const F=FN[f], z=+Z.value, y=F.f(z); $("acZv").textContent=z.toFixed(1); $("acInfo").innerHTML=`<p style="font-size:21px">${F.info}</p>`;
    const c=ctxOf(cv), P=plot(cv,[-5,5],F.yr); c.clearRect(0,0,P.W,P.H);
    frame(c,P,[-4,-2,0,2,4],F.yt,"weighted sum z (input to the activation)","output f(z)"); zeroAxes(c,P);
    clipTo(c,P); curve(c,P,F.f,Y,4); c.restore();
    dashed(c,P.px(z),P.B,P.px(z),P.py(y),BLUE,2); dashed(c,P.L,P.py(y),P.px(z),P.py(y),PURPLE,2); dot(c,P.px(z),P.py(y),10,PURPLE,"#fff");
    label(c,`f(${z.toFixed(1)}) = ${y.toFixed(2)}`,P.L+16,P.T+28,INK,22); label(c,`f(z) = ${F.eq}`,P.L+16,P.T+54,Y,17); }
  Z.oninput=draw;
  A.activation={ enter(){ f="relu"; btns.forEach(o=>o.classList.toggle("on",o.dataset.f==="relu")); Z.value=1.5; draw(); } };
})();

/* ---------- worked example ---------- */
(() => {
  const svg=$("wkSvg"), cards=[...$("wkSteps").children]; defs(svg,"wkHd"); let k=0;
  const X=[3,-2,1], Wt=[.6,-1.2,2.0], ys=[110,250,390], S=[480,250];
  const t=(s,x,y,c,sz=20,p=svg)=>{ const e=svgEl("text",{x,y,"text-anchor":"middle",fill:c,"font-family":"JetBrains Mono","font-size":sz},p); e.textContent=s; return e; };
  const lines=ys.map((y,i)=>{ const g=svgEl("g",{style:"transition:opacity .4s"},svg);
    svgEl("line",{x1:110,y1:y,x2:S[0]-50,y2:S[1]+(y-S[1])*.2,stroke:GREEN,"stroke-width":4,"marker-end":"url(#wkHd)"},g);
    const ly=y+(S[1]+(y-S[1])*.2-y)*(140/320); t("× "+Wt[i].toFixed(1),250,ly-16,GREEN,20,g); svgEl("circle",{cx:70,cy:y,r:40,fill:hexA(BLUE,.15),stroke:BLUE,"stroke-width":3},g); t(fmt(X[i]),70,y+8,BLUE,26,g);
    return [g,t("",250,ly+30,Y,18,g)]; });
  const bg=svgEl("g",{style:"transition:opacity .4s"},svg); svgEl("line",{x1:S[0],y1:60,x2:S[0],y2:S[1]-54,stroke:AMBER,"stroke-width":3,"marker-end":"url(#wkHd)"},bg); t("bias −0.5",S[0],46,AMBER,20,bg);
  svgEl("circle",{cx:S[0],cy:S[1],r:50,fill:hexA(Y,.12),stroke:Y,"stroke-width":3},svg); const tS=t("Σ",S[0],S[1]+12,Y,34);
  const ag=svgEl("g",{style:"transition:opacity .4s"},svg);
  svgEl("line",{x1:S[0]+50,y1:S[1],x2:620,y2:S[1],stroke:INK,"stroke-width":3},ag);
  svgEl("rect",{x:620,y:S[1]-32,width:100,height:64,rx:10,fill:hexA(RED,.15),stroke:RED,"stroke-width":3},ag); t("ReLU",670,S[1]+8,RED,22,ag);
  svgEl("line",{x1:720,y1:S[1],x2:790,y2:S[1],stroke:PURPLE,"stroke-width":4,"marker-end":"url(#wkHd)"},ag);
  const tY=t("y = ?",755,S[1]+52,PURPLE,26);
  const prod=["= 1.8","= 2.4","= 2.0"];
  function draw(){ cards.forEach((c,i)=>{ c.classList.toggle("on",i<k); c.classList.toggle("cur",i===k-1); });
    lines.forEach(([g,tp],i)=>{ g.style.opacity=k===0||k-1===i||k>3?1:.35; tp.textContent=i<k?prod[i]:""; });
    bg.style.opacity=k===0||k===4?1:.35; ag.style.opacity=k===0||k===5?1:.35;
    tS.textContent=k>=4?"5.7":"Σ"; tS.setAttribute("font-size",k>=4?26:34); tY.textContent=k>=5?"y = 5.7":"y = ?"; }
  // a student following a locked class can't reveal the steps; only the instructor's screen does
  A.worked={ enter(){ k=0; draw(); }, step(){ if(k<5){ if(liveCap()!==Infinity){ toast("Your instructor will reveal each step"); return true; } k++; draw(); return true; } return false; }, back(){ if(k>0){ k--; draw(); return true; } return false; } };
})();

/* ---------- draw a full network into an svg; returns handles ---------- */
function drawNet(svg,sizes,box,opts={}){
  const pos=netPos(sizes,box[0],box[1],box[2],box[3],opts.gap||110), L=sizes.length, r=opts.r||24;
  const eg=svgEl("g",{},svg), ng=svgEl("g",{},svg), edges=[], nodes=[];
  for(let l=0;l<L-1;l++) pos[l].forEach((a,i)=>pos[l+1].forEach((b,j)=>{ edges.push({l,i,j,el:svgEl("line",{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:"rgba(255,255,255,.16)","stroke-width":1.5,style:"transition:stroke .25s,stroke-width .25s,opacity .25s"},eg)}); }));
  pos.forEach((Lr,l)=>Lr.forEach(([x,y],j)=>{ const c=layerCol(l,L), g=svgEl("g",{},ng);
    svgEl("circle",{cx:x,cy:y,r,fill:"#0d0d0f"},g); const circ=svgEl("circle",{cx:x,cy:y,r,fill:"#16161a",stroke:c,"stroke-width":3,style:"transition:fill .3s,opacity .3s"},g);
    const tx=svgEl("text",{x,y:y+6,"text-anchor":"middle",fill:INK,"font-family":"JetBrains Mono","font-size":opts.fs||15},g);
    nodes.push({l,j,x,y,g,c:circ,t:tx,col:c}); }));
  return {pos,edges,nodes,eg,ng};
}

/* ---------- layers ---------- */
(() => {
  const svg=$("lySvg"), list=$("lyParts"), N=drawNet(svg,[4,5,5,2],[120,780,150,600]);
  const heads=[["INPUT LAYER",120,BLUE],["HIDDEN LAYERS",450,Y],["OUTPUT LAYER",780,PURPLE]];
  heads.forEach(([t,x,c])=>{ const e=svgEl("text",{x,y:70,"text-anchor":"middle",fill:c,"font-family":"JetBrains Mono","font-size":18,"font-weight":600,"letter-spacing":"2"},svg); e.textContent=t; });
  const grp=l=>l===0?0:l===3?2:1;
  const zones=[[40,200],[260,640],[700,860]].map(([a,b],i)=>{ const z=svgEl("rect",{x:a,y:40,width:b-a,height:600,fill:"transparent",style:"cursor:pointer"},svg); z.onmouseenter=()=>hl(i); z.onmouseleave=()=>hl(-1); return z; });
  function hl(i){ N.nodes.forEach(n=>n.g.style.opacity=i<0||grp(n.l)===i?1:.2); N.edges.forEach(e=>e.el.style.opacity=i<0||grp(e.l)===i||grp(e.l+1)===i?1:.15);
    [...list.children].forEach((it,k)=>it.classList.toggle("on",k===i)); list.classList.toggle("dim",i>=0); }
  [...list.children].forEach((it,k)=>{ it.onmouseenter=()=>hl(k); it.onmouseleave=()=>hl(-1); });
  A.layers={ enter(){ hl(-1); } };
})();

/* ---------- input layer: pixels become numbers ---------- */
(() => {
  const grid=$("pxGrid"), vec=$("pxVec"); let V=[], down=false, paint=255;
  const SEVEN=["..........",".########.",".......##.","......##..",".....##...","....##....","...##.....","...##.....","...##.....",".........."];
  const cells=Array.from({length:100},(_,i)=>{ const d=document.createElement("div"); grid.appendChild(d);
    d.onpointerdown=e=>{ e.preventDefault(); down=true; paint=V[i]>128?0:255; set(i); }; d.onpointerenter=()=>{ if(down) set(i); }; return d; });
  const bars=Array.from({length:100},()=>{ const b=document.createElement("i"); vec.appendChild(b); return b; });
  addEventListener("pointerup",()=>down=false);
  function set(i){ V[i]=paint; draw(); }
  function draw(){ V.forEach((v,i)=>{ const g=Math.round(v); cells[i].style.background=`rgb(${g},${g},${g})`; cells[i].style.color=v>128?"#121214":"#55534d"; cells[i].textContent=g;
      bars[i].style.background=v>0?`rgba(106,184,255,${.25+.75*v/255})`:"#24242a"; });
    $("pxNums").textContent="["+V.slice(0,40).join(", ")+", …]"; }
  $("pxClear").onclick=()=>{ V=Array(100).fill(0); draw(); };
  A.input={ enter(){ V=SEVEN.join("").split("").map(ch=>ch==="#"?255:0); draw(); } };
})();

/* ---------- one-hot ---------- */
(() => {
  const tbl=$("ohTbl"), names=["car","boat","airplane","motorcycle"], em=["🚗","⛵","✈️","🏍️"], btns=[...$("ohBtns").children]; let shown=new Set(), sel=-1;
  function draw(){ tbl.innerHTML=`<tr><th></th>${names.map(n=>`<th>${n}</th>`).join("")}</tr>`+names.map((n,i)=>`<tr class="${i===sel?"sel":""}"><td class="nm">${em[i]} ${n}</td>${names.map((_,j)=>shown.has(i)?`<td class="${i===j?"one":""}">${i===j?1:0}</td>`:`<td>?</td>`).join("")}</tr>`).join("");
    btns.forEach((b,i)=>b.classList.toggle("on",i===sel));
    // the selected vehicle's vector, e.g. [0, 0, 0, 0] → [1, 0, 0, 0]; digits that flip get a pop
    const v=names.map((_,j)=>j===sel?1:0);
    $("ohName").textContent=sel<0?"nothing yet":`${em[sel]} ${names[sel]}`;
    $("ohArr").innerHTML="["+v.map((d,j)=>`<b class="${d?"one":""}${d!==prevV[j]?" pop":""}">${d}</b>`).join(", ")+"]";
    prevV=v; }
  let prevV=[0,0,0,0];
  btns.forEach((b,i)=>b.onclick=()=>{ sel=i; shown.add(i); draw(); });
  A.onehot={ enter(){ shown=new Set(); sel=-1; prevV=[0,0,0,0]; draw(); },
    step(){ for(let i=0;i<4;i++) if(!shown.has(i)){ sel=i; shown.add(i); draw(); return true; } return false; },
    back(){ if(shown.size){ const a=[...shown]; shown.delete(a[a.length-1]); sel=shown.size?[...shown].pop():-1; draw(); return true; } return false; } };
})();

/* ---------- words → ids → vectors ---------- */
(() => {
  const inp=$("wdIn"), steps=[...$("wdBox").children], DEF="the cat sat on the mat", MAXW=7; let k=1;
  // same word → same vector every time: a small hash seeds the made-up numbers
  const hash=s=>{ let h=2166136261; for(const ch of s){ h^=ch.charCodeAt(0); h=Math.imul(h,16777619); } return h>>>0; };
  const vecOf=w=>{ const r=srand(hash(w)); return [0,0,0,0].map(()=>Math.round((r()*2-1)*100)/100); };
  function build(){
    const words=(inp.value.toLowerCase().match(/[a-z0-9']+/g)||[]).slice(0,MAXW);
    const vocab=new Map(); words.forEach(w=>{ if(!vocab.has(w)) vocab.set(w,vocab.size+1); });
    const cols=`repeat(${Math.max(words.length,1)},minmax(0,1fr))`;
    for(const id of ["wdTok","wdId","wdVec"]) $(id).style.gridTemplateColumns=cols;
    $("wdTok").innerHTML=words.map(w=>`<div>${w}</div>`).join("")||`<div style="color:var(--mute)">type something</div>`;
    $("wdId").innerHTML=words.map(w=>`<div>${vocab.get(w)}<small>${w}</small></div>`).join("");
    $("wdVocab").innerHTML=words.length?"vocabulary: "+[...vocab].map(([w,i])=>`${w}=${i}`).join(" · "):"";
    $("wdVec").innerHTML=words.map(w=>`<div><span class="wdBr">[</span>${vecOf(w).map(v=>`<span class="wdV" style="color:${v<0?BLUE:Y}">${v<0?"−":""}${Math.abs(v).toFixed(2)}</span>`).join("")}<span class="wdBr">]</span></div>`).join("");
    show(); }
  function show(){ steps.forEach((s,i)=>s.classList.toggle("off",i>=k)); $("wdHint").style.opacity=k<3?1:0; }
  inp.addEventListener("input",build);
  inp.addEventListener("keydown",e=>{ if(e.key==="Enter"||e.key==="Escape") inp.blur(); });
  A.words={ enter(dir){ k=dir<0?3:1; build(); },
    step(){ if(k<3){ k++; show(); return true; } return false; }, back(){ if(k>1){ k--; show(); return true; } return false; } };
  inp.value=DEF;
})();

/* ---------- activity: drag related words together (students do the "training") ---------- */
(() => {
  const box=$("clBox"), svg=$("clSvg"), msg=$("clMsg");
  // group ids: 0 pets, 1 aquarium, 2 fantasy game; "fish" is a bridge word that belongs to pets and aquarium
  const W=[["cat",[0]],["kitten",[0]],["tail",[0]],["whiskers",[0]],["fish",[0,1]],["water",[1]],["tank",[1]],["bubbles",[1]],["sword",[2]],["shield",[2]],["knight",[2]],["dragon",[2]]];
  const NAMES=["pets","aquarium","fantasy game"];
  const els=W.map(([w])=>{ const e=document.createElement("div"); e.className="clW"; e.textContent=w; box.appendChild(e); return e; });
  let pos=[], checked=false, solved=false;
  const size=()=>[box.offsetWidth,box.offsetHeight];
  const related=(i,j)=>W[i][1].some(g=>W[j][1].includes(g));
  function place(){ els.forEach((e,i)=>{ e.style.left=pos[i][0]+"px"; e.style.top=pos[i][1]+"px"; }); }
  // scatter on a jittered 4×3 grid in random order, so words never start on top of each other
  function shuffle(r=Math.random){ const [bw,bh]=size(), cells=[];
    for(let a=0;a<4;a++) for(let b=0;b<3;b++) cells.push([(a+.5)/4,(b+.5)/3]);
    for(let i=cells.length-1;i>0;i--){ const j=(r()*(i+1))|0; [cells[i],cells[j]]=[cells[j],cells[i]]; }
    pos=cells.map(([u,v])=>[clamp(u*bw+(r()-.5)*bw*.1,80,bw-80),clamp(v*bh+(r()-.5)*bh*.12,40,bh-40)]);
    clear(); solved=false; els.forEach(e=>e.classList.remove("g0","g1","g2","g01")); place();
    msg.innerHTML="Drag the words around the space."; }
  function clear(){ checked=false; svg.innerHTML=""; els.forEach(e=>e.classList.remove("ok","bad")); }
  function nearest(i){ return pos.map((p,j)=>[j,Math.hypot(p[0]-pos[i][0],p[1]-pos[i][1])]).filter(([j])=>j!==i).sort((a,b)=>a[1]-b[1]).slice(0,2).map(([j])=>j); }
  function check(){ clear(); checked=true; const [bw,bh]=size(); svg.setAttribute("viewBox",`0 0 ${bw} ${bh}`);
    const seen=new Set(); let good=0;
    W.forEach((_,i)=>{ const nn=nearest(i), ok=nn.every(j=>related(i,j)); if(ok) good++; els[i].classList.add(ok?"ok":"bad");
      nn.forEach(j=>{ const key=i<j?i+"-"+j:j+"-"+i; if(seen.has(key)) return; seen.add(key); const r=related(i,j);
        svgEl("line",{x1:pos[i][0],y1:pos[i][1],x2:pos[j][0],y2:pos[j][1],stroke:r?GREEN:RED,"stroke-width":r?3:2.5,"stroke-dasharray":r?"":"7 6","stroke-opacity":.85},svg); }); });
    if(good===W.length){ solved=true; els.forEach((e,i)=>{ e.classList.remove("ok"); const g=W[i][1]; e.classList.add(g.length>1?"g01":"g"+g[0]); });
      const fishNN=nearest(4).map(j=>W[j][1][0]), fishWith=fishNN.every(g=>g===0)?"the pets":fishNN.every(g=>g===1)?"the aquarium":"both groups";
      msg.innerHTML=`<b>All 12 words sit next to related words!</b> That is what training does: it nudges related words <b>closer together</b>.<br>You put <b>fish</b> with ${fishWith}. Either counts: real embeddings have hundreds of dimensions, so a word can be near several groups at once.`; }
    else msg.innerHTML=`<b>${good} of ${W.length}</b> words have only related words as their 2 closest neighbors. <span style="color:var(--red)">Red</span> lines join words that aren't related. Move those words and check again.`; }
  els.forEach((e,i)=>{ e.onpointerdown=ev=>{ ev.preventDefault(); try{ e.setPointerCapture(ev.pointerId); }catch(_){} e.classList.add("drag");
      const [mx,my]=localXY(ev,box), off=[pos[i][0]-mx,pos[i][1]-my];
      if(checked||solved){ clear(); if(solved){ solved=false; els.forEach(x=>x.classList.remove("g0","g1","g2","g01")); } msg.innerHTML="Moved a word. Check again when you’re ready."; }
      e.onpointermove=m=>{ const [bw,bh]=size(), [x,y]=localXY(m,box); pos[i]=[clamp(x+off[0],60,bw-60),clamp(y+off[1],24,bh-24)]; place(); };
      e.onpointerup=e.onpointercancel=()=>{ e.classList.remove("drag"); e.onpointermove=null; }; }; });
  $("clCheck").onclick=check;
  $("clShuffle").onclick=()=>shuffle();
  // keep a class's work if someone pages away and back; first visit gets the same scatter every class
  let started=false;
  A.cluster={ enter(){ if(!started){ started=true; shuffle(srand(12)); } } };
})();

/* ---------- brain map: related words cluster by location, but one word is spread out ---------- */
(() => {
  const svg=$("bmSvg"), idea=$("bmIdea"), hint=$("bmHint"); let k=0;
  const g0=svgEl("g",{},svg);
  // side view, front of the head on the left
  const OUT="M175,360 C150,250 230,150 360,118 C470,92 610,98 700,150 C785,200 825,290 805,372 C795,420 765,452 722,462 C700,500 640,520 580,512 C520,540 430,546 378,520 C330,500 300,472 290,442 C250,452 198,430 175,360 Z";
  svgEl("ellipse",{cx:690,cy:500,rx:92,ry:52,fill:"#1a1a1f",stroke:"#55535c","stroke-width":3},g0);
  for(let i=0;i<4;i++) svgEl("path",{d:`M${612+i*6},${478+i*12} Q690,${470+i*14} ${770-i*8},${486+i*10}`,fill:"none",stroke:"rgba(255,255,255,.10)","stroke-width":2},g0);
  svgEl("path",{d:"M585,505 C595,545 600,580 612,630 L650,630 C640,585 640,545 640,505 Z",fill:"#1a1a1f",stroke:"#55535c","stroke-width":3},g0);
  svgEl("path",{d:OUT,fill:"#1d1c22",stroke:"#6b6873","stroke-width":4},g0);
  // gyri: soft folds, plus the two big landmark grooves
  ["M230,300 C260,260 250,220 300,200","M260,380 C300,350 280,300 330,280","M330,170 C350,210 400,190 420,150","M560,130 C560,170 600,180 610,140","M640,170 C620,220 680,230 700,200","M720,240 C690,270 740,300 760,280","M700,330 C730,350 760,330 780,360","M560,250 C600,270 620,240 660,270","M380,300 C420,320 400,350 440,360","M470,470 C500,450 540,480 580,460","M360,480 C390,470 420,500 450,490","M620,420 C650,400 680,430 720,410","M300,250 C340,240 360,270 400,250","M480,260 C500,300 540,290 540,330","M200,330 C220,300 210,270 240,250","M250,210 C280,190 300,160 340,150","M420,120 C430,150 470,150 480,120","M430,230 C460,250 450,280 480,300","M600,120 C640,130 650,110 680,140","M750,190 C760,230 790,240 800,280","M770,410 C750,380 780,360 760,330","M640,330 C670,350 650,380 690,370","M520,410 C550,430 590,400 620,430","M400,440 C430,420 460,450 490,430","M330,470 C350,500 390,490 410,510","M520,490 C550,500 580,480 610,495","M600,350 C620,320 590,300 620,280"]
    .forEach(d=>svgEl("path",{d,fill:"none",stroke:"rgba(255,255,255,.09)","stroke-width":3,"stroke-linecap":"round"},g0));
  g0.querySelectorAll("path").forEach(p=>{ if(p.getAttribute("stroke")==="rgba(255,255,255,.09)") p.setAttribute("stroke","rgba(255,255,255,.14)"); });
  svgEl("path",{d:"M300,432 C360,418 400,425 450,405 C500,388 530,395 565,370",fill:"none",stroke:"rgba(255,255,255,.22)","stroke-width":4,"stroke-linecap":"round"},g0);
  svgEl("path",{d:"M505,104 C485,170 500,230 470,300 C455,340 450,370 445,392",fill:"none",stroke:"rgba(255,255,255,.22)","stroke-width":4,"stroke-linecap":"round"},g0);
  const dfs=svgEl("defs",{},svg);
  const text=(s,x,y,c,sz,p,w=500)=>{ const e=svgEl("text",{x,y,"text-anchor":"middle",fill:c,"font-family":"Space Grotesk","font-size":sz,"font-weight":w},p); e.textContent=s; return e; };
  // illustrative word groups (placement is a sketch, not real anatomy)
  const GR=[["animals",BLUE,660,292,["cat","dog","horse","fish"]],["numbers",GREEN,560,170,["three","half","dozen","hundred"]],["people",Y,385,205,["mother","friend","teacher","brother"]],
    ["feelings",RED,300,340,["happy","angry","scared","calm"]],["places",PURPLE,690,396,["house","school","city","park"]]];
  const groups=GR.map(([name,c,cx,cy,ws],gi)=>{ const g=svgEl("g",{style:"transition:opacity .45s;cursor:pointer"},svg);
    const gr=svgEl("radialGradient",{id:"bmG"+gi},dfs); svgEl("stop",{offset:"0%","stop-color":c,"stop-opacity":.42},gr); svgEl("stop",{offset:"100%","stop-color":c,"stop-opacity":0},gr);
    svgEl("ellipse",{cx,cy,rx:112,ry:78,fill:`url(#bmG${gi})`},g);
    const off=[[-44,-22],[46,-18],[-40,26],[48,30]];
    ws.forEach((w,i)=>text(w,cx+off[i][0],cy+off[i][1],INK,19,g));
    text(name.toUpperCase(),cx,cy+56,c,13,g,700).setAttribute("letter-spacing","2");
    g.onmouseenter=()=>{ if(k) return; groups.forEach(o=>o.style.opacity=o===g?1:.25); }; g.onmouseleave=()=>{ if(!k) groups.forEach(o=>o.style.opacity=1); };
    return g; });
  // step 2: one word, many areas (real, well-known areas: vision at the back, hearing in the temporal lobe, touch strip, speech in the left frontal lobe)
  const sp=svgEl("g",{style:"transition:opacity .5s",opacity:0},svg);
  const SP=[[750,320,"what it looks like","seeing"],[470,445,"its bark","hearing"],[530,180,"petting its fur","touch"],[300,395,"saying “dog”","speech"]], DOG=[150,600];
  const pulses=SP.map(([x,y,what,area])=>{
    svgEl("line",{x1:DOG[0]+40,y1:DOG[1]-20,x2:x,y2:y,stroke:Y,"stroke-width":2,"stroke-dasharray":"6 6","stroke-opacity":.6},sp);
    const c=svgEl("circle",{cx:x,cy:y,r:30,fill:hexA(Y,.25),stroke:Y,"stroke-width":3},sp); svgEl("circle",{cx:x,cy:y,r:8,fill:Y},sp);
    const lx=x>600?x-10:x+0, ly=y<300?y-44:y+56;
    text(what,lx,ly,INK,18,sp,600); text(area,lx,ly+20,MUTE,13,sp).setAttribute("font-family","JetBrains Mono"); return c; });
  svgEl("rect",{x:DOG[0]-62,y:DOG[1]-40,width:124,height:54,rx:27,fill:Y},sp); text("dog",DOG[0],DOG[1]-4,"#121214",28,sp,700);
  function draw(){ groups.forEach(g=>g.style.opacity=k?.12:1); sp.setAttribute("opacity",k?1:0); idea.classList.toggle("on",!!k); hint.style.opacity=k?0:1; }
  svg.closest(".slide").addEventListener("click",()=>{ k=k?0:1; draw(); });
  A.brainmap={ enter(dir){ k=dir<0?1:0; draw(); }, step(){ if(!k){ k=1; draw(); return true; } return false; }, back(){ if(k){ k=0; draw(); return true; } return false; },
    tick(dt,now){ if(!k) return; pulses.forEach((c,i)=>c.setAttribute("r",28+6*Math.sin(now/260+i*1.6))); } };
})();

/* ---------- word embeddings ---------- */
(() => {
  const cv=$("emCv"); let hov=-1;
  const G=[[BLUE,"animals",[["dog",.18,.22],["puppy",.12,.3],["cat",.27,.17],["kitten",.31,.26],["horse",.2,.1],["cow",.28,.07]]],
    [Y,"royalty",[["king",.72,.16],["queen",.83,.2],["prince",.7,.28],["princess",.82,.31],["man",.62,.22],["woman",.74,.08]]],
    [GREEN,"food",[["pizza",.16,.72],["burger",.24,.8],["taco",.1,.84],["apple",.3,.64],["banana",.36,.72]]],
    [AMBER,"vehicles",[["car",.7,.7],["truck",.78,.76],["bus",.86,.68],["bike",.66,.82],["boat",.8,.88]]],
    [PURPLE,"feelings",[["happy",.48,.46],["joyful",.53,.52],["sad",.44,.56],["angry",.56,.42]]]];
  const Wd=G.flatMap(([c,g,ws])=>ws.map(([w,x,y])=>({w,x,y,c,g})));
  const geo=()=>{ const W=cv.offsetWidth, H=cv.offsetHeight; return {X:v=>40+v*(W-80),Y:v=>40+v*(H-80)}; };
  cv.onmousemove=e=>{ const [mx,my]=localXY(e,cv), g=geo(); let b=-1, bd=40; Wd.forEach((p,i)=>{ const d=Math.hypot(g.X(p.x)-mx,g.Y(p.y)-my); if(d<bd){ bd=d; b=i; } }); if(b!==hov){ hov=b; draw(); } };
  cv.onmouseleave=()=>{ hov=-1; draw(); };
  function near(i){ const p=Wd[i]; return Wd.map((q,j)=>[j,Math.hypot(q.x-p.x,q.y-p.y)]).filter(a=>a[0]!==i).sort((a,b)=>a[1]-b[1]).slice(0,3).map(a=>a[0]); }
  function draw(){ const c=ctxOf(cv), g=geo(), W=cv.offsetWidth, H=cv.offsetHeight; c.clearRect(0,0,W,H);
    c.strokeStyle="rgba(255,255,255,.04)"; for(let i=1;i<10;i++){ c.beginPath(); c.moveTo(i*W/10,0); c.lineTo(i*W/10,H); c.moveTo(0,i*H/10); c.lineTo(W,i*H/10); c.stroke(); }
    const nb=hov>=0?near(hov):[];
    if(hov>=0) nb.forEach(j=>{ c.strokeStyle=hexA(Wd[hov].c,.7); c.lineWidth=2; c.beginPath(); c.moveTo(g.X(Wd[hov].x),g.Y(Wd[hov].y)); c.lineTo(g.X(Wd[j].x),g.Y(Wd[j].y)); c.stroke(); });
    Wd.forEach((p,i)=>{ const a=hov<0||i===hov||nb.includes(i)?1:.3; c.globalAlpha=a; dot(c,g.X(p.x),g.Y(p.y),i===hov?9:6,p.c);
      label(c,p.w,g.X(p.x)+12,g.Y(p.y)+6,i===hov?"#fff":p.c,i===hov?22:18,"left","Space Grotesk"); c.globalAlpha=1; });
    if(hov>=0){ const p=Wd[hov]; $("emMsg").innerHTML=`<b>${p.w}</b> = [${(p.x*2-1).toFixed(2)}, ${(1-p.y*2).toFixed(2)}]<br>nearest: ${nb.map(j=>Wd[j].w).join(", ")}`; }
    else $("emMsg").innerHTML="Hover a word to see its nearest neighbors."; }
  A.embed={ enter(){ hov=-1; draw(); } };
})();

/* ---------- fully connected ---------- */
(() => {
  const svg=$("fcSvg"), I=$("fcI"), Lh=$("fcL"), H=$("fcH"), O=$("fcO"); let N;
  function build(){ svg.innerHTML=""; const s=[+I.value,...Array(+Lh.value).fill(+H.value),+O.value];
    ["fcIv","fcLv","fcHv","fcOv"].forEach((id,i)=>$(id).textContent=[I,Lh,H,O][i].value);
    N=drawNet(svg,s,[110,790,60,620],{gap:80,r:20});
    let w=0,b=0; for(let i=0;i<s.length-1;i++){ w+=s[i]*s[i+1]; b+=s[i+1]; }
    $("fcW").textContent=w; $("fcB").textContent=b; $("fcP").textContent=w+b;
    N.nodes.forEach(n=>{ n.g.style.cursor="pointer"; n.g.onmouseenter=()=>hl(n); n.g.onmouseleave=()=>hl(null); }); }
  function hl(n){ N.edges.forEach(e=>{ const on=n&&((e.l===n.l&&e.i===n.j)||(e.l+1===n.l&&e.j===n.j));
      e.el.setAttribute("stroke",on?Y:"rgba(255,255,255,.16)"); e.el.setAttribute("stroke-width",on?3:1.5); e.el.style.opacity=!n||on?1:.25; });
    N.nodes.forEach(m=>m.c.setAttribute("fill",n&&m===n?hexA(m.col,.5):"#16161a")); }
  [I,Lh,H,O].forEach(e=>e.oninput=build);
  A.fcn={ enter(){ I.value=3; Lh.value=1; H.value=4; O.value=2; build(); } };
})();

/* ---------- output layer ---------- */
(() => {
  const svg=$("otSvg"); let mode="num";
  const M={
    num:{ins:["sq ft","bedrooms","age"],outs:[["price","$312,000"]],msg:"<b>One output node</b> gives one number, like a house price. No squashing: a plain (linear) output."},
    yn:{ins:["“FREE!!”","links","known sender"],outs:[["spam?","0.92 → yes"]],msg:"<b>One output node</b> with <b>sigmoid</b> gives a probability from 0 to 1. Above 0.5 means yes."},
    cat:{ins:["pixel 1","pixel 2","pixel 3"],outs:[["cat","0.81"],["dog","0.15"],["bird","0.04"]],msg:"<b>One output node per category.</b> Each gives a probability, and they add up to 1. The biggest one wins: <b>cat</b>."}
  };
  const set=tabs($("otTabs"),k=>{ mode=k; draw(); });
  function draw(){ svg.innerHTML=""; const m=M[mode], N=drawNet(svg,[3,4,4,m.outs.length],[150,640,120,560],{gap:120,r:26});
    N.nodes.filter(n=>n.l===0).forEach((n,i)=>{ const e=svgEl("text",{x:n.x-38,y:n.y+6,"text-anchor":"end",fill:BLUE,"font-family":"JetBrains Mono","font-size":16},svg); e.textContent=m.ins[i]; });
    N.nodes.filter(n=>n.l===3).forEach((n,i)=>{ const [a,v]=m.outs[i], win=i===0;
      n.c.setAttribute("fill",hexA(PURPLE,win?.45:.15));
      const e=svgEl("text",{x:n.x+42,y:n.y-4,fill:PURPLE,"font-family":"JetBrains Mono","font-size":18,"font-weight":600},svg); e.textContent=a;
      const f=svgEl("text",{x:n.x+42,y:n.y+20,fill:win?INK:MUTE,"font-family":"JetBrains Mono","font-size":18},svg); f.textContent=v; });
    $("otMsg").innerHTML=m.msg; }
  A.output={ enter(){ mode="num"; set("num"); draw(); } };
})();

/* ---------- a small network with real numbers, for forward / backprop ---------- */
function makeNet(sizes,seed){ const r=srand(seed); const W=[],B=[];
  for(let l=0;l<sizes.length-1;l++){ W.push(Array.from({length:sizes[l+1]},()=>Array.from({length:sizes[l]},()=>(r()*2-1)*1.4))); B.push(Array.from({length:sizes[l+1]},()=>(r()*2-1)*.5)); }
  return {sizes,W,B}; }
function edgeStyle(e,w,scale=1){ e.el.setAttribute("stroke",w>=0?GREEN:RED); e.el.setAttribute("stroke-width",(.8+Math.min(6,Math.abs(w)*2.4))*scale); }

/* ---------- forward pass ---------- */
(() => {
  const svg=$("fwSvg"), S=[3,4,3,2], net=makeNet(S,41), names=["pointy ears","whiskers","barks"], outs=["cat","dog"];
  const INS=[[.9,.8,.1],[.2,.3,.95],[.7,.2,.6],[.4,.9,.3]];
  let N, k=0, inp=0, act=[], anim=0, pulses=[];
  function compute(){ act=[INS[inp]]; for(let l=0;l<S.length-1;l++){ const a=act[l];
      const z=net.W[l].map((row,j)=>row.reduce((s,w,i)=>s+w*a[i],0)+net.B[l][j]);
      act.push(l===S.length-2?(()=>{ const m=Math.max(...z), e=z.map(v=>Math.exp(v-m)), s=e.reduce((p,q)=>p+q,0); return e.map(v=>v/s); })():z.map(relu)); } }
  function build(){ svg.innerHTML=""; N=drawNet(svg,S,[200,800,110,600],{gap:130,r:30,fs:16});
    N.edges.forEach(e=>edgeStyle(e,net.W[e.l][e.j][e.i],.8));
    N.nodes.filter(n=>n.l===0).forEach((n,i)=>{ const e=svgEl("text",{x:n.x-44,y:n.y+6,"text-anchor":"end",fill:BLUE,"font-family":"JetBrains Mono","font-size":16},svg); e.textContent=names[i]; });
    N.nodes.filter(n=>n.l===3).forEach((n,i)=>{ const e=svgEl("text",{x:n.x+44,y:n.y+7,fill:PURPLE,"font-family":"JetBrains Mono","font-size":20,"font-weight":600},svg); e.textContent=outs[i]; });
    const pg=svgEl("g",{},svg); pulses=N.edges.map(e=>({e,c:svgEl("circle",{r:5,fill:"#fff",opacity:0},pg)}));
    ["INPUT","HIDDEN","HIDDEN","OUTPUT"].forEach((t,l)=>{ const x=N.pos[l][0][0], e=svgEl("text",{x,y:50,"text-anchor":"middle",fill:layerCol(l,4),"font-family":"JetBrains Mono","font-size":15,"letter-spacing":"2"},svg); e.textContent=t; }); }
  function paint(){ N.nodes.forEach(n=>{ const on=n.l<=k, v=act[n.l][n.j], mx=n.l===3?1:Math.max(1,...act[n.l]);
      n.c.setAttribute("fill",on?hexA(n.col,.12+.6*clamp(v/mx,0,1)):"#16161a"); n.t.textContent=on?(n.l===3?Math.round(v*100)+"%":v.toFixed(2)):""; });
    N.edges.forEach(e=>e.el.style.opacity=e.l<k?.9:.25);
    const best=act[3][0]>act[3][1]?0:1;
    $("fwMsg").innerHTML=k===0?`Input: ${names.map((nm,i)=>`${nm} <b>${INS[inp][i]}</b>`).join(", ")}. Press <b>Next layer</b>.`
      :k<3?`Hidden layer ${k}: each neuron = ReLU(weighted sum + bias).`
      :`Prediction: <b>${outs[best]}</b> (${Math.round(act[3][best]*100)}%). This network is untrained (random weights), so it may well be <b>wrong</b>. Fixing that is next.`;
    $("fwStep").textContent=k<3?"Next layer ▶":"Done ✓"; $("fwStep").classList.toggle("on",k<3); }
  function go1(){ if(k>=3) return false; k++; anim=0; paint(); return true; }
  $("fwStep").onclick=go1;
  $("fwNew").onclick=()=>{ inp=(inp+1)%INS.length; compute(); k=0; paint(); };
  A.forward={ enter(){ inp=0; build(); compute(); k=0; anim=1; paint(); }, step:go1, back(){ if(k>0){ k--; anim=1; paint(); return true; } return false; },
    tick(dt){ anim=Math.min(1,anim+dt/700); pulses.forEach(p=>{ const e=p.e; if(e.l===k-1&&anim<1){ const a=N.pos[e.l][e.i], b=N.pos[e.l+1][e.j];
        p.c.setAttribute("cx",lerp(a[0],b[0],anim)); p.c.setAttribute("cy",lerp(a[1],b[1],anim)); p.c.setAttribute("opacity",1); } else p.c.setAttribute("opacity",0); }); }
  };
})();

/* ---------- backpropagation: a real 2-3-1 network learning one example ---------- */
(() => {
  const svg=$("bpSvg"), lossCv=$("bpLoss"), S=[2,3,1], X=[.9,.2], T=1, LR=1.2;
  const items=[...$("bpList").children]; let net, N, ph=0, hist=[], act, z, grads, anim=1, pulses=[], tx={};
  const labels=["pointy ears","barks"];
  function fwd(){ const h=net.W[0].map((row,j)=>sig(row[0]*X[0]+row[1]*X[1]+net.B[0][j])); const o=sig(net.W[1][0].reduce((s,w,i)=>s+w*h[i],0)+net.B[1][0]); act=[X,h,[o]]; return o; }
  function backward(){ const [x,h,[o]]=act, dO=(o-T)*o*(1-o), dH=h.map((v,i)=>dO*net.W[1][0][i]*v*(1-v));
    grads={W:[net.W[0].map((row,j)=>row.map((_,i)=>dH[j]*x[i])),[h.map(v=>dO*v)]],B:[dH,[dO]],dO,dH}; }
  function update(){ for(let l=0;l<2;l++){ net.W[l].forEach((row,j)=>row.forEach((_,i)=>row[i]-=LR*grads.W[l][j][i])); net.B[l].forEach((_,j)=>net.B[l][j]-=LR*grads.B[l][j]); } }
  const loss=()=>(act[2][0]-T)**2;
  function build(){ svg.innerHTML=""; N=drawNet(svg,S,[190,680,180,520],{gap:150,r:34,fs:16});
    N.nodes.filter(n=>n.l===0).forEach((n,i)=>{ const e=svgEl("text",{x:n.x-48,y:n.y+6,"text-anchor":"end",fill:BLUE,"font-family":"JetBrains Mono","font-size":16},svg); e.textContent=labels[i]; });
    const on=N.nodes.find(n=>n.l===2), mk=(y,c,sz)=>svgEl("text",{x:on.x+52,y:on.y+y,fill:c,"font-family":"JetBrains Mono","font-size":sz},svg);
    tx.p=mk(-28,PURPLE,18); tx.t=mk(2,INK,18); tx.e=mk(32,RED,18);
    tx.top=svgEl("text",{x:490,y:70,"text-anchor":"middle",fill:INK,"font-family":"Space Grotesk","font-size":24},svg);
    const pg=svgEl("g",{},svg); pulses=N.edges.map(e=>({e,c:svgEl("circle",{r:6,fill:RED,opacity:0},pg)})); }
  function paint(){ N.edges.forEach(e=>edgeStyle(e,net.W[e.l][e.j][e.i]));
    const showF=ph>=1;
    N.nodes.forEach(n=>{ const v=act[n.l][n.j]; n.c.setAttribute("fill",showF||n.l===0?hexA(n.col,.12+.55*v):"#16161a"); n.t.textContent=showF||n.l===0?v.toFixed(2):"";
      n.c.setAttribute("stroke",ph===3&&n.l>0?RED:n.col); });
    const o=act[2][0];
    tx.p.textContent=showF?`prediction: ${o.toFixed(2)}`:""; tx.t.textContent=ph>=2?`right answer: ${T} (cat)`:""; tx.e.textContent=ph>=2?`error: ${(o-T).toFixed(2)}`:"";
    tx.top.textContent=["Press Forward to make a prediction.","Forward: the network guesses.","Error: how far off was it?","Backward: who is to blame? (red = blame flowing back)","Adjust: every weight nudged. Thicker/thinner lines changed."][ph];
    items.forEach((it,i)=>it.style.opacity=ph===0||ph===i+1?1:.35);
    $("bpStep").textContent=["Forward ▶","Error ▶","Backward ◀","Adjust ▶","Forward ▶"][ph]; drawLoss(); }
  function drawLoss(){ const c=ctxOf(lossCv), W=lossCv.offsetWidth, H=lossCv.offsetHeight; c.clearRect(0,0,W,H);
    label(c,"error after each round",4,14,MUTE,13); const mx=Math.max(.3,...hist);
    axes(c,4,22,W-4,H-4); if(hist.length){ c.strokeStyle=Y; c.lineWidth=2.5; c.beginPath(); hist.forEach((v,i)=>{ const px=4+(W-12)*(hist.length>1?i/(Math.max(hist.length-1,10)):0), py=H-4-(H-30)*v/mx; i?c.lineTo(px,py):c.moveTo(px,py); }); c.stroke();
      label(c,`round ${hist.length}: ${hist[hist.length-1].toFixed(3)}`,W-6,14,Y,13,"right"); } }
  function next(){ if(ph===0||ph===4){ fwd(); ph=1; } else if(ph===1){ ph=2; } else if(ph===2){ backward(); ph=3; anim=0; } else if(ph===3){ update(); fwd(); hist.push(loss()); ph=4; } paint(); }
  function reset(){ net=makeNet(S,9); net.W[1][0]=net.W[1][0].map(w=>-Math.abs(w)); fwd(); ph=0; hist=[]; anim=1; paint(); }
  $("bpStep").onclick=next; $("bpReset").onclick=reset;
  $("bpRun").onclick=()=>{ for(let i=0;i<50;i++){ fwd(); backward(); update(); fwd(); hist.push(loss()); } ph=4; paint(); };
  A.backprop={ enter(){ build(); reset(); },
    tick(dt){ anim=Math.min(1,anim+dt/1100); pulses.forEach(p=>{ const e=p.e; if(ph===3&&anim<1){ const L=1-anim; // output side first, then hidden
          const seg=e.l===1?clamp(anim*2,0,1):clamp(anim*2-1,0,1); if((e.l===1&&anim<.5)||(e.l===0&&anim>=.5)){ const a=N.pos[e.l][e.i], b=N.pos[e.l+1][e.j];
            p.c.setAttribute("cx",lerp(b[0],a[0],seg)); p.c.setAttribute("cy",lerp(b[1],a[1],seg)); p.c.setAttribute("opacity",1); return; } }
        p.c.setAttribute("opacity",0); }); }
  };
})();

/* ---------- hyperparameter cards: click to highlight ---------- */
(() => { const cs=[...$("hpCards").children]; cs.forEach(c=>c.onclick=()=>cs.forEach(o=>o.classList.toggle("on",o===c&&!c.classList.contains("on")))); A.hyper={ enter(){ cs.forEach(o=>o.classList.remove("on")); } }; })();

/* ---------- epochs and batches ---------- */
(() => {
  const cv=$("epCv"), BS=[1,4,8,32], NTR=32, NTE=8; let bs=4, ep=0, bn=0, up=0, run=false, t=0, phase=0, used=new Set();
  const geo=()=>{ const W=cv.offsetWidth, H=cv.offsetHeight; return {W,H}; };
  const dpos=i=>{ const c=i%8, r=(i/8)|0; return [70+c*44,120+r*44]; };
  const tpos=i=>[70+(i%8)*44,470+((i/8)|0)*44];
  function sync(){ $("epBv").textContent=bs; $("epE").textContent=ep; $("epN").textContent=`${bn} / ${NTR/bs}`; $("epU").textContent=up; $("epRun").textContent=run?"Pause":"Play ▶"; }
  function reset(){ run=false; ep=0; bn=0; up=0; t=0; phase=0; used=new Set(); sync(); }
  $("epB").oninput=()=>{ bs=BS[+$("epB").value]; reset(); };
  $("epRun").onclick=()=>{ run=!run; sync(); }; $("epReset").onclick=reset;
  A.epochs={ enter(){ $("epB").value=1; bs=4; reset(); },
    tick(dt){ const per=bs===1?260:700; if(run){ t+=dt; if(t>per){ t=0; // one batch finished
          for(let i=bn*bs;i<(bn+1)*bs;i++) used.add(i); bn++; up++; phase=1;
          if(bn>=NTR/bs){ bn=0; ep++; used=new Set(); } sync(); } }
      const c=ctxOf(cv), {W,H}=geo(); c.clearRect(0,0,W,H);
      label(c,`TRAINING DATA (${NTR})`,70,92,BLUE,15); label(c,`TESTING DATA (${NTE}) · held back`,70,450,MUTE,15);
      const cur=new Set(); if(run||bn>0) for(let i=bn*bs;i<(bn+1)*bs;i++) cur.add(i);
      const k=run?ease(t/per):0, nx=W-180, ny=280;
      for(let i=0;i<NTR;i++){ const [x,y]=dpos(i); const isCur=cur.has(i)&&run; const px=isCur?lerp(x,nx,k):x, py=isCur?lerp(y,ny,k):y;
        // batch outline
        c.globalAlpha=used.has(i)?.25:1; dot(c,px,py,14,isCur?Y:BLUE); c.globalAlpha=1; }
      for(let b=0;b<NTR/bs&&bs>1;b++){ const a=dpos(b*bs), z=dpos((b+1)*bs-1); if(bs<8){ c.strokeStyle=b===bn?hexA(Y,.6):"rgba(255,255,255,.12)"; c.lineWidth=1.5; c.strokeRect(a[0]-20,a[1]-20,z[0]-a[0]+40,40); }
        else { c.strokeStyle=b===bn?hexA(Y,.6):"rgba(255,255,255,.12)"; c.lineWidth=1.5; c.strokeRect(a[0]-20,a[1]-20,z[0]-a[0]+40,z[1]-a[1]+40); } }
      for(let i=0;i<NTE;i++){ const [x,y]=tpos(i); dot(c,x,y,14,"#3a3a42"); }
      // network box
      phase=Math.max(0,phase-dt/500); c.fillStyle="#1c1c20"; c.strokeStyle=phase>0?AMBER:LINE; c.lineWidth=3; c.beginPath(); c.roundRect(nx-110,ny-110,220,220,20); c.fill(); c.stroke();
      const P=netPos([3,4,2],nx-70,nx+70,ny-70,ny+70,45); for(let l=0;l<2;l++) P[l].forEach(a=>P[l+1].forEach(b=>{ c.strokeStyle=phase>0?hexA(AMBER,.6):"rgba(255,255,255,.2)"; c.lineWidth=1.2; c.beginPath(); c.moveTo(a[0],a[1]); c.lineTo(b[0],b[1]); c.stroke(); }));
      P.forEach((L,l)=>L.forEach(([a,b])=>dot(c,a,b,8,"#16161a",layerCol(l,3))));
      label(c,"NETWORK",nx,ny-128,INK,15,"center"); label(c,phase>0?"backprop: adjust weights":"",nx,ny+142,AMBER,15,"center");
      label(c,"one batch → predict → error → backprop → update",W/2,H-30,MUTE,15,"center"); }
  };
})();

/* ---------- train → validate → adjust → train again (three rounds, driven by (k, anim) so skip and back are easy) ---------- */
(() => {
  const cv=$("lpCv");
  // actions in order; k = how many are done
  const ACT=["train","val","adj","train","val","adj","train","val"];
  const SCORE=[71,84,90];
  // hyperparameters per round; CH[r] = which row changed going into round r
  const HP=[{lr:"0.1",ep:"5",hl:"1"},{lr:"0.01",ep:"5",hl:"1"},{lr:"0.01",ep:"20",hl:"1"}], CH=[null,"lr","ep"];
  const ROWS=[["lr","learning rate"],["ep","epochs"],["hl","hidden layers"]];
  const DUR={train:1700,val:1300,adj:1000};
  let k=0, anim=null;
  const count=(name,n=k)=>ACT.slice(0,n).filter(a=>a===name).length;
  function label2(){ if(k>=ACT.length) return "Done ✓"; const a=ACT[k]; return a==="train"?(count("train")?"Train again ▶":"Train ▶"):a==="val"?"Validate ▶":"Adjust ▶"; }
  function text(){ const r=count("train"), v=count("val");
    if(anim) return anim.a==="train"?`Round ${count("train")+1}: training… backpropagation is adjusting the <b>weights</b>.`:anim.a==="val"?"Checking the model on <b>validation data</b> it never trained on…":"Changing one <b>setting</b>…";
    if(k===0) return "Round 1. Press <b>Train ▶</b>: the training data goes into the model, and it learns its weights.";
    const last=ACT[k-1];
    if(last==="train") return "Trained! But how good is it? Press <b>Validate ▶</b> to test it on data it has <b>never seen</b>.";
    if(last==="val"&&k<ACT.length) return `Validation score: <b>${SCORE[v-1]}%</b>${v>1?` (was ${SCORE[v-2]}%)`:""}. Can we do better? Press <b>Adjust ▶</b> to change a setting.`;
    if(last==="adj") return r===1?"Lower <b>learning rate</b>: smaller, more careful steps. Now train the model <b>again</b>.":"More <b>epochs</b>: it sees the training data 20 times instead of 5. Train <b>again</b>.";
    return `Validation score: <b>${SCORE[2]}%</b>. Train → validate → adjust, repeated. Real projects try many settings and keep the best.`; }
  function sync(){ const b=$("lpBtn"); b.textContent=label2(); b.classList.toggle("on",k<ACT.length); $("lpMsg").innerHTML=text(); $("lpIdea").classList.toggle("on",k>=ACT.length&&!anim); }
  function go(){ if(anim){ k++; anim=null; sync(); return true; } if(k>=ACT.length) return false; anim={a:ACT[k],t:0}; sync(); return true; }
  function back(){ if(anim){ anim=null; sync(); return true; } if(k>0){ k--; sync(); return true; } return false; }
  $("lpBtn").onclick=e=>{ if(k<ACT.length||anim) go(); e.currentTarget.blur(); };
  $("lpReset").onclick=e=>{ k=0; anim=null; sync(); e.currentTarget.blur(); };
  function arrow(c,x1,y1,x2,y2,col,w=3,lab,lx,ly,glow=0){ c.strokeStyle=col; c.fillStyle=col; c.lineWidth=w+glow*3; c.globalAlpha=.55+.45*Math.max(glow,.6);
    c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2); c.stroke(); const an=Math.atan2(y2-y1,x2-x1);
    c.beginPath(); c.moveTo(x2+Math.cos(an)*4,y2+Math.sin(an)*4); c.lineTo(x2-Math.cos(an-.45)*14,y2-Math.sin(an-.45)*14); c.lineTo(x2-Math.cos(an+.45)*14,y2-Math.sin(an+.45)*14); c.fill(); c.globalAlpha=1;
    if(lab) label(c,lab,lx,ly,col,15,"center"); }
  function box(c,x,y,w,h,edge,fill="#1c1c20"){ c.fillStyle=fill; c.strokeStyle=edge; c.lineWidth=2.5; c.beginPath(); c.roundRect(x,y,w,h,14); c.fill(); c.stroke(); }
  function gear(c,x,y,r,ang,col){ c.save(); c.translate(x,y); c.rotate(ang); c.fillStyle=col; c.beginPath();
    for(let i=0;i<16;i++){ const a=i/16*Math.PI*2, rr=i%2?r:r*1.3; c.lineTo(Math.cos(a)*rr,Math.sin(a)*rr); } c.closePath(); c.fill(); c.fillStyle="#1c1c20"; c.beginPath(); c.arc(0,0,r*.45,0,7); c.fill(); c.restore(); }
  function draw(now){ const c=ctxOf(cv), W=cv.offsetWidth, H=cv.offsetHeight; c.clearRect(0,0,W,H);
    const p=anim?clamp(anim.t/DUR[anim.a],0,1):0, a=anim&&anim.a, next=k<ACT.length?ACT[k]:null;
    const rTrain=count("train"), rVal=count("val"), rAdj=count("adj");
    const TD={x:W*.04,y:70,w:W*.25,h:150}, M={x:W*.385,y:58,w:W*.23,h:174}, V={x:W*.71,y:70,w:W*.25,h:150};
    const AJ={x:W*.06,y:312,w:W*.42,h:160}, SC={x:W*.6,y:330,w:W*.3,h:116};
    // training data
    label(c,"TRAINING DATA",TD.x+TD.w/2,TD.y-14,BLUE,15,"center"); box(c,TD.x,TD.y,TD.w,TD.h,(a==="train"||(!anim&&next==="train"))?BLUE:LINE);
    const tdot=i=>[TD.x+28+(i%5)*((TD.w-56)/4),TD.y+30+((i/5)|0)*45];
    for(let i=0;i<15;i++){ const [x,y]=tdot(i); dot(c,x,y,8,hexA(BLUE,a==="train"?.35:1)); }
    // validation data
    label(c,"VALIDATION DATA · held back",V.x+V.w/2,V.y-14,Y,15,"center"); box(c,V.x,V.y,V.w,V.h,(a==="val"||(!anim&&next==="val"))?Y:LINE);
    const vdot=i=>[V.x+36+(i%3)*((V.w-72)/2),V.y+32+((i/3)|0)*43];
    for(let i=0;i<9;i++){ const [x,y]=vdot(i); dot(c,x,y,8,hexA(Y,a==="val"?.35:1)); }
    // the model
    const busy=a==="train"||a==="val"; label(c,`MODEL${rTrain||a==="train"?` · round ${Math.min(3,rTrain+(a==="train"?1:0))}`:""}`,M.x+M.w/2,M.y-14,INK,15,"center");
    box(c,M.x,M.y,M.w,M.h,a==="train"?AMBER:a==="val"?Y:LINE);
    const P=netPos([3,4,2],M.x+38,M.x+M.w-38,M.y+40,M.y+M.h-40,36);
    for(let l=0;l<2;l++) P[l].forEach(q=>P[l+1].forEach(r=>{ c.strokeStyle=a==="train"?hexA(AMBER,.4+.3*Math.sin(now/90+q[1])):"rgba(255,255,255,.18)"; c.lineWidth=1.3; c.beginPath(); c.moveTo(q[0],q[1]); c.lineTo(r[0],r[1]); c.stroke(); }));
    P.forEach((L,l)=>L.forEach(([x,y])=>dot(c,x,y,7,"#16161a",layerCol(l,3))));
    if(busy) gear(c,M.x+M.w-22,M.y+22,11,now/220,a==="train"?AMBER:Y);
    // flying data
    if(a==="train") for(let i=0;i<15;i++){ const s=clamp((p*1.5-i/15*.5),0,1); if(s<=0||s>=1) continue; const [x,y]=tdot(i), tx=M.x+30, ty=M.y+M.h/2; dot(c,lerp(x,tx,ease(s)),lerp(y,ty,ease(s))-Math.sin(Math.PI*s)*30,8,BLUE); }
    if(a==="val") for(let i=0;i<9;i++){ const s=clamp((p*1.5-i/9*.5),0,1); if(s<=0||s>=1) continue; const [x,y]=vdot(i), tx=M.x+M.w-30, ty=M.y+M.h/2; dot(c,lerp(x,tx,ease(s)),lerp(y,ty,ease(s))-Math.sin(Math.PI*s)*30,8,Y); }
    // arrows of the loop
    arrow(c,TD.x+TD.w+8,TD.y+TD.h/2,M.x-8,TD.y+TD.h/2,BLUE,3,"1 train",(TD.x+TD.w+M.x)/2,TD.y+TD.h/2-14,a==="train"?1:0);
    arrow(c,V.x-8,V.y+V.h/2,M.x+M.w+8,V.y+V.h/2,Y,3,"2 check",(V.x+M.x+M.w)/2,V.y+V.h/2-14,a==="val"?1:0);
    arrow(c,M.x+M.w*.75,M.y+M.h+8,SC.x+SC.w*.3,SC.y-8,Y,3,"",0,0,a==="val"?1:0);
    arrow(c,SC.x-8,SC.y+SC.h/2,AJ.x+AJ.w+8,SC.y+SC.h/2,MUTE,3,"3 adjust",(SC.x+AJ.x+AJ.w)/2,SC.y+SC.h/2-14,a==="adj"?1:0);
    arrow(c,AJ.x+AJ.w*.7,AJ.y-8,M.x+M.w*.25,M.y+M.h+8,GREEN,3,"4 train again",AJ.x+AJ.w*.42,AJ.y-28,(!anim&&next==="train"&&rTrain>0)?1:a==="adj"?p:0);
    // score
    const shownV=rVal+(a==="val"&&p>.75?1:0), sc=shownV?SCORE[shownV-1]:null;
    box(c,SC.x,SC.y,SC.w,SC.h,sc!=null&&(a==="val"||(!anim&&ACT[k-1]==="val"))?Y:LINE);
    label(c,"VALIDATION SCORE",SC.x+SC.w/2,SC.y+28,MUTE,14,"center");
    c.font='700 44px "Space Grotesk",sans-serif'; c.textAlign="center"; c.fillStyle=sc!=null?Y:"#3a3a42"; c.fillText(sc!=null?sc+"%":"—",SC.x+SC.w/2,SC.y+86); c.textAlign="left";
    // hyperparameters panel
    const rp=rAdj+(a==="adj"&&p>.5?1:0), hp=HP[rp], ch=CH[rp];
    box(c,AJ.x,AJ.y,AJ.w,AJ.h,a==="adj"||(!anim&&next==="adj")?INK:LINE); label(c,"HYPERPARAMETERS · you choose",AJ.x+22,AJ.y+28,MUTE,14);
    ROWS.forEach(([key,name],i)=>{ const y=AJ.y+66+i*38, hot=ch===key&&(a==="adj"||(!anim&&next==="train"&&k>0&&ACT[k-1]==="adj"));
      if(hot){ c.fillStyle=hexA(Y,.12); c.fillRect(AJ.x+8,y-22,AJ.w-16,32); }
      label(c,name,AJ.x+22,y,hot?Y:INK,17); label(c,hp[key],AJ.x+AJ.w-22,y,hot?Y:INK,17,"right"); });
    // validation score per round
    const CB={x:W*.1,y:H-168,w:W*.8,h:88}; label(c,"validation score by round",CB.x,CB.y-14,MUTE,14);
    c.strokeStyle=LINE; c.lineWidth=2; c.beginPath(); c.moveTo(CB.x,CB.y+CB.h); c.lineTo(CB.x+CB.w,CB.y+CB.h); c.stroke();
    for(let i=0;i<3;i++){ const bw=CB.w/3*.45, bx=CB.x+CB.w/3*(i+.5)-bw/2, done=i<shownV, grow=a==="val"&&i===rVal?clamp((p-.75)/.25,0,1):done?1:0;
      const bh=(SCORE[i]-50)/50*CB.h*grow; c.fillStyle=i===shownV-1?Y:hexA(Y,.45); c.fillRect(bx,CB.y+CB.h-bh,bw,bh);
      label(c,`round ${i+1}`,bx+bw/2,CB.y+CB.h+22,MUTE,14,"center"); if(grow>=1) label(c,SCORE[i]+"%",bx+bw/2,CB.y+CB.h-bh-8,INK,15,"center"); } }
  A.loop={ enter(dir){ k=dir<0?ACT.length:0; anim=null; sync(); }, step:go, back,
    tick(dt,now){ if(anim){ anim.t+=dt; if(anim.t>=DUR[anim.a]){ k++; anim=null; sync(); } } draw(now); } };
})();

/* ---------- error landscape: walk the ball (two weights) down to the lowest error ---------- */
(() => {
  const cv=$("lsCv"), mp=$("lsMap");
  const g=(x,y,a,b,s)=>Math.exp(-((x-a)**2+(y-b)**2)/(2*s*s));
  // weights live in [-1,1]²; global min 0.14 at (.59,-.45); local mins 1.33 at (-.51,.35) and 2.47 at (-.65,-.58)
  const f=(x,y)=>3+1.2*(x*x+y*y)+3*g(x,y,.05,.1,.28)+2.2*g(x,y,.45,.55,.22)+1.8*g(x,y,-.2,-.6,.2)
    -3.6*g(x,y,.6,-.45,.17)-2.4*g(x,y,-.5,.35,.22)-1.6*g(x,y,-.65,-.6,.15);
  const GMIN=[.59,-.45], LMIN=[[-.51,.35],[-.65,-.58]], ZLO=0, ZHI=6.2, START=[-.9,.9], SPEED=.55, N=56;
  const TH=40*Math.PI/180, C=Math.cos(TH), S=Math.sin(TH), TILT=.6;
  const rot=(x,y)=>[x*C-y*S,x*S+y*C];
  let me, trail, best, found=false, shown=false, keys=new Set(), cache=null, mapCache=null, lastMsg="";
  const active=()=>slides[cur]&&slides[cur].dataset.id==="landscape";
  const RAMP=[[34,40,104],[52,120,196],[70,190,170],[150,214,110],[255,194,14],[255,138,31]];
  function col(t,sh=1){ t=clamp(t,0,1)*(RAMP.length-1); const i=Math.min(RAMP.length-2,t|0), k=t-i;
    return RAMP[i].map((v,j)=>clamp(Math.round(lerp(v,RAMP[i+1][j],k)*sh),0,255)); }
  function geo(){ const W=cv.offsetWidth, H=cv.offsetHeight, K=Math.min(W/3.05,H/2.45); return {W,H,K,cx:W*.47,cy:H*.55,HZ:K*.5}; }
  function proj(x,y,z,G){ const [xr,yr]=rot(x,y); return [G.cx+xr*G.K, G.cy+yr*G.K*TILT-(z-(ZLO+ZHI)/2)*G.HZ/((ZHI-ZLO)/2)]; }
  function buildSurface(){ const G=geo(), k=cv._k||1, off=document.createElement("canvas"); off.width=cv.width; off.height=cv.height;
    const c=off.getContext("2d"); c.setTransform(k,0,0,k,0,0);
    const P=[]; for(let i=0;i<=N;i++){ P.push([]); for(let j=0;j<=N;j++){ const x=-1+2*i/N, y=-1+2*j/N, z=f(x,y); P[i].push([x,y,z,...proj(x,y,z,G)]); } }
    const Q=[]; for(let i=0;i<N;i++) for(let j=0;j<N;j++){ const a=P[i][j], b=P[i+1][j], d=P[i+1][j+1], e=P[i][j+1];
      const depth=rot((a[0]+d[0])/2,(a[1]+d[1])/2)[1], z=(a[2]+b[2]+d[2]+e[2])/4;
      // simple lighting: slopes facing the light are brighter
      const dzx=(b[2]+d[2]-a[2]-e[2])/2, dzy=(e[2]+d[2]-a[2]-b[2])/2, sh=clamp(1-.09*(dzx-dzy*.6),.55,1.25);
      Q.push({depth,pts:[a,b,d,e],z,sh}); }
    Q.sort((p,q)=>p.depth-q.depth);
    for(const q of Q){ const [r,gg,bb]=col((q.z-ZLO)/(ZHI-ZLO),q.sh); c.fillStyle=`rgb(${r},${gg},${bb})`; c.strokeStyle="rgba(13,13,15,.35)"; c.lineWidth=.6;
      c.beginPath(); q.pts.forEach((p,n)=>n?c.lineTo(p[3],p[4]):c.moveTo(p[3],p[4])); c.closePath(); c.fill(); c.stroke(); }
    cache={off,w:cv.width,h:cv.height}; }
  function buildMap(){ fitCanvas(mp); const w=mp.width, h=mp.height, img=new ImageData(w,h), ms=w/2.95;
    for(let py=0;py<h;py++) for(let px=0;px<w;px++){ const xr=(px-w/2)/ms, yr=(py-h/2)/ms, x=xr*C+yr*S, y=-xr*S+yr*C, o=(py*w+px)*4;
      if(Math.abs(x)<=1&&Math.abs(y)<=1){ const z=f(x,y), [r,gg,bb]=col((z-ZLO)/(ZHI-ZLO)), band=Math.abs(((z*2)%1)-.5)<.04?.6:1; img.data[o]=r*band; img.data[o+1]=gg*band; img.data[o+2]=bb*band; img.data[o+3]=255; } }
    mapCache={img,w:mp.width,h:mp.height}; }
  function sync(){ const at=f(...me), near=p=>Math.hypot(me[0]-p[0],me[1]-p[1])<.08, moving=keys.size>0;
    let m=`error here <b>${at.toFixed(2)}</b> · lowest so far <b>${best.toFixed(2)}</b><br>`;
    if(found) m+="You found the <b>lowest point</b>: the weights with the least error.";
    else if(shown) m+="The yellow flag marks the lowest point. Can you get there?";
    else if(!moving&&LMIN.some(near)) m+="Every step from here goes <b>up</b>, but it’s not the lowest point. A <b>local minimum</b>!";
    else m+="Walk downhill. Find the spot with the <b>lowest</b> error.";
    if(m!==lastMsg){ $("lsMsg").innerHTML=m; lastMsg=m; } $("lsIdea").classList.toggle("on",found||shown); }
  function reset(){ me=[...START]; trail=[[...me]]; best=f(...me); found=false; shown=false; lastMsg=""; sync(); }
  function draw(now){ const c=ctxOf(cv), G=geo(); c.clearRect(0,0,G.W,G.H);
    if(!cache||cache.w!==cv.width||cache.h!==cv.height) buildSurface();
    c.save(); c.setTransform(1,0,0,1,0,0); c.drawImage(cache.off,0,0); c.restore();
    // trail on the ground
    c.strokeStyle="rgba(255,255,255,.85)"; c.lineWidth=2.5; c.setLineDash([2,5]); c.beginPath(); trail.forEach((p,i)=>{ const [sx,sy]=proj(p[0],p[1],f(...p),G); i?c.lineTo(sx,sy):c.moveTo(sx,sy); }); c.stroke(); c.setLineDash([]);
    if(found||shown){ const [fx,fy]=proj(...GMIN,f(...GMIN),G); c.strokeStyle=INK; c.lineWidth=3; c.beginPath(); c.moveTo(fx,fy); c.lineTo(fx,fy-56); c.stroke();
      c.fillStyle=Y; c.beginPath(); c.moveTo(fx,fy-56); c.lineTo(fx+30,fy-46); c.lineTo(fx,fy-36); c.fill(); }
    const [bx,by]=proj(me[0],me[1],f(...me),G);
    if(found){ const p=.5+.5*Math.sin(now/260); c.fillStyle=hexA(Y,.2+.15*p); c.beginPath(); c.arc(bx,by-12,26+6*p,0,7); c.fill(); }
    c.fillStyle="rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(bx,by,14,6,0,0,7); c.fill();
    dot(c,bx,by-12,13,INK,"#0d0d0f");
    // the error right next to the ball, on a dark pill so it reads on any color
    c.font='600 18px "JetBrains Mono",monospace'; c.textAlign="left";
    const et=f(...me).toFixed(2), tw=c.measureText(et).width, tx=bx+22+tw+16>G.W?bx-22-tw-16:bx+22;
    c.fillStyle="rgba(13,13,15,.85)"; c.beginPath(); c.roundRect(tx,by-26,tw+16,28,8); c.fill(); c.fillStyle=found?Y:INK; c.fillText(et,tx+8,by-6);
    // top view, turned to match the 3D view so W is "up" in both
    if(!mapCache||mapCache.w!==mp.width) buildMap(); const m=mp.getContext("2d"); m.setTransform(1,0,0,1,0,0); m.clearRect(0,0,mp.width,mp.height); m.putImageData(mapCache.img,0,0);
    const k=mp._k||1, ms=mp.offsetWidth/2.95, mc=mp.offsetWidth/2; m.setTransform(k,0,0,k,0,0);
    const mxy=p=>{ const [xr,yr]=rot(p[0],p[1]); return [mc+xr*ms,mc+yr*ms]; };
    m.strokeStyle="rgba(255,255,255,.8)"; m.lineWidth=1.5; m.beginPath(); trail.forEach((p,i)=>{ const [u,v]=mxy(p); i?m.lineTo(u,v):m.moveTo(u,v); }); m.stroke();
    if(found||shown){ const [u,v]=mxy(GMIN); m.fillStyle=Y; m.beginPath(); m.arc(u,v,5,0,7); m.fill(); }
    const [u,v]=mxy(me); m.fillStyle=INK; m.strokeStyle="#0d0d0f"; m.lineWidth=2; m.beginPath(); m.arc(u,v,5.5,0,7); m.fill(); m.stroke();
    m.fillStyle=MUTE; m.font='12px "JetBrains Mono",monospace'; m.textAlign="left"; m.fillText("top view",2,12); }
  addEventListener("keydown",e=>{ if(!active()||e.target.tagName==="INPUT"||e.ctrlKey||e.metaKey||e.altKey) return; const k=e.key.toLowerCase();
    if(k.length===1&&"wasd".includes(k)){ keys.add(k); e.preventDefault(); } });
  addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));
  addEventListener("blur",()=>keys.clear());
  A.landscape={ enter(){ keys.clear(); fitCanvas(cv); fitCanvas(mp); cache=null; mapCache=null; reset(); },
    step(){ if(!found&&!shown){ shown=true; sync(); return true; } return false; },
    tick(dt,now){ const kx=(keys.has("d")?1:0)-(keys.has("a")?1:0), ky=(keys.has("s")?1:0)-(keys.has("w")?1:0);
      if(kx||ky){ const n=Math.hypot(kx,ky), s=SPEED*dt/1000, sx=kx/n*s, sy=ky/n*s; // screen direction → weights
        me=[clamp(me[0]+sx*C+sy*S,-1,1),clamp(me[1]-sx*S+sy*C,-1,1)];
        const L=trail[trail.length-1]; if(Math.hypot(me[0]-L[0],me[1]-L[1])>.025) trail.push([...me]);
        best=Math.min(best,f(...me)); if(Math.hypot(me[0]-GMIN[0],me[1]-GMIN[1])<.07) found=true; }
      sync(); draw(now); } };
})();

/* ---------- optimizer: hot / cold game (only the error is heard, never the answer) ---------- */
(() => {
  const cv=$("hcCv"), R=22, SPEED=300, FOUND=52; // calling R within FOUND px of the spot finds it
  // [word, color, max distance in px]
  const Z=[["Hot!",RED,85],["Warm",AMBER,190],["Cold",BLUE,330],["Freezing","#d7eeff",1e9]];
  // boxes in the room, as fractions of the room [x, y, w, h]; the first spot hides behind them
  const BOX=[[.28,0,.08,.45],[.5,.36,.35,.09],[.12,.24,.12,.08],[.55,.62,.1,.26],[.78,.6,.12,.1],[.3,.72,.1,.1]];
  let me, goal, keys=new Set(), pop=null, clues=0, found=false, shown=false;
  const active=()=>slides[cur]&&slides[cur].dataset.id==="optimizer";
  const size=()=>[cv.offsetWidth,cv.offsetHeight];
  const boxes=()=>{ const [W,H]=size(); return BOX.map(([x,y,w,h])=>[x*W,y*H,w*W,h*H]); };
  const hits=(px,py,pad=0)=>boxes().some(([x,y,w,h])=>{ const cx=clamp(px,x,x+w), cy=clamp(py,y,y+h); return Math.hypot(px-cx,py-cy)<R+pad; });
  const zone=()=>{ const d=Math.hypot(me[0]-goal[0],me[1]-goal[1]); return Z.findIndex(z=>d<z[2]); };
  function sync(){ $("hcCap").textContent=`clues heard: ${clues}`;
    $("hcMsg").innerHTML=found?`<b>Found it</b> after ${clues} clue${clues===1?"":"s"}! Each clue told you a little about which way to go.`
      :shown?"There it was. Press <b>New spot</b> to play again.":"A spot is hidden in the room. Move with <b>W A S D</b> and press <b>R</b> to ask: hot or cold?";
    $("hcIdea").classList.toggle("on",found||shown); }
  function reset(){ const [W,H]=size(); me=[W*.14,H*.86];
    // a new random spot every time: never inside a box, never close to the start
    do goal=[rnd(40,W-40),rnd(40,H-40)]; while(hits(goal[0],goal[1],10)||Math.hypot(goal[0]-me[0],goal[1]-me[1])<W*.3);
    pop=null; clues=0; found=false; shown=false; sync(); }
  // walking over the spot does nothing: you only find it by calling (R) while standing on it
  // the word stays where it was called, so students can see where each clue came from
  function say(now){ clues++; const z=Math.hypot(me[0]-goal[0],me[1]-goal[1])<FOUND?-1:zone(); if(z<0) found=true;
    const [W]=size();
    if(z<0){ const up=Math.min(me[1],goal[1])-FOUND-14>40; pop={t:now,z,x:clamp(goal[0],100,W-100),y:up?Math.min(me[1],goal[1])-FOUND-14:Math.max(me[1],goal[1])+FOUND+34,dir:up?-1:1}; }
    else { const above=me[1]-R-22>40; pop={t:now,z,x:clamp(me[0],90,W-90),y:above?me[1]-R-22:me[1]+R+40,dir:above?-1:1}; } sync(); }
  function move(dx,dy,now){ if(found) return; const [W,H]=size();
    // one axis at a time, so the circle slides along a box instead of sticking to it
    const nx=clamp(me[0]+dx,R+4,W-R-4); if(!hits(nx,me[1])) me[0]=nx;
    const ny=clamp(me[1]+dy,R+4,H-R-4); if(!hits(me[0],ny)) me[1]=ny;
  }
  addEventListener("keydown",e=>{ if(!active()||e.target.tagName==="INPUT"||e.ctrlKey||e.metaKey||e.altKey) return; const k=e.key.toLowerCase();
    if(k.length===1&&"wasd".includes(k)){ keys.add(k); e.preventDefault(); }
    else if(k==="r"&&!e.repeat&&!found&&!shown){ say(performance.now()); e.preventDefault(); } });
  addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));
  addEventListener("blur",()=>keys.clear());
  $("hcNew").onclick=e=>{ reset(); e.currentTarget.blur(); };
  function draw(now){ const c=ctxOf(cv), [W,H]=size(); c.clearRect(0,0,W,H);
    c.strokeStyle="rgba(255,255,255,.04)"; c.lineWidth=1; for(let x=40;x<W;x+=40){ c.beginPath(); c.moveTo(x,0); c.lineTo(x,H); c.stroke(); } for(let y=40;y<H;y+=40){ c.beginPath(); c.moveTo(0,y); c.lineTo(W,y); c.stroke(); }
    for(const [x,y,w,h] of boxes()){ c.fillStyle="#24242a"; c.strokeStyle="#3a3a42"; c.lineWidth=2; c.beginPath(); c.roundRect(x,y,w,h,6); c.fill(); c.stroke();
      c.strokeStyle="rgba(255,255,255,.06)"; c.beginPath(); c.moveTo(x+6,y+6); c.lineTo(x+w-6,y+h-6); c.moveTo(x+w-6,y+6); c.lineTo(x+6,y+h-6); c.stroke(); }
    if(found||shown){ const p=.5+.5*Math.sin(now/260); c.strokeStyle=hexA(Y,.35+.4*p); c.lineWidth=3; c.beginPath(); c.arc(goal[0],goal[1],FOUND-4+6*p,0,7); c.stroke();
      c.strokeStyle=Y; c.lineWidth=4; c.beginPath(); c.moveTo(goal[0]-12,goal[1]-12); c.lineTo(goal[0]+12,goal[1]+12); c.moveTo(goal[0]+12,goal[1]-12); c.lineTo(goal[0]-12,goal[1]+12); c.stroke(); }
    if(found){ c.fillStyle=hexA(Y,.18); c.beginPath(); c.arc(me[0],me[1],R+18,0,7); c.fill(); }
    dot(c,me[0],me[1],R,Y,"#0d0d0f"); dot(c,me[0]-7,me[1]-4,3,"#0d0d0f"); dot(c,me[0]+7,me[1]-4,3,"#0d0d0f");
    // one popup at a time, riding above the circle; a new clue replaces it with a little pop
    if(pop){ const life=pop.z<0?1e9:1800, k=(now-pop.t)/life; if(k>=1) pop=null; else {
      const [w,col]=pop.z<0?["Found it!",Y]:Z[pop.z], sc=1+.35*Math.max(0,1-(now-pop.t)/160), a=k<.6?1:1-(k-.6)/.4;
      const ty=pop.y+pop.dir*12*ease(Math.min(1,(now-pop.t)/300));
      c.save(); c.globalAlpha=a; c.translate(pop.x,ty); c.scale(sc,sc); c.font=`700 ${pop.z<0?36:30}px "Space Grotesk",sans-serif`; c.textAlign="center";
      c.lineWidth=7; c.strokeStyle="#0d0d0f"; c.strokeText(w,0,0); c.fillStyle=col; c.fillText(w,0,0); c.restore(); } } }
  A.optimizer={ enter(){ keys.clear(); fitCanvas(cv); reset(); },
    step(){ if(!found&&!shown){ shown=true; sync(); return true; } return false; },
    tick(dt,now){ const s=SPEED*dt/1000, kx=(keys.has("d")?1:0)-(keys.has("a")?1:0), ky=(keys.has("s")?1:0)-(keys.has("w")?1:0);
      if(kx||ky){ const n=Math.hypot(kx,ky); move(kx/n*s,ky/n*s,now); }
      draw(now); } };
})();

/* ---------- gradient descent game: lost in the fog, you only feel the slope under the ball ---------- */
(() => {
  const cv=$("fgCv"), g=(x,a,s)=>Math.exp(-((x-a)**2)/(2*s*s));
  // a shallow valley at 2.95 (error 3.22), a hill at 4.74, the lowest point at 7.18 (error 0.46)
  const f=x=>4.8+.09*(x-5.5)**2-2.2*g(x,2.9,.55)+2.4*g(x,4.75,.6)-4.6*g(x,7.2,.5), df=x=>(f(x+1e-4)-f(x-1e-4))/2e-4;
  const GMIN=7.18, LMIN=2.95, SIZES=[.1,.25,.5,1,2,3], STEPS=15, LR=.15, CLEAR=90, FADE=150;
  let start=1, x, path, size, left, best, anim=null, fog=0, revealed=false, gd=null, gdRun=false, gdT=0, lastMsg="";
  const active=()=>slides[cur]&&slides[cur].dataset.id==="fog";
  function geo(){ const W=cv.offsetWidth, H=cv.offsetHeight, L=40, R=W-40, T=110, B=H-70;
    return {W,H,L,R,T,B,px:v=>L+v/10*(R-L),py:v=>B-v/8*(B-T)}; }
  function msg(m){ if(m!==lastMsg){ $("fgMsg").innerHTML=m; lastMsg=m; } }
  function status(extra){ const e=f(x); msg(`error here <b>${e.toFixed(2)}</b> · lowest so far <b>${best.toFixed(2)}</b><br>${extra}`); }
  function reset(){ x=start; path=[x]; size=2; left=STEPS; best=f(x); anim=null; fog=0; revealed=false; gd=null; gdRun=false; lastMsg="";
    $("fgGd").style.opacity=0; $("fgGd").style.pointerEvents="none"; $("fgIdea").classList.remove("on");
    status("You’re lost in the fog. Press <b>A</b> or <b>D</b> to take a step."); }
  function stepBall(dir){ if(anim||revealed||left<=0) return; const to=clamp(x+dir*SIZES[size],.15,9.85); if(to===x) return; anim={from:x,to,t:0}; }
  function landed(){ const before=f(path[path.length-1]); x=anim.to; anim=null; path.push(x); left--; best=Math.min(best,f(x));
    if(left<=0){ status("Out of steps. Lifting the fog…"); setTimeout(()=>{ if(active()&&!revealed&&left<=0) reveal(); },700); return; }
    status(f(x)>before+.01?"That step went <b>uphill</b>.":Math.abs(df(x))<.25?"It feels <b>flat</b> here. Is this the bottom?":"Downhill. Keep going?"); }
  function reveal(){ if(revealed) return; revealed=true; $("fgIdea").classList.add("on"); $("fgGd").style.opacity=1; $("fgGd").style.pointerEvents="auto";
    const e=f(x).toFixed(2);
    status(Math.abs(x-GMIN)<.4?`You found the <b>lowest point</b>! Now press <b>Let gradient descent try</b>.`
      :Math.abs(x-LMIN)<.6?`You ended in a valley, but the lowest point was <b>over the hill</b>. Now let gradient descent try.`
      :`You ended at error ${e}. The lowest is <b>0.46</b>. Now let gradient descent try.`); }
  function runGd(){ if(!revealed) return; gd=[start]; gdRun=true; gdT=0; let v=start; for(let i=0;i<STEPS;i++){ v=clamp(v-LR*df(v),.15,9.85); gd.push(v); } gd.shown=1; }
  $("fgNew").onclick=e=>{ do start=rnd(.4,9.6); while(Math.abs(start-GMIN)<1.2); reset(); e.currentTarget.blur(); };
  $("fgGd").onclick=e=>{ runGd(); e.currentTarget.blur(); };
  addEventListener("keydown",e=>{ if(!active()||e.target.tagName==="INPUT"||e.ctrlKey||e.metaKey||e.altKey) return; const k=e.key.toLowerCase();
    if(!"wasd".includes(k)||k.length!==1) return; e.preventDefault(); if(e.repeat&&(k==="a"||k==="d")) return;
    if(k==="a") stepBall(-1); else if(k==="d") stepBall(1);
    else if(!revealed){ size=clamp(size+(k==="w"?1:-1),0,SIZES.length-1); } });
  function draw(now){ const c=ctxOf(cv), G=geo(); c.clearRect(0,0,G.W,G.H);
    // the ground
    c.beginPath(); for(let i=0;i<=400;i++){ const v=i/40; i?c.lineTo(G.px(v),G.py(f(v))):c.moveTo(G.px(v),G.py(f(v))); }
    c.lineTo(G.R,G.H); c.lineTo(G.L,G.H); c.closePath(); const gr=c.createLinearGradient(0,G.T,0,G.H); gr.addColorStop(0,"#2a3a2e"); gr.addColorStop(1,"#15191a"); c.fillStyle=gr; c.fill();
    c.strokeStyle=GREEN; c.lineWidth=4; c.beginPath(); for(let i=0;i<=400;i++){ const v=i/40; i?c.lineTo(G.px(v),G.py(f(v))):c.moveTo(G.px(v),G.py(f(v))); } c.stroke();
    if(revealed){ const fx=G.px(GMIN), fy=G.py(f(GMIN)); c.strokeStyle=INK; c.lineWidth=3; c.beginPath(); c.moveTo(fx,fy); c.lineTo(fx,fy-60); c.stroke();
      c.fillStyle=Y; c.beginPath(); c.moveTo(fx,fy-60); c.lineTo(fx+32,fy-50); c.lineTo(fx,fy-40); c.fill(); label(c,"lowest point",fx,fy+32,Y,15,"center"); }
    // where the ball is drawn (hop between steps)
    let bx=x, hop=0; if(anim){ const k=ease(anim.t); bx=lerp(anim.from,anim.to,k); hop=Math.sin(Math.PI*Math.min(1,anim.t))*(18+14*Math.abs(anim.to-anim.from)); }
    const BX=G.px(bx), BY=G.py(f(bx))-14-hop;
    // the fog: a clear circle around the ball, lifting when revealed
    const r0=CLEAR+fog*1600, r1=FADE+fog*1700, fg=c.createRadialGradient(BX,BY+14,r0,BX,BY+14,r1);
    fg.addColorStop(0,"rgba(13,13,15,0)"); fg.addColorStop(1,"rgba(13,13,15,1)"); c.fillStyle=fg; c.fillRect(0,0,G.W,G.H);
    // your path (only once the fog is gone)
    if(revealed){ c.strokeStyle=hexA(Y,.6); c.lineWidth=2; c.setLineDash([4,5]); c.beginPath(); path.forEach((v,i)=>{ const p=[G.px(v),G.py(f(v))-14]; i?c.lineTo(...p):c.moveTo(...p); }); c.stroke(); c.setLineDash([]);
      path.forEach((v,i)=>{ if(i) dot(c,G.px(v),G.py(f(v))-14,5,Y); });
      if(gd){ const n=gd.shown; c.strokeStyle=hexA(BLUE,.8); c.lineWidth=2; c.beginPath(); gd.slice(0,n).forEach((v,i)=>{ const p=[G.px(v),G.py(f(v))-14]; i?c.lineTo(...p):c.moveTo(...p); }); c.stroke();
        gd.slice(0,n).forEach((v,i)=>dot(c,G.px(v),G.py(f(v))-14,i===n-1?12:5,i===n-1?BLUE:hexA(BLUE,.8),i===n-1?"#0d0d0f":null));
        label(c,"gradient descent",G.px(gd[n-1]),G.py(f(gd[n-1]))+32,BLUE,15,"center"); } }
    // slope under the ball (blue) and the downhill direction (green)
    if(!anim&&!revealed){ const s=df(x), d=.55;
      c.strokeStyle=BLUE; c.lineWidth=3; c.beginPath(); c.moveTo(G.px(x-d),G.py(f(x)-s*d)); c.lineTo(G.px(x+d),G.py(f(x)+s*d)); c.stroke();
      if(Math.abs(s)>.05){ const dir=s>0?-1:1, y0=BY-34; c.strokeStyle=GREEN; c.fillStyle=GREEN; c.lineWidth=3; c.beginPath(); c.moveTo(BX,y0); c.lineTo(BX+dir*44,y0); c.stroke(); c.beginPath(); c.moveTo(BX+dir*54,y0); c.lineTo(BX+dir*42,y0-7); c.lineTo(BX+dir*42,y0+7); c.fill(); } }
    dot(c,BX,BY,14,INK,"#0d0d0f");
    if(gd){ const v=gd[gd.shown-1]; dot(c,G.px(v),G.py(f(v))-14,12,BLUE,"#0d0d0f"); } // gradient descent's ball on top of yours
    // HUD
    label(c,`steps left ${left} / ${STEPS}`,24,36,INK,17);
    label(c,"step size",24,66,MUTE,15); SIZES.forEach((v,i)=>{ c.fillStyle=i<=size?Y:"#2e2e35"; c.beginPath(); c.roundRect(118+i*22,52,16,18,3); c.fill(); });
    label(c,SIZES[size]+"",118+SIZES.length*22+8,66,Y,15);
    if(!revealed){ const s=df(x); label(c,Math.abs(s)<.05?"slope: flat":`slope: downhill is to the ${s>0?"left":"right"}`,G.W-24,36,BLUE,16,"right"); } }
  A.fog={ enter(){ start=1; reset(); },
    step(){ if(!revealed){ anim=null; reveal(); return true; } return false; },
    tick(dt,now){ if(anim){ anim.t+=dt/320; if(anim.t>=1) landed(); }
      if(revealed&&fog<1) fog=Math.min(1,fog+dt/1400);
      if(gdRun){ gdT+=dt; if(gdT>380){ gdT=0; gd.shown++; if(gd.shown>=gd.length){ gd.shown=gd.length; gdRun=false; const e=gd[gd.length-1];
        status(Math.abs(e-GMIN)<.4?"Gradient descent found the lowest point from this start. Where you <b>start</b> matters."
          :"Gradient descent got stuck in a valley too. It only feels the <b>slope</b>, just like you."); } } }
      draw(now); } };
})();

/* ---------- gradient descent ---------- */
(() => {
  const cv=$("gdCv"), f=w=>.05*w**4-.5*w*w+.3*w+2, df=w=>.2*w**3-w+.3, LR=.35; let w=-.6, n=0, trail=[], P;
  function msg(){ const g=df(w); let s=`step ${n} · weight <b>${w.toFixed(2)}</b> · error <b>${f(w).toFixed(2)}</b> · slope ${g.toFixed(2)}`;
    if(Math.abs(g)<.03) s+=w>0?"<br>Flat ground, but <b>not the lowest point</b>: a <b>local minimum</b>. Better optimizers (like Adam) help escape these.":"<br>Flat ground: the <b>lowest error</b>. Training is done.";
    $("gdMsg").innerHTML=s; }
  function draw(){ const c=ctxOf(cv); P=plot(cv,[-3.6,3.6],[-.5,4.5]); c.clearRect(0,0,P.W,P.H);
    frame(c,P,[-3,-2,-1,0,1,2,3],[0,1,2,3,4],"weight w","error"); clipTo(c,P); curve(c,P,f,INK,4);
    trail.forEach((v,i)=>{ if(i) { c.strokeStyle=hexA(Y,.5); c.lineWidth=2; c.beginPath(); c.moveTo(P.px(trail[i-1]),P.py(f(trail[i-1]))); c.lineTo(P.px(v),P.py(f(v))); c.stroke(); } dot(c,P.px(v),P.py(f(v)),4,hexA(Y,.6)); });
    const g=df(w), d=.9; c.strokeStyle=BLUE; c.lineWidth=2.5; c.beginPath(); c.moveTo(P.px(w-d),P.py(f(w)-g*d)); c.lineTo(P.px(w+d),P.py(f(w)+g*d)); c.stroke(); c.restore();
    dot(c,P.px(w),P.py(f(w)),13,Y,"#0d0d0f");
    if(Math.abs(g)>.03){ const dir=g>0?-1:1, x0=P.px(w), y0=P.py(f(w))-34; c.strokeStyle=GREEN; c.fillStyle=GREEN; c.lineWidth=3; c.beginPath(); c.moveTo(x0,y0); c.lineTo(x0+dir*50,y0); c.stroke(); c.beginPath(); c.moveTo(x0+dir*58,y0); c.lineTo(x0+dir*46,y0-7); c.lineTo(x0+dir*46,y0+7); c.fill(); }
    label(c,"— slope (gradient) here",P.L+14,P.T+22,BLUE,15); label(c,"→ step downhill",P.L+14,P.T+44,GREEN,15); msg(); }
  function step(){ if(Math.abs(df(w))<.03) return false; w=clamp(w-LR*df(w),-3.5,3.5); n++; trail.push(w); draw(); return true; }
  cv.onclick=e=>{ const [mx]=localXY(e,cv); w=clamp(P.ix(mx),-3.4,3.4); n=0; trail=[w]; draw(); };
  $("gdStep").onclick=step; $("gdReset").onclick=()=>{ w=-.6; n=0; trail=[w]; draw(); };
  A.gd={ enter(){ w=-.6; n=0; trail=[w]; draw(); }, step };
})();

/* ---------- learning rate ---------- */
(() => {
  const cv=$("lrCv"), R=[[.02,"0.02 · too small"],[.1,"0.1 · slow"],[.3,"0.3 · good"],[.75,"0.75 · bouncy"],[.95,"0.95 · overshooting"],[1.05,"1.05 · too large"]];
  const f=w=>w*w, df=w=>2*w; let path=[], shown=0, run=false, t=0;
  const MSG=["Tiny steps. After 20 steps it’s still far from the bottom: it needs <b>many more epochs</b>.","Getting there, slowly.","Big enough to move fast, small enough to settle: it <b>converges</b>.","It jumps past the bottom each time, but still settles.","It keeps <b>overshooting</b> the bottom, bouncing side to side.","Each step lands higher than the last. It <b>never converges</b>: the error explodes."];
  function make(){ const lr=R[+$("lrR").value][0]; path=[-3.5]; for(let i=0;i<20;i++) path.push(path[path.length-1]-lr*df(path[path.length-1])); }
  function draw(){ const i=+$("lrR").value; $("lrRv").textContent=R[i][0]; const c=ctxOf(cv), P=plot(cv,[-4.5,4.5],[-1,20]); c.clearRect(0,0,P.W,P.H);
    frame(c,P,[-4,-2,0,2,4],[0,5,10,15,20],"weight w","error"); clipTo(c,P); curve(c,P,f,INK,4);
    const p=path.slice(0,shown+1); c.strokeStyle=RED; c.lineWidth=2.5; c.beginPath(); p.forEach((v,j)=>{ const x=P.px(v), y=P.py(f(v)); j?c.lineTo(x,y):c.moveTo(x,y); }); c.stroke();
    p.forEach((v,j)=>dot(c,P.px(v),P.py(f(v)),j===p.length-1?10:6,j===p.length-1?Y:RED)); c.restore();
    label(c,`learning rate ${R[i][1]}`,P.R-14,P.B-40,Y,18,"right"); label(c,`step ${shown} / 20`,P.R-14,P.B-16,MUTE,15,"right");
    $("lrMsg").innerHTML=shown>=20?MSG[i]:"Press <b>Run 20 steps</b>, then try another learning rate."; }
  $("lrR").oninput=()=>{ run=false; shown=0; make(); draw(); };
  $("lrRun").onclick=()=>{ make(); shown=0; t=0; run=true; draw(); };
  A.lr={ enter(){ $("lrR").value=0; run=false; shown=0; make(); draw(); },
    tick(dt){ if(!run) return; t+=dt; if(t>140){ t=0; shown++; if(shown>=20){ shown=20; run=false; } draw(); } } };
})();


/* ---------- navigation ---------- */
const countEl=$("count"), prog=$("progress");
/*LIVE_CORE*/

function go(i,fromHash){
  i=Math.max(0,Math.min(slides.length-1,i));
  const capS=liveCap(); if(i>capS){ if(cur>=capS) toast("Waiting for your instructor…"); i=capS; }
  if(i===cur) return;
  const dir=i>cur?1:-1;
  if(cur>=0){ slides[cur].classList.remove("active"); slides[cur].querySelectorAll("video").forEach(v=>{ try{ v.pause(); }catch(e){} }); }
  cur=i; const s=slides[cur]; s.classList.add("active");
  s.querySelectorAll("canvas").forEach(fitCanvas);
  const a=A[s.dataset.id]; if(a&&a.enter) a.enter(dir);
  countEl.textContent=`${cur+1} / ${slides.length}`; prog.style.width=((cur+1)/slides.length*100)+"%";
  if(!fromHash){ try{ history.replaceState(null,"","#s"+(cur+1)); }catch(e){} }
  if(Live.role==="presenter"&&Live.locked) pushLive();
  if(Live.role!=="solo") renderLive();
}
function fromHash(){ const m=/^#s(\d+)$/.exec(location.hash); go(m?+m[1]-1:0,true); }
addEventListener("hashchange",fromHash);
function advance(){ const a=A[slides[cur].dataset.id]; if(a&&a.step&&a.step()) return; go(cur+1); }
function retreat(){ const a=A[slides[cur].dataset.id]; if(a&&a.back&&a.back()) return; go(cur-1); }
$("prev").onclick=retreat; $("next").onclick=advance;
function toggleFS(){ try{ if(document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(()=>{}); }catch(e){} }
$("fs").onclick=toggleFS;
addEventListener("keydown",e=>{
  if(e.target.tagName==="INPUT") return;
  const k=e.key;
  if(["ArrowRight","PageDown"].includes(k)||(k===" "&&e.target.tagName!=="BUTTON")){ advance(); e.preventDefault(); }
  else if(["ArrowLeft","PageUp"].includes(k)){ retreat(); e.preventDefault(); }
  else if(k==="Home") go(0); else if(k==="End") go(slides.length-1);
  else if(k==="f"||k==="F") toggleFS();
});
let sx=null; stage.addEventListener("touchstart",e=>{ if(e.target.closest("input,button,.switch,.chipx,.bin,.tchip,.swRow,svg,canvas,table,.qz,.abc,.mc")) return; sx=e.touches[0].clientX; },{passive:true});
stage.addEventListener("touchend",e=>{ if(sx===null) return; const dx=e.changedTouches[0].clientX-sx; if(Math.abs(dx)>60) (dx<0?advance:retreat)(); sx=null; });
addEventListener("resize",fitStage);
fitStage(); fromHash(); claudeAdapter();
let last=performance.now();
function loop(now){ const dt=Math.min(100,now-last); last=now; const s=slides[cur], a=s&&A[s.dataset.id]; if(a&&a.tick){ try{ a.tick(dt,now); }catch(err){ console.error(err); } } requestAnimationFrame(loop); }
requestAnimationFrame(loop);
})();
