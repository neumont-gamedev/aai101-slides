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

/* ---------- grid world with a real Q-learner (title, recap, grid demo) ---------- */
const DIRS=[[0,-1],[1,0],[0,1],[-1,0]]; // up right down left
function GridWorld(o){
  const g={C:o.C,R:o.R,walls:new Set(),pits:new Set(),start:o.start,goal:o.goal,alpha:o.alpha||.5,gamma:.95,eps:o.eps??.2,maxSteps:o.max||60,seed:o.seed||3,
    rGoal:o.rGoal??20,rPit:-10,rStep:-1};
  const key=(c,r)=>r*g.C+c; g.key=key;
  (o.walls||[]).forEach(([c,r])=>g.walls.add(key(c,r))); (o.pits||[]).forEach(([c,r])=>g.pits.add(key(c,r)));
  g.reset=()=>{ g.r=srand(g.seed); g.Q=Array.from({length:g.C*g.R},()=>[0,0,0,0]); g.seen=new Uint8Array(g.C*g.R); g.ep=0; g.hist=[]; g.newEp(); };
  g.newEp=()=>{ g.pos=[...g.start]; g.steps=0; g.ret=0; g.done=false; g.trail=[[...g.pos]]; g.last=null; };
  g.blocked=(c,r)=>c<0||r<0||c>=g.C||r>=g.R||g.walls.has(key(c,r));
  g.best=s=>{ const q=g.Q[s], m=Math.max(...q), ids=[0,1,2,3].filter(a=>q[a]===m); return ids[(g.r()*ids.length)|0]; };
  g.act=greedy=>{
    const s=key(...g.pos), a=(!greedy&&g.r()<g.eps)?(g.r()*4)|0:g.best(s);
    let [nc,nr]=[g.pos[0]+DIRS[a][0],g.pos[1]+DIRS[a][1]]; if(g.blocked(nc,nr)){ nc=g.pos[0]; nr=g.pos[1]; }
    const s2=key(nc,nr); let rew=g.rStep, term=false;
    if(s2===key(...g.goal)){ rew=g.rGoal; term=true; } else if(g.pits.has(s2)){ rew=g.rPit; term=true; }
    g.steps++;
    const target=term?rew:rew+g.gamma*Math.max(...g.Q[s2]);
    g.Q[s][a]+=g.alpha*(target-g.Q[s][a]); g.seen[s]=1;
    g.pos=[nc,nr]; g.ret+=rew; g.trail.push([nc,nr]); g.last=rew;
    if(term||g.steps>=g.maxSteps){ g.done=true; g.ep++; g.hist.push({ret:g.ret,len:g.steps,out:rew===g.rGoal?"goal":rew===g.rPit?"pit":"time"}); }
  };
  g.runEp=greedy=>{ g.newEp(); while(!g.done) g.act(greedy); return g.hist[g.hist.length-1]; };
  g.reset(); return g;
}
function flag(x,cx,cy,s,col=GREEN){ x.strokeStyle=INK; x.lineWidth=Math.max(2,s*.06); x.beginPath(); x.moveTo(cx-s*.2,cy+s*.32); x.lineTo(cx-s*.2,cy-s*.32); x.stroke();
  x.fillStyle=col; x.beginPath(); x.moveTo(cx-s*.2,cy-s*.32); x.lineTo(cx+s*.3,cy-s*.18); x.lineTo(cx-s*.2,cy-s*.04); x.closePath(); x.fill(); }
// draw a grid world: cells, value tint, policy arrows, trail, agent
function drawGW(x,g,X0,Y0,cs,o={}){
  const a=o.alpha??1, vmax=Math.max(1,...g.Q.map(q=>Math.abs(Math.max(...q))));
  for(let r=0;r<g.R;r++) for(let c=0;c<g.C;c++){ const k=g.key(c,r), px=X0+c*cs, py=Y0+r*cs;
    rrect(x,px+2,py+2,cs-4,cs-4,Math.min(10,cs*.12));
    if(g.walls.has(k)){ x.fillStyle=`rgba(80,80,92,${.9*a})`; x.fill(); continue; }
    x.fillStyle=`rgba(28,28,32,${a})`; x.fill();
    if(g.pits.has(k)){ x.fillStyle=hexA(RED,.28*a); x.fill(); x.strokeStyle=hexA(RED,.7*a); x.lineWidth=2; x.stroke(); if(o.labels!==false) label(x,"−10",px+cs/2,py+cs/2+6,hexA(RED,a),Math.min(18,cs*.26),"center"); continue; }
    if(c===g.goal[0]&&r===g.goal[1]){ x.fillStyle=hexA(GREEN,.22*a); x.fill(); x.strokeStyle=hexA(GREEN,.8*a); x.lineWidth=2; x.stroke(); flag(x,px+cs/2,py+cs/2,cs*.8); continue; }
    if(o.values!==false&&g.seen[k]){ const v=Math.max(...g.Q[k]); x.fillStyle=v>=0?hexA(GREEN,Math.min(.35,v/vmax*.4)*a):hexA(RED,Math.min(.3,-v/vmax*.35)*a); x.fill(); }
    if(o.pol&&g.seen[k]){ const q=g.Q[k], m=Math.max(...q), b=q.indexOf(m), [dc,dr]=DIRS[b], L=cs*.26, cx=px+cs/2, cy=py+cs/2;
      arrow(x,cx-dc*L,cy-dr*L,cx+dc*L,cy+dr*L,hexA(Y,.75*a),2,Math.max(6,cs*.12)); }
  }
  if(o.start!==false){ const [sc,sr]=g.start; x.strokeStyle=hexA(BLUE,.6*a); x.lineWidth=2; x.setLineDash([5,4]); rrect(x,X0+sc*cs+6,Y0+sr*cs+6,cs-12,cs-12,8); x.stroke(); x.setLineDash([]); }
  if(g.trail.length>1){ x.strokeStyle=hexA(BLUE,.55*a); x.lineWidth=Math.max(2,cs*.06); x.beginPath(); g.trail.forEach(([c,r],i)=>{ const px=X0+c*cs+cs/2, py=Y0+r*cs+cs/2; i?x.lineTo(px,py):x.moveTo(px,py); }); x.stroke(); }
  const ap=o.agentAt||[X0+g.pos[0]*cs+cs/2,Y0+g.pos[1]*cs+cs/2];
  x.globalAlpha=a; dot(x,ap[0],ap[1],cs*.3,hexA(Y,.18)); dot(x,ap[0],ap[1],cs*.2,Y); x.globalAlpha=1;
}
// little line chart, TensorBoard style
function miniChart(x,X,Y_,W,H,vals,col,title,o={}){
  rrect(x,X,Y_,W,H,12); x.fillStyle="#141418"; x.fill(); x.strokeStyle=LINE; x.lineWidth=1; x.stroke();
  label(x,title,X+14,Y_+24,INK,15);
  const L=X+50, R=X+W-16, T=Y_+40, B=Y_+H-30;
  axes(x,L,T,R,B);
  if(!vals.length){ label(x,"no episodes yet",(L+R)/2,(T+B)/2,MUTE,14,"center"); return; }
  let lo=o.lo??Math.min(...vals), hi=o.hi??Math.max(...vals); if(hi-lo<1){ hi+=.5; lo-=.5; }
  label(x,fmt(hi,0),L-8,T+5,MUTE,12,"right"); label(x,fmt(lo,0),L-8,B+4,MUTE,12,"right");
  label(x,"episode "+vals.length,R,B+20,MUTE,12,"right"); label(x,"1",L,B+20,MUTE,12,"left");
  const px=i=>vals.length<2?(L+R)/2:L+(R-L)*i/(vals.length-1), py=v=>B-(v-lo)/(hi-lo)*(B-T);
  x.strokeStyle=hexA(col,.25); x.lineWidth=1.5; x.beginPath(); vals.forEach((v,i)=>i?x.lineTo(px(i),py(v)):x.moveTo(px(i),py(v))); x.stroke();
  let sm=vals[0]; x.strokeStyle=col; x.lineWidth=3; x.beginPath(); vals.forEach((v,i)=>{ sm=i?sm*.85+v*.15:v; i?x.lineTo(px(i),py(sm)):x.moveTo(px(i),py(sm)); }); x.stroke();
  dot(x,px(vals.length-1),py(sm),4.5,col);
}

