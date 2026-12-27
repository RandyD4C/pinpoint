// Compare aligned images in source pixels. A pixel counts once, even under overlapping marks.
let diff=null;
function measureDelta(a,b){
  const {width:w,height:h}=a;
  const delta=new Uint8Array(w*h);
  const rows=Math.max(1,Math.floor(500000/w));
  for(let y=0;y<h;y+=rows){
    const height=Math.min(rows,h-y);
    const left=readSource(a,0,y,w,height),right=readSource(b,0,y,w,height);
    for(let i=0,k=w*y;i<left.length;i+=4,k++){
      delta[k]=Math.max(Math.abs(left[i]-right[i]),Math.abs(left[i+1]-right[i+1]),
        Math.abs(left[i+2]-right[i+2]),Math.abs(left[i+3]-right[i+3]));
    }
  }
  return delta;
}
function setupComparison(b,threshold=0){
  state.b=b;
  state.mode='before';
  state.cut=round(state.a.width/2);
  state.threshold=threshold;
  diff=b?{delta:measureDelta(state.a,b),mask:new Uint8Array(state.a.width*state.a.height)}:null;
  $('threshold').value=threshold;
  $('amount').textContent=threshold+' / 255';
  $('filtered').hidden=true;
  $('compare').hidden=!!b;
  $('modes').hidden=$('differences').hidden=$('removeB').hidden=!b;
  $('sensitivity').hidden=threshold===0;
  $('tune').setAttribute('aria-expanded',threshold!==0);
  $('split').setAttribute('aria-valuemax',state.a.width);
  refreshDiff();
  setMode('before');
}
function setMode(mode){
  if(!state.b&&mode!=='before')return;
  state.mode=mode;
  for(const button of all('[data-mode]'))button.setAttribute('aria-pressed',mode===button.dataset.mode);
  draw();renderLens();
}
function refreshDiff(){
  if(!diff)return;
  const boxes=state.notes.filter(n=>n.type!=='ruler').map(bounds);
  const id=JSON.stringify([state.threshold,boxes]);
  if(id===diff.id)return;
  const w=state.a.width,{mask,delta}=diff;
  mask.fill(0);
  for(const b of boxes)for(let y=b.y;y<b.y+b.h;y++)mask.fill(1,y*w+b.x,y*w+b.x+b.w);
  let inside=0,outside=0;
  for(let i=0;i<delta.length;i++){
    if(delta[i]>state.threshold){
      if(mask[i])inside++;else outside++;
    }
  }
  if(diff.overlay)diff.overlay.width=1;
  Object.assign(diff,{inside,outside,id,overlay:null,hasScope:boxes.length>0,groups:{}});
  $('inside').hidden=!boxes.length;
  $('inside').disabled=!inside;
  $('outside').disabled=!outside;
  $('insideN').textContent=number(inside)+' px';
  $('outsideN').textContent=number(outside)+' px';
  $('outsideTitle').textContent=boxes.length?'Outside marks':outside?'Changed pixels':'No changes';
  for(const key of ['inside','outside']){
    $(key).title=diff[key]?'Inspect changes side by side':'No pixels exceed the threshold here';
  }
}
function diffMap(){
  if(diff.overlay)return diff.overlay;
  const W=state.a.width,H=state.a.height,c=canvas(W,H),g=c.getContext('2d');
  const {delta,mask}=diff;
  for(let y=0;y<H;y+=128){
    const block=g.createImageData(W,Math.min(128,H-y)),bytes=block.data;
    for(let k=0,i=y*W;k<bytes.length;k+=4,i++){
      if(delta[i]<=state.threshold)continue;
      bytes[k]=mask[i]?53:242;
      bytes[k+1]=mask[i]?74:66;
      bytes[k+2]=mask[i]?247:14;
      bytes[k+3]=255;
    }
    g.putImageData(block,0,y);
  }
  return diff.overlay=c;
}
function renderComparison(){
  const split=$('split');
  split.hidden=state.mode!=='split';
  if(state.mode==='after'){layer(state.b);return}
  layer(state.a);
  if(state.mode==='diff'&&diff){
    ctx.save();
    ctx.fillStyle='rgba(250,251,254,.82)';
    ctx.fillRect(view.x,view.y,state.a.width*view.k,state.a.height*view.k);
    layer(diffMap());ctx.restore();
  }
  if(state.mode==='split'&&state.b){
    const cut=view.x+state.cut*view.k;
    const top=Math.max(0,view.y),bottom=Math.min(view.h,view.y+view.k*state.a.height);
    ctx.save();ctx.beginPath();ctx.rect(cut,0,Math.max(0,view.w-cut),view.h);
    ctx.clip();layer(state.b);ctx.restore();
    split.style.left=clamp(cut,16,view.w-16)+'px';
    split.style.top=top+'px';split.style.height=(bottom-top)+'px';
    split.setAttribute('aria-valuenow',state.cut);
    split.setAttribute('aria-valuetext',round(state.cut/state.a.width*100)+'% before');
  }
}
function moveCut(x){
  state.cut=clamp(round(x),0,state.a.width);draw();renderLens();
}
$('split').onpointerdown=e=>{
  if(e.button||!state.b)return;
  e.preventDefault();$('split').setPointerCapture(e.pointerId);moveCut(point(e).x);
};
$('split').onpointermove=e=>{
  if($('split').hasPointerCapture(e.pointerId))moveCut(point(e).x);
};
$('split').onkeydown=e=>{
  const step=e.shiftKey?1:Math.max(1,round(state.a.width/100));
  const x={Home:0,End:state.a.width,ArrowLeft:state.cut-step,ArrowRight:state.cut+step}[e.key];
  if(x!=null){e.preventDefault();moveCut(x)}
};
for(const el of all('[data-mode]'))el.onclick=()=>setMode(el.dataset.mode);
$('tune').onclick=()=>{
  $('sensitivity').hidden=!$('sensitivity').hidden;
  $('filtered').hidden=!$('sensitivity').hidden||!state.threshold;
  $('filtered').textContent='Δ > '+state.threshold;
  $('tune').setAttribute('aria-expanded',!$('sensitivity').hidden);
};
$('threshold').oninput=e=>{
  state.threshold=Number(e.target.value);
  $('amount').textContent=state.threshold+' / 255';
  changed();
  refreshDiff();draw();
};

