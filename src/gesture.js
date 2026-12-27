// Dragging only previews a mark. Releasing commits one undoable edit.
let spaceDown=false;
function setTool(tool){
  state.tool=tool;
  for(const el of all('[data-tool]'))el.setAttribute('aria-pressed',tool===el.dataset.tool);
  board.style.cursor=spaceDown||tool==='pan'?'grab':'crosshair';
  updateCrosshair();
  updateHint();
}
function updateHint(){
  $('tip').textContent=spaceDown||state.tool==='pan'?'Drag to pan · Scroll to zoom':
    probe.locked?'Arrow keys to move · Enter to '+(state.tool==='ruler'?'measure':'mark'):
    state.tool==='ruler'?'Drag to measure · Click for solid thickness':state.notes.length?'Drag to mark · Scroll to zoom':'Scroll to zoom · Hold Space to pan';
}
function setHidden(hidden){
  state.hidden=hidden;
  const btn=$('visibility');
  btn.replaceChildren(hidden?icon('EyeOff'):icon('Eye'));
  btn.setAttribute('aria-label',hidden?'Show marks':'Hide marks');
  btn.title=btn.getAttribute('aria-label')+' (V)';
  draw();
}
function hit(p){
  if(state.hidden)return null;
  const almost=([l,t],d)=>Math.hypot(p.l-l,p.t-t)<=d;
  if(current()){
    const pts=endpoints(current()),index=pts.findIndex(a=>almost(a,8));
    if(index!==-1)return {i:state.selected,kind:'resize',index,cursor:current().type==='ruler'?'crosshair':(index===1||index===2)?'nesw-resize':'nwse-resize'};
  }
  for(let i=state.notes.length-1;i>=0;i--){
    const n=state.notes[i];
    const item={i,kind:'move',cursor:'move'};
    if(almost(badge(n),13))return item;
    if(n.type==='ruler'){
      const dx=n.u-n.x,dy=n.v-n.y;
      const t=clamp(((p.x-n.x)*dx+(p.y-n.y)*dy)/(dx*dx+dy*dy),0,1);
      if(almost(screen(n.x+t*dx,n.y+t*dy),6))return item;
    }else if(state.tool==='mark'){
      const b=bounds(n),m=4/view.k;
      if(p.x>=b.x-m&&p.x<=b.x+b.w+m&&p.y>=b.y-m&&p.y<=b.y+b.h+m)return item;
    }
  }
  return null;
}
function down(e){
  if(gesture||!state.a||e.button>1)return;
  const p=point(e);
  const pan=e.button===1||spaceDown||state.tool==='pan';
  const h=!pan&&!e.altKey?hit(p):null;
  if(!pan&&!h&&!inImage(p)){state.selected=-1;sync();return}
  if(!pan&&!h&&state.notes.length>=500){warn('Save this review and start a new one to add more than 500 notes.');return}
  e.preventDefault();
  board.focus({preventScroll:true});
  board.setPointerCapture(e.pointerId);
  gesture={id:e.pointerId,p,kind:pan?'pan':'new',startX:view.x,startY:view.y,edit:!!h,...h};
  updateCrosshair(p);
  if(pan)board.style.cursor='grabbing';
  else if(h){
    gesture.before=snapshot();
    state.selected=h.i;
    gesture.original=current();
    showNotes();
    draw();
  }else{setHidden(false)}
}
function translateMark(n,dx,dy){
  const b=bounds(n),w=state.a.width,h=state.a.height;
  dx=clamp(round(dx),-b.x,w-b.x-Math.max(1,b.w));
  dy=clamp(round(dy),-b.y,h-b.y-Math.max(1,b.h));
  return {...n,x:n.x+dx,y:n.y+dy,u:n.u+dx,v:n.v+dy,auto:undefined};
}
function shape(from,to,line,shift,original){
  const w=state.a.width,h=state.a.height;
  const px=x=>clamp(round(x),0,w),py=y=>clamp(round(y),0,h);
  let x=px(from.x),y=py(from.y),u=px(to.x),v=py(to.y);
  if(line&&shift){
    if(Math.abs(x-u)>=Math.abs(y-v))v=y;else u=x;
  }
  if(line){
    if(x===u&&y===v)return null;
    if(x===u&&x===w)x=u=w-1;
    if(y===v&&y===h)y=v=h-1;
  }else{
    if(x===u)u=x+(x===w?-1:1);
    if(y===v)v=y+(y===h?-1:1);
  }
  return {x,y,u,v,type:line?'ruler':'area',text:original?.text||''};
}
function pointMark(p){
  if(state.tool==='ruler')return solidMeasure(p);
  const r=Math.max(2,round(22/view.k));
  return shape({x:p.x-r,y:p.y-r},{x:p.x+r,y:p.y+r},false,false);
}
function addMark(n){
  if(state.notes.length>=500){warn('This review already has 500 notes.');return}
  if(probe.locked)setLock(false);
  if(state.hidden)setHidden(false);
  record(snapshot());
  state.selected=state.notes.push(n)-1;
  sync(true);
}
function move(e){
  if(!state.a)return;
  const q=point(e),g=gesture;
  updateCrosshair(q);
  if(!g){
    board.style.cursor=spaceDown||state.tool==='pan'?'grab':(!e.altKey&&hit(q)?.cursor)||(inImage(q)?'crosshair':'default');
    return;
  }
  if(g.id!==e.pointerId)return;
  if(g.kind==='pan'){
    view.x=g.startX+q.l-g.p.l;view.y=g.startY+q.t-g.p.t;view.fit=false;
    constrain();draw();return;
  }
  const n=g.original;
  if(!g.dragging&&Math.hypot(q.l-g.p.l,q.t-g.p.t)<3)return;
  g.dragging=true;
  if(g.kind==='move')g.draft=translateMark(n,q.x-g.p.x,q.y-g.p.y);
  else if(g.kind==='resize'){
    const index=g.index;
    const other=n.type==='ruler'?(index?{x:n.x,y:n.y}:{x:n.u,y:n.v}):
      {x:index%2?n.x:n.u,y:index>1?n.y:n.v};
    g.draft=shape(other,q,n.type==='ruler',e.shiftKey,n);
  }else g.draft=shape(g.p,q,state.tool==='ruler',e.shiftKey);
  if(g.draft){
    $('tip').textContent=measureLabel(g.draft);
    if(g.edit)$('notes').children[state.selected].querySelector('.measure').textContent=measureLabel(g.draft);
  }
  draw();
}
function finish(e){
  if(gesture?.id!==e.pointerId)return;
  move(e);
  const g=gesture,p=g.p;
  gesture=null;
  updateHint();
  if(g.kind==='pan'){board.style.cursor='grab';updateCrosshair();return}
  if(g.edit){
    if(g.draft){
      record(g.before);
      state.notes[g.i]=g.draft;
    }
    sync(!g.dragging);
  }else addMark(g.draft||pointMark(p));
}
function cancel(){
  if(!gesture)return;
  const {kind,startX,startY,id}=gesture;
  gesture=null;
  if(board.hasPointerCapture(id))board.releasePointerCapture(id);
  if(kind==='pan'){view.x=startX;view.y=startY}
  setTool(state.tool);sync();
}
board.addEventListener('pointerdown',down);
board.addEventListener('pointerenter',move);
board.addEventListener('pointerleave',()=>updateCrosshair(null));
board.addEventListener('pointermove',move);
board.addEventListener('pointerup',finish);
board.addEventListener('pointercancel',cancel);
board.addEventListener('lostpointercapture',cancel);
$('visibility').onclick=()=>setHidden(!state.hidden);
for(const el of all('[data-tool]'))el.onclick=()=>{setTool(el.dataset.tool);board.focus({preventScroll:true})};
window.addEventListener('blur',()=>{spaceDown=false;updateCrosshair(null);cancel();setTool(state.tool)});
window.addEventListener('keyup',e=>{if(e.code==='Space'&&spaceDown){spaceDown=false;setTool(state.tool)}});