/* ---------- title + recap: a big grid world, quietly learning in the background ---------- */
function rlBg(id,seed){
  const cv=$(id); let g, acc=0;
  const make=()=>GridWorld({C:16,R:9,start:[1,7],goal:[14,1],seed,eps:.15,max:80,
    walls:[[4,2],[4,3],[4,4],[4,5],[4,6],[8,0],[8,1],[8,2],[8,3],[8,5],[8,6],[8,7],[11,3],[11,4],[11,5],[11,6],[11,7],[11,8]],
    pits:[[6,4],[10,1],[13,5],[2,3]]});
  return { enter(){ g=make(); for(let i=0;i<4;i++) g.runEp(); g.newEp(); acc=0; },
    tick(dt){ acc+=dt; while(acc>70){ acc-=70; if(g.done){ g.newEp(); } else g.act(false); }
      const x=ctxOf(cv); x.fillStyle="#121214"; x.fillRect(0,0,1600,900); drawGW(x,g,0,0,100,{alpha:.55,pol:true,labels:false,start:false}); } };
}
A.title=rlBg("bgRL",11); A.recap=rlBg("bgRecap",5);
$("rcChips").innerHTML=["reinforcement learning","agent","environment","state · observation","action","reward ±","episode","exploration · exploitation","ε (epsilon)","policy","PPO","Unity ML-Agents","deep RL · DQN","imitation learning","demonstration","evolutionary AI","selection · crossover · mutation","fitness"]
  .map(t=>`<span class="tag t-y" style="font-size:20px;padding:8px 16px">${t}</span>`).join("");

/* ---------- three types (recap) ---------- */
(() => { let k=0; const set=()=>{ $("mlT").classList.toggle("focus",k===1); $("mlIdea").classList.toggle("on",k===1); };
  A.types={ enter(dir){ k=dir<0?1:0; set(); }, step(){ if(k<1){ k=1; set(); return true; } return false; }, back(){ if(k>0){ k=0; set(); return true; } return false; } };
})();

/* ---------- the RL loop ---------- */
(() => {
  const cv=$("lpCv"), items=[...$("lpList").children]; let k=0, t=0, pos=0, rew=null, ph=0;
  const N=6;
  function show(){ items.forEach((it,i)=>it.classList.toggle("on",i===k-1)); $("lpList").classList.toggle("dim",k>0); $("lpIdea").classList.toggle("on",k===4); $("lpT").textContent=`t = ${t}`; }
  function adv(){ if(k===4){ k=1; t++; rew=null; } else { k++; if(k===3){ pos=pos>=N-1?0:pos+1; } if(k===4) rew=pos===N-1?10:-1; } show(); }
  cv.closest(".slide").addEventListener("click",e=>{ if(e.target.closest("button,a")) return; adv(); });
  function draw(now){
    const x=ctxOf(cv), W=cv.offsetWidth, H=cv.offsetHeight; x.clearRect(0,0,W,H);
    const aw=260, ah=120, ax=W/2-aw/2, ay=60, ew=Math.min(500,W-250), eh=190, ex=W/2-ew/2, ey=H-250;
    const on=i=>k===0||k===i, A_=on(1)||on(2), E_=on(3);
    // agent box
    rrect(x,ax,ay,aw,ah,18); x.fillStyle="#1c1c20"; x.fill(); x.strokeStyle=A_?Y:LINE; x.lineWidth=3; x.stroke();
    label(x,"AGENT",ax+aw/2,ay+38,Y,22,"center"); label(x,k>=1?`sees: square ${pos+1}`:"the learner",ax+aw/2,ay+70,MUTE,16,"center");
    if(k===2) label(x,"picks: move right",ax+aw/2,ay+98,AMBER,16,"center");
    // environment box with a tiny line world
    rrect(x,ex,ey,ew,eh,18); x.fillStyle="#1c1c20"; x.fill(); x.strokeStyle=E_?BLUE:LINE; x.lineWidth=3; x.stroke();
    label(x,"ENVIRONMENT",ex+ew/2,ey+36,BLUE,22,"center");
    const cs=66, gx=ex+(ew-N*cs)/2, gy=ey+70;
    for(let i=0;i<N;i++){ rrect(x,gx+i*cs+3,gy,cs-6,cs-6,9); x.fillStyle=i===N-1?hexA(GREEN,.2):"#24242a"; x.fill(); if(i===N-1) flag(x,gx+i*cs+cs/2-3,gy+cs/2-3,cs*.8); }
    dot(x,gx+pos*cs+cs/2-3,gy+cs/2-3,18,Y);
    // arrows: action down the right; state and reward back up the left
    const R=W-95, Ls=150, Lr=70, top=ay+ah/2, bot=ey+eh/2, mid=(top+bot)/2;
    const path=(pts,col,act)=>{ x.globalAlpha=act?1:.25; x.strokeStyle=col; x.lineWidth=act?4:2.5; x.beginPath(); pts.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p)); x.stroke();
      const [p1,p2]=pts.slice(-2); arrow(x,p1[0],p1[1],p2[0],p2[1],col,act?4:2.5,14);
      if(act){ // pulse travelling along the path
        const segs=[]; let tot=0; for(let i=1;i<pts.length;i++){ const d=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]); segs.push(d); tot+=d; }
        let u=(now/1400%1)*tot; for(let i=0;i<segs.length;i++){ if(u<=segs[i]){ const f=u/segs[i]; dot(x,lerp(pts[i][0],pts[i+1][0],f),lerp(pts[i][1],pts[i+1][1],f),8,col); break; } u-=segs[i]; } }
      x.globalAlpha=1; };
    const txt=(act,t,px,py,col,s,al)=>{ x.globalAlpha=act?1:.3; label(x,t,px,py,col,s,al); x.globalAlpha=1; };
    path([[ax+aw,top],[R,top],[R,bot],[ex+ew+4,bot]],AMBER,on(2));
    txt(on(2),"action aₜ",R-14,mid-4,AMBER,22,"right"); if(k>=2) txt(on(2),"move right",R-14,mid+22,AMBER,16,"right");
    path([[ex,bot-30],[Ls,bot-30],[Ls,top+28],[ax-4,top+28]],PURPLE,on(1)||k===4);
    txt(on(1)||k===4,"state sₜ",Ls+14,mid+10,PURPLE,22,"left"); if(k>=1) txt(on(1)||k===4,`square ${pos+1}`,Ls+14,mid+36,PURPLE,16,"left");
    path([[ex,bot+30],[Lr,bot+30],[Lr,top-28],[ax-4,top-28]],GREEN,k===4||k===0);
    txt(k===4||k===0,"reward rₜ₊₁",(Lr+ax)/2,top-40,GREEN,20,"center");
    if(k===4&&rew!==null) label(x,rew>0?"+10 goal!":"−1 step",Ls+14,mid-26,rew>0?GREEN:RED,20,"left");
  }
  A.loop={ enter(dir){ k=dir<0?4:0; t=0; pos=0; rew=dir<0?-1:null; show(); }, step(){ if(k<4){ adv(); return true; } return false; }, back(){ if(k>0){ k--; show(); return true; } return false; }, tick(dt,now){ draw(now); } };
})();

