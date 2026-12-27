// Document state is per tab. Pixel coordinates use half-open image rectangles.
const $ = id => document.getElementById(id);
const all = selector => Array.from(document.querySelectorAll(selector));
const clamp = (x,l,h) => Math.min(Math.max(x,l),h);
const round = Math.round;
const number = n => n.toLocaleString('en-US');
function element(tag,cls,text){
  const el=document.createElement(tag);
  if(cls) el.className=cls;
  if(text!=null) el.textContent=text;
  return el;
}
function icon(name){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const use=document.createElementNS(svg.namespaceURI,'use');
  svg.setAttribute('class','icon');
  svg.setAttribute('aria-hidden','true');
  use.setAttribute('href','#i-'+name);
  svg.append(use);
  return svg;
}
function action(label,graphic,run,cls='square'){
  const el=element('button',cls);
  el.title=label;
  el.setAttribute('aria-label',label);
  el.append(graphic);
  el.onclick=run;
  return el;
}
function announce(text){
  $('announce').textContent=text;
}
let alertTimer;
function warn(text){
  clearTimeout(alertTimer);
  $('alert').textContent=text;
  $('alert').hidden=false;
  alertTimer=setTimeout(()=>$('alert').hidden=true,5400);
}
function canvas(width,height){
  const c=element('canvas');
  c.width=width;c.height=height;
  return c;
}
const formatSize=(w,h)=>w+' × '+h+' px';
const board=$('board'),stage=$('stage');
const ctx=board.getContext('2d');
const view={x:0,y:0,k:1,fit:true,w:0,h:0,dpr:1};
const state={name:'',a:null,b:null,notes:[],selected:-1,tool:'mark',hidden:false,grid:true};
const ink={mark:'#3850df',white:'#ffffff',shadow:'rgba(26,32,42,.16)',dark:'#1a1c23',outside:'#ed4b19',grid:'rgba(24,32,55,.19)'};
function distance(n){return Math.round(Math.hypot(n.u-n.x,n.v-n.y)*10)/10}
function measureLabel(n){
  const {w,h}=bounds(n);
  return n.type==='ruler'?distance(n)+' px'+(n.auto?' solid':'')+(w&&h?' · '+w+' × '+h:''):formatSize(w,h);
}
let gesture=null;
let past=[],future=[];
let dirty=false;
function changed(){dirty=true}
function current(){return state.notes[state.selected]}
function bounds(n){
  return {x:Math.min(n.x,n.u),y:Math.min(n.y,n.v),w:Math.abs(n.u-n.x),h:Math.abs(n.v-n.y)};
}
function snapshot(){
  return {notes:state.notes.map(n=>({...n})),selected:state.selected};
}
function record(old){
  changed();
  past.push(old);
  if(past.length>80)past.shift();
  future.length=0;
  updateButtons();
}
function travel(from,to){
  if(!from.length||gesture)return;
  to.push(snapshot());
  Object.assign(state,from.pop());
  changed();
  sync();
}
function updateButtons(){
  $('undo').disabled=!past.length;
  $('redo').disabled=!future.length;
  $('copy').disabled=!state.notes.length&&!state.b;
  $('export').disabled=$('copy').disabled;
  $('visibility').disabled=!state.notes.length;
  $('save').disabled=!state.a;
  $('title').disabled=!state.a;
}
function sync(edit=false){
  refreshDiff();
  updateButtons();
  updateHint();
  showNotes(edit);
  draw();
}
function loadDocument({name,a,b=null,notes=[],sample=false,threshold=0}){
  dirty=false;
  Object.assign(state,{name,a,b,notes,sample,selected:-1,tool:'mark',hidden:false});
  $('demo').hidden=!sample;
  gesture=null;
  past=[];future=[];
  $('first').hidden=true;
  $('title').textContent=name;
  $('dimensions').textContent=formatSize(a.width,a.height);
  document.title=name+' · Pinpoint';
  probe.x=probe.y=0;probe.locked=false;
  setupComparison(b,threshold);
  setTool('mark');
  setHidden(false);
  resetProbe();
  fit();
  sync();
}
function closeDialog(){document.querySelector('dialog[open]')?.close()}
for(const button of all('[data-close]'))button.onclick=closeDialog;
for(const dialog of all('dialog')){
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const b=dialog.getBoundingClientRect();
    if(e.clientX<b.left||e.clientY<b.top||e.clientX>b.right||e.clientY>b.bottom)dialog.close();
  });
}
