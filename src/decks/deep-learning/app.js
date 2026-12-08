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

/* ---------- small canvas helpers for this deck ---------- */
function rrect(x,X,Y,w,h,r){ x.beginPath(); x.moveTo(X+r,Y); x.arcTo(X+w,Y,X+w,Y+h,r); x.arcTo(X+w,Y+h,X,Y+h,r); x.arcTo(X,Y+h,X,Y,r); x.arcTo(X,Y,X+w,Y,r); x.closePath(); }
function arrow(x,x1,y1,x2,y2,col,w=2,head=9){ x.strokeStyle=col; x.fillStyle=col; x.lineWidth=w; x.beginPath(); x.moveTo(x1,y1); x.lineTo(x2,y2); x.stroke();
  const a=Math.atan2(y2-y1,x2-x1); x.beginPath(); x.moveTo(x2,y2); x.lineTo(x2-head*Math.cos(a-.45),y2-head*Math.sin(a-.45)); x.lineTo(x2-head*Math.cos(a+.45),y2-head*Math.sin(a+.45)); x.closePath(); x.fill(); }
function chip(x,t,cx,cy,col,fill,size=20,font="Space Grotesk"){ x.font=`500 ${size}px "${font}",sans-serif`; const w=x.measureText(t).width+22, h=size+16;
  rrect(x,cx-w/2,cy-h/2,w,h,9); x.fillStyle=fill||"#24242a"; x.fill(); x.strokeStyle=col; x.lineWidth=1.5; x.stroke();
  x.fillStyle=col; x.textAlign="center"; x.textBaseline="middle"; x.fillText(t,cx,cy+1); x.textAlign="left"; x.textBaseline="alphabetic"; return w; }

/* ---------- pulses flowing through a layered network (title, recap, why-deep) ---------- */
function flowNet(){
  let P=[], glow=[], last=0, r=srand(7), key="";
  return {
    reset(){ P=[]; last=0; r=srand(7); key=""; },
    draw(x,sizes,pos,dt,now,o={}){
      const k=sizes.join(","), L=sizes.length; if(k!==key){ key=k; P=[]; glow=sizes.map(n=>Array(n).fill(0)); }
      if(now-last>(o.every||260)){ last=now; P.push({l:0,i:(r()*sizes[0])|0,j:(r()*sizes[1])|0,t:0}); }
      x.lineWidth=1; x.strokeStyle=o.edge||"rgba(255,255,255,.06)";
      for(let l=0;l<L-1;l++) for(const a of pos[l]) for(const b of pos[l+1]){ x.beginPath(); x.moveTo(a[0],a[1]); x.lineTo(b[0],b[1]); x.stroke(); }
      const nx=[];
      for(const p of P){ p.t+=dt/(o.speed||900); const a=pos[p.l][p.i], b=pos[p.l+1][p.j], c=layerCol(p.l+1,L);
        if(p.t>=1){ glow[p.l+1][p.j]=1; if(p.l+2<L){ const n=r()<.6?2:1; for(let q=0;q<n;q++) nx.push({l:p.l+1,i:p.j,j:(r()*sizes[p.l+2])|0,t:0}); } continue; }
        const e=p.t, px=lerp(a[0],b[0],e), py=lerp(a[1],b[1],e);
        x.strokeStyle=hexA(c,.35); x.lineWidth=2; x.beginPath(); x.moveTo(lerp(a[0],b[0],Math.max(0,e-.15)),lerp(a[1],b[1],Math.max(0,e-.15))); x.lineTo(px,py); x.stroke();
        dot(x,px,py,3.5,c); nx.push(p); }
      P=nx.slice(-(o.max||140));
      const R=o.r||15;
      pos.forEach((Lr,l)=>Lr.forEach(([a,b],j)=>{ const g=glow[l][j]; glow[l][j]=Math.max(0,g-dt/700); const c=layerCol(l,L);
        x.globalAlpha=(o.base||.25)+g*(1-(o.base||.25)); dot(x,a,b,R+g*4,"#1c1c20",c); x.globalAlpha=1; if(g>0){ x.globalAlpha=g*.5; dot(x,a,b,R*.55,c); x.globalAlpha=1; } }));
    }
  };
}
function netBg(id,sizes){ const cv=$(id), f=flowNet(); let pos;
  return { enter(){ f.reset(); pos=netPos(sizes,140,1460,110,790,120); },
    tick(dt,now){ const x=ctxOf(cv); x.fillStyle="#121214"; x.fillRect(0,0,1600,900); f.draw(x,sizes,pos,dt,now); } }; }
A.title=netBg("bgDL",[4,6,6,6,6,6,6,3]); A.recap=netBg("bgRecap",[4,6,6,6,6,6,6,3]);
$("rcChips").innerHTML=["deep learning","hidden layers","token · subword","tokenization","sequential data","architecture","RNN · hidden state","LSTM · forget · input · output gates","GPU · CUDA · Tensor cores","transformer","attention","CNN","lines → corners → objects","kernel · feature map","GAN · generator · discriminator","diffusion","text-to-image"]
  .map(t=>`<span class="tag t-y" style="font-size:20px;padding:8px 16px">${t}</span>`).join("");

/* ---------- ML > NN > DL (same picture as the Neural Networks deck, ends on DL) ---------- */
(() => {
  const svg=$("nestSvg"), defsEl=[...$("nestDefs").children]; let k=1;
  const R=[[380,350,300,BLUE,"MACHINE LEARNING",135],[400,400,205,Y,"NEURAL NETWORKS",275],[410,450,105,GREEN,"DEEP LEARNING",458]];
  const G=R.map(([cx,cy,r,c,t,ty])=>{ const g=svgEl("g",{style:"transition:opacity .5s"},svg);
    svgEl("circle",{cx,cy,r,fill:hexA(c,.07),stroke:c,"stroke-width":3},g);
    const tx=svgEl("text",{x:cx,y:ty,"text-anchor":"middle",fill:c,"font-family":"JetBrains Mono","font-size":20,"font-weight":600,"letter-spacing":"2"},g); tx.textContent=t; return g; });
  function draw(){ G.forEach((g,i)=>g.style.opacity=i<k?1:0); defsEl.forEach((d,i)=>{ d.classList.toggle("on",i<k); d.classList.toggle("hi",i===k-1); }); $("nestIdea").classList.toggle("on",k===3); }
  svg.closest(".slide").addEventListener("click",e=>{ if(e.target.closest("button,a")) return; k=k<3?k+1:1; draw(); });
  A.nest={ enter(dir){ k=dir<0?3:1; draw(); }, step(){ if(k<3){ k++; draw(); return true; } return false; }, back(){ if(k>1){ k--; draw(); return true; } return false; } };
})();

/* ---------- why "deep": add hidden layers ---------- */
(() => {
  const cv=$("dpCv"), sl=$("dpL"), f=flowNet(); let n=1;
  const sizes=()=>[4,...Array(n).fill(5),2];
  function set(v){ n=v; sl.value=v; const s=sizes(); let c=0; for(let i=0;i<s.length-1;i++) c+=s[i]*s[i+1];
    $("dpLv").textContent=n; $("dpConn").textContent=c; const t=$("dpTag"); t.textContent=n>=2?"deep":"shallow"; t.className="tag "+(n>=2?"t-y":"t-blue"); }
  sl.oninput=()=>set(+sl.value);
  A.deep={ enter(dir){ f.reset(); set(dir<0?6:1); }, step(){ if(n<6){ set(n+1); return true; } return false; }, back(){ if(n>1){ set(n-1); return true; } return false; },
    tick(dt,now){ const x=ctxOf(cv), W=cv.offsetWidth, H=cv.offsetHeight; x.clearRect(0,0,W,H);
      // layers stacked top to bottom: input at the top, output at the bottom, fixed spacing so each layer adds depth
      const s=sizes(), L=s.length, top=60, gap=Math.min(62,(H-110)/(L-1)), cx=W/2;
      const pos=s.map((m,l)=>Array.from({length:m},(_,j)=>[cx+(j-(m-1)/2)*88,top+l*gap]));
      f.draw(x,s,pos,dt,now,{every:180,r:15,base:.5,edge:"rgba(255,255,255,.09)",speed:520});
      const lx=cx+2*88+40;
      label(x,"input",lx,pos[0][0][1]+6,BLUE,16); label(x,"output",lx,pos[L-1][0][1]+6,PURPLE,16);
      label(x,"↓ signals flow down",lx,pos[0][0][1]+30,MUTE,13);
      // depth gauge down the left side, one tick per hidden layer
      const gx=90, y0=pos[1][0][1], y1=pos[L-2][0][1];
      label(x,"DEPTH",gx,top-24,Y,14,"center");
      x.strokeStyle=hexA(Y,.6); x.lineWidth=3; x.beginPath(); x.moveTo(gx,top); x.lineTo(gx,y1); x.stroke();
      for(let l=1;l<L-1;l++){ const yy=pos[l][0][1]; x.strokeStyle=Y; x.lineWidth=2; x.beginPath(); x.moveTo(gx-12,yy); x.lineTo(gx+12,yy); x.stroke(); label(x,String(l),gx-22,yy+5,Y,15,"right"); }
      dot(x,gx,top,5,BLUE); dot(x,gx,pos[L-1][0][1],5,PURPLE);
      x.strokeStyle=hexA(Y,.3); x.lineWidth=3; x.beginPath(); x.moveTo(gx,y1); x.lineTo(gx,pos[L-1][0][1]); x.stroke();
      label(x,`depth: ${n} hidden layer${n>1?"s":""}`,gx-50,Math.min(H-14,pos[L-1][0][1]+40),Y,17); } };
})();