/* ---------- observation: roll the ball to the donut ---------- */
(() => {
  const cv=$("obCv"), setB=tabs($("obBtns"),k=>{ mode=k; newEp(true); }); let mode="rand", P, V, T, tl, F=[0,0], fT=0, r=srand(4), cnt, flash=0, flashC=GREEN, flashT="";
  const TL=8, E=5;
  function newTarget(){ do{ T=[(r()*2-1)*4,(r()*2-1)*4]; }while(Math.hypot(T[0]-P[0],T[1]-P[1])<3); }
  function newEp(full){ P=[0,0]; V=[0,0]; tl=TL; if(full){ cnt={w:0,l:0,f:0}; r=srand(4); } newTarget(); upd(); }
  function upd(){ $("obA").textContent=`x ${P[0].toFixed(1)} · y ${(-P[1]).toFixed(1)}`; $("obT").textContent=`x ${T[0].toFixed(1)} · y ${(-T[1]).toFixed(1)}`;
    $("obV").textContent=`${V[0].toFixed(1)} · ${(-V[1]).toFixed(1)}`; $("obTime").style.width=(tl/TL*100)+"%"; $("obWin").textContent=cnt.w; $("obLose").textContent=cnt.l; $("obFall").textContent=cnt.f; }
  function sim(dt){ const s=dt/1000;
    if(mode==="rand"){ fT-=s; if(fT<=0){ fT=.35; const a=r()*Math.PI*2; F=[Math.cos(a)*9,Math.sin(a)*9]; } }
    else { const kx=T[0]-P[0], ky=T[1]-P[1]; F=[kx*5-V[0]*3.2,ky*5-V[1]*3.2]; const m=Math.hypot(...F); if(m>12){ F=[F[0]/m*12,F[1]/m*12]; } }
    V[0]+=F[0]*s; V[1]+=F[1]*s; V[0]*=1-.6*s; V[1]*=1-.6*s; P[0]+=V[0]*s; P[1]+=V[1]*s; tl-=s;
    if(Math.hypot(T[0]-P[0],T[1]-P[1])<.75){ cnt.w++; flash=1; flashC=GREEN; flashT="+1  reached the target"; tl=TL; newTarget(); }
    else if(Math.abs(P[0])>E||Math.abs(P[1])>E){ cnt.f++; flash=1; flashC=RED; flashT="fell off · episode over"; P=[0,0]; V=[0,0]; tl=TL; newTarget(); }
    else if(tl<=0){ cnt.l++; flash=1; flashC=MUTE; flashT="time expired · no reward"; P=[0,0]; V=[0,0]; tl=TL; newTarget(); }
    upd(); }
  function draw(dt){
    const x=ctxOf(cv), W=cv.offsetWidth, H=cv.offsetHeight; x.clearRect(0,0,W,H);
    const S=Math.min(W,H)-110, ox=(W-S)/2, oy=(H-S)/2+10, u=S/(2*E), m=([a,b])=>[ox+(a+E)*u,oy+(b+E)*u];
    rrect(x,ox,oy,S,S,14); x.fillStyle="#26262d"; x.fill(); x.strokeStyle="#3a3a44"; x.lineWidth=3; x.stroke();
    x.strokeStyle="rgba(255,255,255,.04)"; x.lineWidth=1; for(let i=1;i<10;i++){ x.beginPath(); x.moveTo(ox+i*S/10,oy); x.lineTo(ox+i*S/10,oy+S); x.moveTo(ox,oy+i*S/10); x.lineTo(ox+S,oy+i*S/10); x.stroke(); }
    const [tx,ty]=m(T), [px,py]=m(P);
    dashed(x,px,py,tx,ty,"rgba(255,255,255,.25)",1.5,[6,6]);
    // donut
    x.strokeStyle="#ff7eb6"; x.lineWidth=u*.32; x.beginPath(); x.arc(tx,ty,u*.38,0,7); x.stroke();
    x.strokeStyle="#e8b37a"; x.lineWidth=u*.08; x.beginPath(); x.arc(tx,ty,u*.56,0,7); x.stroke();
    const sp=["#ffc20e","#6ab8ff","#5fd68a","#fff"]; for(let i=0;i<10;i++){ const a=i*.63, rr=u*(.3+.16*(i%2)); x.fillStyle=sp[i%4]; x.fillRect(tx+Math.cos(a)*rr-2,ty+Math.sin(a)*rr-1,5,2.5); }
    // ball + shadow + velocity
    x.fillStyle="rgba(0,0,0,.35)"; x.beginPath(); x.ellipse(px+6,py+10,u*.42,u*.3,0,0,7); x.fill();
    const gr=x.createRadialGradient(px-u*.15,py-u*.15,2,px,py,u*.45); gr.addColorStop(0,"#bfe0ff"); gr.addColorStop(1,BLUE); dot(x,px,py,u*.42,gr);
    if(Math.hypot(...V)>.15) arrow(x,px,py,px+V[0]*u*.55,py+V[1]*u*.55,AMBER,3,11);
    label(x,"agent",px,py-u*.6,BLUE,14,"center"); label(x,"target",tx,ty-u*.78,"#ff7eb6",14,"center");
    if(flash>0){ flash=Math.max(0,flash-dt/1400); x.globalAlpha=Math.min(1,flash*2); label(x,flashT,W/2,oy-18,flashC,20,"center"); x.globalAlpha=1; }
    label(x,mode==="rand"?"untrained: random pushes":"trained: a learned policy steers to the target",W/2,oy+S+34,MUTE,15,"center");
  }
  A.observe={ enter(){ mode="rand"; setB("rand"); newEp(true); }, tick(dt){ sim(Math.min(dt,40)); draw(dt); } };
})();

