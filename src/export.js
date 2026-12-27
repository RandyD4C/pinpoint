// Both handoffs use the same source-pixel coordinates as the inspector.
function finding(n){
  return n.text.trim()||(n.type==='ruler'?'Check this measurement.':'Inspect this area.');
}
function coords(b){return 'x '+b.x+', y '+b.y+' · '+formatSize(b.w,b.h)}
function describe(n){
  if(n.type!=='ruler')return coords(bounds(n));
  const side=state.b&&n.auto?' in '+n.auto:'';
  const kind=n.auto?' of one solid color'+side:'';
  return 'x '+n.x+', y '+n.y+' → x '+n.u+', y '+n.v+' · '+distance(n)+' px'+kind;
}
function summary(){
  if(!diff)return '';
  const total=diff.inside+diff.outside;
  const info=diff.hasScope?number(diff.inside)+' px changed inside marks and '+number(diff.outside)+' px outside':
    number(total)+' px changed';
  return info+(state.threshold?' (channel difference > '+state.threshold+'/255)':'');
}
function promptText(limited=false){
  const subject=limited?'Review the marked areas':(diff?'Review the before and after captures for “':'Review the marked screenshot for “')+state.name+'”';
  const lines=[subject+' ('+formatSize(state.a.width,state.a.height)+').',
    'Coordinates are image pixels from the top left. They may differ from CSS pixels.'];
  if(state.notes.length)lines.push('',diff?'Check each request and fix anything still outstanding.':'Make these changes.');
  state.notes.forEach((n,i)=>{
    if(!limited||n.type!=='ruler')lines.push((i+1)+'. '+finding(n)+' ('+describe(n)+')');
  });
  if(diff&&!limited){
    lines.push('','Comparison — '+summary()+'.');
    if(diff.outside){
      const groups=changeGroups('outside');
      const locations=groups.slice(0,4).map(b=>coords(b)+' ('+number(b.count)+' changed)');
      const more=groups.length>4?' and '+(groups.length-4)+' more':'';
      lines.push((diff.hasScope?'Check for unintended changes outside the marks':'Inspect the changed areas')+
        ' at '+locations.join(' / ')+more+'.');
      lines.push('Flag unexplained differences before changing anything else.');
    }
  }
  lines.push('','Before editing, ask about up to three uncertainties if needed. Use the smallest change that fits the existing components. Preserve the surrounding layout, behavior and motion. Verify at the same viewport and pixel density. Do not commit.');
  return lines.join('\n');
}
function copied(button){
  if(!button._feedback){
    const feedback=element('span','feedback');
    feedback.append(icon('Check'),'Copied');
    button.append(feedback);button._feedback=feedback;
  }
  button.classList.add('copied');
  clearTimeout(button._timer);
  announce('Copied');
  button._timer=setTimeout(()=>button.classList.remove('copied'),2000);
}
async function copyText(value,button){
  try{
    await navigator.clipboard.writeText(value);
    copied(button);return;
  }catch{/* Use a selected text field where file URLs have limited clipboard access. */}
  const input=element('textarea','sr'),prev=document.activeElement;
  input.value=value;
  (document.querySelector('dialog[open]')||document.body).append(input);
  input.focus({preventScroll:true});input.select();
  let ok=false;
  try{ok=document.execCommand('copy')}catch{}
  input.remove();prev?.focus({preventScroll:true});
  if(ok){copied(button);return}
  if(!$('exporter').open)$('exporter').showModal();
  presentExport('text');
  $('prompt').value=value;
  $('prompt').focus();$('prompt').select();
  exportMessage('Press '+(mac?'⌘C':'Ctrl+C')+' to copy the selected text.');
}
$('copy').onclick=()=>copyText(promptText(),$('copy'));

const sheetInk={paper:ink.white,black:ink.dark,rule:'#dfe2e8',grey:'#505968',soft:'#f2f4f7',blue:ink.mark,orange:'#ba3c12'};
const sheetFonts={title:'650 30px Geist,sans-serif',body:'500 22px Geist,sans-serif',
  meta:'450 16px "Geist Mono",monospace',label:'570 18px Geist,sans-serif',number:'630 18px Geist,sans-serif'};
