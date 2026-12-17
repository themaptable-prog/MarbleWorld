const controls=new WeakMap();
let nextId=0,active=null;

function mount(select){
  const label=select.closest('label');
  const caption=label?[...label.childNodes].filter(node=>node!==select).map(node=>node.textContent).join('').trim():'';
  const wrapper=document.createElement('span');
  wrapper.className='styled-select';
  const button=document.createElement('button');
  button.type='button';button.className='button select-trigger';button.setAttribute('aria-haspopup','listbox');
  const text=document.createElement('span');
  button.append(text);
  const menu=document.createElement('div');
  menu.id='options-'+(++nextId);menu.className='select-menu';menu.setAttribute('role','listbox');menu.hidden=true;
  if(typeof menu.showPopover==='function')menu.popover='manual';
  button.setAttribute('aria-controls',menu.id);
  select.hidden=true;
  select.after(wrapper);
  wrapper.append(button,menu);

  function sync(){
    const name=select.selectedOptions[0]?.textContent??'Choose';
    text.textContent=name;
    button.disabled=select.disabled;
    button.setAttribute('aria-label',caption?caption+' · '+name:name);
  }

  let listeners;
  function close(restore=false){
    if(active!==close)return;
    if(typeof menu.hidePopover==='function'&&menu.matches(':popover-open'))menu.hidePopover();
    menu.hidden=true;button.setAttribute('aria-expanded','false');
    listeners.abort();active=null;
    if(restore&&button.isConnected)button.focus();
  }

  function open(){
    if(button.disabled)return;
    if(active===close){close();return;}
    active?.();
    active=close;
    menu.replaceChildren();
    let group=null;
    const options=[...select.options].map(option=>{
      const parent=option.parentElement;
      if(parent.tagName==='OPTGROUP'&&group!==parent){
        group=parent;
        const label=document.createElement('div');
        label.className='select-group';label.textContent=parent.label;
        menu.append(label);
      }
      const row=document.createElement('button');
      row.type='button';row.className='button select-option';row.setAttribute('role','option');
      row.textContent=option.textContent;row.disabled=option.disabled||(parent.tagName==='OPTGROUP'&&parent.disabled);
      row.setAttribute('aria-selected',String(option.selected));
      row.onclick=()=>{
        close(true);
        if(select.value===option.value)return;
        select.value=option.value;
        select.dispatchEvent(new Event('input',{bubbles:true}));
        select.dispatchEvent(new Event('change',{bubbles:true}));
        sync();
      };
      menu.append(row);
      return row;
    }).filter(option=>!option.disabled);
    const rect=button.getBoundingClientRect(), edge=8;
    const width=Math.min(innerWidth-edge*2,Math.max(170,rect.width));
    const below=innerHeight-rect.bottom-edge,above=rect.top-edge;
    const upward=below<180&&above>below;
    menu.style.left=Math.max(edge,Math.min(rect.left,innerWidth-width-edge))+'px';
    menu.style.width=width+'px';
    menu.style.maxHeight=Math.max(70,Math.min(325,upward?above:below))+'px';
    menu.style.top=upward?'auto':rect.bottom+4+'px';
    menu.style.bottom=upward?innerHeight-rect.top+4+'px':'auto';
    menu.hidden=false;
    if(menu.popover==='manual')menu.showPopover();
    button.setAttribute('aria-expanded','true');
    (options.find(option=>option.getAttribute('aria-selected')==='true')??options[0])?.focus({preventScroll:true});
    listeners=new AbortController();
    const {signal}=listeners;
    document.addEventListener('pointerdown',event=>{if(!wrapper.contains(event.target))close();},{signal});
    window.addEventListener('resize',()=>close(),{signal});
    menu.addEventListener('keydown',event=>{
      const current=options.indexOf(document.activeElement);
      let next;
      switch(event.key){
        case 'ArrowDown':next=(current+1)%options.length;break;
        case 'ArrowUp':next=(current-1+options.length)%options.length;break;
        case 'Home':next=0;break;
        case 'End':next=options.length-1;break;
        case 'Escape':event.preventDefault();event.stopPropagation();close(true);return;
        case 'Tab':close(true);return;
        default:return;
      }
      event.preventDefault();event.stopPropagation();options[next]?.focus();
    },{signal});
  }
  button.setAttribute('aria-expanded','false');
  button.onclick=open;
  button.addEventListener('keydown',event=>{
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();event.stopPropagation();open();}
  });
  select.addEventListener('change',sync);
  new MutationObserver(sync).observe(select,{childList:true,subtree:true,characterData:true,attributes:true});
  return sync;
}

export function syncDropdowns(root){
  for(const select of root.querySelectorAll('select')){
    if(!controls.has(select))controls.set(select,mount(select));
    controls.get(select)();
  }
}

export const closeDropdown=()=>active?.();