/* ---------- grid world demo ---------- */
(() => {
  const cv=$("gwCv"); let g, anim=false, acc=0;
  const make=()=>GridWorld({C:10,R:6,start:[0,5],goal:[9,0],seed:8,eps:.2,max:60,
    walls:[[3,1],[3,2],[3,3],[3,4],[6,1],[6,2],[6,3],[6,5]], pits:[[4,5],[5,4],[8,1],[1,3],[7,4]]});
  const msg=h=>$("gwMsg").innerHTML=h;
  const say=e=>{ const out=e.out==="goal"?`<b class="cG">reached the goal</b>`:e.out==="pit"?`<b class="cR">fell in a pit</b>`:`<b>ran out of time</b>`;
    msg(`Episode ${g.ep}: ${out} after ${e.len} steps. Total reward <b>${e.ret>0?"+":""}${e.ret}</b>.`); };
  function reset(){ g=make(); anim=false; msg("The agent knows nothing yet. Run an episode and watch it wander."); }
  $("gwOne").onclick=()=>{ g.newEp(); anim=true; acc=0; };
  $("gwMany").onclick=()=>{ anim=false; for(let i=0;i<50;i++) g.runEp(false); const h=g.hist.slice(-10), w=h.filter(e=>e.out==="goal").length;
    msg(`Trained ${g.ep} episodes. In the last 10 it reached the goal <b class="cG">${w}</b> times, averaging <b>${Math.round(h.reduce((s,e)=>s+e.len,0)/h.length)}</b> steps.`); g.newEp(); };
  $("gwReset").onclick=reset;
  function draw(){
    const x=ctxOf(cv), W=cv.offsetWidth, H=cv.offsetHeight; x.clearRect(0,0,W,H);
    const cs=Math.min((W-40)/g.C,(H-250)/g.R), X0=(W-cs*g.C)/2, Y0=18;
    drawGW(x,g,X0,Y0,cs,{pol:$("gwPol").checked});
    label(x,"start",X0+g.start[0]*cs+cs/2,Y0+g.start[1]*cs+cs-8,BLUE,12,"center");
    const cy=Y0+cs*g.R+18, cw=(W-60)/2;
    miniChart(x,20,cy,cw,H-cy-14,g.hist.map(e=>e.ret),GREEN,"cumulative reward per episode");
    miniChart(x,40+cw,cy,cw,H-cy-14,g.hist.map(e=>e.len),AMBER,"episode length (steps)",{lo:0});
  }
  A.grid={ enter(){ reset(); }, tick(dt){ if(anim){ acc+=dt; while(acc>110&&anim){ acc-=110; g.act(false); if(g.done){ anim=false; say(g.hist[g.hist.length-1]); } } } draw(); } };
})();

/* ---------- explore vs exploit illustration ---------- */
$("exSvg").innerHTML=`
<defs><radialGradient id="exFog"><stop offset="0" stop-color="#6ab8ff" stop-opacity=".22"/><stop offset="1" stop-color="#6ab8ff" stop-opacity="0"/></radialGradient>
<linearGradient id="exFade" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#3a3a44"/><stop offset="1" stop-color="#3a3a44" stop-opacity=".1"/></linearGradient></defs>
<rect width="700" height="640" fill="#0d0d0f"/>
<path d="M350 660 C350 580 350 520 350 455" stroke="#3a3a44" stroke-width="56" fill="none" stroke-linecap="round"/>
<path d="M350 455 C300 380 190 340 165 225" stroke="#3a3a44" stroke-width="42" fill="none" stroke-linecap="round"/>
<path d="M350 455 C400 380 510 340 540 215" stroke="url(#exFade)" stroke-width="42" fill="none" stroke-linecap="round"/>
<circle cx="545" cy="175" r="190" fill="url(#exFog)"/>
<g font-family="Space Grotesk" font-weight="700" fill="#6ab8ff">
  <text x="520" y="150" font-size="64" opacity=".9">?</text><text x="600" y="235" font-size="40" opacity=".55">?</text><text x="455" y="215" font-size="34" opacity=".45">?</text><text x="585" y="105" font-size="30" opacity=".4">?</text></g>
<g transform="translate(100,95)">
  <polygon points="0,62 65,10 130,62" fill="#ff8a1f"/><rect x="12" y="60" width="106" height="78" rx="6" fill="#24242a" stroke="#ffc20e" stroke-width="3"/>
  <rect x="50" y="92" width="30" height="46" fill="#ffc20e" opacity=".8"/><rect x="22" y="76" width="22" height="20" fill="#6ab8ff" opacity=".6"/><rect x="88" y="76" width="22" height="20" fill="#6ab8ff" opacity=".6"/>
  <text x="65" y="-8" text-anchor="middle" font-family="JetBrains Mono" font-size="17" fill="#ffc20e">★★★★☆ your usual</text></g>
<g font-family="JetBrains Mono" font-weight="600">
  <text x="70" y="330" font-size="26" fill="#ffc20e">EXPLOIT</text><text x="70" y="356" font-size="15" fill="#9b988f">go where you know</text>
  <text x="505" y="330" font-size="26" fill="#6ab8ff">EXPLORE</text><text x="505" y="356" font-size="15" fill="#9b988f">try the unknown</text></g>
<g transform="translate(40,40)"><circle r="26" fill="none" stroke="#9b988f" stroke-width="2"/><polygon points="0,-20 6,0 0,20 -6,0" fill="#9b988f"/><polygon points="0,-20 6,0 -6,0" fill="#ff5a4e"/><text y="-32" text-anchor="middle" font-family="JetBrains Mono" font-size="13" fill="#9b988f">N</text></g>
<g transform="translate(350,470)">
  <ellipse cx="0" cy="118" rx="58" ry="12" fill="#000" opacity=".4"/>
  <rect x="-40" y="-8" width="34" height="64" rx="10" fill="#6b4f2a"/>
  <path d="M-14 70 L-20 116 M14 70 L20 116" stroke="#3b3b45" stroke-width="16" stroke-linecap="round"/>
  <path d="M-30 116 h22 M8 116 h24" stroke="#2a1d10" stroke-width="10" stroke-linecap="round"/>
  <rect x="-26" y="-16" width="52" height="92" rx="20" fill="#ff8a1f"/>
  <path d="M-26 10 L-48 44 M26 10 L50 30" stroke="#ff8a1f" stroke-width="14" stroke-linecap="round"/>
  <g transform="translate(30,14) rotate(-12)"><rect x="0" y="0" width="64" height="46" rx="3" fill="#efe3c2"/><path d="M8 34 C20 20 30 30 40 14 S56 10 58 8" stroke="#ff5a4e" stroke-width="2.5" fill="none" stroke-dasharray="4 4"/><text x="54" y="16" font-family="JetBrains Mono" font-weight="700" font-size="14" fill="#ff5a4e">x</text></g>
  <circle cx="0" cy="-44" r="26" fill="#e7b98f"/>
  <circle cx="-9" cy="-46" r="3" fill="#1a1a1a"/><circle cx="9" cy="-46" r="3" fill="#1a1a1a"/><path d="M-8 -34 Q0 -28 8 -34" stroke="#1a1a1a" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <ellipse cx="0" cy="-62" rx="46" ry="9" fill="#8a6a3a"/><path d="M-26 -62 Q-24 -94 0 -94 Q24 -94 26 -62 Z" fill="#a8844c"/><rect x="-26" y="-70" width="52" height="7" fill="#5a4320"/>
</g>`;