/* ---------- subword tokens: click a word to split it ---------- */
(() => {
  const S=["The","computer","can","learn","how","to","read","and","write","words","."];
  $("swSent").innerHTML=S.map(t=>`<span class="tk">${t}</span>`).join("");
  const W=[["un","happy","the prefix is its own token"],["sun","flower","a compound word, split in two"],["quick","ly","the suffix is its own token"]];
  const box=$("swCards"); let on=[false,false,false], idea=false;
  box.innerHTML=W.map(([,,n])=>`<div class="card swC"><div class="k">click to split</div><div class="w"></div><div class="note">${n}</div></div>`).join("");
  const cards=[...box.children];
  function draw(){ cards.forEach((c,i)=>{ const [a,b]=W[i]; c.classList.toggle("on",on[i]);
      c.querySelector(".w").innerHTML=on[i]?`<span class="tk y">${a}</span><span class="tk y">${b}</span>`:`<span class="tk">${a+b}</span>`; });
    $("swIdea").classList.toggle("on",idea); }
  cards.forEach((c,i)=>c.onclick=()=>{ on[i]=!on[i]; if(on.every(Boolean)) idea=true; draw(); });
  A.subword={ enter(dir){ const v=dir<0; on=[v,v,v]; idea=v; draw(); },
    step(){ const i=on.indexOf(false); if(i>=0){ on[i]=true; draw(); return true; } if(!idea){ idea=true; draw(); return true; } return false; },
    back(){ if(idea){ idea=false; draw(); return true; } const i=on.lastIndexOf(true); if(i>=0){ on[i]=false; draw(); return true; } return false; } };
})();

/* ---------- does the order matter? shuffle rows vs. words ---------- */
(() => {
  const rows=[...$("sqTbl").tBodies[0].rows], ws=[...$("sqWords").children]; let sh=false, idea=false;
  function draw(){ const h=rows[0].offsetHeight, n=rows.length; rows.forEach((r,i)=>r.style.transform=sh?`translateY(${(n-1-2*i)*h}px)`:"none");
    const dx=ws[4].offsetLeft-ws[1].offsetLeft; ws[1].style.transform=sh?`translateX(${dx}px)`:"none"; ws[4].style.transform=sh?`translateX(${-dx}px)`:"none";
    ws[1].classList.toggle("y",sh); ws[4].classList.toggle("y",sh);
    $("sqMsg").innerHTML=sh?"Rows: same houses, same prices. Words: “The <b>man</b> bit the <b>dog</b>”, a whole new meaning!":"Shuffle both. Which one breaks?";
    $("sqBtn").textContent=sh?"Put it back":"Shuffle the order"; $("sqIdea").classList.toggle("on",idea); }
  $("sqBtn").onclick=()=>{ sh=!sh; if(sh) idea=true; draw(); };
  A.seq={ enter(dir){ sh=dir<0; idea=dir<0; draw(); }, step(){ if(!sh){ sh=true; idea=true; draw(); return true; } return false; }, back(){ if(sh){ sh=false; idea=false; draw(); return true; } return false; } };
})();

/* ---------- toolbox: one row per press ---------- */
(() => { const rs=[...$("tbT").tBodies[0].rows]; let k=1;
  const show=()=>rs.forEach((r,i)=>r.classList.toggle("off",i>=k));
  A.toolbox={ enter(dir){ k=dir<0?rs.length:1; show(); }, step(){ if(k<rs.length){ k++; show(); return true; } return false; }, back(){ if(k>1){ k--; show(); return true; } return false; } };
})();

/* ---------- rnn: feed one word at a time, watch the hidden state ---------- */
(() => {
  const cv=$("rnCv"), Wd=["The","cow","jumped","over","the","moon","."];
  const r=srand(11), E={}; Wd.forEach(w=>{ const k=w.toLowerCase(); if(!E[k]) E[k]=Array.from({length:5},()=>r()*2-1); });
  const Hs=[]; let h=[0,0,0,0,0]; Wd.forEach(w=>{ const e=E[w.toLowerCase()]; h=h.map((v,i)=>Math.tanh(.8*v+1.1*e[i])); Hs.push(h); });
  let k=0, t0=-1e9;
  function msg(){ $("rnMsg").innerHTML=k===0?"Press <b>Next word</b> (or →) to feed in the first word.":k<Wd.length?`Read <b class="cIn">“${Wd[k-1]}”</b>. The new <b class="y">hidden state</b> mixes it with everything before.`:"Done: one hidden state sums up the whole sentence, built one word at a time.";
    $("rnNext").textContent=k<Wd.length?"Next word ▶":"Done ✓"; }
  const set=(v,anim=true)=>{ k=clamp(v,0,Wd.length); t0=anim?performance.now():-1e9; msg(); };
  $("rnNext").onclick=()=>set(k+1); $("rnReset").onclick=()=>set(0);
  A.rnn={ enter(dir){ set(dir<0?Wd.length:0,false); }, step(){ if(k<Wd.length){ set(k+1); return true; } return false; }, back(){ if(k>0){ set(k-1,false); return true; } return false; },
    tick(dt,now){ const x=ctxOf(cv), W=cv.offsetWidth, H=cv.offsetHeight; x.clearRect(0,0,W,H);
      const a=clamp((now-t0)/700,0,1);
      // rolled-up view
      const mx=W/2, my=150;
      label(x,"ROLLED UP",40,52,MUTE,14);
      x.strokeStyle=Y; x.lineWidth=3; x.beginPath(); x.moveTo(mx+38,my); x.lineTo(mx+90,my); x.lineTo(mx+90,my-80); x.lineTo(mx-90,my-80); x.lineTo(mx-90,my); x.stroke();
      arrow(x,mx-90,my,mx-40,my,Y,3);
      label(x,"hidden state loops back",mx,my-92,Y,15,"center");
      rrect(x,mx-36,my-36,72,72,12); x.fillStyle="#16161a"; x.fill(); x.strokeStyle=Y; x.lineWidth=3; x.stroke();
      label(x,"RNN",mx,my+6,INK,18,"center");
      arrow(x,mx,my+92,mx,my+40,BLUE,3); label(x,"next word",mx,my+112,BLUE,15,"center");
      x.strokeStyle=LINE; x.lineWidth=1; x.setLineDash([6,6]); x.beginPath(); x.moveTo(30,300); x.lineTo(W-30,300); x.stroke(); x.setLineDash([]);
      label(x,"UNROLLED: THE SAME CELL, ONCE PER WORD",40,332,MUTE,14);
      // unrolled
      const n=Wd.length, gap=(W-60)/n, cy=440, cs=54;
      for(let i=0;i<n;i++){ const cx=30+gap*(i+.5), done=i<k, cur=i===k-1;
        x.globalAlpha=done?1:.25;
        chip(x,Wd[i],cx,560,BLUE,"#16202b",20);
        arrow(x,cx,540,cx,cy+cs/2+4,BLUE,2,8);
        rrect(x,cx-cs/2,cy-cs/2,cs,cs,10); x.fillStyle="#16161a"; x.fill(); x.strokeStyle=done?Y:LINE; x.lineWidth=cur?3:2; x.stroke();
        label(x,"h"+(i+1),cx,cy+6,done?Y:MUTE,15,"center");
        if(i<n-1){ const on=i<k-1||(cur&&false); x.globalAlpha=i<k-1?1:.25; arrow(x,cx+cs/2+2,cy,cx+gap-cs/2-4,cy,Y,2.5,8); x.globalAlpha=done?1:.25; }
        if(done){ const hv=Hs[i], s=cur?a:1, base=cy-cs/2-44;
          for(let j=0;j<5;j++){ const v=hv[j]*28*s; x.fillStyle=v>=0?Y:AMBER; x.fillRect(cx-23+j*10,v>=0?base-v:base,8,Math.abs(v)); }
          x.fillStyle=LINE; x.fillRect(cx-25,base,50,1); }
        x.globalAlpha=1; }
      // pulse for the word just read
      if(k>0&&a<1){ const i=k-1, cx=30+gap*(i+.5);
        if(a<.5){ const e=ease(a*2); dot(x,cx,lerp(540,cy+cs/2,e),6,BLUE); }
        else if(i>0){ const e=ease((a-.5)*2); dot(x,lerp(cx-gap+cs/2,cx-cs/2,e),cy,6,Y); } }
      // what the memory still holds: older words fade
      label(x,"WHAT THE MEMORY STILL HOLDS",40,616,MUTE,14);
      x.font='500 24px "Space Grotesk",sans-serif'; let px=40;
      for(let i=0;i<k;i++){ const age=k-1-i; x.globalAlpha=Math.max(.12,Math.pow(.62,age)); x.fillStyle=Y; x.fillText(Wd[i],px,652); px+=x.measureText(Wd[i]).width+12; }
      x.globalAlpha=1; } };
})();

