import {parts,colors,sideNames,headingFor,active,isSource,canReplicate,normalizeSetting,optionValue} from './world.js';
import {drawIcon} from './render.js';

const principal=[['all','All'],['brick','Bricks'],['path','Paths'],['turn','Turns'],['drop','Drops'],['special','Special'],['spawn / catch','Spawn / Catch']];
function tags(kind,part){
  const result=part.structural?['Brick','Path']:[part.brick?'Brick':'Path'];
  if(/curve|^uTurn|^uCompact|^u[23]|^rampU|^stackedU|loop|beltTurn|spiral/i.test(kind))result.push('Turn');
  if(/ramp|fall|^down$|^stackedU|^split|^gather/i.test(kind)||part.type==='drop')result.push('Drop');
  if(part.group==='special'||['fall','redirect','dead'].includes(part.type))result.push('Special');
  if(['fall','redirect'].includes(part.type))result.push('Routing');
  if(['fall','redirect'].includes(part.type)||isSource(kind)||part.settings)result.push('Configurable');
  if(canReplicate(kind))result.push('Straight');
  if(part.type==='dead')result.push('Stop');
  if(isSource(kind))result.push('Source','Spawn / Catch');
  if(part.type==='catch')result.push('Finish','Spawn / Catch');
  if(part.type==='plate')result.push('Catch / drain','Spawn / Catch');
  if(kind==='down'||['elevator','spiral'].includes(part.type))result.push('Layer transfer');
  if(part.type==='portalIn'||part.type==='portalOut')result.push('Portal link');
  if(part.type==='belt'||part.type==='elevator'||part.type==='bumper')result.push('Powered');
  if(part.mount)result.push('Mounting seat');
  result.push(part.ports.length+' '+(part.ports.length===1?'end':'ends'));
  return result;
}
const catalogParts=Object.entries(parts).filter(([,part])=>!part.legacy).map(([kind,part])=>({kind,part,tags:tags(kind,part)}));
const defaultVariant=kind=>({mask:15,exits:15,count:16,ccw:false,mirrored:false,dropDirection:-1,repeat:1,repeatEnd:1,
  ...Object.fromEntries((parts[kind]?.settings??[]).map(({field,value})=>[field,value]))
});
const swatch=(color,current)=>'<button type="button" class="swatch'+(color===current?' selected':'')+'" aria-label="Colour '+color+'" title="'+color+'" style="background:'+color+'" data-swatch="'+color+'">'+(color===current?'✓':'')+'</button>';
const chip=(label,attribute,pressed)=>'<button type="button" class="filter-chip" '+attribute+' aria-pressed="'+pressed+'">'+label+'</button>';

