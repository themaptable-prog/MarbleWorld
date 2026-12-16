import {actionPositions} from './control-layouts.js';

export const HOLD_DELAY=350;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

export function confirmPress(button,key,label,run){
  const now=performance.now();
  if(button.confirmation?.key===key&&button.confirmation.until>now){
    clearConfirmation(button);
    run();
    return;
  }
  clearConfirmation(button);
  button.confirmation={key,until:now+3000,timer:setTimeout(()=>clearConfirmation(button),3000),label};
  button.setAttribute('aria-label','Confirm '+label.toLowerCase());
  button.title='Press again to confirm';
  button.classList.add('confirming');
}
function clearConfirmation(button){
  if(!button.confirmation)return;
  const {timer,label}=button.confirmation;
  clearTimeout(timer);delete button.confirmation;
  button.classList.remove('confirming');
  button.setAttribute('aria-label',label);button.title=label;
}

export function bindDragHandle(button,handle){
  let gesture=null,skipClick=false;
  button.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    skipClick=false;event.stopPropagation();
    gesture={id:event.pointerId,x:event.clientX,y:event.clientY,started:false};
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener('pointermove',event=>{
    if(!gesture||gesture.id!==event.pointerId)return;
    const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
    if(!gesture.started&&Math.hypot(dx,dy)<7)return;
    if(!gesture.started){
      gesture.started=handle.start?.(gesture.x,gesture.y)!==false;
      skipClick=true;
    }
    if(gesture.started)handle.move?.(event.clientX,event.clientY,dx,dy);
  });
  const finish=event=>{
    if(!gesture||gesture.id!==event.pointerId)return;
    const started=gesture.started;gesture=null;
    if(started)handle.finish?.(event.type==='pointerup');
  };
  for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,finish);
  button.addEventListener('click',event=>{
    if(skipClick){event.stopImmediatePropagation();skipClick=false;}
  },true);
}