/* ---------- memory activity: read six sentences, then answer ---------- */
(() => {
  const S=["Maya packed a red umbrella.","The train leaves at 9:15.","Maya bought a blueberry muffin.","The weather forecast says rain.","The train platform changed to 4.","Maya left her umbrella at the café."];
  const Q=[["What color was the umbrella?","red"],["Which platform should Maya go to?","platform 4"],["Where is the umbrella now?","at the café"],["What did Maya buy?","a blueberry muffin"]];
  const sL=$("mmS"), qL=$("mmQ");
  sL.innerHTML=S.map(s=>`<div class="mmS">${s}</div>`).join("")+`<div class="mmWait" id="mmWait" style="position:absolute;inset:0;margin:0;display:grid;place-items:center">six sentences are waiting</div>`;
  qL.innerHTML=Q.map(([q,a])=>`<div class="mmQ"><div class="q">${q}</div><div class="a">→ ${a}</div></div>`).join("");
  const ss=[...sL.querySelectorAll(".mmS")], qs=[...qL.children];
  const PER=2600, HOLD=2600, TOT=S.length*PER+HOLD;
  let ph=0, t0=0, qn=0, shown=[false,false,false,false];
  qs.forEach((q,i)=>q.onclick=()=>{ if(ph>=2&&i<qn){ shown[i]=true; render(); } });
  function render(){
    sL.style.opacity=ph<=1?1:0; qL.style.opacity=ph>=2?1:0; $("mmWait").style.opacity=ph===0?1:0;
    if(ph!==1) ss.forEach(s=>s.classList.toggle("on",false));
    qs.forEach((q,i)=>{ q.classList.toggle("on",ph>=2&&i<qn); q.classList.toggle("show",ph>=2&&i<qn&&shown[i]); });
    $("mmIdea").classList.toggle("on",ph===3);
    $("mmGo").textContent=ph===0?"Start reading ▶":ph===1?"Skip ▶":ph===2?"Next ▶":"Done ✓";
    if(ph!==1) $("mmBar").style.width=ph>=2?"100%":"0"; }
  function step(){
    if(ph===0){ ph=1; t0=performance.now(); render(); return true; }
    if(ph===1){ ph=2; qn=1; render(); return true; }
    if(ph===2){ if(!shown[qn-1]){ shown[qn-1]=true; render(); return true; } if(qn<4){ qn++; render(); return true; } ph=3; render(); return true; }
    return false; }
  $("mmGo").onclick=step; $("mmReset").onclick=()=>{ ph=0; qn=0; shown=[false,false,false,false]; render(); };
  A.memory={ enter(dir){ if(dir<0){ ph=3; qn=4; shown=[true,true,true,true]; } else { ph=0; qn=0; shown=[false,false,false,false]; } render(); },
    step,
    back(){ if(ph===3){ ph=2; render(); return true; }
      if(ph===2){ if(shown[qn-1]){ shown[qn-1]=false; render(); return true; } if(qn>1){ qn--; render(); return true; } ph=0; qn=0; render(); return true; }
      if(ph===1){ ph=0; render(); return true; } return false; },
    tick(dt,now){ if(ph!==1) return; const e=now-t0; const n=Math.min(S.length,Math.floor(e/PER)+1);
      ss.forEach((s,i)=>s.classList.toggle("on",i<n)); $("mmBar").style.width=(Math.min(1,e/TOT)*100)+"%";
      if(e>=TOT){ ph=2; qn=1; render(); } } };
})();

/* ---------- lstm: gates on a memory cell, fed the Maya story ---------- */
(() => {
  const svg=$("lmSvg"); defs(svg,"lmA");
  svgEl("rect",{x:110,y:30,width:640,height:270,rx:26,fill:"#16161a",stroke:LINE,"stroke-width":2},svg);
  const tx=(t,x,y,c,s=16,a="middle",w=400)=>{ const e=svgEl("text",{x,y,"text-anchor":a,fill:c,"font-family":"JetBrains Mono","font-size":s,"font-weight":w},svg); e.textContent=t; return e; };
  const G={}; const grp=p=>(G[p]=svgEl("g",{class:"lmG","data-p":p},svg));
  // inputs along the bottom: previous state + new word
  svgEl("path",{d:"M20 255 H660",stroke:MUTE,"stroke-width":3,fill:"none"},svg);
  svgEl("line",{x1:200,y1:345,x2:200,y2:262,stroke:BLUE,"stroke-width":3,"marker-end":"url(#lmA)"},svg);
  tx("new word",212,335,BLUE,15,"start"); tx("previous output",24,280,MUTE,14,"start");
  // memory line
  const gc=grp("cell"); svgEl("line",{x1:20,y1:75,x2:834,y2:75,stroke:Y,"stroke-width":6,"marker-end":"url(#lmA)"},gc);
  const t1=svgEl("text",{x:24,y:55,fill:Y,"font-family":"JetBrains Mono","font-size":14},gc); t1.textContent="memory in";
  const t2=svgEl("text",{x:836,y:55,"text-anchor":"end",fill:Y,"font-family":"JetBrains Mono","font-size":14},gc); t2.textContent="memory out";
  function gate(p,xc,col,name,op){ const g=grp(p);
    svgEl("line",{x1:xc,y1:255,x2:xc,y2:210,stroke:col,"stroke-width":3},g);
    svgEl("rect",{x:xc-52,y:160,width:104,height:50,rx:10,fill:hexA(col,.14),stroke:col,"stroke-width":2.5},g);
    const t=svgEl("text",{x:xc,y:191,"text-anchor":"middle",fill:col,"font-family":"JetBrains Mono","font-size":17,"font-weight":600},g); t.textContent=name;
    return g; }
  const gf=gate("f",300,RED,"forget"); svgEl("line",{x1:300,y1:160,x2:300,y2:101,stroke:RED,"stroke-width":3,"marker-end":"url(#lmA)"},gf);
  svgEl("circle",{cx:300,cy:75,r:22,fill:"#16161a",stroke:RED,"stroke-width":3},gf); { const t=svgEl("text",{x:300,y:84,"text-anchor":"middle",fill:RED,"font-size":28,"font-family":"JetBrains Mono"},gf); t.textContent="×"; }
  const gi=gate("i",480,GREEN,"input"); svgEl("line",{x1:480,y1:160,x2:480,y2:101,stroke:GREEN,"stroke-width":3,"marker-end":"url(#lmA)"},gi);
  svgEl("circle",{cx:480,cy:75,r:22,fill:"#16161a",stroke:GREEN,"stroke-width":3},gi); { const t=svgEl("text",{x:480,y:84,"text-anchor":"middle",fill:GREEN,"font-size":28,"font-family":"JetBrains Mono"},gi); t.textContent="+"; }
  const go=gate("o",660,BLUE,"output");
  svgEl("line",{x1:660,y1:98,x2:660,y2:104,stroke:BLUE,"stroke-width":3},go);
  svgEl("line",{x1:660,y1:160,x2:660,y2:146,stroke:BLUE,"stroke-width":3,"marker-end":"url(#lmA)"},go);
  svgEl("circle",{cx:660,cy:125,r:20,fill:"#16161a",stroke:BLUE,"stroke-width":3},go); { const t=svgEl("text",{x:660,y:134,"text-anchor":"middle",fill:BLUE,"font-size":26,"font-family":"JetBrains Mono"},go); t.textContent="×"; }
  svgEl("path",{d:"M680 125 H790 V255 H826",stroke:BLUE,"stroke-width":3,fill:"none","marker-end":"url(#lmA)"},go);
  { const t=svgEl("text",{x:800,y:285,"text-anchor":"middle",fill:BLUE,"font-family":"JetBrains Mono","font-size":14},go); t.textContent="output"; }
  const ST=[
    {s:"Maya packed a red umbrella.",add:[["u","umbrella: red, in her bag"]],g:"i",msg:'<b class="cG">Input gate</b> opens: store the umbrella.'},
    {s:"The train leaves at 9:15.",add:[["t","train: 9:15"]],g:"i",msg:'<b class="cG">Input gate</b>: store the train time.'},
    {s:"Maya bought a blueberry muffin.",add:[["m","bought: blueberry muffin"]],g:"i",msg:'<b class="cG">Input gate</b>: store what she bought.'},
    {s:"The weather forecast says rain.",add:[["r","forecast: rain",.45]],g:"i",msg:'<b class="cG">Input gate</b> barely opens: a side detail, stored weakly.'},
    {s:"The train platform changed to 4.",add:[["p","platform: 4"]],g:"i",msg:'<b class="cG">Input gate</b>: store the new platform.'},
    {s:"Maya left her umbrella at the café.",forget:["u"],add:[["u2","umbrella: red, at the café"]],g:"fi",msg:'<b class="cR">Forget gate</b> drops “in her bag”. <b class="cG">Input gate</b> stores the new place.'},
    {q:"Where is the umbrella now?",out:"u2",g:"o",msg:'<b class="cBl">Output gate</b> picks what this question needs: <b>at the café</b>.'}];
  let k=0, hov="";
  function memAt(k){ let m=[]; for(let s=0;s<k;s++){ const st=ST[s]; m=m.filter(it=>it.st!=="gone").map(it=>({...it,st:"keep"}));
      if(st.forget) m.forEach(it=>{ if(st.forget.includes(it.id)) it.st="gone"; });
      if(st.add) st.add.forEach(([id,t,w])=>m.push({id,t,w:w||1,st:"new"}));
      if(st.out) m.forEach(it=>{ if(it.id===st.out) it.st="out"; }); } return m; }
  const items=[...$("lmParts").children];
  function draw(){ const m=memAt(k), st=ST[k-1];
    $("lmMem").innerHTML=m.length?m.map(it=>`<span class="lmChip ${it.st}" style="opacity:${it.st==="gone"?.55:it.w}">${it.t}</span>`).join(""):'<span class="hint">empty</span>';
    $("lmSent").textContent=k===0?"Press “Next sentence” to feed in the story.":st.q?"Q: "+st.q:st.s;
    $("lmMsg").innerHTML=k===0?"":st.msg;
    const g=st?st.g:"";
    ["f","i","o"].forEach(p=>{ G[p].classList.toggle("fire",g.includes(p)); G[p].classList.toggle("dim",hov?p!==hov:(k>0&&!g.includes(p))); });
    G.cell.classList.toggle("dim",!!hov);
    items.forEach(it=>it.classList.toggle("on",hov?it.dataset.p===hov:g.includes(it.dataset.p)));
    $("lmNext").textContent=k<ST.length?"Next sentence ▶":"Done ✓"; }
  const setH=p=>{ hov=p; draw(); };
  items.forEach(it=>{ it.onmouseenter=()=>setH(it.dataset.p); it.onmouseleave=()=>setH(""); });
  ["f","i","o"].forEach(p=>{ G[p].style.cursor="pointer"; G[p].addEventListener("mouseenter",()=>setH(p)); G[p].addEventListener("mouseleave",()=>setH("")); });
  $("lmNext").onclick=()=>{ if(k<ST.length){ k++; draw(); } }; $("lmReset").onclick=()=>{ k=0; draw(); };
  A.lstm={ enter(dir){ k=dir<0?ST.length:0; hov=""; draw(); }, step(){ if(k<ST.length){ k++; draw(); return true; } return false; }, back(){ if(k>0){ k--; draw(); return true; } return false; } };
})();