/* ---------- four slot machines (multi-armed bandit) ---------- */
(() => {
  const P=[.4,.25,.65,.5], names=["A","B","C","D"], row=$("bdRow"); let left, coins, st, r=Math.random;
  row.innerHTML=names.map((n,i)=>`<div class="bdM" data-i="${i}"><div class="nm">${n}</div><div class="win">?</div><div class="st"></div><div class="tr">pays ${Math.round(P[i]*100)}%</div><button class="btn">Pull</button></div>`).join("");
  const M=[...row.children];
  function upd(){ $("bdLeft").textContent=left; $("bdCoins").textContent=coins;
    M.forEach((m,i)=>{ const s=st[i]; m.querySelector(".st").innerHTML=`pulls <b>${s.n}</b> · coins <b>${s.w}</b><br>${s.n?"avg "+Math.round(s.w/s.n*100)+"%":"&nbsp;"}`; m.querySelector(".btn").disabled=left<=0; }); }
  function reset(){ left=20; coins=0; st=P.map(()=>({n:0,w:0})); M.forEach(m=>{ m.classList.remove("rv","best"); const w=m.querySelector(".win"); w.textContent="?"; w.className="win"; }); $("bdMsg").innerHTML="Explore a bit to find the good machine, then exploit it."; upd(); }
  function reveal(){ M.forEach((m,i)=>{ m.classList.add("rv"); m.classList.toggle("best",i===2); }); }
  M.forEach((m,i)=>m.querySelector(".btn").onclick=()=>{ if(left<=0) return; const win=r()<P[i]; left--; st[i].n++; if(win){ st[i].w++; coins++; }
    const w=m.querySelector(".win"); w.textContent=win?"+1":"0"; w.className="win "+(win?"y":"n"); upd();
    if(!left){ reveal(); $("bdMsg").innerHTML=`You got <b>${coins}</b> coins. Always pulling <b>C</b> would average about <b>13</b>. How did you balance exploring and exploiting?`; } });
  $("bdReveal").onclick=reveal; $("bdReset").onclick=reset;
  const E=[[0,"ε = 0 · never explores"],[.1,"ε = 0.1"],[.3,"ε = 0.3"],[1,"ε = 1 · always explores"]];
  $("bdBars").innerHTML=E.map(([e,t])=>`<div class="bar2"><span>${t}</span><div class="trk"><div style="width:0;background:${e===.1?"var(--green)":"var(--y)"}"></div></div><b>–</b></div>`).join("")+`<div class="hint">best possible ≈ 650 coins (always pulling C) · averaged over 30 games</div>`;
  $("bdRun").onclick=()=>{ const rr=srand(9);
    E.forEach(([e],j)=>{ let tot=0; for(let g=0;g<30;g++){ const n=[0,0,0,0], w=[0,0,0,0];
        for(let t=0;t<1000;t++){ let a; if(rr()<e) a=(rr()*4)|0; else { const v=n.map((c,i)=>c?w[i]/c:0), m=Math.max(...v), ids=[0,1,2,3].filter(i=>v[i]===m); a=ids[(rr()*ids.length)|0]; }
          n[a]++; if(rr()<P[a]){ w[a]++; tot++; } } }
      const avg=Math.round(tot/30), b=$("bdBars").children[j]; b.querySelector(".trk div").style.width=(avg/650*100)+"%"; b.querySelector("b").textContent=avg; }); };
  A.bandit={ enter(){ reset(); [...$("bdBars").querySelectorAll(".trk div")].forEach(d=>d.style.width=0); $("bdBars").querySelectorAll(".bar2 b").forEach(b=>b.textContent="–"); } };
})();

/* ---------- videos: play on enter ---------- */
A.ppo={ enter(){ const v=document.querySelector('[data-id="ppo"] video'); try{ v.currentTime=0; v.play().catch(()=>{}); }catch(e){} } };
A.atari={ enter(){ const v=document.querySelector('[data-id="atari"] video'); try{ v.play().catch(()=>{}); }catch(e){} } };