// Only grouping is approximate. Counts and bounds use the exact qualifying pixels.
// Adjacent occupied 16px tiles keep parts of one glyph or icon together.
function changeGroups(kind){
  if(diff.groups[kind])return diff.groups[kind];
  const {width:w,height:h}=state.a,{mask,delta}=diff;
  const columns=Math.ceil(w/16)+2,rows=Math.ceil(h/16)+2;
  const cells=new Array(columns*rows),value=kind==='inside'?1:0;
  for(let y=0,i=0;y<h;y++){
    const row=(1+(y>>4))*columns+1;
    for(let x=0;x<w;x++,i++){
      if(delta[i]<=state.threshold||mask[i]!==value)continue;
      const cell=row+(x>>4);
      let b=cells[cell];
      if(!b)b=cells[cell]={x,y,u:x+1,v:y+1,n:0};
      b.x=Math.min(b.x,x);b.u=Math.max(b.u,x+1);b.v=y+1;b.n++;
    }
  }
  const groups=[],near=[-1,1,-columns,columns,-columns-1,-columns+1,columns-1,columns+1];
  for(let start=0;start<cells.length;start++){
    if(!cells[start])continue;
    const queue=[start],box={...cells[start]};
    cells[start]=null;
    for(let j=0;j<queue.length;j++)for(const step of near){
      const k=queue[j]+step,r=cells[k];
      if(!r)continue;
      cells[k]=null;queue.push(k);
      box.x=Math.min(box.x,r.x);box.y=Math.min(box.y,r.y);
      box.u=Math.max(box.u,r.u);box.v=Math.max(box.v,r.v);box.n+=r.n;
    }
    groups.push({...bounds(box),count:box.n});
  }
  return diff.groups[kind]=groups.sort((a,b)=>b.count-a.count||a.y-b.y||a.x-b.x);
}
function padded(box,margin){
  const {width:w,height:h}=state.a;
  const x=Math.max(box.x-margin,0),y=Math.max(box.y-margin,0);
  return {x,y,w:Math.min(box.x+box.w+margin,w)-x,h:Math.min(box.y+box.h+margin,h)-y};
}
let groupList=[],groupIndex=0;
function drawCrops(){
  const b=groupList[groupIndex];
  if(!b)return;
  const area=padded(b,clamp(round(Math.max(b.w,b.h)*.25),54,96));
  const width=$('cropA').parentNode.clientWidth;
  const ratio=Math.min(window.devicePixelRatio||1,2);
  const k=Math.min(width/area.w,Math.min(window.innerHeight*.42,360)/area.h,12);
  const W=round(width*ratio),H=round(Math.max(130,area.h*k)*ratio);
  const l=round((W-area.w*k*ratio)/2),t=round((H-area.h*k*ratio)/2);
  for(const [dest,c] of [[$('cropA'),state.a],[$('cropB'),state.b]]){
    dest.width=W;dest.height=H;
    const g=dest.getContext('2d');
    g.setTransform(ratio,0,0,ratio,l,t);
    g.imageSmoothingEnabled=k<1;
    g.drawImage(c,area.x,area.y,area.w,area.h,0,0,area.w*k,area.h*k);
    const left=(b.x-area.x)*k-3,top=(b.y-area.y)*k-3,w=b.w*k+6,h=b.h*k+6;
    const line=Math.min(11,w/2,h/2);
    g.beginPath();
    for(const [x,y,a,z] of [[left,top,1,1],[left+w,top,-1,1],[left,top+h,1,-1],[left+w,top+h,-1,-1]]){
      g.moveTo(x+a*line,y);g.lineTo(x,y);g.lineTo(x,y+z*line);
    }
    g.strokeStyle=ink.white;g.lineWidth=4;g.stroke();
    g.strokeStyle=groupList===diff.groups.inside?ink.mark:ink.outside;g.lineWidth=2;g.stroke();
  }
  $('regionInfo').textContent=number(b.count)+' changed px  ·  x '+b.x+', y '+b.y+'  ·  '+formatSize(b.w,b.h);
  $('groupNav').hidden=groupList.length===1;
  $('regionIdx').textContent=(groupIndex+1)+' / '+groupList.length;
}
function inspect(kind){
  groupList=changeGroups(kind);groupIndex=0;
  if(!groupList.length)return;
  $('regionTitle').textContent=diff.hasScope?'Changes '+kind+' marks':'Changed pixels';
  $('region').showModal();drawCrops();
}
$('region').addEventListener('close',()=>{groupList=[]});
window.addEventListener('resize',()=>{if($('region').open)drawCrops()});
$('outside').onclick=()=>inspect('outside');
$('inside').onclick=()=>inspect('inside');
function stepRegion(step){
  groupIndex=(groupIndex+step+groupList.length)%groupList.length;drawCrops();
}
$('prevRegion').onclick=()=>stepRegion(-1);
$('nextRegion').onclick=()=>stepRegion(1);
$('region').onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();stepRegion(e.key==='ArrowLeft'?-1:1)}};
$('locate').onclick=()=>{
  const b=groupList[groupIndex];closeDialog();setMode('diff');focusBox(padded(b,24));
};
$('markChange').onclick=()=>{
  const b=padded(groupList[groupIndex],8);
  closeDialog();setMode('after');setTool('mark');fit();
  addMark({x:b.x,y:b.y,u:b.x+b.w,v:b.y+b.h,type:'area',text:''});
};
$('removeB').onclick=()=>$('manage').showModal();
$('discardAfter').onclick=()=>{closeDialog();setupComparison(null);changed();sync()};
$('swap').onclick=()=>{
  const before=state.a;
  for(const n of state.notes)if(n.auto)n.auto=n.auto==='before'?'after':'before';
  state.a=state.b;closeDialog();
  setupComparison(before,state.threshold);changed();sync();
};