export function createCatalogue(root,filters,canvas,game,{hide,icon,directionLabel,rotateDirection=()=>1,rememberRotate}){
  const library=root.closest('.library');
  const filterTarget=library.querySelector('#filterTarget');
  const variants=new Map(),orientations=new Map(),thumbnails=new Map();
  let primary='all',chosen=null,openPanel='connections',signature='',lastWorld=null,filterKey=null;
  let pendingLeave=false,suppressClick=false,drag=null,showUnavailable=null;
  const unavailable=library.querySelector('#unavailableParts');
  const mouseActivation=event=>event.pointerType==='mouse'||
    (!event.pointerType&&event.detail>0&&matchMedia('(any-hover:hover)').matches);
  const variantFor=kind=>variants.get(kind)??defaultVariant(kind);
  const kindOptions=kind=>{
    const variant=variantFor(kind);
    const result=[variant,{...variant,mirrored:!variant.mirrored}];
    if(!game.state().filterEnd)return result;
    for(const setting of parts[kind].settings??[]){
      if(!setting.options)continue;
      const previous=[...result];
      for(const [id] of setting.options){
        if(id!==variant[setting.field])result.push(...previous.map(item=>({...item,[setting.field]:id})));
      }
    }
    return result;
  };
  filters.innerHTML=principal.map(([key,label])=>'<button type="button" class="filter-chip" data-filter="'+key+'">'+label+'</button>').join('');
  filters.addEventListener('click',event=>{
    const filter=event.target.closest('[data-filter]');
    if(!filter)return;
    primary=filter.dataset.filter;render(true);
  });
  filterTarget.querySelector('button').addEventListener('click',()=>game.clearFilter());
  unavailable.addEventListener('click',()=>{showUnavailable=unavailable.getAttribute('aria-pressed')!=='true';render(true);});

  function select(kind,desktop){
    if(chosen!==kind){chosen=kind;openPanel='connections';}
    const variant=kindOptions(kind).find(settings=>game.catalogueFits(kind,settings))??variantFor(kind);
    variants.set(kind,variant);
    pendingLeave=desktop;
    game.selectTool(kind,variant,{r:orientations.get(kind),armed:!desktop});
  }
  function revealOptions(kind){
    if(!library.querySelector('#closeParts').getClientRects().length)return;
    const options=root.querySelector('[data-kind="'+kind+'"] + .picker-options');
    if(!options)return;
    const panel=options.getBoundingClientRect(),bottom=root.getBoundingClientRect().bottom;
    const delta=panel.top+Math.min(panel.height,165)-bottom;
    if(delta>0)root.scrollTop+=delta;
  }
  function setVariant(change){
    const variant={...variantFor(chosen),...change};
    variants.set(chosen,variant);
    if(game.state().tool?.kind===chosen)game.changeToolVariant(variant);
    render();
  }
  function rotateChoice(direction){
    rememberRotate(direction);
    const {tool}=game.state();
    if(tool?.kind===chosen)game.rotatePart(direction);
    else orientations.set(chosen,((orientations.get(chosen)??0)+direction+4)%4);
    render(true);
  }
  function cardFor(kind,part,tagList,model,fits,reason){
    const row=document.createElement('article');
    row.className='part-entry';
    const button=document.createElement('button');
    button.type='button';button.className='part-card';button.dataset.kind=kind;
    button.setAttribute('aria-label',part.label);
    button.setAttribute('aria-expanded',chosen===kind);
    button.classList.toggle('active',chosen===kind);
    button.disabled=model.playing||!!reason&&chosen!==kind;
    const settings=chosen===kind?variantFor(kind):fits??defaultVariant(kind);
    const color=settings.color||model.world.palette[kind]||part.color;
    const r=chosen===kind?(model.tool?.kind===kind?model.tool.r:orientations.get(kind)??0):0;
    const key=JSON.stringify([kind,color,r,settings.mask,settings.exits,settings.ccw,settings.mirrored,settings.dropDirection,part.settings?.map(({field})=>settings[field])]);
    if(!thumbnails.has(key)){
      const sample=document.createElement('canvas');
      drawIcon(sample,kind,color,{...settings,r});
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
    if(reason){
      const explanation=document.createElement('small');
      explanation.className='fit-reason';explanation.textContent=reason;
      button.setAttribute('aria-label',part.label+' · '+reason);
      wrap.append(explanation);
    }
    button.append(image,wrap);row.append(button);
    if(chosen===kind)row.append(settingsFor(kind,part,model,settings,color,r,fits));
    return row;
  }
  function settingsFor(kind,part,model,variant,color,r,fits){
    const el=document.createElement('div');el.className='picker-options';
    if(model.playing)el.inert=true;
    const tool=model.tool?.kind===kind?model.tool:null;
    const config=part.type==='fall'?'mask':part.type==='redirect'?'exits':null;
    const piece={kind,r,...variant};
    const heading=index=>headingFor(piece,part.ports[index].heading);
    const endLabel=index=>{
      const role=part.ports[index].role;
      return (role==='in'?'In':role==='out'?'Out':'End '+(index+1))+' '+directionLabel(heading(index),model.view);
    };
    const source=isSource(kind),repeatable=canReplicate(kind);
    const canConfigure=!!config||source||repeatable||!!part.settings;
    const last=rotateDirection();
    const ccw=variant.ccw!==variant.mirrored;
    el.innerHTML='<div class="picker-actions">'+
      '<button type="button" class="button" data-panel="connections" '+(!part.ports.length?'hidden ':'')+'aria-expanded="'+(openPanel==='connections')+'">'+icon('connections')+' Ends</button>'+
      (canConfigure?'<button type="button" class="button" data-panel="options" aria-expanded="'+(openPanel==='options')+'">'+icon('tune')+' Options</button>':'')+
      '<button type="button" class="button" data-panel="colour" aria-expanded="'+(openPanel==='colour')+'">'+icon('paint')+' Colour</button>'+
      '<button type="button" class="button" data-mirror aria-pressed="'+variant.mirrored+'">'+icon('mirror')+' Mirror</button>'+
      '<span class="picker-rotation"><button type="button" class="button" data-rotate="'+last+'" aria-label="Rotate '+(last>0?'clockwise':'counterclockwise')+'">'+icon(last>0?'turnRight':'turnLeft')+' Rotate</button>'+
      '<button type="button" class="button" data-panel="rotate" aria-label="Rotation choices" aria-expanded="'+(openPanel==='rotate')+'">'+icon('down')+'</button></span></div>';
    if(model.filterEnd&&!fits){
      const note=document.createElement('small');
      note.className='picker-message';note.textContent=game.catalogueReason(kind,variant,tool?.end??null);
      el.append(note);
    }
    if(openPanel==='rotate')el.insertAdjacentHTML('beforeend','<div class="picker-actions">'+
      chip(icon('turnRight')+' Clockwise','data-rotate="1"',last===1)+
      chip(icon('turnLeft')+' Counterclockwise','data-rotate="-1"',last===-1)+'</div>');
    if(openPanel==='connections'&&part.ports.length){
      const choices=part.ports.map((_,i)=>{
        const reason=game.catalogueReason(kind,variant,i);
        return '<button type="button" class="filter-chip" data-end="'+i+'" aria-pressed="'+(tool?.end===i)+'"'+
          (active(piece,i)&&!reason?'':' disabled')+'>'+endLabel(i)+'</button>';
      });
      el.insertAdjacentHTML('beforeend','<div class="part-ports" aria-label="Choose an end to attach">'+choices.join('')+'</div>');
    }
    if(openPanel==='options'){
      if(config){
        el.insertAdjacentHTML('beforeend','<div class="picker-setting"><span>'+(config==='mask'?'Open shutters':'Enabled exits')+'</span><div class="part-ports">'+
          part.ports.map((_,i)=>chip(directionLabel(heading(i),model.view),'data-port="'+i+'" data-field="'+config+'"',!!(variant[config]&(1<<i)))).join('')+'</div></div>');
        const masks=[15,0,1,2,4,8,3,5,6,9,10,12,7,11,13,14];
        el.insertAdjacentHTML('beforeend','<div class="part-quick" aria-label="Quick variations">'+masks.map(mask=>{
          const names=part.ports.flatMap((_,i)=>mask&(1<<i)?[sideNames[heading(i)][0]]:[]).join(' ');
          return chip(mask===15?'All':names||'None','data-variant="'+mask+'" data-field="'+config+'"',variant[config]===mask);
        }).join('')+'</div>');
      }
      if(part.type==='redirect')el.insertAdjacentHTML('beforeend','<div class="picker-setting"><span>Exit sequence</span><div class="part-ports">'+
        chip('Clockwise','data-order="cw"',!ccw)+chip('Counterclockwise','data-order="ccw"',ccw)+'</div></div>');
      if(source){
        el.insertAdjacentHTML('beforeend','<label class="picker-count">Marbles <input type="number" min="1" max="120" value="'+variant.count+'" data-custom-count></label>'+
          '<div class="part-quick" aria-label="Quick marble counts">'+[1,8,16,32,64,120].map(count=>chip(count,'data-count="'+count+'"',variant.count===count)).join('')+'</div>');
      }
      if(part.type==='drop'){
        el.insertAdjacentHTML('beforeend','<div class="picker-setting"><span>Drop direction</span><div class="part-ports">'+
          chip('Straight down','data-drop-direction="-1"',variant.dropDirection===-1)+
          [0,1,2,3].map(dir=>chip(directionLabel(headingFor(piece,dir),model.view),'data-drop-direction="'+dir+'"',variant.dropDirection===dir)).join('')+'</div></div>');
      }
      for(const setting of part.settings??[]){
        const {field,label,min,max,options}=setting;
        const current=optionValue(piece,field);
        if(options){
          el.insertAdjacentHTML('beforeend','<div class="picker-setting"><span>'+label+'</span><div class="part-ports">'+options.map(([value,text])=>{
            const name=typeof text==='number'?directionLabel(headingFor(piece,text),model.view):text;
            return chip(name,'data-machine="'+field+'" data-value="'+value+'"',current===value);
          }).join('')+'</div></div>');
        }else el.insertAdjacentHTML('beforeend','<label class="picker-count">'+label+' <input type="number" min="'+min+'" max="'+max+'" value="'+current+'" data-machine-input="'+field+'"></label>');
      }
      if(part.type==='portalIn')el.insertAdjacentHTML('beforeend','<small class="picker-message">After placing, use Portal link to choose an exit brick.</small>');
      if(repeatable){
        el.insertAdjacentHTML('beforeend','<label class="picker-count" title="Places these pieces in a connected line">Replicate along <input type="number" min="1" max="32" value="'+variant.repeat+'" data-repeat-count></label>'+
          (variant.repeat>1&&!model.filterEnd&&tool?.end==null?'<div class="part-ports" aria-label="Repeat towards">'+
            [0,1].map(i=>chip(endLabel(i),'data-repeat-end="'+i+'"',variant.repeatEnd===i)).join('')+'</div>':''));
      }
    }
    if(openPanel==='colour'){
      el.insertAdjacentHTML('beforeend','<div class="swatches">'+colors.map(item=>swatch(item,color)).join('')+'</div>'+
        '<div class="picker-actions"><button type="button" class="button" data-default-colour="'+color+'">Use for this part type</button>'+
        '<button type="button" class="button" data-reset-colour>Use default</button></div>');
    }
    return el;
  }
  function render(force=false){
    if(drag?.started)return;
    const model=game.state();
    if(model.tool?.kind===chosen)orientations.set(chosen,model.tool.r);
    if(model.filterEnd!==filterKey){
      filterKey=model.filterEnd;showUnavailable=null;
      if(filterKey){
        primary='all';root.scrollTop=0;
        if(chosen&&!kindOptions(chosen).some(variant=>game.catalogueFits(chosen,variant)))chosen=null;
      }
    }
    const stamp=JSON.stringify([chosen,primary,openPanel,model.playing,model.tool?.kind,model.tool?.r,model.tool?.end,model.world.palette,model.view.rotation,model.view.top,model.view.showIgnored,model.filterEnd,rotateDirection(),variantFor(chosen)]);
    if(!force&&signature===stamp&&(!model.filterEnd||lastWorld===model.revision))return;
    signature=stamp;lastWorld=model.revision;
    filterTarget.hidden=!model.filterEnd;
    filterTarget.querySelector('strong').textContent=model.filterLabel??'';
    const y=root.scrollTop;
    const focus=root.contains(document.activeElement)?document.activeElement:null;
    const focusData=focus?Object.entries(focus.dataset):[];
    root.replaceChildren();
    const fitting=[],excluded=[];
    for(const item of catalogParts){
      if(primary!=='all'&&!item.tags.some(tag=>tag.toLowerCase()===primary))continue;
      const end=model.tool?.kind===item.kind?model.tool.end:null;
      const fits=kindOptions(item.kind).find(variant=>game.catalogueFits(item.kind,variant,end));
      if(fits||!model.filterEnd)fitting.push({item,fits,reason:''});
      else excluded.push({item,fits,reason:game.catalogueReason(item.kind,variantFor(item.kind),end)});
    }
    const show=showUnavailable??fitting.length===0;
    unavailable.hidden=!model.filterEnd||!excluded.length;
    unavailable.setAttribute('aria-pressed',String(show));
    unavailable.textContent=(show?'Hide':'Show')+' unavailable parts'+(excluded.length?' ('+excluded.length+')':'');
    const detail=filterTarget.querySelector('small');
    detail.textContent=model.filterProblem||fitting.length+(fitting.length===1?' part fits':' parts fit');
    for(const {item,fits,reason} of [...fitting,...excluded.filter(({item})=>show||item.kind===chosen)]){
      root.append(cardFor(item.kind,item.part,item.tags,model,fits,reason));
    }
    if(!root.childElementCount)root.innerHTML='<p class="empty-parts">'+(model.filterEnd?'No parts in this filter fit the selected end.':'No parts match this filter.')+'</p>';
    root.scrollTop=y;
    if(focusData.length){
      const replacement=[...root.querySelectorAll(focus.tagName)].find(el=>focusData.every(([key,value])=>el.dataset[key]===value));
      replacement?.focus({preventScroll:true});
    }
    for(const filter of filters.querySelectorAll('[data-filter]'))filter.setAttribute('aria-pressed',String(primary===filter.dataset.filter));
  }
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button||game.state().playing)return;
    const d=button.dataset;
    if(d.kind){
      if(suppressClick){suppressClick=false;return;}
      const tool=game.state().tool;
      if(chosen===d.kind&&tool?.kind===d.kind&&(pendingLeave||tool.armed||tool.end!=null)){
        pendingLeave=false;chosen=null;openPanel='connections';
        game.clearTool();render(true);return;
      }
      select(d.kind,mouseActivation(event));
      if(!parts[d.kind].ports.length&&openPanel==='connections'){openPanel='options';render(true);}
      revealOptions(d.kind);
    }else if(d.panel){openPanel=openPanel===d.panel?'':d.panel;render(true);revealOptions(chosen);}
    else if(d.end!==undefined){
      if(game.state().tool?.kind!==chosen)select(chosen,mouseActivation(event));
      game.chooseToolEnd(Number(d.end));
      hide();
    }
    else if(d.machine)setVariant({[d.machine]:Number(d.value)});
    else if(d.rotate!==undefined)rotateChoice(Number(d.rotate));
    else if('mirror' in d)setVariant({mirrored:!variantFor(chosen).mirrored});
    else if(d.swatch)setVariant({color:d.swatch});
    else if(d.defaultColour){game.paint(chosen,null,d.defaultColour);setVariant({color:null});}
    else if('resetColour' in d)setVariant({color:null});
    else if(d.port!==undefined)setVariant({[d.field]:variantFor(chosen)[d.field]^(1<<Number(d.port))});
    else if(d.variant!==undefined)setVariant({[d.field]:Number(d.variant)});
    else if(d.count!==undefined)setVariant({count:Number(d.count)});
    else if(d.order)setVariant({ccw:(d.order==='ccw')!==variantFor(chosen).mirrored});
    else if(d.dropDirection!==undefined)setVariant({dropDirection:Number(d.dropDirection)});
    else if(d.repeatEnd!==undefined)setVariant({repeatEnd:Number(d.repeatEnd)});
  });
  root.addEventListener('change',event=>{
    const input=event.target;
    if(input.matches('[data-machine-input]')){
      const field=input.dataset.machineInput;
      const value=normalizeSetting(chosen,field,input.valueAsNumber);
      input.value=value;setVariant({[field]:value});
    }else if(input.matches('[data-custom-count],[data-repeat-count]')){
      setVariant({[input.matches('[data-repeat-count]')?'repeat':'count']:Math.min(Number(input.max),Math.max(1,Math.round(Number(input.value))||1))});
    }
  });
  library.addEventListener('pointerleave',event=>{
    if(event.pointerType!=='mouse'||drag?.started||!pendingLeave)return;
    pendingLeave=false;
    game.setToolArmed(true);
  });
  library.addEventListener('pointerenter',event=>{
    if(event.pointerType!=='mouse'||drag?.started||!game.state().tool?.armed)return;
    pendingLeave=false;
    game.setToolArmed(false);
  });
  const over=event=>{
    const {left,right,top,bottom}=canvas.getBoundingClientRect();
    return event.clientX>=left&&event.clientX<right&&event.clientY>=top&&event.clientY<bottom
      &&!library.contains(document.elementFromPoint(event.clientX,event.clientY));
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
    const dx=Math.abs(event.clientX-drag.x),dy=Math.abs(event.clientY-drag.y);
    if(!drag.started&&dx>12&&dx>dy){
      drag.started=true;suppressClick=true;select(drag.kind,false);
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
    else if(started)game.setToolArmed(false);
    if(started){setTimeout(()=>{suppressClick=false;},0);render(true);}
  }
  root.addEventListener('pointerup',end);
  root.addEventListener('pointercancel',end);
  return {update:render,rotateChoice};
}
