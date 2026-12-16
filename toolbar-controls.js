import {createMarkingMenu,HOLD_DELAY} from './marking-menu.js';

export function createToolbarControls(root,options){
  const layer=document.createElement('div');
  layer.className='toolbar-web-layer';
  root.append(layer);
  const web=createMarkingMenu(layer,options);
  web.element.id='toolbarActionWeb';
  let trigger=null, activeActions=null;
  function close(restoreFocus=false){
    if(!trigger)return false;
    const button=trigger;
    trigger=null;activeActions=null;
    button.setAttribute('aria-expanded','false');
    web.close();root.classList.remove('toolbar-open');
    if(restoreFocus)button.focus();
    return true;
  }
  function refresh(){
    if(!trigger)return;
    const box=trigger.getBoundingClientRect();
    const origin=web.toLocal(box.left+box.width/2,box.top+box.height/2);
    web.open({id:trigger.id,anchor:origin,actions:activeActions});
  }
  function open(button,actions,keyboard=false){
    if(trigger!==button)close();
    trigger=button;activeActions=actions;
    button.setAttribute('aria-expanded','true');root.classList.add('toolbar-open');
    refresh();
    if(keyboard)web.element.querySelector('button')?.focus();
  }
  function bind(button,actions,drag){
    button.classList.add('web-trigger');
    button.setAttribute('aria-expanded','false');
    button.setAttribute('aria-controls',web.element.id);
    button.title=button.title||'Tap for actions. Hold and slide along a strand.';
    let gesture,skipClick=false;
    button.addEventListener('pointerdown',event=>{
      if(event.button!==0)return;
      event.stopPropagation();
      skipClick=false;
      const current={id:event.pointerId,x:event.clientX,y:event.clientY,held:false,moving:false};
      gesture=current;
      button.setPointerCapture(event.pointerId);
      current.timer=setTimeout(()=>{
        if(gesture!==current||current.moving)return;
        current.held=true;open(button,actions);
      },HOLD_DELAY);
    });
    button.addEventListener('pointermove',event=>{
      if(!gesture||gesture.id!==event.pointerId)return;
      if(gesture.held){web.trace(event.clientX,event.clientY);return;}
      const dy=event.clientY-gesture.y;
      if(!gesture.moving&&Math.hypot(event.clientX-gesture.x,dy)>9){
        clearTimeout(gesture.timer);gesture.moving=true;
        if(drag){close();drag.start();}
      }
      if(gesture.moving&&drag)drag.move(dy);
    });
    const finish=event=>{
      if(!gesture||gesture.id!==event.pointerId)return;
      const current=gesture;gesture=null;clearTimeout(current.timer);
      if(current.held||current.moving)skipClick=true;
      if(current.held&&event.type==='pointerup')web.release(event.clientX,event.clientY);
    };
    for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,finish);
    button.addEventListener('click',event=>{
      if(skipClick&&event.detail){skipClick=false;return;}
      skipClick=false;
      if(trigger===button){close();return;}
      open(button,actions,event.detail===0);
    });
  }
  root.addEventListener('pointerdown',event=>{
    if(trigger&&!trigger.contains(event.target)&&!web.element.contains(event.target))close();
  });
  return {bind,close,refresh};
}