/* ---------- the problem: reading a long paragraph one word at a time ---------- */
(() => {
  const T="Maya packed a red umbrella before she left home. At the station she learned that the train platform had changed, so she hurried across the bridge, bought a blueberry muffin, and found a seat by the window. Hours later, when the conductor asked what she had left behind at the café, she remembered her …".split(" ");
  const box=$("slText"); box.innerHTML=T.map(w=>`<span>${w}</span>`).join(" "); const sp=[...box.children]; let t=0, li=-1;
  A.slow={ enter(){ t=0; li=-1; }, tick(dt){ t+=dt; const i=Math.floor(t/230)%(T.length+10); if(i===li) return; li=i;
    sp.forEach((s,j)=>{ const age=i-j; s.style.color=age===0?"#121214":j===4?Y:"#d6d3cb"; s.style.background=age===0?Y:"transparent"; s.style.opacity=age<0?.15:age===0?1:Math.max(.1,Math.pow(.93,age)); });
    $("slStep").textContent=`step ${Math.min(i+1,T.length)} of ${T.length}`; } };
})();

/* ---------- gpus: compare three cards ---------- */
(() => {
  const N=[["H100","data center",Y],["RTX 4090","gaming",BLUE],["RTX 3070","gaming",hexA(BLUE,.55)]];
  const D={
    cuda:{v:[16896,16384,5888],f:v=>v.toLocaleString("en-US")+" CUDA cores",m:"<b>CUDA cores</b> do the everyday math, thousands at once. Surprise: the gaming RTX 4090 has <b>almost as many</b> as the H100. Core count isn’t the whole story."},
    tensor:{v:[528,512,184],f:v=>v+" Tensor cores",m:"<b>Tensor cores</b> do one job: multiplying grids of numbers (matrices), the main math inside a neural network. Newer cards have more of them, and they are what make deep learning fast."},
    mem:{v:[80,24,8],f:v=>v+" GB",m:"A model has to <b>fit in GPU memory</b> while it trains. 80 GB holds a much bigger model than 24 GB, and data centers link <b class=\"y\">thousands</b> of H100s together."},
    bw:{v:[3350,1008,448],f:v=>(v/1000).toFixed(2).replace(/0$/,"")+" TB/s",m:"<b>Memory speed</b>: how fast numbers move between memory and the cores. Deep learning moves huge amounts of numbers, so the H100 keeps its cores fed."}};
  const box=$("gpBars");
  box.innerHTML=N.map(([n,d])=>`<div class="gbar"><div><div class="nm">${n}</div><div class="dt">${d}</div></div><div class="trk"><div class="fill"></div><span class="lb"></span></div></div>`).join("");
  const bars=[...box.children];
  function set(k){ const d=D[k], mx=Math.max(...d.v);
    bars.forEach((b,i)=>{ const f=b.querySelector(".fill"), l=b.querySelector(".lb"); f.style.width=(d.v[i]/mx*100)+"%"; f.style.background=N[i][2]; l.textContent=d.f(d.v[i]); l.style.color=i===0?"#121214":INK; });
    $("gpMsg").innerHTML=d.m; }
  const keys=Object.keys(D); let ki=0;
  const setTab=tabs($("gpTabs"),k=>{ ki=keys.indexOf(k); set(k); });
  const go=i=>{ ki=i; setTab(keys[i]); set(keys[i]); };
  A.gpu={ enter(dir){ go(dir<0?keys.length-1:0); }, step(){ if(ki<keys.length-1){ go(ki+1); return true; } return false; }, back(){ if(ki>0){ go(ki-1); return true; } return false; } };
})();

/* ---------- cuda: split 256 jobs across more cores ---------- */
(() => {
  const cv=$("cuCv"), sl=$("cuK"), K=[1,4,16,64,256], STEP=40; let cores=1, run=false, t=0, done=0, ran=0;
  function info(){ $("cuKv").textContent=cores; const w=256/cores; $("cuT").innerHTML=`${w} step${w>1?"s":""} to finish`; }
  sl.oninput=()=>{ cores=K[+sl.value]; run=false; done=0; info(); };
  const start=()=>{ run=true; t=0; done=0; ran++; };
  $("cuRun").onclick=start;
  A.cuda={ enter(){ sl.value=0; cores=1; run=false; done=0; ran=0; info(); },
    step(){ if(ran===0){ start(); return true; } if(cores<256){ sl.value=4; cores=256; info(); start(); return true; } return false; },
    back(){ if(ran>0){ sl.value=0; cores=1; run=false; done=0; ran=0; info(); return true; } return false; },
    tick(dt){ if(run){ t+=dt; done=Math.min(256,(Math.floor(t/STEP)+1)*cores); if(done>=256) run=false; }
      const x=ctxOf(cv), W=cv.offsetWidth, H=cv.offsetHeight; x.clearRect(0,0,W,H);
      const c=28, g=4, sz=16*c+15*g, ox=(W-sz)/2, oy=96;
      const wave=Math.ceil(done/cores);
      label(x,`${cores} core${cores>1?"s":""} working`,ox,58,Y,18);
      label(x,`step ${wave} of ${256/cores}`,ox+sz,58,INK,18,"right");
      for(let i=0;i<256;i++){ const cx=ox+(i%16)*(c+g), cy=oy+((i/16)|0)*(c+g);
        const isDone=i<done, isCur=run&&i>=done-cores&&i<done;
        rrect(x,cx,cy,c,c,5); x.fillStyle=isCur?Y:isDone?hexA(GREEN,.55):"#1c1c20"; x.fill(); }
      label(x,done>=256?"all 256 jobs done ✓":`${done} of 256 jobs done`,W/2,oy+sz+40,done>=256?GREEN:MUTE,18,"center");
      label(x,"256 small jobs, like the 256 numbers a layer outputs",W/2,oy+sz+68,MUTE,14,"center"); } };
})();

