function autosize(input){
  input.style.height='auto';
  input.style.height=Math.min(input.scrollHeight+1,160)+'px';
}
function showNotes(edit){
  const list=$('notes');
  $('count').textContent=state.notes.length||'';
  const scroll=list.scrollTop;
  list.replaceChildren();
  if(!state.notes.length)list.append(element('div','empty','Click or drag on the image to add a note.'));
  state.notes.forEach((n,i)=>{
    const active=i===state.selected,b=bounds(n);
    const item=element('div','note'+(active?' selected':''));
    const num=element('button','number',i+1);
    num.setAttribute('aria-label','Edit note '+(i+1));
    const fields=element('div','fields');
    const meta=element('div','note-top mono');
    const size=element('span','measure',measureLabel(n));
    size.title='x '+b.x+' · y '+b.y;
    if(n.type==='ruler')meta.append(icon('Ruler'));
    const focus=action('Zoom to note '+(i+1),icon('ScanSearch'),e=>{
      e.stopPropagation();state.selected=i;setHidden(false);showNotes();focusBox(b);
    });
    meta.append(size,element('div','space'),focus);
    const del=action('Delete note '+(i+1),icon('Trash2'),e=>{
      e.stopPropagation();
      record(snapshot());
      state.notes.splice(i,1);
      state.selected=-1;
      sync();
    });
    meta.append(del);
    const input=element('textarea');
    input.placeholder=n.type==='ruler'?'Add a note (optional)':'What should change?';
    input.value=n.text;
    input.rows=1;
    input.maxLength=1000;
    input.setAttribute('aria-label','Note '+(i+1));
    let typing=false;
    input.onfocus=()=>{
      state.selected=i;
      setHidden(false);
      for(const note of list.children)note.classList.toggle('selected',note===item);
      draw();
    };
    input.onblur=()=>{typing=false};
    input.oninput=()=>{
      if(!typing){record(snapshot());typing=true}
      changed();
      n.text=input.value;
      autosize(input);
      updateButtons();
    };
    input.onkeydown=e=>{
      if(e.key==='Escape'||(e.key==='Enter'&&!e.shiftKey&&!e.isComposing)){
        e.preventDefault();board.focus({preventScroll:true});
      }
    };
    fields.append(meta,input);
    item.append(num,fields);
    item.onclick=()=>input.focus();
    list.append(item);
    autosize(input);
  });
  list.scrollTop=scroll;
  if(edit&&current()){
    const item=list.children[state.selected];
    item.querySelector('textarea').focus({preventScroll:true});
    item.scrollIntoView({block:'nearest'});
  }
}
$('undo').onclick=()=>travel(past,future);
$('redo').onclick=()=>travel(future,past);
