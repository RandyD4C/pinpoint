// The view transform is shared by drawing and hit testing. Mark geometry stays in image pixels.
function resize(){
  const w=stage.clientWidth,h=stage.clientHeight;
  if(!w||!h)return;
  const dpr=Math.min(window.devicePixelRatio||1,Math.sqrt(16e6/(w*h)));
  if(!view.fit){view.x+=(w-view.w)/2;view.y+=(h-view.h)/2}
  Object.assign(view,{w,h,dpr});
  board.width=round(w*dpr);board.height=round(h*dpr);
  if(view.fit)fit();else{constrain();draw()}
  for(const input of all('#notes textarea'))autosize(input);
}
function fitScale(){
  const m=clamp(Math.min(view.w,view.h)*.06,10,48);
  return Math.max(.001,Math.min((view.w-2*m)/state.a.width,(view.h-2*m)/state.a.height));
}
function fit(){
  if(!state.a)return;
  const {width:w,height:h}=state.a,k=fitScale();
  view.k=k>=1.75?Math.min(16,Math.floor(k)):k;
  view.x=round((view.w-w*view.k)/2);
  view.y=round((view.h-h*view.k)/2);
  view.fit=true;
  draw();
}
function constrain(){
  const k=view.k;
  const keep=(start,length,m)=>{
    const visible=Math.min(56,length/2,m/2);
    return round(clamp(start,visible-length,m-visible));
  };
  view.x=keep(view.x,k*state.a.width,view.w);
  view.y=keep(view.y,k*state.a.height,view.h);
}
function screen(x,y,v=view){return [v.x+x*v.k,v.y+y*v.k]}
function point(e){
  const rect=board.getBoundingClientRect();
  const l=e.clientX-rect.left,t=e.clientY-rect.top;
  return {l,t,x:(l-view.x)/view.k,y:(t-view.y)/view.k};
}
function inImage(p){return state.a&&p.x>=0&&p.y>=0&&p.x<state.a.width&&p.y<state.a.height}
// Keep both pointer overlays separate from the board and exports.
const guides=$('guides');
let crosshairPoint=null;
function updateCrosshair(p=crosshairPoint){
  crosshairPoint=p;
  const {x,y,k,w,h}=view;
  const left=Math.max(0,x),top=Math.max(0,y);
  const right=Math.min(w,x+(state.a?.width||0)*k),bottom=Math.min(h,y+(state.a?.height||0)*k);
  const inside=p&&p.l>=left&&p.l<right&&p.t>=top&&p.t<bottom;
  guides.hidden=magnifier.hidden=!inside||state.tool==='pan'||spaceDown||gesture?.kind==='pan';
  if(!inside)return;
  // A zoom can change the pixel under a stationary pointer.
  const sx=Math.floor((p.l-x)/k),sy=Math.floor((p.t-y)/k);
  if(!probe.locked)setProbe(sx,sy);
  if(guides.hidden)return;
  renderMagnifier(p,sx,sy,left,top,right,bottom);
  const s=guides.style;
  s.left=left+'px';s.top=top+'px';
  s.width=(right-left)+'px';s.height=(bottom-top)+'px';
  s.setProperty('--guide-x',Math.floor(p.l-left)+'px');
  s.setProperty('--guide-y',Math.floor(p.t-top)+'px');
}
const levels=[.005,.01,.02,.03,.05,.075,.1,.125,.167,.25,.333,.5,.667,.75,1,1.25,1.5,2,3,4,6,8,12,16,24,32,48,64];
function floorZoom(){return Math.min(.125,Math.max(.001,fitScale()*.42))}
function zoom(by,anchor){
  if(!state.a||gesture)return;
  const center=view.fit&&!anchor&&!probe.locked;
  const {x,y}=anchor||(probe.locked?{x:probe.x+.5,y:probe.y+.5}:center?{x:state.a.width/2,y:state.a.height/2}:
    {x:(view.w/2-view.x)/view.k,y:(view.h/2-view.y)/view.k});
  const [l,t]=center?[view.w/2,view.h/2]:screen(x,y);
  const k=by>0?(levels.find(n=>n>view.k*1.01)||64):by<0?(levels.slice().reverse().find(n=>n<view.k*.99)||floorZoom()):1;
  view.k=clamp(k,floorZoom(),64);
  view.x=l-x*view.k;
  view.y=t-y*view.k;
  view.fit=false;
  constrain();draw();
}
function focusBox(b){
  if(!state.a)return;
  const k=Math.min(view.w/(b.w+20),view.h/(b.h+20))*.74;
  view.k=Math.min(32,Math.max(Math.min(fitScale(),8),k>2?Math.floor(k):k));
  view.x=view.w/2-(b.x+b.w/2)*view.k;
  view.y=view.h/2-(b.y+b.h/2)*view.k;
  view.fit=false;
  constrain();draw();board.focus({preventScroll:true});
}
function layer(image){
  if(!image)return;
  const {x,y,w,h,k}=view;
  const l=Math.max(0,Math.floor(-x/k)),t=Math.max(0,Math.floor(-y/k));
  const W=Math.min(image.width,Math.ceil((w-x)/k))-l,H=Math.min(image.height,Math.ceil((h-y)/k))-t;
  if(W>0&&H>0)ctx.drawImage(image,l,t,W,H,x+l*k,y+t*k,W*k,H*k);
}
function draw(){
  if(!state.a||!view.w)return;
  const {x,y,w,h,k,dpr}=view;
  const W=state.a.width*k,H=state.a.height*k;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,w,h);
  ctx.save();
  ctx.shadowColor=ink.shadow;ctx.shadowBlur=18*dpr;ctx.shadowOffsetY=4*dpr;
  ctx.fillStyle=ink.white;
  const L=Math.max(-40,x),T=Math.max(-40,y);
  ctx.fillRect(L,T,Math.min(w+40,x+W)-L,Math.min(h+40,y+H)-T);
  ctx.restore();
  ctx.imageSmoothingEnabled=k<1;
  ctx.imageSmoothingQuality='high';
  renderComparison();
  if(k>=8&&state.grid){
    ctx.fillStyle=ink.grid;
    for(let i=Math.max(0,Math.ceil(-x/k));i<=state.a.width&&i*k+x<w;i++)ctx.fillRect(x+i*k,y,1/dpr,H);
    for(let j=Math.max(0,Math.ceil(-y/k));j<=state.a.height&&j*k+y<h;j++)ctx.fillRect(x,y+j*k,W,1/dpr);
  }
  if(!state.hidden){
    state.notes.forEach((n,i)=>{
      if(i!==state.selected)drawMark(ctx,n,i,false);
    });
    if(current())drawMark(ctx,gesture?.edit&&gesture.draft||current(),state.selected,true);
  }
  if(gesture?.draft&&!gesture.edit)drawMark(ctx,gesture.draft,state.notes.length,true);
  if(probe.locked){
    const [l,t]=screen(probe.x+.5,probe.y+.5),r=Math.max(8,k*.5+3);
    ctx.lineWidth=3;ctx.strokeStyle=ink.dark;ctx.strokeRect(l-r,t-r,r*2,r*2);
    ctx.lineWidth=1.3;ctx.strokeStyle=ink.white;ctx.strokeRect(l-r,t-r,r*2,r*2);
  }
  $('scale').textContent=(k<.1?+(k*100).toFixed(1):round(k*100))+'%';
  $('scale').setAttribute('aria-label',$('scale').textContent+' · Actual size');
  $('minus').disabled=k<=floorZoom();
  $('plus').disabled=k>=64;
  $('grid').hidden=k<8;
  updateCrosshair();
}
function endpoints(n,v=view){
  const [x,y]=screen(n.x,n.y,v),[u,w]=screen(n.u,n.v,v);
  return n.type==='ruler'?[[x,y],[u,w]]:[[x,y],[u,y],[x,w],[u,w]];
}
function badge(n,v=view,r=12){
  const b=bounds(n);
  if(n.type!=='ruler')return screen(b.x,b.y,v);
  const [x,y]=screen(n.x,n.y,v);
  return [x+(n.x>n.u?1:-1)*(r+6),y];
}
function drawMark(g,n,i,active,v=view,unit=1){
  const isLine=n.type==='ruler';
  const {x,y,w,h}=bounds(n),[l,t]=screen(x,y,v);
  const W=w*v.k,H=h*v.k;
  const points=endpoints(n,v);
  const [[x1,y1],[x2,y2]]=points;
  g.save();
  g.beginPath();g.lineJoin='round';g.lineCap='round';
  if(isLine){
    g.moveTo(x1,y1);g.lineTo(x2,y2);
    const a=Math.atan2(y2-y1,x2-x1),dx=Math.sin(a)*6*unit,dy=-Math.cos(a)*6*unit;
    for(const [px,py] of points){g.moveTo(px-dx,py-dy);g.lineTo(px+dx,py+dy)}
  }else g.rect(l,t,W,H);
  g.lineWidth=4*unit;g.strokeStyle=ink.white;g.stroke();
  g.lineWidth=2*unit;g.strokeStyle=ink.mark;g.stroke();
  if(isLine){
    const text=distance(n)+' px';
    g.font='550 '+12*unit+'px "Geist Mono",monospace';
    const mid=(x1+x2)/2,m=(y1+y2)/2;
    const wid=g.measureText(text).width+14*unit;
    const vertical=H>W;
    const offset=wid/2+14*unit;
    const candidate=vertical?mid+(mid+offset+wid/2>v.w?-offset:offset):mid;
    const cx=clamp(candidate,wid/2+1,Math.max(wid/2+1,v.w-wid/2-1));
    let cy=vertical?m:m+(m<43*unit?30:-30)*unit;
    const [mx,my]=badge(n,v,12*unit);
    if(Math.abs(cx-mx)<wid/2+13*unit&&Math.abs(cy-my)<26*unit)cy=my+(my<45*unit?31:-31)*unit;
    if(m>=0&&m<=v.h)cy=clamp(cy,12*unit,v.h-12*unit);
    g.fillStyle=ink.dark;g.beginPath();g.roundRect(cx-wid/2,cy-11*unit,wid,22*unit,5*unit);g.fill();
    g.fillStyle=ink.white;g.textAlign='center';g.textBaseline='middle';g.fillText(text,cx,cy);
  }
  if(active)for(const [xx,yy] of points){
    g.fillStyle=ink.white;g.fillRect(xx-4,yy-4,8,8);
    g.strokeStyle=ink.mark;g.lineWidth=1.5;g.strokeRect(xx-4,yy-4,8,8);
  }
  const r=12*unit;
  let [bx,by]=badge(n,v,r);
  if(isLine){bx=x1+(x1>x2?18:-18)*unit;by=y1}
  if(v!==view){bx=clamp(bx,r+2,v.w-r-2);by=clamp(by,r+2,v.h-r-2)}
  g.beginPath();g.arc(bx,by,r,0,Math.PI*2);
  g.fillStyle=ink.mark;g.fill();g.lineWidth=2*unit;
  g.strokeStyle=ink.white;g.stroke();
  g.fillStyle=ink.white;g.textAlign='center';g.textBaseline='middle';
  g.font='620 '+(i>98?10:13)*unit+'px Geist,sans-serif';g.fillText(i+1,bx,by+.4*unit);
  g.restore();
}
board.addEventListener('wheel',e=>{
  if(!state.a||gesture||!e.deltaY)return;
  e.preventDefault();
  const p=point(e);
  zoom(-Math.sign(e.deltaY),inImage(p)?p:null);
  const q=point(e);
  if(!probe.locked&&inImage(q))setProbe(q.x,q.y);
},{passive:false});
$('minus').onclick=()=>zoom(-1);
$('plus').onclick=()=>zoom(1);
$('scale').onclick=()=>zoom(0);
$('fit').onclick=fit;
$('grid').onclick=()=>{
  state.grid=!state.grid;$('grid').setAttribute('aria-pressed',state.grid);draw();
};
window.addEventListener('resize',resize);
new ResizeObserver(resize).observe(stage);