/* ---------- race: rnn (one word per step) vs transformer (all words in one step) ---------- */
(() => {
  const cv=$("raCv"), SEN={s:"The cow jumped over the moon .".split(" "),l:"The cow that the farmer bought jumped over the bright moon .".split(" ")};
  const STEP=520; let Wd=SEN.s, run=false, t=0, idea=false;
  const total=()=>Wd.length*STEP;
  const setTab=tabs($("raTabs"),k=>{ Wd=SEN[k]; run=false; t=0; });
  $("raGo").onclick=()=>{ run=true; t=0; };
  const showIdea=v=>{ idea=v; $("raIdea").classList.toggle("on",v); };
  A.race={ enter(dir){ setTab("s"); Wd=SEN.s; run=false; t=dir<0?total():0; showIdea(dir<0); },
    step(){ if(!run&&t===0){ run=true; return true; } if(t<total()){ t=total(); run=false; return true; } if(!idea){ showIdea(true); return true; } return false; },
    back(){ if(idea){ showIdea(false); return true; } if(t>0){ t=0; run=false; return true; } return false; },
    tick(dt){ if(run){ t+=dt; if(t>=total()){ t=total(); run=false; } }
      const x=ctxOf(cv), W=cv.offsetWidth, H=cv.offsetHeight; x.clearRect(0,0,W,H);
      const n=Wd.length, x0=250, x1=W-190, gap=(x1-x0)/n, cx=i=>x0+gap*(i+.5);
      const lanes=[["RNN","one word per step",130],["Transformer","all words in one step",330]];
      lanes.forEach(([a,b,y])=>{ label(x,a,30,y-4,INK,24,"left","Space Grotesk"); label(x,b,30,y+22,MUTE,14); });
      x.strokeStyle=LINE; x.beginPath(); x.moveTo(20,215); x.lineTo(W-20,215); x.stroke();
      // rnn lane
      const rs=t/STEP, rDone=Math.floor(rs);
      for(let i=0;i<n;i++){ const d=i<rDone, cur=i===rDone&&run;
        if(i>0&&i<=rDone){ x.globalAlpha=1; arrow(x,cx(i-1)+18,130,cx(i)-18,130,hexA(Y,.6),2,7); }
        x.globalAlpha=d||cur?1:.3; chip(x,Wd[i],cx(i),130,d?Y:cur?INK:MUTE,d?"#2a2410":"#1c1c20",19);
        if(cur){ x.fillStyle=Y; x.fillRect(cx(i)-20,155,40*(rs-rDone),4); } }
      x.globalAlpha=1;
      // transformer lane
      const p=clamp(t/STEP,0,1);
      if(p>=1){ x.lineWidth=1.2; for(let i=0;i<n;i++) for(let j=i+1;j<n;j++){ const a=cx(i), b=cx(j), hgt=24+(j-i)*12; x.strokeStyle=hexA(GREEN,.22); x.beginPath(); x.moveTo(a,310); x.quadraticCurveTo((a+b)/2,310-hgt*1.6,b,310); x.stroke(); } }
      for(let i=0;i<n;i++){ x.globalAlpha=p>0?1:.3; chip(x,Wd[i],cx(i),330,p>=1?GREEN:p>0?INK:MUTE,p>=1?"#14241a":"#1c1c20",19);
        if(p>0&&p<1){ x.fillStyle=GREEN; x.fillRect(cx(i)-20,355,40*p,4); } }
      x.globalAlpha=1;
      // step counters
      const rN=Math.min(n,Math.ceil(rs-1e-9)), tN=t>0?1:0;
      label(x,`${rN} / ${n} steps`,W-30,128,rN>=n?Y:INK,20,"right"); if(rN>=n) label(x,"done ✓",W-30,152,Y,15,"right");
      label(x,`${tN} step`,W-30,328,tN?GREEN:INK,20,"right"); if(p>=1) label(x,"done ✓",W-30,352,GREEN,15,"right"); } };
})();

/* ---------- attention: what does "it" mean? guess, then see the weights ---------- */
(() => {
  const S=[
    {w:"The animal didn’t cross the street because it was tired .",f:7,ask:"What does “it” refer to?",ch:[["the animal",1],["the street",0]],a:{1:.52,9:.22,5:.08,3:.05},why:"<b class=\"y\">tired</b> is the clue: an animal can be tired, a street can’t."},
    {w:"The trophy did not fit in the suitcase because it was too large .",f:9,ask:"What does “it” refer to?",ch:[["the trophy",1],["the suitcase",0]],a:{1:.5,12:.24,7:.1,4:.06},why:"Something too <b class=\"y\">large</b> doesn’t fit, so “it” is the trophy."},
    {w:"The trophy did not fit in the suitcase because it was too small .",f:9,ask:"What does “it” refer to?",ch:[["the trophy",0],["the suitcase",1]],a:{7:.5,12:.24,1:.1,4:.06},why:"Change one word and the answer flips: a suitcase that is too <b class=\"y\">small</b> can’t hold the trophy."},
    {w:"The bat flew out of the cave at dusk .",f:1,ask:"Which kind of “bat”?",ch:[["🦇 the animal",1],["⚾ a baseball bat",0]],a:{2:.38,6:.3,8:.2},why:"<b class=\"y\">flew</b>, <b class=\"y\">cave</b> and <b class=\"y\">dusk</b> all point to the animal."},
    {w:"She deposited the check at the bank .",f:6,ask:"Which kind of “bank”?",ch:[["🏦 where money is kept",1],["🏞️ the side of a river",0]],a:{1:.45,3:.35,0:.06},why:"<b class=\"y\">deposited</b> and <b class=\"y\">check</b> are money words, so it’s the money bank."}];
  const svg=$("itSvg"), wordsEl=$("itWords"), chEl=$("itCh"), tabEl=$("itTabs");
  tabEl.innerHTML=S.map((_,i)=>`<button data-k="${i}">${i+1}</button>`).join("");
  let si=0, rev=false, pick=-1; const seen=new Set();
  const setTab=tabs(tabEl,k=>{ si=+k; rev=false; pick=-1; draw(); });
  function draw(){ const s=S[si], W=s.w.split(" ");
    setTab(String(si)); [...tabEl.children].forEach((b,i)=>b.classList.toggle("done",seen.has(i)));
    wordsEl.innerHTML=W.map((w,i)=>`<span class="itW${i===s.f?" f":rev&&s.a[i]?" hot":""}">${w}</span>`).join("");
    $("itAsk").textContent=s.ask;
    chEl.innerHTML=s.ch.map(([t,ok],i)=>`<button class="btn${rev?(ok?" ok":i===pick?" bad":""):""}" data-i="${i}">${t}${rev&&ok?" ✓":""}</button>`).join("");
    [...chEl.children].forEach(b=>b.onclick=()=>{ if(rev) return; pick=+b.dataset.i; reveal(); });
    $("itWhy").innerHTML=rev?(pick>=0?(s.ch[pick][1]?"✓ Right. ":"✗ Not quite. "):"")+s.why+' <span class="muted">Thicker line = more attention.</span>':"Pick an answer, then see where the attention goes.";
    requestAnimationFrame(arcs); }
  function arcs(){ svg.innerHTML=""; if(!rev) return; const s=S[si], ws=[...wordsEl.children], top=wordsEl.offsetTop-4;
    const c=i=>ws[i].offsetLeft+ws[i].offsetWidth/2, fx=c(s.f);
    for(const k in s.a){ const w=s.a[k], tx=c(+k), cy=Math.max(18,top-60-Math.abs(tx-fx)*.22);
      svgEl("path",{d:`M${fx} ${top} Q${(fx+tx)/2} ${cy} ${tx} ${top}`,fill:"none",stroke:Y,"stroke-width":2+18*w,"stroke-opacity":.3+.7*w,"stroke-linecap":"round"},svg);
      const t=svgEl("text",{x:(fx+tx)/2,y:(top+cy)/2-6,"text-anchor":"middle",fill:INK,"font-family":"JetBrains Mono","font-size":16,"font-weight":600},svg); t.textContent=Math.round(w*100)+"%"; } }
  function reveal(){ rev=true; seen.add(si); draw(); }
  A.itmeans={ enter(dir){ seen.clear(); if(dir<0){ S.forEach((_,i)=>seen.add(i)); si=S.length-1; rev=true; } else { si=0; rev=false; } pick=-1; draw(); },
    step(){ if(!rev){ reveal(); return true; } if(si<S.length-1){ si++; rev=false; pick=-1; draw(); return true; } return false; },
    back(){ if(rev){ rev=false; pick=-1; draw(); return true; } if(si>0){ si--; rev=true; pick=-1; draw(); return true; } return false; } };
})();

