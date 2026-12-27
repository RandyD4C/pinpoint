// The lens always samples the decoded source, independently of display scale and markup.
const probe={x:0,y:0,locked:false,source:null,value:'',pitch:1,rx:0,ry:0};
const lens=$('lens'),magnifier=$('magnifier');
function sourceAt(x){
  return state.b&&(state.mode==='after'||(state.mode==='split'&&x>=state.cut))?state.b:state.a;
}
function readSource(c,x,y,w=1,h=1){
  return c.getContext('2d').getImageData(x,y,w,h).data;
}
function runs(c,x,y){
  const row=readSource(c,0,y,c.width),col=readSource(c,x,0,1,c.height);
  function scan(bytes,i){
    const data=new Uint32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4);
    let a=i,b=i+1;
    while(a>0&&data[a-1]===data[i])a--;
    while(b<data.length&&data[b]===data[i])b++;
    return [a,b,b-a];
  }
  return {row:scan(row,x),col:scan(col,y)};
}
function solidMeasure(p){
  const x=clamp(Math.floor(p.x),0,state.a.width-1),y=clamp(Math.floor(p.y),0,state.a.height-1);
  const c=sourceAt(x),{row,col}=runs(c,x,y);
  const span=row[2]<=col[2]?{x:row[0],y,u:row[1],v:y}:{x,y:col[0],u:x,v:col[1]};
  return {...span,type:'ruler',auto:c===state.a?'before':'after',text:''};
}
function resetProbe(){
  probe.x=state.sample?879:Math.floor(state.a.width/2);
  probe.y=state.sample?225:Math.floor(state.a.height/2);
  probe.source=null;
  setLock(false);
}
function setLock(locked){
  if(!state.a)return;
  probe.locked=locked;
  $('lock').setAttribute('aria-pressed',locked);
  $('lock').replaceChildren(locked?icon('Lock'):icon('LockOpen'));
  $('lock').title=locked?'Unfreeze pixel (L)':'Freeze pixel (L or right-click)';
  $('lock').setAttribute('aria-label',locked?'Unfreeze pixel':'Freeze pixel');
  $('run').hidden=!locked;
  updateHint();
  renderLens();
  draw();
}
function setProbe(x,y){
  if(!state.a)return;
  x=clamp(Math.floor(x),0,state.a.width-1);
  y=clamp(Math.floor(y),0,state.a.height-1);
  if(probe.x===x&&probe.y===y&&probe.source===sourceAt(x))return;
  probe.x=x;probe.y=y;
  renderLens();
  if(probe.locked)draw();
}
// Both lenses enlarge the original pixels without scaling the board or its annotations.
function paintLens(target,c,x,y,pitch){
  const dpr=Math.min(window.devicePixelRatio||1,3);
  const W=round(target.clientWidth*dpr),H=round(target.clientHeight*dpr);
  if(target.width!==W||target.height!==H){target.width=W;target.height=H}
  const g=target.getContext('2d');
  const k=round(dpr*pitch),l=round((W-k)/2),t=round((H-k)/2);
  const nx=Math.ceil(W/k/2)+1,ny=Math.ceil(H/k/2)+1;
  const x0=Math.max(0,x-nx),y0=Math.max(0,y-ny);
  const w=Math.min(x+nx+1,c.width)-x0,h=Math.min(y+ny+1,c.height)-y0;
  g.fillStyle='#f2f3f5';g.fillRect(0,0,W,H);
  g.imageSmoothingEnabled=false;
  g.drawImage(c,x0,y0,w,h,l+(x0-x)*k,t+(y0-y)*k,w*k,h*k);
  // Adjacent light and dark hairlines keep the grid visible on either extreme.
  function grid(offset,color){
    g.fillStyle=color;
    for(let i=l%k+offset;i<W;i+=k)g.fillRect(i,0,1,H);
    for(let j=t%k+offset;j<H;j+=k)g.fillRect(0,j,W,1);
  }
  grid(-1,'rgba(255,255,255,.15)');
  grid(0,ink.grid);
  g.lineWidth=round(4*dpr);g.strokeStyle=ink.dark;g.strokeRect(l,t,k,k);
  g.lineWidth=round(2*dpr);g.strokeStyle=ink.white;g.strokeRect(l,t,k,k);
  return {pitch:k,rx:l,ry:t};
}
function renderMagnifier(p,x,y,left,top,right,bottom){
  const gap=18,cells=11;
  const room=Math.min(view.w,view.h)/2-gap-4;
  const pitch=clamp(Math.floor(room/cells),1,12),size=pitch*cells;
  // Prefer the screenshot bounds. A small image may need the surrounding workspace.
  function place(at,start,end,limit){
    const next=at+gap,prev=at-gap-size;
    if(next+size<=end-4)return next;
    if(prev>=start+4)return prev;
    return clamp(next+size<=limit-4?next:prev,4,limit-size-4);
  }
  const l=place(Math.floor(p.l),left,right,view.w),t=place(Math.floor(p.t),top,bottom,view.h);
  magnifier.style.width=magnifier.style.height=size+'px';
  magnifier.style.transform='translate('+l+'px,'+t+'px)';
  paintLens(magnifier,sourceAt(x),x,y,pitch);
}
function renderLens(){
  const {x,y}=probe,c=sourceAt(x);
  if(!c||x>=c.width||y>=c.height||!lens.clientWidth||!lens.clientHeight)return;
  Object.assign(probe,{source:c},paintLens(lens,c,x,y,11));
  $('lensSource').hidden=state.mode!=='split'&&state.mode!=='diff';
  $('lensSource').textContent=c===state.b?'After':'Before';
  const rgba=readSource(c,x,y);
  const hex='#'+Array.from(rgba.slice(0,rgba[3]===255?3:4),v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
  probe.value=hex;
  $('coordX').textContent=x;
  $('coordY').textContent=y;
  $('hex').textContent=hex;
  $('swatch').style.backgroundColor=hex;
  $('color').setAttribute('aria-label','Copy color '+hex);
  if(probe.locked){
    const {row,col}=runs(c,x,y);
    $('run').textContent='Same color · '+row[2]+' px across, '+col[2]+' px down';
  }
}
$('lock').onclick=()=>{setLock(!probe.locked);board.focus({preventScroll:true})};
$('color').onclick=()=>{if(probe.value)copyText(probe.value,$('color'))};
lens.onclick=e=>{
  if(!state.a)return;
  const box=lens.getBoundingClientRect();
  const dx=Math.floor(((e.clientX-box.left)*lens.width/box.width-probe.rx)/probe.pitch);
  const dy=Math.floor(((e.clientY-box.top)*lens.height/box.height-probe.ry)/probe.pitch);
  setProbe(probe.x+dx,probe.y+dy);
  setLock(true);
  board.focus({preventScroll:true});
};
board.addEventListener('contextmenu',e=>{
  const p=point(e);
  e.preventDefault();
  if(!inImage(p))return;
  board.focus({preventScroll:true});
  if(probe.locked&&probe.x===Math.floor(p.x)&&probe.y===Math.floor(p.y))setLock(false);
  else {setProbe(p.x,p.y);setLock(true)}
});
new ResizeObserver(renderLens).observe(lens);