function wrapText(g,text,maxWidth){
  const lines=[];
  for(const paragraph of text.split(/\r?\n/)){
    let line='';
    for(const word of paragraph.split(/\s+/)){
      if(!word)continue;
      const test=line?line+' '+word:word;
      if(g.measureText(test).width<=maxWidth){line=test;continue}
      if(line)lines.push(line);
      line='';
      let part='';
      for(const ch of word){
        if(g.measureText(part+ch).width>maxWidth){lines.push(part);part=''}
        part+=ch;
      }
      line=part;
    }
    lines.push(line);
  }
  return lines;
}
function toImage(dest,limited){
  const pair=!!state.b,{width:W,height:H}=state.a;
  const width=pair?1520:clamp(W+88,1160,1700),pad=44,gap=22;
  const textWidth=pair?530:Math.round(width*.49),content=width-2*pad;
  const imageWidth=pair?(content-gap)/2:content;
  const tileWidth=Math.floor((content-textWidth-(pair?gap:0))/(pair?2:1));
  const overviewScale=Math.min(imageWidth/W,1650/H,4);
  const overviewHeight=overviewScale*H;
  const ctx=canvas(1,1).getContext('2d');
  ctx.font=sheetFonts.title;
  const titleLines=wrapText(ctx,limited?'Marked areas':state.name,width-350);
  let y=pad+titleLines.length*40+18;
  const top=y;
  if(!limited)y+=Math.ceil(overviewHeight)+46+(pair?30:0);
  const showSummary=pair&&!limited;
  if(showSummary)y+=48;
  const entries=state.notes.flatMap((n,i)=>{
    const b=bounds(n),ruler=n.type==='ruler';
    if(limited&&ruler)return [];
    return [{label:String(i+1),text:finding(n),meta:describe(n),box:limited?b:padded(b,ruler?25:12)}];
  });
  if(showSummary&&diff.outside){
    const groups=changeGroups('outside');
    for(const [i,b] of groups.slice(0,4).entries()){
      const label=diff.hasScope?'Outside marks':'Changed area';
      entries.push({label:'!',outside:true,text:label+' · '+number(b.count)+' changed px',meta:coords(b),box:padded(b,38),
        extra:i===3&&groups.length>4?'Showing 4 of '+number(groups.length)+' areas.':''});
    }
  }
  for(const item of entries){
    item.top=y;
    const b=item.box;
    ctx.font=sheetFonts.body;
    const cap=(b?textWidth:content)-76;
    item.lines=wrapText(ctx,item.text,cap);
    ctx.font=sheetFonts.meta;
    item.sub=wrapText(ctx,item.meta,cap);
    if(item.extra)item.sub.push(item.extra);
    const k=b?Math.min(tileWidth/b.w,210/b.h,8):1;
    item.k=k;
    const textH=item.lines.length*31+item.sub.length*23+12;
    const imgH=b?Math.max(66,b.h*k)+(pair?32:0):0;
    item.height=Math.max(82,textH,imgH);
    y+=Math.ceil(item.height)+54;
  }
  const height=y+16;
  if(height>16000||height*width>16000000)throw Error('This review is too long for one PNG. Choose Prompt to export every note.');
  dest.width=width;dest.height=height;
  const g=dest.getContext('2d');
  const paint=(text,x,y,font='body',color=sheetInk.black,align='left')=>{
    g.textBaseline='top';g.textAlign=align;g.font=sheetFonts[font];g.fillStyle=color;g.fillText(text,x,y);
  };
  function imageAt(c,b,x,y,slotW,slotH,k,marks=false){
    const w=b.w*k,h=b.h*k,l=round(x+(slotW-w)/2),t=round(y+(slotH-h)/2);
    g.save();g.translate(l,t);
    g.fillStyle=sheetInk.paper;g.fillRect(0,0,w,h);
    g.imageSmoothingEnabled=k<1;g.imageSmoothingQuality='high';
    // Keep filtering kernels away from adjacent, unmarked pixels in crop-only output.
    if(limited){
      const tile=canvas(b.w,b.h);
      const tg=tile.getContext('2d');tg.imageSmoothingEnabled=false;
      tg.drawImage(c,-b.x,-b.y);
      g.drawImage(tile,0,0,w,h);
      tile.width=1;
    }else g.drawImage(c,b.x,b.y,b.w,b.h,0,0,w,h);
    g.lineWidth=1;g.strokeStyle=sheetInk.rule;g.strokeRect(-.5,-.5,w+1,h+1);
    if(marks)state.notes.forEach((n,i)=>drawMark(g,n,i,false,{x:0,y:0,k,w,h},pair?1.15:1.3));
    g.restore();
  }
  g.fillStyle=sheetInk.paper;g.fillRect(0,0,width,height);
  titleLines.forEach((s,i)=>paint(s,pad,pad+i*40,'title'));
  paint(formatSize(W,H),width-pad,pad+7,'meta',sheetInk.grey,'right');
  if(!limited){
    const all={x:0,y:0,w:W,h:H},left=pad+imageWidth+gap;
    if(pair){
      paint('Before',pad,top,'label',sheetInk.grey);
      paint('After',left,top,'label',sheetInk.grey);
      imageAt(state.b,all,left,top+30,imageWidth,overviewHeight,overviewScale,true);
    }
    imageAt(state.a,all,pad,top+(pair?30:0),imageWidth,overviewHeight,overviewScale,true);
    if(pair)paint(summary(),pad,top+30+overviewHeight+32,'label',sheetInk.grey);
  }
  for(const item of entries){
    const start=item.top+27,color=item.outside?sheetInk.orange:sheetInk.blue;
    g.fillStyle=sheetInk.rule;g.fillRect(pad,item.top,content,1);
    g.fillStyle=color;g.beginPath();g.arc(pad+17,start+14,17,0,Math.PI*2);g.fill();
    paint(item.label,pad+17,start+5,'number',sheetInk.paper,'center');
    item.lines.forEach((s,i)=>paint(s,pad+51,start+i*31,'body',item.outside?color:sheetInk.black));
    const yy=start+item.lines.length*31+9;
    item.sub.forEach((s,i)=>paint(s,pad+51,yy+i*23,'meta',sheetInk.grey));
    if(item.box){
      for(let i=0;i<(pair?2:1);i++){
        const x=pad+textWidth+i*(tileWidth+gap),top=start+(pair?32:0);
        if(pair)paint(i?'After':'Before',x,start,'label',sheetInk.grey);
        imageAt(i?state.b:state.a,item.box,x,top,tileWidth,item.height-(pair?32:0),item.k);
      }
    }
  }
}
let sheetFile=null,renderVersion=0;
function exportMessage(s=''){
  $('exportMessage').hidden=!s;
  $('exportMessage').textContent=s;
}
function presentExport(which){
  const wantImage=which==='image',token=++renderVersion;
  exportMessage();sheetFile=null;
  $('asImage').setAttribute('aria-pressed',wantImage);$('asText').setAttribute('aria-pressed',!wantImage);
  $('limited').hidden=!state.notes.some(n=>n.type!=='ruler');
  const limited=$('cropOnly').checked&&!$('limited').hidden;
  $('proof').hidden=$('copyImage').hidden=!wantImage;
  $('prompt').hidden=$('copyText').hidden=wantImage;
  $('saveLabel').textContent=wantImage?'Download PNG':'Download text';
  $('download').disabled=$('copyImage').disabled=wantImage;
  $('fileSize').textContent='';
  if(!wantImage){
    $('prompt').value=promptText(limited);
    $('prompt').scrollTop=0;return;
  }
  const sheet=$('sheet');
  sheet.hidden=false;
  try{
    toImage(sheet,limited);
    $('proof').scrollTop=0;
    $('fileSize').textContent=formatSize(sheet.width,sheet.height);
    sheet.toBlob(blob=>{
      if(renderVersion!==token)return;
      if(!blob){exportMessage('This browser could not create the PNG. Choose Prompt to save your notes.');return}
      sheetFile=blob;
      $('download').disabled=$('copyImage').disabled=false;
    },'image/png');
  }catch(err){sheet.hidden=true;exportMessage(err.message)}
}
$('export').onclick=()=>{
  $('cropOnly').checked=false;$('exporter').showModal();presentExport('image');
};
$('asImage').onclick=()=>presentExport('image');
$('asText').onclick=()=>presentExport('text');
$('cropOnly').onchange=()=>presentExport($('proof').hidden?'text':'image');
$('copyText').onclick=()=>copyText($('prompt').value,$('copyText'));
$('copyImage').onclick=async()=>{
  if(!sheetFile)return;
  try{
    await navigator.clipboard.write([new ClipboardItem({'image/png':sheetFile})]);
    exportMessage();copied($('copyImage'));
  }catch{exportMessage('Image copying is blocked here. Use Download PNG, then attach the file.')}
};
$('download').onclick=()=>{
  if($('proof').hidden)download(new Blob([$('prompt').value],{type:'text/plain;charset=utf-8'}),fileBase()+'.txt');
  else if(sheetFile)download(sheetFile,fileBase()+' - review.png');
};
$('exporter').onclose=()=>{renderVersion++;sheetFile=null;$('sheet').width=1;$('prompt').value=''};
