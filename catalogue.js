import {parts,colors,sideNames,rotation} from './world.js';
import {drawIcon} from './render.js';

const principal=[['all','All'],['brick','Bricks'],['path','Paths'],['turn','Turns'],['drop','Drops'],['special','Special']];
function tags(kind,part){
  const result=[part.brick?'Brick':'Path'];
  if(/curve|^u[23]|^rampU/i.test(kind))result.push('Turn');
  if(/ramp|fall|^down$/.test(kind))result.push('Drop');
  if(part.group==='special'||['fall','redirect','dead'].includes(part.type))result.push('Special');
  if(['fall','redirect'].includes(part.type))result.push('Routing');
  if(['fall','redirect','starter'].includes(part.type))result.push('Configurable');
  if(/straight|^ramp[12]/i.test(kind))result.push('Straight');
  if(part.type==='dead')result.push('Stop');
  if(part.type==='starter')result.push('Source');
  if(part.type==='catch')result.push('Finish');
  if(kind==='down')result.push('Layer transfer');
  result.push(part.ports.length+' '+(part.ports.length===1?'end':'ends'));
  return result;
}
const catalogParts=Object.entries(parts).map(([kind,part])=>({kind,part,tags:tags(kind,part)}));
const defaultVariant=()=>({mask:15,exits:15,count:16,ccw:false});
const swatch=(color,current)=>'<button class="swatch'+(color===current?' selected':'')+'" aria-label="Colour '+color+'" title="'+color+'" style="background:'+color+'" data-swatch="'+color+'">'+(color===current?'✓':'')+'</button>';

