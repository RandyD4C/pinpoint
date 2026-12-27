const mac=/Mac|iPhone|iPad/.test(navigator.platform);
if(mac){
  document.querySelector('.key').textContent='⌘ V';
  $('paste').setAttribute('aria-keyshortcuts','Meta+v');
}
window.addEventListener('keydown',e=>{
  if(!document.querySelector('dialog[open]')&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'){
    e.preventDefault();saveReview();return;
  }
  if(e.target.matches('input,textarea,select')||e.isComposing||document.querySelector('dialog[open]'))return;
  const key=e.key.toLowerCase();
  if(e.metaKey||e.ctrlKey){
    if(key==='z'||key==='y'){
      e.preventDefault();
      if(key==='y'||e.shiftKey)travel(future,past);else travel(past,future);
    }
    return;
  }
  if(!state.a||e.altKey)return;
  if(key==='?'){$('help').click();return}
  if(key==='escape'){
    if(gesture)cancel();
    else if(probe.locked)setLock(false);
    else{state.selected=-1;sync()}
    return;
  }
  if(gesture)return;
  if(e.target===$('split')&&['arrowleft','arrowright','home','end'].includes(key))return;
  if(state.b){
    if(key==='b')setMode(state.mode==='after'?'before':'after');
    if(key==='d')setMode(state.mode==='diff'?'before':'diff');
    if(key==='s')setMode(state.mode==='split'?'before':'split');
  }
  if(key===' '&&!e.target.closest('button')){
    e.preventDefault();spaceDown=true;setTool(state.tool);return;
  }
  if(key==='m')setTool('mark');
  if(key==='r')setTool('ruler');
  if(key==='h')setTool('pan');
  if(key==='l')$('lock').click();
  if(key==='enter'&&(e.target===board||e.target===lens)&&!e.repeat){
    e.preventDefault();
    if(!probe.locked)setLock(true);
    else if(state.tool==='pan')fit();
    else addMark(pointMark({x:probe.x+.5,y:probe.y+.5}));
  }
  if(key==='c')$('color').click();
  if(key==='v')$('visibility').click();
  if(key==='g')$('grid').click();
  if(key==='0')fit();
  if(key==='1')zoom(0);
  if(key==='='||key==='+')zoom(1);
  if(key==='-')zoom(-1);
  if(key==='delete'&&current()&&!state.hidden){
    e.preventDefault();$('notes').children[state.selected].querySelector('[aria-label^="Delete"]').click();
  }
  if(key.startsWith('arrow')){
    const step=e.shiftKey?10:1;
    const dx=({'arrowleft':-step,'arrowright':step})[key]||0;
    const dy=({'arrowup':-step,'arrowdown':step})[key]||0;
    e.preventDefault();
    if(probe.locked||e.target===lens){
      setProbe(probe.x+dx,probe.y+dy);
      if(!probe.locked)setLock(true);
      const [x,y]=screen(probe.x+.5,probe.y+.5);
      if(x<16||y<16||x>view.w-16||y>view.h-16){
        view.x+=clamp(x,32,view.w-32)-x;view.y+=clamp(y,32,view.h-32)-y;
        view.fit=false;constrain();draw();
      }
      announce('x '+probe.x+', y '+probe.y+', '+probe.value);
    }else if(current()&&!state.hidden){
      const n=current(),b=bounds(n);
      if(e.shiftKey&&n.type==='ruler')return;
      const m=e.shiftKey?shape(b,{x:b.x+b.w+Math.sign(dx),y:b.y+b.h+Math.sign(dy)},false,false,n):translateMark(n,dx,dy);
      if(n.x!==m.x||n.y!==m.y||n.u!==m.u||n.v!==m.v){
        record(snapshot());state.notes[state.selected]=m;sync();
        announce(describe(m));
      }
    }else{
      view.x-=dx*32;view.y-=dy*32;view.fit=false;constrain();draw();
    }
  }
});
resize();
sync();
example().then(doc=>{if(!state.a)loadDocument(doc)}).catch(()=>warn('Open an image to get started.'));