/* ---------- imitation: be the expert ---------- */
(() => {
  const cv=$("imCv"), C=12, R=7, start=[0,3], goal=[11,3]; let pol, demos, path, drawing, agent, agentT, acc, unknown, oldPaths;
  const walls=new Set([[3,0],[3,1],[3,2],[3,3],[3,4],[6,2],[6,3],[6,4],[6,5],[6,6],[9,0],[9,1],[9,2],[9,3],[9,4]].map(([c,r])=>r*C+c));
  const key=(c,r)=>r*C+c, free=(c,r)=>c>=0&&r>=0&&c<C&&r<R&&!walls.has(key(c,r));
  let geo={cs:50,X0:0,Y0:0};
  const msg=h=>$("imMsg").innerHTML=h;
  function reset(){ pol=new Map(); demos=0; path=null; drawing=false; agent=null; oldPaths=[]; $("imCap").textContent="demonstrations: 0"; msg("Drag from the <b class=\"cBl\">car</b> to the <b class=\"cG\">flag</b>, around the walls."); }
  const cellAt=e=>{ const [px,py]=localXY(e,cv); return [Math.floor((px-geo.X0)/geo.cs),Math.floor((py-geo.Y0)/geo.cs)]; };
  cv.addEventListener("pointerdown",e=>{ const [c,r]=cellAt(e); if(!free(c,r)||(c===goal[0]&&r===goal[1])) return; agent=null; drawing=true; path=[[c,r]]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove",e=>{ if(!drawing) return; let [c,r]=cellAt(e); let g=0;
    while(g++<30){ const [lc,lr]=path[path.length-1]; if(lc===c&&lr===r) break;
      const p2=path[path.length-2], hx=[lc+Math.sign(c-lc),lr], vy=[lc,lr+Math.sign(r-lr)];
      const tries=(Math.abs(c-lc)>=Math.abs(r-lr)?[hx,vy]:[vy,hx]).filter(([a,b])=>(a!==lc||b!==lr)&&free(a,b));
      if(!tries.length) break; const [nc,nr]=tries[0];
      if(p2&&p2[0]===nc&&p2[1]===nr) path.pop(); else if(!path.some(([a,b])=>a===nc&&b===nr)) path.push([nc,nr]); else break;
      if(nc===goal[0]&&nr===goal[1]) break; } });
  const end=()=>{ if(!drawing) return; drawing=false; const [lc,lr]=path[path.length-1];
    if(lc===goal[0]&&lr===goal[1]&&path.length>1){ for(let i=0;i<path.length-1;i++){ const [a,b]=path[i], [c,d]=path[i+1]; pol.set(key(a,b),DIRS.findIndex(([x,y])=>x===c-a&&y===d-b)); }
      demos++; oldPaths.push(path); $("imCap").textContent=`demonstrations: ${demos} · squares learned: ${pol.size}`; msg(`Recorded! The agent now knows <b>${pol.size}</b> squares. Try <b>same start</b>, then <b>new start</b>.`); }
    else msg("The path has to end on the <b class=\"cG\">flag</b>. Try again."); path=null; };
  cv.addEventListener("pointerup",end); cv.addEventListener("pointercancel",end);
  function run(s){ if(!demos){ msg("Show it first: drag a path to the flag."); return; } agent={p:[...s],trail:[[...s]],steps:0,done:false,lost:0}; acc=0; unknown=null;
    msg(s===start?"Starting where you started…":"Starting somewhere it has never been…"); }
  $("imSame").onclick=()=>run(start);
  $("imNew").onclick=()=>{ const cand=[]; for(let r=0;r<R;r++) for(let c=0;c<C;c++) if(free(c,r)&&!pol.has(key(c,r))&&!(c===goal[0]&&r===goal[1])&&c>0) cand.push([c,r]);
    run(cand.length?cand[(Math.random()*cand.length)|0]:start); };
  $("imClear").onclick=reset;
  function stepAgent(){ const [c,r]=agent.p; let d=pol.get(key(c,r)), guess=false;
    if(d===undefined){ guess=true; agent.lost++; const ok=[0,1,2,3].filter(i=>free(c+DIRS[i][0],r+DIRS[i][1])); d=ok[(Math.random()*ok.length)|0]; }
    agent.p=[c+DIRS[d][0],r+DIRS[d][1]]; agent.trail.push([...agent.p]); agent.steps++; unknown=guess?[c,r]:null;
    if(agent.p[0]===goal[0]&&agent.p[1]===goal[1]){ agent.done=true; msg(agent.lost?`Made it, but it <b class="cR">guessed ${agent.lost}</b> times on squares it never saw.`:`<b class="cG">Reached the flag</b> by copying you exactly, ${agent.steps} steps, no guessing.`); }
    else if(agent.steps>=45){ agent.done=true; msg(`<b class="cR">Lost.</b> It only knows squares you showed it, and guessed ${agent.lost} times. Add a demonstration from here!`); } }
  function draw(){
    const x=ctxOf(cv), W=cv.offsetWidth, H=cv.offsetHeight; x.clearRect(0,0,W,H);
    const cs=Math.min((W-40)/C,(H-70)/R), X0=(W-cs*C)/2, Y0=(H-cs*R)/2-10; geo={cs,X0,Y0};
    for(let r=0;r<R;r++) for(let c=0;c<C;c++){ const px=X0+c*cs, py=Y0+r*cs, k=key(c,r); rrect(x,px+2,py+2,cs-4,cs-4,9);
      x.fillStyle=walls.has(k)?"#50505c":pol.has(k)?hexA(BLUE,.12):"#1c1c20"; x.fill();
      if(pol.has(k)&&!walls.has(k)){ const [dc,dr]=DIRS[pol.get(k)], L=cs*.22; arrow(x,px+cs/2-dc*L,py+cs/2-dr*L,px+cs/2+dc*L,py+cs/2+dr*L,hexA(BLUE,.55),2,8); } }
    const gp=[X0+goal[0]*cs,Y0+goal[1]*cs]; rrect(x,gp[0]+2,gp[1]+2,cs-4,cs-4,9); x.fillStyle=hexA(GREEN,.22); x.fill(); flag(x,gp[0]+cs/2,gp[1]+cs/2,cs*.8);
    const line=(pts,col,w)=>{ x.strokeStyle=col; x.lineWidth=w; x.lineJoin="round"; x.beginPath(); pts.forEach(([c,r],i)=>{ const px=X0+c*cs+cs/2, py=Y0+r*cs+cs/2; i?x.lineTo(px,py):x.moveTo(px,py); }); x.stroke(); };
    if(path) line(path,BLUE,6);
    // the car at the start
    const sp=[X0+start[0]*cs+cs/2,Y0+start[1]*cs+cs/2]; rrect(x,sp[0]-cs*.3,sp[1]-cs*.18,cs*.6,cs*.36,6); x.fillStyle=BLUE; x.fill(); dot(x,sp[0]-cs*.16,sp[1]+cs*.2,cs*.08,"#111"); dot(x,sp[0]+cs*.16,sp[1]+cs*.2,cs*.08,"#111");
    if(agent){ line(agent.trail,hexA(Y,.6),4); const [c,r]=agent.p; dot(x,X0+c*cs+cs/2,Y0+r*cs+cs/2,cs*.24,Y);
      if(unknown){ label(x,"?",X0+unknown[0]*cs+cs/2,Y0+unknown[1]*cs+cs/2+9,RED,26,"center","Space Grotesk"); } }
    label(x,"blue squares = what it learned from you · grey = walls",W/2,H-14,MUTE,14,"center");
  }
  A.imitate={ enter(){ reset(); }, tick(dt){ if(agent&&!agent.done){ acc+=dt; while(acc>200&&!agent.done){ acc-=200; stepAgent(); } } draw(); } };
})();