export function createMarkingMenu(container,{icon,mode=()=> 'orbit'}){
  const overlay=document.createElement('div');
  overlay.className='marking-web';
  overlay.hidden=true;
  overlay.setAttribute('role','group');
  overlay.setAttribute('aria-label','Action web');
  container.append(overlay);
  const entries=new Map(), visited=new Set();
  let active=null, branch=[], hot=null, openSerial=0;
  const position=(element,point)=>{
    element.style.left=point[0]+'px';element.style.top=point[1]+'px';
  };
  const toLocal=(x,y)=>{
    const rect=container.getBoundingClientRect();
    return [x-rect.left,y-rect.top];
  };
  function nodesAt(entriesForLevel,start,depth,path,avoid,outward){
    if(!entriesForLevel.length)return;
    const bounds={width:container.clientWidth,height:container.clientHeight,...active.bounds};
    const points=actionPositions(start,entriesForLevel.length,bounds,mode(),avoid,outward);
    let child;
    entriesForLevel.forEach((action,i)=>{
      const key=[...path,action.id].join('/');
      const point=points[i];
      const entry=renderNode({action,key,point,depth});
      if(branch[depth]===action.id)child=entry;
    });
    if(child?.action.children){
      const angle=Math.atan2(child.point[1]-start[1],child.point[0]-start[0]);
      nodesAt(child.action.children(),child.point,depth+1,[...path,child.action.id],[start,...avoid,...points.filter(point=>point!==child.point)],angle);
    }
  }
  function animate(node,effect){
    if(!effect||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const shape=node.querySelector('.web-icon');
    if(!shape?.animate)return;
    shape.getAnimations?.().forEach(animation=>animation.cancel());
    const poses={
      rotate:['rotate(0deg)','rotate(65deg)','rotate(0deg)'],
      height:['translateY(0)','translateY(-6px)','translateY(5px)','translateY(0)'],
      move:['translate(0,0)','translate(5px,-4px)','translate(0,0)'],
      snap:['scale(1)','scale(1.25)','scale(1)']
    };
    shape.animate((poses[effect]??poses.snap).map(transform=>({transform})),{duration:380,easing:'ease-out'});
  }
  function removeEntry(entry){
    clearConfirmation(entry.button);
    entry.button.remove();entry.expander?.remove();
  }
  function renderNode({action,key,point,depth}){
    let entry=entries.get(key);
    const signature=[action.icon,action.label,!!action.children,!!action.run,!!action.handle].join('|');
    if(entry&&entry.signature!==signature){
      removeEntry(entry);entries.delete(key);entry=null;
    }
    if(!entry){
      const button=document.createElement('button');
      button.type='button';button.className='web-action';
      button.innerHTML='<span class="web-icon">'+icon(action.icon)+'</span><span class="web-text"></span><span class="web-dots" aria-hidden="true">•••</span>';
      button.querySelector('.web-text').textContent=action.label;
      button.addEventListener('click',event=>invoke(key,event.detail===0));
      button.addEventListener('pointerdown',()=>animate(button,entries.get(key)?.action.effect));
      button.addEventListener('pointerenter',()=>entries.get(key)?.action.preview?.(true));
      button.addEventListener('pointerleave',()=>entries.get(key)?.action.preview?.(false));
      button.addEventListener('blur',()=>entries.get(key)?.action.preview?.(false));
      button.addEventListener('focus',()=>{if(button.matches(':focus-visible')){animate(button,entries.get(key)?.action.effect);entries.get(key)?.action.preview?.(true);}});
      if(action.handle)bindDragHandle(button,{
        start:(...a)=>entries.get(key)?.action.handle.start?.(...a),
        move:(...a)=>entries.get(key)?.action.handle.move?.(...a),
        finish:(...a)=>entries.get(key)?.action.handle.finish?.(...a)
      });
      overlay.append(button);
      let expander;
      if(action.children&&action.run){
        expander=document.createElement('button');
        expander.type='button';expander.className='web-expander';
        expander.innerHTML=icon('down');
        expander.addEventListener('click',event=>invoke(key,event.detail===0,true));
        overlay.append(expander);
      }
      entry={button,expander,signature};entries.set(key,entry);
    }
    Object.assign(entry,{action,key,point,depth,use:openSerial});
    const {button,expander}=entry;
    if(!button.confirmation){
      button.title=action.title??action.label;
      button.setAttribute('aria-label',action.title??action.label);
    }
    const branchButton=expander??button;
    if(expander){
      expander.title=action.expandLabel;expander.setAttribute('aria-label',action.expandLabel);
      const side=point[0]+40<container.clientWidth?1:-1;
      position(expander,[point[0]+side*33,point[1]-11]);
    }
    if(action.children){
      branchButton.setAttribute('aria-haspopup','true');
      branchButton.setAttribute('aria-expanded',branch[depth]===action.id);
    }else {
      branchButton.removeAttribute('aria-haspopup');branchButton.removeAttribute('aria-expanded');
    }
    if(typeof action.pressed==='boolean')button.setAttribute('aria-pressed',action.pressed);
    else button.removeAttribute('aria-pressed');
    if(Number.isFinite(action.angle))button.style.setProperty('--heading',action.angle+'rad');
    button.classList.toggle('unvisited',!!action.children&&!action.run&&!visited.has(key));
    button.classList.toggle('danger',!!action.danger);
    button.classList.toggle('handle',!!action.handle);
    button.classList.toggle('hot',key===hot);
    button.classList.toggle('branch-open',branch[depth]===action.id);
    position(button,point);
    return entry;
  }
  function refresh(){
    if(!active)return;
    openSerial++;
    nodesAt(active.actions(),active.anchor,0,[],active.avoid??[]);
    for(const [key,entry] of entries){
      if(entry.use===openSerial)continue;
      removeEntry(entry);entries.delete(key);
    }
  }
  function open(spec){
    if(active?.id!==spec.id){
      branch=[];hot=null;visited.clear();
      for(const entry of entries.values())clearConfirmation(entry.button);
    }
    active=spec;overlay.hidden=false;refresh();
  }
  function close(){
    if(!active)return false;
    active=null;branch=[];hot=null;overlay.hidden=true;
    for(const entry of entries.values())removeEntry(entry);
    entries.clear();
    return true;
  }
  function invoke(key,keyboard=false,expand=false){
    const entry=entries.get(key);
    if(!entry)return;
    if(entry.action.children&&(!entry.action.run||expand)){
      visited.add(key);
      const path=key.split('/');
      branch=branch[entry.depth]===entry.action.id?path.slice(0,-1):path;
      hot=null;refresh();
      if(keyboard&&branch[entry.depth]===entry.action.id){
        [...entries.values()].find(child=>child.key.startsWith(key+'/')&&child.depth===entry.depth+1)?.button.focus();
      }
    }else if(entry.action.run){
      animate(entry.button,entry.action.effect);
      const {action}=entry;
      if(action.closeBranch){branch=branch.slice(0,entry.depth-1);hot=null;}
      if(action.confirm)confirmPress(entry.button,active.id,action.label,action.run);
      else action.run();
      if(action.closeBranch)refresh();
    }
  }
  function trace(clientX,clientY){
    if(!active)return;
    const point=toLocal(clientX,clientY);
    const nearby=[...entries.values()].filter(entry=>distance(entry.point,point)<=39);
    nearby.sort((a,b)=>distance(a.point,point)-distance(b.point,point)||b.depth-a.depth);
    const entry=nearby[0];
    const key=entry?.key??null;
    if(hot===key)return;
    entries.get(hot)?.action.preview?.(false);
    hot=key;
    entry?.action.preview?.(true);
    if(entry?.action.children&&branch[entry.depth]!==entry.action.id){
      visited.add(key);branch=key.split('/');
    }
    refresh();
  }
  function release(clientX,clientY){
    if(!active)return false;
    trace(clientX,clientY);
    const entry=entries.get(hot);hot=null;
    if(entry&&(!entry.action.children||entry.action.run)){invoke(entry.key);return true;}
    refresh();return false;
  }
  return {open,close,refresh,trace,release,invoke,toLocal,element:overlay,get current(){return active?.id??null;}};
}