/* ---------- cnn feature layers ---------- */
(() => { const items=[...$("cnList").children]; let k=0;
  const img=v=>{ $("cnCar").style.opacity=v==="car"?1:0; $("cnFace").style.opacity=v==="face"?1:0; };
  const setTab=tabs($("cnTabs"),img);
  const show=()=>{ items.forEach((it,i)=>it.classList.toggle("on",i===k-1)); $("cnList").classList.toggle("dim",k>0); };
  A.cnn={ enter(dir){ setTab("car"); img("car"); k=dir<0?3:0; show(); }, step(){ if(k<3){ k++; show(); return true; } return false; }, back(){ if(k>0){ k--; show(); return true; } return false; } };
})();

/* ---------- shape hunt: be the filter (layer 1 lines, layer 2 combined shapes) ---------- */
(() => {
  const L5=[0,1,2,3,4];
  const SH={
    v:{n:"vertical line",p:L5.map(i=>[i,2])}, h:{n:"horizontal line",p:L5.map(i=>[2,i])},
    d1:{n:"diagonal line",p:L5.map(i=>[i,i])}, d2:{n:"diagonal line",p:L5.map(i=>[i,4-i])},
    dot:{n:"dot",p:[[2,2],[2,3],[3,2],[3,3]]},
    cBL:{n:"corner",p:[...L5.map(i=>[i,0]),...[1,2,3,4].map(i=>[4,i])]},
    cTR:{n:"corner facing another way",p:[...L5.map(i=>[0,i]),...[1,2,3,4].map(i=>[i,4])]},
    x:{n:"X",p:[...L5.map(i=>[i,i]),...[0,1,3,4].map(i=>[i,4-i])]},
    plus:{n:"plus",p:[...L5.map(i=>[i,2]),...[0,1,3,4].map(i=>[2,i])]},
    T:{n:"T shape",p:[...L5.map(i=>[0,i]),...[1,2,3,4].map(i=>[i,2])]}};
  const R=[
    {ly:0,t:"v",dis:["h","h","h","d1","d2","dot","d1","d2"],intro:"Layer 1 filters look for <b>one simple thing</b>. Click every patch with a <b class=\"y\">vertical line</b>."},
    {ly:0,t:"h",dis:["v","v","v","d1","d2","dot","d2","d1"],intro:"A different layer 1 filter. Now find every <b class=\"y\">horizontal line</b>."},
    {ly:1,t:"cBL",from:"built from:  │  +  ─",parts:["v","h"],dis:["v","h","v","h","x","plus","cTR","T"],intro:"Layer 2 filters <b>combine</b> what layer 1 found. Find every <b class=\"y\">corner</b> like this one."},
    {ly:1,t:"x",from:"built from:  ╲  +  ╱",parts:["d1","d2"],dis:["d1","d2","d1","d2","plus","cBL","v","T"],intro:"Same idea, harder shape. Find every <b class=\"y\">X</b>."}];
  const grid=$("shGrid");
  grid.innerHTML=Array.from({length:12},()=>`<div class="shT"><canvas></canvas></div>`).join("");
  const tiles=[...grid.children];
  let ri=0, types=[], found=new Set(), done=false, idea=false; const timers=[];
  function paint(c,cells,col,noise,r){ fitCanvas(c); const x=ctxOf(c), W=c.offsetWidth, s=W/7; x.clearRect(0,0,W,W);
    x.fillStyle="#18181c"; for(let i=0;i<49;i++) x.fillRect((i%7)*s+1,((i/7)|0)*s+1,s-2,s-2);
    if(noise){ const near=(a,b)=>cells.some(([p,q])=>Math.abs(p-a)<=1&&Math.abs(q-b)<=1); let n=0, tries=0;
      while(n<2&&tries++<60){ const a=(r()*7)|0, b=(r()*7)|0; if(near(a,b)) continue; x.fillStyle="#34343b"; x.fillRect(b*s+1,a*s+1,s-2,s-2); n++; } }
    x.fillStyle=col; cells.forEach(([a,b])=>x.fillRect(b*s+1,a*s+1,s-2,s-2)); }
  const place=(t,dr,dc)=>SH[t].p.map(([a,b])=>[a+1+dr,b+1+dc]);
  function build(){ const rd=R[ri], r=srand(500+ri*17), list=[...Array(4).fill(rd.t),...rd.dis];
    for(let i=list.length-1;i>0;i--){ const j=(r()*(i+1))|0; [list[i],list[j]]=[list[j],list[i]]; }
    types=list;
    tiles.forEach((t,i)=>{ const dr=((r()*3)|0)-1, dc=((r()*3)|0)-1; paint(t.querySelector("canvas"),place(list[i],dr,dc),"#e8e5dc",true,r); });
    paint($("shTgt"),place(rd.t,0,0),Y,false); }
  function draw(){ const rd=R[ri];
    tiles.forEach((t,i)=>{ const isT=types[i]===rd.t; t.classList.toggle("ok",found.has(i)); t.classList.toggle("miss",done&&isT&&!found.has(i)); });
    [...$("shLyr").children].forEach((p,i)=>{ p.classList.toggle("on",i===rd.ly&&!idea); p.classList.toggle("done",i<rd.ly||idea||(i===rd.ly&&done&&ri===R.length-1)); });
    $("shName").textContent=SH[rd.t].n; $("shFrom").textContent=rd.from||"";
    $("shRound").textContent=`shape ${ri+1} of ${R.length}`; $("shFound").textContent=`${found.size} of 4`;
    $("shNext").style.opacity=done?1:0; $("shNext").style.pointerEvents=done?"auto":"none"; $("shNext").textContent=ri<R.length-1?"Next shape ▶":"What did we learn? ▶";
    $("shShow").style.opacity=done?0:1; $("shShow").style.pointerEvents=done?"none":"auto";
    $("shIdea").classList.toggle("on",idea); }
  const say=h=>{ $("shMsg").innerHTML=h; };
  const clearBad=()=>tiles.forEach((t,i)=>{ clearTimeout(timers[i]); t.classList.remove("bad"); });
  function finish(all){ done=true; clearBad(); const rd=R[ri];
    say(all?(rd.ly===0?"✓ All four! This filter only cares about <b>one kind of line</b>, wherever it sits in the patch.":"✓ All four! It needs <b>both pieces</b>, joined the right way. One piece alone isn’t enough.")
      :"The yellow patches are the matches you missed."); draw(); }
  tiles.forEach((t,i)=>t.onclick=()=>{ if(done) return; const rd=R[ri], ty=types[i];
    if(ty===rd.t){ found.add(i); if(found.size===4) finish(true); else { say(`✓ Match! ${4-found.size} to go.`); draw(); } return; }
    t.classList.remove("bad"); void t.offsetWidth; t.classList.add("bad"); clearTimeout(timers[i]); timers[i]=setTimeout(()=>t.classList.remove("bad"),600);
    say(rd.parts&&rd.parts.includes(ty)?`✗ That’s only <b>one piece</b> (a ${SH[ty].n}). A ${SH[rd.t].n} needs both pieces together.`:
      ty==="cTR"?"✗ Close! That corner faces <b>another way</b>. A different filter looks for that one.":
      ty==="plus"?"✗ That’s a <b>plus</b>: the same kind of lines, arranged differently.":
      `✗ That’s a <b>${SH[ty].n}</b>, not a ${SH[rd.t].n}.`); });
  function start(i){ ri=i; found=new Set(); done=false; clearBad(); build(); say(R[ri].intro); draw(); }
  $("shNext").onclick=()=>step(); $("shShow").onclick=()=>{ if(!done) finish(false); };
  function step(){ if(!done){ finish(false); return true; } if(ri<R.length-1){ start(ri+1); return true; } if(!idea){ idea=true; draw(); return true; } return false; }
  A.shapes={ enter(){ idea=false; start(0); }, step,
    back(){ if(idea){ idea=false; draw(); return true; } if(done||found.size){ start(ri); return true; } if(ri>0){ start(ri-1); finish(false); return true; } return false; } };
})();