/* ---------- evolution, one step at a time: selection, crossover, mutation ---------- */
(() => {
  const cv=$("evpCv"), cards=[...$("evpCards").children];
  const HAIR=["#2a1d10","#c9a04e","#8a3b1e","#d8d8d8"], SHIRT=[BLUE,GREEN,AMBER,"#ff7eb6",PURPLE,RED], PANTS=["#3b3b45","#2f4f7f","#6b4f2a","#556b2f"], HT=[.82,.92,1,1.1];
  const PAL=[HAIR,SHIRT,PANTS,HT];
  const r0=srand(31), rg=()=>PAL.map(p=>(r0()*p.length)|0);
  const N=8, fits=[.35,.8,.2,.55,.95,.45,.15,.65];
  const pop=fits.map(f=>({g:rg(),fit:f,x:0,y:0,a:1}));
  pop[1].g=[0,0,1,2]; pop[4].g=[1,3,0,3]; // the two parents, so the child's mix is easy to read
  const PA=pop[4], PB=pop[1], kid={g:[PA.g[0],PA.g[1],PB.g[2],PB.g[3]],x:0,y:0,a:0}, MUT=5;
  const r1=srand(5), next=Array.from({length:N},(_,i)=>{ if(i===3) return kid; const cut=1+((r1()*3)|0), g=[0,1,2,3].map(j=>j<cut?PA.g[j]:PB.g[j]); if(r1()<.4){ const j=(r1()*4)|0; g[j]=(r1()*PAL[j].length)|0; } return {g,x:0,y:0,a:0}; });
  let k=0, W=0, H=0, first=true;
  const CAP=["a population of random candidates","fitness: better solutions climb higher","selection: the fittest become parents","crossover: the child gets genes from both","mutation: one gene changes at random","the new generation, then repeat"];
  function person(x,px,fy,o){ const g=o.g, s=HT[g[3]], h=150*s, a=o.a; if(a<=.01) return; x.globalAlpha=a; x.lineWidth=2; x.strokeStyle=INK; x.lineJoin="round";
    const hy=fy-h, hr=16*s; // legs, body, arms, head
    x.fillStyle=PANTS[g[2]]; [[-13,-2],[2,13]].forEach(([l,rr])=>{ x.beginPath(); x.rect(px+l,fy-h*.42,rr-l,h*.42); x.fill(); x.stroke(); });
    x.strokeStyle=SHIRT[g[1]]; x.lineWidth=7; x.lineCap="round"; x.beginPath(); x.moveTo(px-17,hy+hr*2+10); x.lineTo(px-26,fy-h*.42); x.moveTo(px+17,hy+hr*2+10); x.lineTo(px+26,fy-h*.42); x.stroke(); x.lineCap="butt";
    x.fillStyle=SHIRT[g[1]]; x.strokeStyle=INK; x.lineWidth=2; rrect(x,px-18,hy+hr*2+2,36,h*.58-hr*2-2+h*.0,8); x.fill(); x.stroke();
    dot(x,px,hy+hr,hr,"#e7b98f",INK);
    x.fillStyle=HAIR[g[0]]; x.beginPath(); x.arc(px,hy+hr,hr+1,Math.PI*1.05,Math.PI*1.95); x.closePath(); x.fill(); x.stroke();
    if(o.ring){ x.strokeStyle=o.ring; x.lineWidth=3; x.setLineDash([6,5]); x.beginPath(); x.ellipse(px,fy-h/2,40,h/2+16,0,0,7); x.stroke(); x.setLineDash([]); }
    genes(x,px,fy+18,g,o.hot); x.globalAlpha=1; }
  // the gene strip under each person: hair, shirt, pants, height
  function genes(x,px,y,g,hot){ const sz=15, x0=px-2*sz-3; g.forEach((v,j)=>{ const gx=x0+j*(sz+2);
      x.fillStyle=j===3?`rgba(243,241,234,${.25+v*.22})`:PAL[j][v]; x.fillRect(gx,y,sz,sz); x.strokeStyle=hot===j?AMBER:"rgba(255,255,255,.35)"; x.lineWidth=hot===j?3:1; x.strokeRect(gx,y,sz,sz); }); }
  const geneXY=(o,j)=>[o.x-2*15-3+j*17+7.5,o.y+18+7.5];
  function layout(){ const bot=H-80, sp=(W-120)/(N-1), top=250, P=[W/2-170,360], Q=[W/2+170,360];
    pop.forEach((o,i)=>{ o.tx=60+i*sp; o.ty=k>=1?bot-o.fit*(bot-top):bot; o.ta=k<2?1:(o===PA||o===PB)?(k>=5?0:1):k>=5?0:k>=3?.05:.14; o.ring=k>=2&&k<5&&(o===PA||o===PB)?GREEN:null;
      if(k>=3&&o===PA){ o.tx=P[0]; o.ty=P[1]; } if(k>=3&&o===PB){ o.tx=Q[0]; o.ty=Q[1]; } });
    kid.g[1]=k>=4?MUT:PA.g[1]; kid.hot=k===4?1:null;
    next.forEach((o,i)=>{ o.tx=60+i*sp; o.ty=bot; o.ta=k>=5?1:0; o.ring=null; o.hot=null; });
    if(k===3||k===4){ kid.tx=W/2; kid.ty=bot-40; kid.ta=1; kid.ring=k===4?AMBER:null; kid.hot=k===4?1:null; } else if(k<3){ kid.tx=W/2; kid.ty=bot-40; kid.ta=0; }
    if(k>=5) kid.hot=null;
    $("evpCap").textContent=CAP[k];
    cards.forEach((c,i)=>c.classList.toggle("on",k===i+2)); $("evpCards").classList.toggle("dim",k>=2&&k<=4); }
  function snap(){ [...pop,...next].forEach(o=>{ o.x=o.tx; o.y=o.ty; o.a=o.ta; }); }
  cv.closest(".slide").addEventListener("click",e=>{ if(e.target.closest("button,a")) return; k=k<5?k+1:0; layout(); });
  function draw(dt){ W=cv.offsetWidth; H=cv.offsetHeight; if(first&&W){ first=false; layout(); snap(); } const x=ctxOf(cv), f=1-Math.pow(.004,dt/1000); x.clearRect(0,0,W,H);
    [...pop,...next].forEach(o=>{ o.x+=(o.tx-o.x)*f; o.y+=(o.ty-o.y)*f; o.a+=(o.ta-o.a)*f; });
    if(k===1||k===2){ dashed(x,30,250,W-30,250,hexA(GREEN,.5),1.5,[6,6]); label(x,"most fit",44,240,GREEN,15,"left"); arrow(x,26,H-90,26,270,MUTE,2,10); x.save(); x.translate(18,H/2); x.rotate(-Math.PI/2); label(x,"fitness",0,0,MUTE,14,"center"); x.restore(); }
    x.strokeStyle=LINE; x.lineWidth=2; x.beginPath(); x.moveTo(20,H-80); x.lineTo(W-20,H-80); x.stroke();
    pop.forEach(o=>person(x,o.x,o.y,o)); next.forEach(o=>{ if(o!==kid) person(x,o.x,o.y,o); });
    if(k>=3){ person(x,kid.x,kid.y,kid);
      if(k<5){ [[PA,0],[PA,1],[PB,2],[PB,3]].forEach(([p,j])=>{ const [x1,y1]=geneXY(p,j), [x2,y2]=geneXY(kid,j); x.globalAlpha=.8; arrow(x,x1,y1+10,x2,y2-12,p===PA?Y:BLUE,1.6,7); x.globalAlpha=1; });
        label(x,"parent A",PA.x,PA.y+56,Y,14,"center"); label(x,"parent B",PB.x,PB.y+56,BLUE,14,"center");
        if(k===4) label(x,"mutation!",kid.x+46,kid.y-120,AMBER,18,"left"); else label(x,"child",kid.x+46,kid.y-120,INK,16,"left"); } }
    if(k>=5) label(x,"generation 2",22,34,INK,18,"left"); else label(x,"generation 1",22,34,MUTE,16,"left");
  }
  A.evo={ enter(dir){ k=dir<0?5:0; first=true; }, step(){ if(k<5){ k++; layout(); return true; } return false; }, back(){ if(k>0){ k--; layout(); return true; } return false; }, tick(dt){ draw(dt); } };
})();

