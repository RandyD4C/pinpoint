// Read only what the user drops, pastes or selects. No storage, network or filesystem handles.
const allowed='image/png,image/jpeg,image/webp';
function cleanName(name){
  return String(name||'').replace(/[\x00-\x1F\x7F\u202A-\u202E\u2066-\u2069]/g,' ').trim().slice(0,120)||'Screenshot';
}
function fileBase(){
  const stem=state.name.replace(/[\\/:*?"<>|]/g,'-').replace(/[. ]+$/,'').slice(0,96)||'Review';
  return /^(con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(stem)?'Review '+stem:stem;
}
function download(blob,name){
  const url=URL.createObjectURL(blob),link=element('a');
  link.download=name;link.href=url;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function decode(blob){
  const encoded=typeof blob==='string';
  if(encoded){
    if(!blob.startsWith('data:image/png;base64,iVBORw0KGgo'))throw Error('Invalid image in this review.');
  }else{
    if(!blob||!/^image\/(jpeg|png|webp)$/i.test(blob.type))throw Error('Choose a PNG, JPEG, WebP or .pinpoint file.');
    if(blob.size>100*1024*1024)throw Error('Use a screenshot under 100 MB.');
  }
  const image=new Image(),url=encoded?blob:URL.createObjectURL(blob);
  try{
    await new Promise((resolve,reject)=>{
      image.onload=resolve;
      image.onerror=()=>reject(Error('Could not read the image. Try a PNG or JPEG.'));
      image.src=url;
    });
    const w=image.naturalWidth,h=image.naturalHeight;
    if(!w||!h||w*h>20000000||Math.max(w,h)>16384)throw Error('Use a screenshot up to 20 megapixels and 16,384 pixels per side.');
    const c=canvas(w,h);
    const g=c.getContext('2d',{willReadFrequently:true});
    g.drawImage(image,0,0);
    g.getImageData(w-1,h-1,1,1);
    return c;
  }finally{if(!encoded)URL.revokeObjectURL(url)}
}
function sameSize(a,b){return a.width===b.width&&a.height===b.height}
function mismatch(a){
  return 'To compare, use an image sized '+formatSize(a.width,a.height)+'. Capture the same view at the same scale.';
}
function saveReview(){
  if(!state.a)return false;
  try{
    const png=c=>{
      const uri=c.toDataURL('image/png');
      if(!uri.startsWith('data:image/png;base64,'))throw Error();
      return uri;
    };
    const doc={format:'Pinpoint',version:1,name:state.name,threshold:state.threshold,
      notes:state.notes,before:png(state.a),after:state.b?png(state.b):null};
    download(new Blob([JSON.stringify(doc)],{type:'application/octet-stream'}),fileBase()+'.pinpoint');
    dirty=false;announce('Review download requested');
    return true;
  }catch{warn('Could not prepare the review. Try exporting your notes separately.');return false}
}
async function readReview(file){
  if(file.size>240*1024*1024)throw Error('This review is larger than 240 MB.');
  const invalid=()=>{throw Error('This is not a valid Pinpoint review. Open a saved .pinpoint file.')};
  let d;
  try{d=JSON.parse(await file.text())}catch{invalid()}
  if(!d||d.format!=='Pinpoint'||d.version!==1||typeof d.name!=='string'||typeof d.before!=='string'||
     (d.after!==null&&typeof d.after!=='string')||!Array.isArray(d.notes)||d.notes.length>500||
     !Number.isInteger(d.threshold)||d.threshold<0||d.threshold>255)invalid();
  const a=await decode(d.before),b=d.after===null?null:await decode(d.after);
  if(b&&!sameSize(a,b))invalid();
  const notes=d.notes.map(n=>{
    if(!n||!['area','ruler'].includes(n.type)||typeof n.text!=='string'||n.text.length>1000)invalid();
    let {x,y,u,v,type,text,auto}=n;
    if(![x,y,u,v].every(Number.isInteger)||Math.min(x,u,y,v)<0||Math.max(x,u)>a.width||Math.max(y,v)>a.height)invalid();
    if(type==='area'&&(x===u||y===v)||x===u&&y===v)invalid();
    auto=type==='ruler'&&['before','after'].includes(auto)?auto:undefined;
    return {x,y,u,v,type,text,auto};
  });
  return {name:cleanName(d.name),a,b,notes,threshold:d.threshold};
}
let pending=null;
function replaceWith(doc){
  if(!dirty)return loadDocument(doc);
  pending=doc;$('unsaved').showModal();
}
function usePending(){
  const doc=pending;pending=null;closeDialog();
  if(doc)loadDocument(doc);
}
$('replace').onclick=usePending;
$('keep').onclick=()=>{
  if(saveReview()){
    $('keep').hidden=true;
    $('replace').textContent='Open next';
    $('unsaved').querySelector('p').textContent='Check that the download finished before continuing.';
  }
};
$('unsaved').onclose=()=>{
  pending=null;
  $('keep').hidden=false;
  $('replace').textContent='Discard';
  $('unsaved').querySelector('p').textContent='Your changes are only in this tab. Save a copy to keep them.';
};
let incoming=null;
function offerImage(doc){
  incoming=doc;
  const matches=sameSize(state.a,doc.a);
  $('newName').textContent=doc.name;
  $('newSize').textContent=formatSize(doc.a.width,doc.a.height);
  $('explain').textContent=!matches?mismatch(state.a):
    state.b?'Comparing replaces the after image and keeps your notes.':'Compare with the current image or start a separate review.';
  $('addAfter').disabled=!matches;
  const thumb=$('thumb'),k=Math.min(800/doc.a.width,380/doc.a.height);
  thumb.width=Math.max(1,round(doc.a.width*k));thumb.height=Math.max(1,round(doc.a.height*k));
  thumb.getContext('2d').drawImage(doc.a,0,0,thumb.width,thumb.height);
  $('incoming').showModal();
}
function addImage(c){
  if(!sameSize(c,state.a))throw Error(mismatch(state.a));
  setupComparison(c);changed();sync();setMode('split');
}
$('incoming').onclose=()=>{incoming=null;$('thumb').width=1};
$('addAfter').onclick=()=>{const c=incoming.a;closeDialog();addImage(c)};
$('newReview').onclick=()=>{const doc=incoming;closeDialog();replaceWith(doc)};
let busy=false,compareOnly=false;
async function receive(files,asComparison=false){
  if(busy||!files.length||document.querySelector('dialog[open]'))return;
  busy=true;
  document.body.setAttribute('aria-busy','true');
  try{
    if(files.length>2)throw Error('Open one screenshot or a pair to compare.');
    const review=files.some(file=>/\.pinpoint$/i.test(file.name||''));
    if(review){
      if(asComparison||files.length!==1)throw Error('Open a single .pinpoint review using Open.');
      replaceWith(await readReview(files[0]));
      return;
    }
    const a=await decode(files[0]);
    if(asComparison&&state.a)return addImage(a);
    const raw=files[0].name?.replace(/\.[^.]+$/,'');
    const name=cleanName(!raw||raw==='image'?'Screenshot':raw);
    if(files[1]){
      const b=await decode(files[1]);
      if(!sameSize(a,b))throw Error(mismatch(a));
      replaceWith({a,b,name});return;
    }
    if(!state.a||state.sample&&!dirty)loadDocument({name,a});
    else offerImage({name,a});
  }catch(err){warn(err.message||'Could not read this file.')}
  finally{busy=false;document.body.removeAttribute('aria-busy')}
}
function choose(onlyAfter=false){
  const picker=$('picker');compareOnly=onlyAfter;
  picker.value='';picker.multiple=!onlyAfter;
  picker.accept=allowed+(onlyAfter?'':',.pinpoint');
  picker.click();
}
$('picker').onchange=e=>{
  const files=Array.from(e.target.files);
  e.target.value='';
  receive(files,compareOnly);
};
$('open').onclick=$('first').onclick=()=>choose();
$('compare').onclick=()=>choose(true);
$('save').onclick=saveReview;
$('help').onclick=()=>$('guide').showModal();
$('loadDemo').onclick=async()=>{closeDialog();replaceWith(await example())};
$('title').onclick=()=>{
  $('newTitle').value=state.name;
  $('rename').showModal();$('newTitle').select();
};
$('renameGo').onclick=()=>{
  const name=cleanName($('newTitle').value);
  if(name!==state.name){
    changed();state.name=name;
    $('title').textContent=name;document.title=name+' · Pinpoint';
  }
  closeDialog();
};
$('newTitle').onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();$('renameGo').click()}
};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
window.addEventListener('dragover',e=>{
  if(e.target.matches('input,textarea')&&!e.dataTransfer.types.includes('Files'))return;
  e.preventDefault();
  if(e.dataTransfer.types.includes('Files')&&!document.querySelector('dialog[open]')){
    $('drop').hidden=false;e.dataTransfer.dropEffect='copy';
  }
});
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop').hidden=true});
window.addEventListener('drop',e=>{
  if(e.target.matches('input,textarea')&&!e.dataTransfer.files.length)return;
  e.preventDefault();$('drop').hidden=true;
  if(!e.dataTransfer.files.length){warn('Drop an image file, or paste a screenshot.');return}
  receive(Array.from(e.dataTransfer.files));
});
window.addEventListener('paste',e=>{
  if(document.querySelector('dialog[open]'))return;
  const files=Array.from(e.clipboardData?.files||[]);
  if(!files.length)for(const item of Array.from(e.clipboardData?.items||[])){
    if(item.kind==='file'){const f=item.getAsFile();if(f)files.push(f)}
  }
  if(files.length){e.preventDefault();receive(files)}
  else if(!e.target.matches('textarea,input'))warn('Copy a screenshot, then paste it here.');
});
$('paste').onclick=async()=>{
  try{
    for(const item of await navigator.clipboard.read()){
      const type=item.types.find(t=>/^image\/(png|jpeg|webp)$/.test(t));
      if(type)return receive([await item.getType(type)]);
    }
    warn('Copy a screenshot first, then paste it here.');
  }catch{warn('Press '+(mac?'⌘V':'Ctrl+V')+' to paste, or drop a screenshot here.')}
};