/* ---------- kernel: slide a 3x3 edge filter over a 12x12 image ---------- */
(() => {
  const cv=$("knCv"), N=12, M=10;
  const IMG=Array.from({length:N*N},(_,i)=>{ const r=(i/N)|0, c=i%N; return (r>=3&&r<=8&&c>=2&&c<=9)?1:0; });
  const K={v:[[-1,0,1],[-1,0,1],[-1,0,1]],h:[[-1,-1,-1],[0,0,0],[1,1,1]]};
  let kk="v", pos=0, play=false, acc=0, filled=0;
  const conv=p=>{ const r=(p/M)|0, c=p%M; let s=0; for(let i=0;i<3;i++) for(let j=0;j<3;j++) s+=IMG[(r+i)*N+c+j]*K[kk][i][j]; return s; };
  const geo=()=>{ const W=cv.offsetWidth, cs=26, ks=46, ix=(W-(N*cs+60+3*ks+60+M*cs))/2, iy=150; return {cs,ks,ix,iy,kx:ix+N*cs+60,ky:iy+(N*cs-3*ks)/2,ox:ix+N*cs+60+3*ks+60,oy:iy+cs}; };
  const setTab=tabs($("knTabs"),k=>{ kk=k; });
  function btn(){ $("knPlay").textContent=play?"Pause ❚❚":filled>=M*M?"Play again ▶":"Play ▶"; }
  $("knPlay").onclick=()=>{ if(filled>=M*M){ pos=0; filled=1; } else if(filled===0) filled=1; play=!play; btn(); };
  $("knReset").onclick=()=>{ pos=0; filled=0; play=false; btn(); };
  cv.onclick=e=>{ const [mx,my]=localXY(e,cv), g=geo(); const c=Math.floor((mx-g.ox)/g.cs), r=Math.floor((my-g.oy)/g.cs); if(c>=0&&c<M&&r>=0&&r<M){ pos=r*M+c; filled=Math.max(filled,pos+1); play=false; btn(); } };
  A.kernel={ enter(){ kk="v"; setTab("v"); pos=0; filled=0; play=false; btn(); },
    step(){ if(filled<M*M&&!play){ if(filled===0) filled=1; play=true; btn(); return true; } if(play){ pos=M*M-1; filled=M*M; play=false; btn(); return true; } return false; },
    back(){ if(filled>0){ pos=0; filled=0; play=false; btn(); return true; } return false; },
    tick(dt){ if(play){ acc+=dt; while(acc>170){ acc-=170; if(pos<M*M-1){ pos++; filled=Math.max(filled,pos+1); } else { play=false; btn(); break; } } }
      const x=ctxOf(cv), W=cv.offsetWidth, H=cv.offsetHeight, g=geo(); x.clearRect(0,0,W,H);
      const r0=(pos/M)|0, c0=pos%M, live=filled>0;
      label(x,"input image (12 × 12)",g.ix,g.iy-18,INK,16);
      for(let i=0;i<N*N;i++){ const r=(i/N)|0, c=i%N, v=IMG[i]; x.fillStyle=v?"#e8e5dc":"#24242a"; x.fillRect(g.ix+c*g.cs,g.iy+r*g.cs,g.cs-2,g.cs-2); }
      if(live){ x.strokeStyle=Y; x.lineWidth=3; x.strokeRect(g.ix+c0*g.cs-2,g.iy+r0*g.cs-2,3*g.cs+2,3*g.cs+2); }
      label(x,"kernel (3 × 3)",g.kx+1.5*g.ks,g.ky-18,Y,16,"center");
      for(let i=0;i<3;i++) for(let j=0;j<3;j++){ const v=K[kk][i][j], X=g.kx+j*g.ks, Yy=g.ky+i*g.ks;
        rrect(x,X,Yy,g.ks-4,g.ks-4,7); x.fillStyle=v>0?hexA(GREEN,.25):v<0?hexA(RED,.25):"#1c1c20"; x.fill(); x.strokeStyle=v>0?GREEN:v<0?RED:LINE; x.lineWidth=1.5; x.stroke();
        label(x,v>0?"+1":v<0?"−1":"0",X+(g.ks-4)/2,Yy+g.ks/2+3,v>0?GREEN:v<0?RED:MUTE,18,"center"); }
      label(x,"feature map (10 × 10)",g.ox,g.iy-18,INK,16);
      for(let p=0;p<M*M;p++){ const r=(p/M)|0, c=p%M, X=g.ox+c*g.cs, Yy=g.oy+r*g.cs;
        if(p<filled){ const v=Math.abs(conv(p))/3; x.fillStyle=v>0?hexA(Y,.15+.85*v):"#16161a"; } else x.fillStyle="#1c1c20";
        x.fillRect(X,Yy,g.cs-2,g.cs-2); }
      if(live){ const X=g.ox+c0*g.cs, Yy=g.oy+r0*g.cs; x.strokeStyle=Y; x.lineWidth=3; x.strokeRect(X-2,Yy-2,g.cs+2,g.cs+2);
        dashed(x,g.ix+(c0+3)*g.cs,g.iy+(r0+1.5)*g.cs,g.kx-6,g.ky+1.5*g.ks,hexA(Y,.6),1.5);
        dashed(x,g.kx+3*g.ks,g.ky+1.5*g.ks,X-4,Yy+g.cs/2,hexA(Y,.6),1.5);
        const s=conv(pos);
        label(x,`9 products added up = ${s}`,W/2,g.iy+N*g.cs+70,INK,20,"center");
        label(x,s===0?"0 → nothing found here":`|${s}| = ${Math.abs(s)} → edge found${Math.abs(s)===3?" (strong)":""}`,W/2,g.iy+N*g.cs+102,s?Y:MUTE,18,"center"); }
      else label(x,"press Play (or →) to slide the kernel",W/2,g.iy+N*g.cs+70,MUTE,18,"center"); } };
})();

/* ---------- gan: you are the discriminator ---------- */
(() => {
  const Q=[.15,.4,.6,.78,.92,1], grid=$("gnGrid"), cv=$("gnCv");
  grid.innerHTML=Array.from({length:8},()=>`<div class="gnC"><span class="lb"></span><span class="pk">FAKE?</span><canvas></canvas></div>`).join("");
  const tiles=[...grid.children];
  function face(r){ const hue=38+r()*18, lt=55+r()*10, ey=3+(r()<.5?0:1), tall=r()<.35, wide=r()<.5, blush=r()<.5, px=[];
    for(let y=0;y<10;y++) for(let x=0;x<10;x++){ const d=(x-4.5)**2+(y-4.5)**2; let c=d<4.7**2?`hsl(${hue},90%,${lt}%)`:"#0d0d0f";
      if((x===3||x===6)&&(y===ey||(tall&&y===ey+1))) c="#1c1c20";
      if(blush&&y===ey+2&&(x===2||x===7)) c="#ff8fa3";
      if(y===7&&x>=(wide?3:4)&&x<=(wide?6:5)) c="#1c1c20";
      if(y===6&&(x===(wide?2:3)||x===(wide?7:6))) c="#1c1c20";
      px.push(c); } return px; }
  function fake(r,q){ const p=face(r);
    if(q<.65){ const dx=r()<.5?1:-1; for(let y=2;y<6;y++){ const a=y*10+3, b=y*10+6; if(p[a]==="#1c1c20"&&r()>q){ p[a]=p[a+dx]; p[a+dx]="#1c1c20"; } } }
    return p.map(c=>r()>q*.92+.08?`hsl(${(r()*360)|0},${40+r()*40}%,${25+r()*45}%)`:c); }
  let rd=0, checked=false, idea=false, picks=new Set(), isFake=[], scores=[];
  function build(){ const r=srand(300+rd); const order=[0,1,2,3,4,5,6,7]; for(let i=7;i>0;i--){ const j=(r()*(i+1))|0; [order[i],order[j]]=[order[j],order[i]]; }
    isFake=order.map(o=>o>=4);
    tiles.forEach((t,i)=>{ const c=t.querySelector("canvas"); fitCanvas(c); const x=ctxOf(c), s=c.offsetWidth/10, rr=srand(1000+rd*20+i), p=isFake[i]?fake(rr,Q[rd]):face(rr);
      x.clearRect(0,0,c.offsetWidth,c.offsetHeight); p.forEach((col,k)=>{ x.fillStyle=col; x.fillRect((k%10)*s,((k/10)|0)*s,s+.5,s+.5); }); }); }
  function draw(){ tiles.forEach((t,i)=>{ t.classList.toggle("pick",picks.has(i)&&!checked); t.classList.toggle("rv",checked);
      const lb=t.querySelector(".lb"); lb.textContent=isFake[i]?"FAKE":"REAL"; lb.style.background=isFake[i]?RED:GREEN; lb.style.color="#121214";
      t.style.borderColor=checked?((picks.has(i)===isFake[i])?GREEN:RED):""; });
    $("gnRound").textContent=`round ${rd+1} of ${Q.length}`; $("gnSkill").textContent=Math.round(Q[rd]*100)+"%";
    const c=scores[rd];
    $("gnMsg").innerHTML=!checked?(rd===0?"Four are real, four are fakes from the generator. Click the fakes.":"The generator learned from the last round. Click the fakes."):
      `You got <b>${Math.round(c*8)} of 8</b> right.${rd===Q.length-1?" The fakes now match the real pattern: nobody can do better than guessing.":rd>=3?" Getting harder…":""}`;
    $("gnBtn").textContent=!checked?"Check ✓":rd<Q.length-1?"Next round ▶":"Done ✓";
    $("gnIdea").classList.toggle("on",idea); chart(); }
  function chart(){ fitCanvas(cv); const x=ctxOf(cv), W=cv.offsetWidth, H=cv.offsetHeight; x.clearRect(0,0,W,H);
    const L=150, R=W-30, T=34, B=H-30, bw=(R-L)/Q.length;
    label(x,"your accuracy",20,T+6,INK,15);
    const y50=B-(B-T)*.5; dashed(x,L,y50,R,y50,MUTE,1.5); label(x,"coin flip 50%",L-10,y50+4,MUTE,13,"right");
    x.strokeStyle=LINE; x.lineWidth=1; x.beginPath(); x.moveTo(L,B); x.lineTo(R,B); x.stroke();
    for(let i=0;i<Q.length;i++){ const cx=L+bw*(i+.5); label(x,"round "+(i+1),cx,B+18,i===rd?Y:MUTE,13,"center");
      if(scores[i]!=null){ const h=(B-T)*scores[i]; x.fillStyle=i===rd?Y:hexA(Y,.5); x.fillRect(cx-bw*.3,B-h,bw*.6,h); label(x,Math.round(scores[i]*100)+"%",cx,B-h-6,INK,13,"center"); } } }
  tiles.forEach((t,i)=>t.onclick=()=>{ if(checked) return; picks.has(i)?picks.delete(i):picks.add(i); draw(); });
  function check(){ let c=0; isFake.forEach((f,i)=>{ if(picks.has(i)===f) c++; }); scores[rd]=c/8; checked=true; draw(); }
  function next(){ rd++; checked=false; picks=new Set(); build(); draw(); }
  function step(){ if(!checked){ check(); return true; } if(rd<Q.length-1){ next(); return true; } if(!idea){ idea=true; draw(); return true; } return false; }
  $("gnBtn").onclick=()=>step();
  A.gan={ enter(){ rd=0; checked=false; idea=false; picks=new Set(); scores=[]; build(); draw(); }, step,
    back(){ if(idea){ idea=false; draw(); return true; } if(checked){ checked=false; scores[rd]=null; draw(); return true; } if(rd>0){ rd--; picks=new Set(); build(); checked=true; draw(); return true; } return false; } };
})();