/* ---------- evolution: rockets ---------- */
(() => {
  const cv=$("evCv"), W=900, H=700, N=60, L=250, wall={x:W/2-170,y:H/2-14,w:340,h:24}, tgt=[W/2,80], home=[W/2,H-50];
  let r, pop, t, gen, auto=false, hist, pause=0, phase=0, phT=0;
  const mut=()=>+$("evMut").value/100;
  $("evMut").oninput=()=>$("evMutV").textContent=$("evMut").value+"%";
  const rv=()=>{ const a=r()*Math.PI*2, m=.5*r(); return [Math.cos(a)*m,Math.sin(a)*m]; };
  const mk=genes=>({genes,p:[...home],v:[0,0],done:false,hit:false,crash:false,ht:L,md:1e9});
  function reset(){ r=srand(21); pop=Array.from({length:N},()=>mk(Array.from({length:L},rv))); t=0; gen=1; hist=[]; auto=false; pause=0; phase=0; $("evGo").textContent="Evolve ▶"; info(); }
  function info(){ $("evGen").textContent=`generation ${gen}`; [...$("evLoop").children].forEach((s,i)=>s.classList.toggle("on",i===phase));
    const h=hist[hist.length-1]; $("evMsg").innerHTML=h?`Generation ${gen-1}: <b class="cG">${h.hits}</b> of ${N} hit the target. Best fitness <b>${h.best.toFixed(2)}</b>.`:"Generation 1 is pure random genes. Press <b>Evolve</b>."; }
  function fit(o){ const d=o.md; let f=1/(1+d/40); if(o.hit) f=2+ (L-o.ht)/L; if(o.crash) f*=.3; return f; }
  function breed(){ const f=pop.map(o=>fit(o)**3), tot=f.reduce((a,b)=>a+b,0), best=Math.max(...f), hits=pop.filter(o=>o.hit).length;
    hist.push({best,avg:tot/N,hits});
    const pickP=()=>{ let u=r()*tot; for(let i=0;i<N;i++){ u-=f[i]; if(u<=0) return pop[i]; } return pop[N-1]; };
    const m=mut(), nx=[];
    const el=pop[f.indexOf(best)]; nx.push(mk(el.genes.map(g=>[...g]))); // keep the champion
    while(nx.length<N){ const a=pickP(), b=pickP(), cut=(r()*L)|0; nx.push(mk(a.genes.map((g,i)=>r()<m?rv():[...(i<cut?g:b.genes[i])]))); }
    pop=nx; t=0; gen++; }
  function simStep(){ for(const o of pop){ if(o.done) continue; const g=o.genes[t]; o.v[0]+=g[0]; o.v[1]+=g[1]; const s=Math.hypot(...o.v); if(s>7){ o.v[0]*=7/s; o.v[1]*=7/s; }
      o.p[0]+=o.v[0]; o.p[1]+=o.v[1]; o.md=Math.min(o.md,Math.hypot(o.p[0]-tgt[0],o.p[1]-tgt[1]));
      if(Math.hypot(o.p[0]-tgt[0],o.p[1]-tgt[1])<22){ o.done=o.hit=true; o.ht=t; }
      else if(o.p[0]<0||o.p[0]>W||o.p[1]<0||o.p[1]>H||(o.p[0]>wall.x&&o.p[0]<wall.x+wall.w&&o.p[1]>wall.y&&o.p[1]<wall.y+wall.h)){ o.done=o.crash=true; } }
    t++; }
  $("evGo").onclick=()=>{ auto=!auto; $("evGo").textContent=auto?"Pause ❚❚":"Evolve ▶"; };
  $("evReset").onclick=reset;
  function draw(){
    const c=ctxOf(cv), cw=cv.offsetWidth, ch=cv.offsetHeight, k=Math.min(cw/W,ch/H); c.clearRect(0,0,cw,ch); c.save(); c.translate((cw-W*k)/2,(ch-H*k)/2); c.scale(k,k);
    rrect(c,wall.x,wall.y,wall.w,wall.h,6); c.fillStyle="#50505c"; c.fill();
    dot(c,tgt[0],tgt[1],30,hexA(GREEN,.15)); dot(c,tgt[0],tgt[1],20,"#1c1c20",GREEN); dot(c,tgt[0],tgt[1],7,GREEN);
    label(c,"target",tgt[0]+34,tgt[1]+5,GREEN,15); label(c,"launch",home[0]+20,home[1]+26,MUTE,13);
    for(const o of pop){ const a=Math.atan2(o.v[1],o.v[0]); c.save(); c.translate(o.p[0],o.p[1]); c.rotate(a);
      c.fillStyle=o.hit?GREEN:o.crash?hexA(RED,.55):hexA(Y,.85); c.beginPath(); c.moveTo(10,0); c.lineTo(-7,-5); c.lineTo(-7,5); c.closePath(); c.fill(); c.restore(); }
    // fitness chart
    const X=20, Y_=H-170, w=250, h=150; rrect(c,X,Y_,w,h,10); c.fillStyle="rgba(20,20,24,.9)"; c.fill(); c.strokeStyle=LINE; c.lineWidth=1; c.stroke();
    label(c,"rockets hitting the target",X+12,Y_+22,INK,13);
    if(hist.length){ const n=hist.length, bw=Math.min(16,(w-24)/n); hist.forEach((e,i)=>{ const bh=(e.hits/N)*(h-46); c.fillStyle=GREEN; c.fillRect(X+12+i*bw,Y_+h-14-bh,Math.max(1,bw-2),bh); }); }
    else label(c,"no generations yet",X+w/2,Y_+h/2+10,MUTE,12,"center");
    c.restore(); }
  A.evosim={ enter(){ reset(); }, tick(dt){
      if(auto){ if(pause>0){ pause-=dt; phT+=dt; if(phT>220){ phT=0; phase=Math.min(4,phase+1); info(); } if(pause<=0){ breed(); phase=0; info(); } }
        else { for(let s=0;s<3;s++){ if(t<L&&!pop.every(o=>o.done)) simStep(); } if(t>=L||pop.every(o=>o.done)){ pause=1100; phase=1; phT=0; info(); } } }
      draw(); } };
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