export function createCatalogue(root,filters,canvas,game,{hide,icon,directionLabel}){
  let primary='all',chosen=null,variant=defaultVariant(),openPanel='connections',signature='';
  let suppressClick=false;
  filters.innerHTML=principal.map(([key,label])=>'<button type="button" class="filter-chip" data-filter="'+key+'">'+label+'</button>').join('');
  filters.addEventListener('click',event=>{
    const chip=event.target.closest('[data-filter]');
    if(!chip)return;
    primary=chip.dataset.filter;render(true);
  });
  const thumbnails=new Map();
  function toolFor(kind){return {...(chosen===kind?variant:defaultVariant())};}
  function select(kind){
    if(chosen!==kind){chosen=kind;variant=defaultVariant();openPanel='connections';}
    game.selectTool(kind,variant);
    render(true);
  }
  function setVariant(change){
    Object.assign(variant,change);
    if(game.state().tool?.kind===chosen)game.changeToolVariant(variant);
    else game.selectTool(chosen,variant);
    render(true);
  }
  function cardFor(kind,part,tagList,model){
    const row=document.createElement('article');
    row.className='part-entry';
    const button=document.createElement('button');
    button.type='button';button.className='part-card';button.dataset.kind=kind;
    button.setAttribute('aria-label',part.label);
    button.setAttribute('aria-expanded',chosen===kind);
    button.classList.toggle('active',model.tool?.kind===kind);
    button.disabled=model.playing;
    const color=(chosen===kind&&variant.color)||model.world.palette[kind]||part.color;
    const key=kind+'|'+color;
    if(!thumbnails.has(key)){
      const sample=document.createElement('canvas');
      drawIcon(sample,kind,color);
      thumbnails.set(key,sample.toDataURL());
      if(thumbnails.size>96)thumbnails.delete(thumbnails.keys().next().value);
    }
    const image=document.createElement('img');image.alt='';image.src=thumbnails.get(key);
    const title=document.createElement('strong');title.textContent=part.label;
    const detail=document.createElement('small');detail.textContent=part.detail;
    const wrap=document.createElement('span');wrap.className='part-info';
    const tagRow=document.createElement('span');tagRow.className='part-tags';
    for(const tag of tagList){
      const el=document.createElement('span');el.textContent=tag;tagRow.append(el);
    }
    wrap.append(title,detail,tagRow);
    button.append(image,wrap);row.append(button);
    if(chosen===kind)row.append(settings(kind,part,model));
    return row;
  }
  function settings(kind,part,model){
    const el=document.createElement('div');el.className='picker-options';
    const config=part.type==='fall'?'mask':part.type==='redirect'?'exits':null;
    const orientation=model.tool?.kind===kind?model.tool.r:0;
    const ports=part.ports.map(({heading},i)=>{
      const checked=config?!!(variant[config]&(1<<i)):true;
      const label=directionLabel(rotation(heading+orientation),model.view);
      return config
        ? '<button type="button" class="filter-chip" data-port="'+i+'" data-field="'+config+'" aria-pressed="'+checked+'">'+label+'</button>'
        : '<span class="port-tag">'+label+'</span>';
    }).join('');
    let variations='';
    if(config){
      const list=Array.from({length:16},(_,mask)=>{
        const names=part.ports.filter((_,i)=>mask&(1<<i)).map(({heading})=>sideNames[rotation(heading+orientation)][0]).join(' ');
        return '<button type="button" class="filter-chip" data-variant="'+mask+'" data-field="'+config+'" aria-pressed="'+(variant[config]===mask)+'">'+(names||'None')+'</button>';
      });
      variations='<div class="part-quick" aria-label="Quick variations">'+list.join('')+'</div>';
    }
    if(part.type==='starter'){
      variations='<div class="part-quick" aria-label="Quick marble counts">'+[8,16,32,64,120].map(count=>'<button type="button" class="filter-chip" data-count="'+count+'" aria-pressed="'+(variant.count===count)+'">'+count+'</button>').join('')+'</div>';
    }
    const color=variant.color||model.world.palette[kind]||part.color;
    el.innerHTML='<div class="picker-actions">'+
      '<button type="button" class="button" data-panel="connections" aria-expanded="'+(openPanel==='connections')+'">'+icon('connections')+' Connections</button>'+
      '<button type="button" class="button" data-panel="colour" aria-expanded="'+(openPanel==='colour')+'">'+icon('paint')+' Colour</button>'+
      '<button type="button" class="button primary" data-build="'+kind+'">Build</button></div>'+
      (openPanel==='connections'?'<div class="part-ports">'+ports+'</div>'+
        (part.type==='redirect'?'<button type="button" class="filter-chip" data-direction aria-pressed="'+variant.ccw+'">'+(variant.ccw?'Anticlockwise':'Clockwise')+'</button>':'')+
        (part.type==='starter'?'<label class="picker-count">Marbles <input type="number" min="1" max="120" value="'+variant.count+'" data-custom-count></label>':''):'')+
      (openPanel==='colour'?'<div class="swatches">'+colors.map(item=>swatch(item,color)).join('')+'</div>'+
        '<div class="picker-actions"><button type="button" class="button" data-default-colour="'+color+'">Use for this part type</button>'+
        '<button type="button" class="button" data-reset-colour>Use default</button></div>':'')+variations;
    return el;
  }
  function render(force=false){
    if(drag?.started)return;
    const model=game.state();
    const stamp=JSON.stringify([chosen,primary,model.playing,model.tool?.kind,model.tool?.r,model.world.palette,model.view.rotation,model.view.top]);
    if(!force&&signature===stamp)return;
    signature=stamp;
    const y=root.scrollTop;
    const focus=root.contains(document.activeElement)?document.activeElement:null;
    const focusData=focus?Object.entries(focus.dataset):[];
    root.replaceChildren();
    for(const item of catalogParts){
      if(primary==='all'||item.tags.some(tag=>tag.toLowerCase()===primary)){
        root.append(cardFor(item.kind,item.part,item.tags,model));
      }
    }
    root.scrollTop=y;
    if(focusData.length){
      const replacement=[...root.querySelectorAll(focus.tagName)].find(el=>focusData.every(([key,value])=>el.dataset[key]===value));
      replacement?.focus({preventScroll:true});
    }
    for(const chip of filters.querySelectorAll('[data-filter]'))chip.setAttribute('aria-pressed',String(primary===chip.dataset.filter));
  }
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button||game.state().playing)return;
    const d=button.dataset;
    if(d.kind){
      if(suppressClick){suppressClick=false;return;}
      select(d.kind);
    }else if(d.build){
      if(game.state().tool?.kind!==d.build)game.selectTool(d.build,variant);
      hide();
    }else if(d.panel) {openPanel=openPanel===d.panel?'':d.panel;render(true);}
    else if(d.swatch)setVariant({color:d.swatch});
    else if(d.defaultColour){game.paint(chosen,null,d.defaultColour);setVariant({color:null});}
    else if('resetColour' in d)setVariant({color:null});
    else if(d.port!==undefined)setVariant({[d.field]:variant[d.field]^(1<<Number(d.port))});
    else if(d.variant!==undefined)setVariant({[d.field]:Number(d.variant)});
    else if(d.count!==undefined)setVariant({count:Number(d.count)});
    else if('direction' in d)setVariant({ccw:!variant.ccw});
  });
  root.addEventListener('change',event=>{
    if(!event.target.matches('[data-custom-count]'))return;
    setVariant({count:Math.min(120,Math.max(1,Math.round(Number(event.target.value))||1))});
  });
  let drag=null;
  const over=(event)=>{
    const {left,right,top,bottom}=canvas.getBoundingClientRect();
    return event.clientX>=left&&event.clientX<right&&event.clientY>=top&&event.clientY<bottom
      &&!root.closest('.library').contains(document.elementFromPoint(event.clientX,event.clientY));
  };
  root.addEventListener('pointerdown',event=>{
    const button=event.target.closest('[data-kind]');
    if(!button||event.button!==0||game.state().playing)return;
    suppressClick=false;
    drag={id:event.pointerId,kind:button.dataset.kind,x:event.clientX,y:event.clientY,started:false};
    button.setPointerCapture(event.pointerId);
  });
  root.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id)return;
    if(!drag.started&&Math.abs(event.clientX-drag.x)>12&&Math.abs(event.clientX-drag.x)>Math.abs(event.clientY-drag.y)){
      drag.started=true;suppressClick=true;
      game.selectTool(drag.kind,toolFor(drag.kind));
    }
    if(drag.started){
      if(over(event))game.toolAt(event.clientX,event.clientY);
      else game.leaveTool();
    }
  });
  function end(event){
    if(!drag||event.pointerId!==drag.id)return;
    const started=drag.started;drag=null;
    if(started&&event.type==='pointerup'&&over(event)){hide();game.toolAt(event.clientX,event.clientY,true);}
    else if(started)game.leaveTool();
    if(started)queueMicrotask(()=>{setTimeout(()=>{suppressClick=false;},0);});
    if(started)render(true);
  }
  root.addEventListener('pointerup',end);
  root.addEventListener('pointercancel',end);
  return {update:render};
}