/* ---------- diffusion: add noise, then remove it ---------- */
(() => {
  const cv=$("dfCv"), img=$("dfImg"), sl=$("dfT"); let frames=null, thumbs=[], t=0, target=0, acc=0, sg=0, mode="";
  const ab=s=>Math.cos(s/10*Math.PI/2)**2;
  function prep(){ if(frames) return true; if(!img.complete||!img.naturalWidth) return false;
    const w=img.naturalWidth, h=img.naturalHeight, o=document.createElement("canvas"); o.width=w; o.height=h; const ox=o.getContext("2d"); ox.drawImage(img,0,0);
    const base=ox.getImageData(0,0,w,h).data, r=srand(5), nz=new Float32Array(w*h*3); for(let i=0;i<nz.length;i++) nz[i]=gauss(r);
    frames=[]; for(let s=0;s<=10;s++){ const a=Math.sqrt(ab(s)), b=Math.sqrt(1-ab(s)), id=ox.createImageData(w,h), d=id.data;
      for(let p=0,q=0;p<w*h;p++){ for(let c=0;c<3;c++,q++) d[p*4+c]=clamp(((base[p*4+c]/127.5-1)*a+nz[q]*b*.8+1)*127.5,0,255); d[p*4+3]=255; }
      const fc=document.createElement("canvas"); fc.width=w; fc.height=h; fc.getContext("2d").putImageData(id,0,0); frames.push(fc); }
    return true; }
  function set(v,m){ t=clamp(v,0,10); sl.value=t; $("dfTv").textContent=t; if(m) mode=m;
    const pic=Math.round(Math.sqrt(ab(t))*100);
    $("dfMsg").innerHTML=(t===0?"Step 0: the real photo.":t===10?"Step 10: pure static. Nothing of the llama is left.":`Step ${t}: about <b>${pic}%</b> picture, the rest noise.`)+
      (mode==="r"?'<br><span class="cG">Reverse:</span> a trained model removes noise like this. Here we just replay the frames.':mode==="f"?'<br><span class="cR">Forward:</span> adding noise.':""); }
  sl.oninput=()=>{ const v=+sl.value; set(v,v>t?"f":"r"); target=t; };
  $("dfFwd").onclick=()=>{ mode="f"; target=10; }; $("dfRev").onclick=()=>{ mode="r"; target=0; };
  A.diffusion={ enter(dir){ sg=dir<0?2:0; mode=""; set(0); target=0; },
    step(){ if(sg===0){ sg=1; mode="f"; target=10; return true; } if(sg===1){ sg=2; set(10,"r"); target=0; return true; } return false; },
    back(){ if(sg>0){ sg=0; mode=""; set(0); target=0; return true; } return false; },
    tick(dt){ if(t!==target){ acc+=dt; if(acc>260){ acc=0; set(t+(target>t?1:-1)); } } else acc=0;
      const x=ctxOf(cv), W=cv.offsetWidth, H=cv.offsetHeight; x.clearRect(0,0,W,H);
      if(!prep()){ label(x,"loading…",W/2,H/2,MUTE,18,"center"); return; }
      const fw=626, fh=417, s=Math.min((W-60)/fw,420/fh), dw=fw*s, dh=fh*s, dx=(W-dw)/2, dy=30;
      x.drawImage(frames[t],dx,dy,dw,dh); x.strokeStyle=LINE; x.strokeRect(dx,dy,dw,dh);
      const tw=104, th=tw*fh/fw, gap=(W-60-6*tw)/5, ty=dy+dh+70;
      arrow(x,40,ty-22,W-40,ty-22,RED,2.5,9); label(x,"forward: add noise",40,ty-32,RED,15);
      for(let i=0;i<6;i++){ const st=i*2, X=30+i*(tw+gap); x.drawImage(frames[st],X,ty,tw,th);
        x.strokeStyle=Math.abs(t-st)<=1?Y:LINE; x.lineWidth=Math.abs(t-st)<=1?3:1; x.strokeRect(X,ty,tw,th); label(x,"step "+st,X+tw/2,ty+th+18,Math.abs(t-st)<=1?Y:MUTE,13,"center"); }
      arrow(x,W-40,ty+th+40,40,ty+th+40,GREEN,2.5,9); label(x,"reverse: the model learns to remove noise",W-40,ty+th+62,GREEN,15,"right"); } };
})();

/* ---------- prompt → picture: step through denoising frames ---------- */
(() => {
  const P={llama:"Create an image of a llama in a field.",cow:"Create an image of a brown cow in a field.",student:"Create an image of a student."}, keys=Object.keys(P);
  const imgs=[...$("pmImg").querySelectorAll("img")];
  let key="llama", fi=-1, play=false, acc=0, typed=0;
  const fr=()=>imgs.filter(i=>i.dataset.k===key);
  function draw(){ const f=fr(); imgs.forEach(i=>i.classList.remove("on")); if(fi>=0) f[fi].classList.add("on");
    $("pmWait").style.opacity=fi<0?1:0;
    $("pmStep").textContent=fi<0?"":fi===0?"start: random static":fi<f.length-1?`denoising step ${fi} of ${f.length-1}`:"done ✓";
    $("pmGo").textContent=play?"Generating…":fi>=f.length-1?"Again ▶":"Generate ▶"; }
  const setTab=tabs($("pmTabs"),k=>pick(k));
  function pick(k){ key=k; setTab(k); fi=-1; play=false; typed=0; draw(); }
  const go=()=>{ fi=0; play=true; acc=0; draw(); };
  $("pmGo").onclick=go;
  A.prompt={ enter(dir){ pick(dir<0?"student":"llama"); if(dir<0){ typed=99; fi=fr().length-1; draw(); } },
    step(){ const n=fr().length; if(fi<0){ typed=99; go(); return true; } if(fi<n-1){ fi=n-1; play=false; draw(); return true; }
      const i=keys.indexOf(key); if(i<keys.length-1){ pick(keys[i+1]); return true; } return false; },
    back(){ if(fi>=0){ fi=-1; play=false; draw(); return true; } const i=keys.indexOf(key); if(i>0){ pick(keys[i-1]); typed=99; fi=fr().length-1; draw(); return true; } return false; },
    tick(dt){ const txt=P[key]; if(typed<txt.length){ typed=Math.min(txt.length,typed+dt/28); } $("pmText").textContent=txt.slice(0,Math.floor(typed));
      if(play){ acc+=dt; if(acc>900){ acc=0; if(fi<fr().length-1){ fi++; } if(fi>=fr().length-1) play=false; draw(); } } } };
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
