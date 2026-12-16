import {parts,colors,effects,names,sideNames,clone,clamp,rotation,key,cellsFor,portsFor,portState,blocked,snapChoices,indexes,makePiece,pieceColor,starterWorld,parseWorld,Run} from './world.js';
import {Board,camera,drawIcon} from './render.js';

const $=id=>document.getElementById(id);
const icons={
  folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  marble:'<circle cx="12" cy="12" r="8"/><path d="M4 14c4 3 7 2 9-2s4-5 7-3M9 7l1-.5"/>',
  fullscreen:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
  pointer:'<path d="m6 3 13 9-6 1-3 6z"/>',
  undo:'<path d="M8 7 4 11l4 4m-4-4h10a5 5 0 0 1 5 5v1"/>',
  redo:'<path d="m16 7 4 4-4 4m4-4H10a5 5 0 0 0-5 5v1"/>',
  connections:'<path d="M8 8l3 3m2 2 3 3"/><circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m15 6 3 3m0-3-3 3M6 15l3 3m0-3-3 3"/>',
  reset:'<path d="M4 6v5h5m-4-.3A7 7 0 1 1 6 17"/>',
  play:'<path d="m8 5 12 7-12 7z" fill="currentColor" stroke-width="1"/>',
  pause:'<path d="M9 5v14m6-14v14" stroke-width="3"/>',
  paint:'<path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1.7-3c-.6-1 .1-2 1.3-2h2a3 3 0 0 0 3-3 9 9 0 0 0-9-10Z"/><path d="M7 10h.01M10 7h.01M15 7h.01M17.5 11h.01" stroke-width="3"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  turnLeft:'<path d="M5 4v5h5m-5 0a8 8 0 1 1 0 7"/>',
  turnRight:'<path d="M19 4v5h-5m5 0a8 8 0 1 0 0 7"/>',
  isometric:'<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>',
  top:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 4v16M4 12h16"/>',
  up:'<path d="m6 14 6-6 6 6"/>',
  down:'<path d="m6 10 6 6 6-6"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  minus:'<path d="M5 12h14"/>',
  frame:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4"/><rect x="9" y="9" width="6" height="6" rx="1"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4.3 1.7c-1 1-1.8 1.3-1.8 2.6M12 16.5h.01"/>',
  parts:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7"/>',
  tune:'<path d="M4 7h4m4 0h8M4 12h9m4 0h3M4 17h3m4 0h9"/><circle cx="10" cy="7" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="17" r="2"/>',
  move:'<path d="M12 4v16m-4-12 4-4 4 4m-8 8 4 4 4-4"/>',
  check:'<path d="m5 12 4 4L19 6"/>'
};
const svg=(name)=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';
for(const ui of document.querySelectorAll('[data-icon]'))ui.insertAdjacentHTML('afterbegin',svg(ui.dataset.icon));
const escapeText=text=>String(text).replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const board=new Board($('board'));
const storageKey='marble-world.workspace.1', libraryKey='marble-world.saves.1';
function loadStorage(key,fallback){
  try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}
}
const cached=loadStorage(storageKey,null);
let world;
try{world=cached?parseWorld(cached.world):starterWorld();}catch{world=starterWorld();}
let map=indexes(world.pieces), title=typeof cached?.title==='string'?cached.title:'Cloud Run';
let saves=loadStorage(libraryKey,[]);
if(!Array.isArray(saves))saves=[];
const view={layer:0,showPlane:true,top:false,rotation:0,above:'solid',below:'outline',connections:false,scale:58,panX:0,panY:0,placing:false};
const preferences=cached?.view;
if(preferences){
  if(Number.isInteger(preferences.layer))view.layer=clamp(preferences.layer,-10000,10000);
  for(const k of ['showPlane','top','connections'])if(typeof preferences[k]==='boolean')view[k]=preferences[k];
  if(Number.isInteger(preferences.rotation))view.rotation=rotation(preferences.rotation);
  if(['solid','dim','transparent','hidden'].includes(preferences.above))view.above=preferences.above;
  if(['solid','dim','transparent','outline','hidden'].includes(preferences.below))view.below=preferences.below;
}
let history=[],future=[],chosen=null,tool=null,preview=null,hover=null,mouse=null,dragPlan=null;
let group='bricks', run=null, playing=false, complete=false, dirty=true, frameTime=0, runClock=0;
let toastTimer, persistTimer, storageHealthy=true, touchArmed=false, dismissDialog=null;
const current=()=>world.pieces.find(p=>p.id===chosen);
const requestDraw=()=>{dirty=true;};
function toast(message){
  const popup=$('dialog').open?$('dialogNotice'):$('toast');
  $('toast').hidden=true;
  clearTimeout(toastTimer);
  popup.textContent=message;popup.hidden=false;
  toastTimer=setTimeout(()=>{popup.hidden=true;},3200);
}
function storeWorld(){
  clearTimeout(persistTimer);
  try{
    const {layer,showPlane,top,rotation,above,below,connections}=view;
    localStorage.setItem(storageKey,JSON.stringify({world,title,view:{layer,showPlane,top,rotation,above,below,connections}}));
    storageHealthy=true;
  }catch{
    if(storageHealthy)toast('Autosave is unavailable. Export to save a copy.');
    storageHealthy=false;
  }
}
function deferSave(){clearTimeout(persistTimer);persistTimer=setTimeout(storeWorld,180);}
window.addEventListener('pagehide',storeWorld);
const snapshot=()=>({world:clone(world),title});
function clearRun(){run=null;playing=false;complete=false;runClock=0;}
function applyState(state){
  world=state.world;title=state.title;chosen=null;tool=null;preview=null;hover=null;touchArmed=false;
  clearRun();refresh();
}
function edit(callback){
  if(playing)return;
  history.push(snapshot());future.length=0;
  callback();
  clearRun();refresh();
}
function refresh(){
  map=indexes(world.pieces);
  hover=null;
  if(tool&&mouse&&!touchArmed)updatePreview();
  else if(!tool)preview=null;
  renderCatalog();updateUi();deferSave();requestDraw();
}
function undo(){
  if(playing||!history.length)return;
  future.push(snapshot());applyState(history.pop());
}
function redo(){
  if(playing||!future.length)return;
  history.push(snapshot());applyState(future.pop());
}
function drawCatalog(){
  const catalog=$('catalog');
  catalog.replaceChildren();
  for(const [kind,definition] of Object.entries(parts)){
    if(definition.group!==group)continue;
    const button=document.createElement('button');
    button.className='part-card';button.dataset.kind=kind;
    const image=document.createElement('canvas');image.setAttribute('aria-hidden','true');
    const label=document.createElement('b');label.textContent=definition.label;
    const detail=document.createElement('small');detail.textContent=definition.detail;
    button.append(image,label,detail);catalog.append(button);
    drawIcon(image,kind,world.palette[kind]||definition.color);
    button.addEventListener('click',()=>selectTool(kind));
  }
}
function renderCatalog(){
  drawCatalog();
  for(const button of document.querySelectorAll('.tab')){
    button.classList.toggle('active',button.dataset.group===group);
    button.setAttribute('aria-pressed',button.dataset.group===group);
  }
  updateCatalogControls();
}
function updateCatalogControls(){
  for(const card of document.querySelectorAll('.part-card')){
    card.classList.toggle('active',card.dataset.kind===tool?.kind);
    card.setAttribute('aria-pressed',card.dataset.kind===tool?.kind);
    card.disabled=playing;
  }
}

function selectTool(kind){
  if(playing)return;
  tool={kind,r:0,option:0,anchorKey:''};chosen=null;touchArmed=false;preview=null;
  $('library').classList.remove('shown');
  if(mouse)updatePreview();
  updateUi();requestDraw();
}
function selectHand(){
  tool=null;chosen=null;preview=null;hover=null;touchArmed=false;dragPlan=null;updateUi();requestDraw();
}
function updatePreview(){
  if(!tool||!mouse||!board.cam||playing){preview=null;hover=null;return;}
  const {kind}=tool;
  const hit=board.at(mouse.x,mouse.y);
  hover=board.portAt(mouse.x,mouse.y);
  if(hover){
    const id=hover.piece.id+':'+hover.index;
    const choices=snapChoices(kind,hover).sort((a,b)=>Number(blocked(a.piece,map))-Number(blocked(b.piece,map)));
    if(choices.length){
      if(tool.anchorKey!==id){tool.anchorKey=id;tool.option=Math.max(0,choices.findIndex(({piece})=>piece.r===tool.r&&!blocked(piece,map)));}
      const selection=choices[tool.option%choices.length].piece;
      preview={piece:selection,valid:!blocked(selection,map),anchored:true};
      return;
    }
  }
  tool.anchorKey='';
  let x,y,z=view.layer;
  const stack=parts[kind].brick&&hit&&parts[hit.kind].brick;
  if(stack){x=hit.x;y=hit.y;z=hit.z+1;}
  else [x,y]=board.cam.unproject(mouse.x,mouse.y,z).map(Math.round);
  const piece=makePiece('preview',kind,x,y,z,tool.r);
  preview={piece,valid:Math.abs(x)<=10000&&Math.abs(y)<=10000&&Math.abs(z)<=10000&&!blocked(piece,map),stack:!!stack};
}
function rotatePart(direction=1){
  if(playing)return;
  if(tool){
    if(tool.anchorKey&&hover){
      const options=snapChoices(tool.kind,hover).sort((a,b)=>Number(blocked(a.piece,map))-Number(blocked(b.piece,map)));
      if(options.length)tool.option=(tool.option+direction+options.length)%options.length;
    }else tool.r=rotation(tool.r+direction);
    updatePreview();updateUi();requestDraw();
    return;
  }
  const piece=current();
  if(!piece)return;
  const proposal={...piece,r:rotation(piece.r+direction)};
  if(blocked(proposal,map,new Set([piece.id]))){toast('Rotation overlaps another piece.');return;}
  edit(()=>{piece.r=proposal.r;});
}
function place(){
  if(!tool||playing||!preview)return;
  if(!preview.valid){toast('That space is occupied.');return;}
  if(world.pieces.length>=2500){toast('This world already has 2,500 pieces.');return;}
  const piece={...preview.piece,id:world.next};
  edit(()=>{
    world.pieces.push(piece);world.next++;chosen=piece.id;tool=null;preview=null;touchArmed=false;
  });
}
function remove(){
  const piece=current();
  if(!piece||playing)return;
  edit(()=>{world.pieces=world.pieces.filter(p=>p.id!==piece.id);chosen=null;});
}
function movement(piece,steps){
  const result={piece:{...piece,z:piece.z+steps},fill:[],removals:new Set(),valid:Math.abs(piece.z+steps)<=10000};
  if(parts[piece.kind].brick&&steps>0){
    for(let i=0;i<steps;i++)result.fill.push({...piece,id:'filler'+i,z:piece.z+i,liftParent:piece.id});
  }
  if(parts[piece.kind].brick&&steps<0){
    for(let i=-1;i>=steps;i--){
      const below=map.cells.get(key(piece.x,piece.y,piece.z+i));
      if(below&&below.liftParent===piece.id)result.removals.add(below.id);
    }
  }
  const excluded=new Set([piece.id,...result.removals]);
  result.valid=result.valid&&world.pieces.length+result.fill.length-result.removals.size<=2500&&
    ![result.piece,...result.fill].some(p=>blocked(p,map,excluded));
  return result;
}
function movePart(steps){
  const piece=current();
  if(!piece||playing||!steps)return;
  const plan=movement(piece,steps);
  if(!plan.valid){toast('That move overlaps a piece or exceeds the build limit.');return;}
  edit(()=>{
    piece.z=plan.piece.z;
    if(plan.removals.size)world.pieces=world.pieces.filter(p=>!plan.removals.has(p.id));
    for(const copy of plan.fill)world.pieces.push({...copy,id:world.next++});
  });
}
function dragHeight(event){
  if(playing||!current())return;
  const control=event.currentTarget;
  control.setPointerCapture(event.pointerId);
  const start=event.clientY,piece=current();
  let steps=0;
  const onMove=e=>{
    steps=clamp(Math.round((start-e.clientY)/28),-32,32);
    const plan=movement(piece,steps);
    dragPlan=steps?{piece:plan.piece,pieces:[plan.piece,...plan.fill],valid:plan.valid}:null;
    requestDraw();
  };
  const finish=e=>{
    control.removeEventListener('pointermove',onMove);
    control.removeEventListener('pointerup',finish);
    control.removeEventListener('pointercancel',finish);
    dragPlan=null;requestDraw();
    if(e.type==='pointerup'&&steps)movePart(steps);
  };
  control.addEventListener('pointermove',onMove);control.addEventListener('pointerup',finish);control.addEventListener('pointercancel',finish);
}
function actionButton(label,icon,handler,extra=''){
  const button=document.createElement('button');
  button.className='button icon-button '+extra;button.title=label;button.setAttribute('aria-label',label);
  button.innerHTML=svg(icon);
  if(handler)button.addEventListener('click',handler);
  return button;
}
let selectionKey='';
function updateSelection(){
  const piece=current();
  const signature=(playing?'playing':tool?'tool:'+tool.kind+':'+(preview?.valid?'yes':'no'):piece?'piece:'+piece.id+':'+piece.z:'empty');
  if(selectionKey===signature)return;
  selectionKey=signature;
  const panel=$('selection');panel.replaceChildren();panel.hidden=playing||!piece&&!tool;
  if(panel.hidden)return;
  const label=document.createElement('b');label.textContent=parts[(tool??piece).kind].label;panel.append(label);
  panel.append(actionButton('Rotate part (R)','turnRight',()=>rotatePart()));
  if(tool){
    const confirm=actionButton('Place preview (Enter)','check',place);
    confirm.disabled=!preview?.valid;
    panel.append(confirm,actionButton('Cancel placement','close',selectHand));
    return;
  }
  panel.append(actionButton('Raise one level','up',()=>movePart(1)));
  const handle=actionButton('Drag up or down to move through layers','move',null);
  handle.addEventListener('pointerdown',dragHeight);handle.style.touchAction='none';panel.append(handle);
  panel.append(actionButton('Lower one level','down',()=>movePart(-1)));
  panel.append(actionButton('Colour this piece','paint',()=>showPaint(piece.kind,piece.id)));
  if(['fall','redirect','starter'].includes(parts[piece.kind].type)) panel.append(actionButton('Piece settings','tune',()=>showPartSettings(piece.id)));
  panel.append(actionButton('Delete this piece (Delete)','trash',remove,'danger'));
}
function updateRunInfo(){
  const badge=$('runInfo');
  const text=run?(playing?'Running':complete?'Complete':'Paused')+' · '+run.caught+' caught'+(run.lost?' · '+run.lost+' lost':''):title;
  if(badge.textContent!==text)badge.textContent=text;
}
function updateUi(){
  $('undo').disabled=playing||!history.length;$('redo').disabled=playing||!future.length;
  $('resetRun').disabled=!run;$('hand').classList.toggle('active',!tool);
  $('hand').setAttribute('aria-pressed',!tool);$('connections').setAttribute('aria-pressed',view.connections);
  $('legend').hidden=!view.connections;
  $('board').classList.toggle('placing',!!tool&&!playing);view.placing=!!tool&&!playing;
  $('level').textContent=view.layer;
  $('cameraMode').innerHTML=svg(view.top?'top':'isometric')+(view.top?'Top-down':'Isometric');
  $('cameraMode').setAttribute('aria-pressed',view.top);
  $('play').innerHTML=svg(playing?'pause':'play')+(playing?'Pause':complete?'Run again':run?'Resume':'Run marbles');
  $('pieceCount').textContent=world.pieces.length+(world.pieces.length===1?' piece':' pieces');
  $('status').textContent=playing?'Marbles are running · Pause to edit':tool
    ?(preview?.anchored?'Snapped to a connection · Rotate to change orientation':'Tap a cell, brick top or connection to place')
    :current()?'Rotate, lift, colour or delete the selected piece':'Drag to pan · Scroll or pinch to zoom';
  updateRunInfo();updateCatalogControls();updateSelection();
}
function runAction(){
  if(playing){playing=false;updateUi();requestDraw();return;}
  if(!run||complete){
    if(!world.pieces.some(p=>p.kind==='starter')){toast('Add a Marble starter from Special.');return;}
    run=new Run(world,map);runClock=0;complete=false;
  }
  tool=null;preview=null;hover=null;touchArmed=false;dragPlan=null;
  playing=true;updateUi();requestDraw();
}
function zoom(factor,x=board.width*.5,y=board.height*.565){
  if(!board.cam)return;
  const oldScale=view.scale;
  view.scale=clamp(oldScale*factor,5,380);
  const ax=board.width*.5,ay=board.height*.565,ratio=view.scale/oldScale;
  view.panX=(view.panX+ax-x)*ratio-ax+x;
  view.panY=(view.panY+ay-y)*ratio-ay+y;
  requestDraw();
}
function setLayer(value){
  view.layer=clamp(Math.round(value),-10000,10000);
  if(tool)touchArmed=false;
  updateUi();requestDraw();deferSave();
}
function setCamera(change){
  const center=[board.width*.5,board.height*.565];
  const target=board.cam?.unproject(...center,view.layer);
  change();touchArmed=false;
  if(target){
    const updated=camera(board.width,board.height,view).project([...target,view.layer]);
    view.panX+=center[0]-updated[0];view.panY+=center[1]-updated[1];
  }
  updateUi();requestDraw();deferSave();
}
function fit(){
  board.size();
  let observed=[];
  for(const piece of world.pieces)observed.push(...cellsFor(piece).flatMap(([x,y,z])=>[[x-.5,y-.5,z],[x+.5,y+.5,z+1],[x-.5,y+.5,z],[x+.5,y-.5,z+1]]));
  if(!observed.length)observed=[[-3,-3,view.layer],[3,3,view.layer]];
  const unit=camera(0,0,{...view,panX:0,panY:0,scale:1});
  const projected=observed.map(unit.project);
  const xs=projected.map(a=>a[0]),ys=projected.map(a=>a[1]);
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  view.scale=clamp(Math.min((board.width-55)/(right-left+1.4),(board.height-80)/(bottom-top+1.6),100)*.88,5,120);
  view.panX=-(left+right)*view.scale/2;
  view.panY=-(top+bottom)*view.scale/2-board.height*.035;
  requestDraw();
}
function projectAfterView(){
  board.draw(world,map,view,run,dragPlan??preview,current(),hover,runClock);
}
function frame(time){
  const elapsed=frameTime?clamp((time-frameTime)/1000,0,.05):0;frameTime=time;
  if(playing&&run){
    const sections=Math.max(1,Math.ceil(elapsed/.0125));
    for(let i=0;i<sections;i++)run.update(elapsed/sections);
    runClock+=elapsed;dirty=true;
    updateRunInfo();
    if(!run.remaining&&run.balls.every(ball=>ball.mode==='stopped')){
      playing=false;complete=true;updateUi();toast('Run complete · '+run.caught+' caught'+(run.lost?' · '+run.lost+' lost':''));
    }
  }
  if(dirty){
    projectAfterView();
    if(tool&&mouse&&!touchArmed&&!pointerMoved&&pointers.size===0){
      updatePreview();projectAfterView();updateSelection();
    }
    dirty=false;
  }
  requestAnimationFrame(frame);
}

const pointers=new Map();
let pinch=null,pointerMoved=false,panning=false,spaceHeld=false,dragged=false;
function pointerPosition(event){
  const rect=$('board').getBoundingClientRect();
  return {x:event.clientX-rect.left,y:event.clientY-rect.top};
}
function touchPreviewSignature(){
  const p=preview?.piece;
  return p?[p.kind,p.x,p.y,p.z,p.r].join(','):'';
}
$('board').addEventListener('pointerdown',event=>{
  if(event.button>2)return;
  const position=pointerPosition(event);
  $('board').setPointerCapture(event.pointerId);
  pointers.set(event.pointerId,{start:position,last:position});
  if(pointers.size===1){
    pointerMoved=false;dragged=false;panning=!tool||playing||spaceHeld||event.button!==0;
  }else{
    const [a,b]=[...pointers.values()].map(p=>p.last);
    pinch={x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
    dragged=true;touchArmed=false;
  }
});
$('board').addEventListener('pointermove',event=>{
  const at=pointerPosition(event),pointer=pointers.get(event.pointerId);
  if(pointer&&pointers.size>1){
    pointer.last=at;
    const [a,b]=[...pointers.values()].map(p=>p.last);
    const next={x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
    if(pinch){
      zoom(next.d/(pinch.d||1),pinch.x,pinch.y);
      view.panX+=next.x-pinch.x;view.panY+=next.y-pinch.y;
    }
    pinch=next;pointerMoved=true;requestDraw();return;
  }
  if(pointer){
    const moved=Math.hypot(at.x-pointer.start.x,at.y-pointer.start.y)>5;
    if(moved)pointerMoved=true;
    if(panning&&pointerMoved){
      const prev=dragged?pointer.last:pointer.start;
      view.panX+=at.x-prev.x;view.panY+=at.y-prev.y;
      dragged=true;pointer.last=at;
      $('board').classList.add('dragging');
      mouse=null;preview=null;requestDraw();return;
    }
    pointer.last=at;
  }
  if(event.pointerType!=='touch'||pointerMoved){
    mouse=at;touchArmed=false;
    if(tool){updatePreview();updateUi();requestDraw();}
  }
});
function endPointer(event){
  if(!pointers.has(event.pointerId))return;
  pointers.delete(event.pointerId);
  if(pointers.size){pinch=null;dragged=true;return;}
  $('board').classList.remove('dragging');
  if(!dragged&&event.type==='pointerup'&&event.button===0&&!playing){
    const at=pointerPosition(event);
    if(tool){
      const before=touchPreviewSignature();
      mouse=at;updatePreview();
      if(event.pointerType==='touch'&&(!touchArmed||before!==touchPreviewSignature())){
        touchArmed=true;
        updateUi();requestDraw();
      }else place();
    }else{
      chosen=board.at(at.x,at.y)?.id??null;
      updateUi();requestDraw();
    }
  }
  dragged=false;panning=false;pointerMoved=false;
}
$('board').addEventListener('pointerup',endPointer);
$('board').addEventListener('pointercancel',endPointer);
$('board').addEventListener('wheel',event=>{
  event.preventDefault();
  const at=pointerPosition(event);zoom(Math.exp(-event.deltaY*.0015),at.x,at.y);
},{passive:false});
$('board').addEventListener('contextmenu',event=>event.preventDefault());

const dialog=$('dialog');
function showDialog(label,html,onClose){
  const body=$('dialogContent');dismissDialog=onClose;
  body.innerHTML='<div class="dialog-inner"><div class="dialog-heading"><h2>'+escapeText(label)+'</h2><button type="button" id="dismiss" class="button icon-button" aria-label="Close">'+svg('close')+'</button></div>'+html+'<div id="dialogNotice" class="dialog-notice" role="status" hidden></div></div>';
  $('dismiss').onclick=()=>dialog.close();
  if(!dialog.open)dialog.showModal();
}
dialog.addEventListener('close',()=>{dismissDialog?.();dismissDialog=null;});
dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
const optionList=(options,value)=>options.map(([v,label])=>'<option value="'+escapeText(v)+'"'+(v===value?' selected':'')+'>'+escapeText(label)+'</option>').join('');
function showLayers(){
  const options=[['solid','Full colour'],['dim','Dimmed'],['transparent','Transparent'],['hidden','Hidden']];
  showDialog('Layers & scenery',
    '<div class="fields"><label class="field inline">Show placement plane<input type="checkbox" id="showPlane"'+(view.showPlane?' checked':'')+'></label>'+
    '<label class="field">Above active layer<select id="aboveStyle">'+optionList(options,view.above)+'</select></label>'+
    '<label class="field">Below active layer<select id="belowStyle">'+optionList([...options.slice(0,3),['outline','Dashed outlines'],options[3]],view.below)+'</select></label>'+
    '<label class="field">Scenery<select id="theme"'+(playing?' disabled':'')+'>'+optionList([['clouds','Sun & clouds'],['construction','Construction yard'],['laser','Night laser tag']],world.theme)+'</select></label></div>');
  for(const [id,prop] of [['aboveStyle','above'],['belowStyle','below'],['showPlane','showPlane']]){
    $(id).onchange=event=>{
      view[prop]=id==='showPlane'?event.target.checked:event.target.value;
      deferSave();requestDraw();
    };
  }
  $('theme').onchange=e=>edit(()=>{world.theme=e.target.value;});
}
function showLevel(){
  showDialog('Go to layer','<form id="layerForm"><label class="field">Placement layer<input id="layerInput" type="number" min="-10000" max="10000" value="'+view.layer+'" required></label><div class="dialog-buttons"><button class="button primary">Set layer</button></div></form>');
  $('layerForm').onsubmit=event=>{event.preventDefault();setLayer(Number($('layerInput').value));dialog.close();};
}
function showPaint(kind,id){
  if(playing){toast('Pause to change part colours.');return;}
  const piece=()=>world.pieces.find(p=>p.id===id);
  const target=piece();
  kind=kind||tool?.kind||current()?.kind||'brickStraight';
  const selectedColor=target?pieceColor(world,target):world.palette[kind]||parts[kind].color;
  const controls=target?'<p>Applies to this '+escapeText(parts[kind].label.toLowerCase())+'.</p>'
    :'<label class="field">Part type<select id="paintType">'+optionList(Object.entries(parts).map(([key,part])=>[key,part.label]),kind)+'</select></label><p>Applies to all '+escapeText(parts[kind].label.toLowerCase())+' pieces using the default colour.</p>';
  showDialog(target?'Piece colour':'Part colours',controls+'<div class="swatches">'+colors.map((color,i)=>'<button type="button" class="swatch'+(color===selectedColor?' selected':'')+'" data-color="'+color+'" style="background:'+color+'" aria-label="Colour '+(i+1)+' '+color+'" title="'+color+'">'+(color===selectedColor?'✓':'')+'</button>').join('')+'</div><div class="dialog-buttons"><button class="button" id="clearPaint">'+(target?'Use part colour':'Restore original colour')+'</button></div>');
  if($('paintType'))$('paintType').onchange=e=>showPaint(e.target.value);
  for(const button of document.querySelectorAll('.swatch'))button.onclick=()=>{
    edit(()=>{if(piece())piece().color=button.dataset.color;else world.palette[kind]=button.dataset.color;});
    showPaint(kind,id);
  };
  $('clearPaint').onclick=()=>{
    edit(()=>{if(piece())delete piece().color;else delete world.palette[kind];});
    showPaint(kind,id);
  };
}
function showPartSettings(id){
  const piece=world.pieces.find(p=>p.id===id);
  if(!piece||playing)return;
  const data=parts[piece.kind];
  let markup='';
  if(data.type==='starter')markup='<label class="field">Marbles loaded<input id="marbleCount" type="number" min="1" max="120" value="'+piece.count+'"></label>';
  else {
    const redirect=data.type==='redirect',field=redirect?'exits':'mask';
    markup='<p>'+(redirect?'Choose which sides marbles can exit.':'Open or close each side entry.')+'</p><div class="fields">'+sideNames.map((_,i)=>'<label class="field inline">'+sideNames[rotation(i+piece.r)]+'<input type="checkbox" data-side="'+i+'"'+(piece[field]&(1<<i)?' checked':'')+'></label>').join('')+'</div>';
    if(redirect)markup+='<label class="field">Exit sequence<select id="redirectOrder">'+optionList([['cw','Clockwise'],['ccw','Anticlockwise']],piece.ccw?'ccw':'cw')+'</select></label>';
  }
  showDialog(data.label,markup);
  if($('marbleCount'))$('marbleCount').onchange=e=>{
    const count=clamp(Math.round(Number(e.target.value))||1,1,120);e.target.value=count;
    if(piece.count!==count)edit(()=>{piece.count=count;});
  };
  for(const choice of document.querySelectorAll('[data-side]')){
    choice.onchange=e=>{
      const field=data.type==='redirect'?'exits':'mask', bit=1<<Number(e.target.dataset.side);
      edit(()=>{piece[field]=e.target.checked?piece[field]|bit:piece[field]&~bit;});
    };
  }
  if($('redirectOrder'))$('redirectOrder').onchange=e=>edit(()=>{piece.ccw=e.target.value==='ccw';});
}
function showSets(){
  if(playing){toast('Pause to change marble sets.');return;}
  const set=world.sets[world.set];
  showDialog('Marble sets','<div class="fields"><label class="field">Active set<select id="marbleSet">'+optionList(world.sets.map((item,i)=>[String(i),item.name]),String(world.set))+'</select></label><label class="field">Set name<input id="setName" maxlength="35" value="'+escapeText(set.name)+'"></label></div>'+
    '<div class="set-list">'+set.marbles.map((entry,i)=>'<div class="set-row"><input type="color" value="'+entry.color+'" data-marble-color="'+i+'" aria-label="Marble '+(i+1)+' colour"><select aria-label="Marble '+(i+1)+' effect" data-effect="'+i+'">'+optionList(effects.map(effect=>[effect,names[effect]]),entry.effect)+'</select><button class="button icon-button" data-delete-marble="'+i+'" aria-label="Remove marble '+(i+1)+'"'+(set.marbles.length<2?' disabled':'')+'>'+svg('trash')+'</button></div>').join('')+'</div>'+
    '<div class="dialog-buttons"><button id="newMarble" class="button"'+(set.marbles.length>=32?' disabled':'')+'>Add marble</button><button id="newSet" class="button primary"'+(world.sets.length>=64?' disabled':'')+'>New set</button><button id="removeSet" class="button"'+(world.sets.length<2?' disabled':'')+'>Delete set</button></div>');
  $('marbleSet').onchange=e=>{edit(()=>{world.set=Number(e.target.value);});showSets();};
  $('setName').onchange=e=>{
    const name=e.target.value.trim()||set.name;
    if(name!==set.name){edit(()=>{set.name=name;});$('marbleSet').selectedOptions[0].textContent=name;}
    e.target.value=name;
  };
  for(const input of document.querySelectorAll('[data-marble-color]'))input.onchange=e=>edit(()=>{set.marbles[e.target.dataset.marbleColor].color=e.target.value;});
  for(const input of document.querySelectorAll('[data-effect]'))input.onchange=e=>edit(()=>{set.marbles[e.target.dataset.effect].effect=e.target.value;});
  for(const button of document.querySelectorAll('[data-delete-marble]')){
    button.onclick=()=>{edit(()=>{set.marbles.splice(Number(button.dataset.deleteMarble),1);});showSets();};
  }
  $('newMarble').onclick=()=>{edit(()=>{set.marbles.push({color:colors[(set.marbles.length*3+5)%colors.length],effect:'plain'});});showSets();};
  $('newSet').onclick=()=>{
    edit(()=>{world.sets.push({name:'Custom set '+(world.sets.length+1),marbles:clone(set.marbles)});world.set=world.sets.length-1;});
    showSets();$('setName').focus();$('setName').select();
  };
  $('removeSet').onclick=()=>{edit(()=>{world.sets.splice(world.set,1);world.set=clamp(world.set,0,world.sets.length-1);});showSets();};
}
function exportWorld(){
  const payload={format:'marble-world',version:1,title,world};
  const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
  const anchor=document.createElement('a');
  anchor.href=url;anchor.download=(title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'marble-world')+'.marbleworld.json';
  anchor.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
function changeWorld(replacement,name){
  if(playing)return;
  edit(()=>{world=replacement;title=name;chosen=null;tool=null;touchArmed=false;preview=null;});
  dialog.close();fit();
}
function showWorld(){
  const saveOptions=saves.map((save,i)=>[String(i),String(save.title??'Saved world')]);
  showDialog('World',
    '<label class="field">World name<input id="worldName" value="'+escapeText(title)+'" maxlength="60"'+(playing?' disabled':'')+'></label><div class="dialog-buttons">'+
    '<button id="saveWorld" class="button primary">Save world</button><button id="exportWorld" class="button">Export file</button><button id="chooseImport" class="button"'+(playing?' disabled':'')+'>Import file</button></div>'+
    '<div class="dialog-buttons"><button id="blankWorld" class="button"'+(playing?' disabled':'')+'>New blank world</button><button id="demoWorld" class="button"'+(playing?' disabled':'')+'>Open sample</button></div>'+
    (saves.length?'<div class="dialog-buttons"><label class="field">Saved worlds<select id="savedWorlds">'+optionList(saveOptions,'0')+'</select></label><button id="loadWorld" class="button"'+(playing?' disabled':'')+'>Open saved world</button></div>':''));
  $('worldName').onchange=e=>{
    const next=e.target.value.trim()||title;
    if(next!==title){edit(()=>{title=next;});}
    e.target.value=title;
  };
  $('saveWorld').onclick=()=>{
    const next={title,world:clone(world)},existing=saves.findIndex(save=>save.title===title);
    const updated=[...saves];
    if(existing>=0)updated[existing]=next;else updated.push(next);
    try{localStorage.setItem(libraryKey,JSON.stringify(updated));saves=updated;showWorld();toast('World saved.');}
    catch{toast('Browser storage is full or unavailable. Export a file to save a copy.');}
  };
  $('exportWorld').onclick=exportWorld;
  $('chooseImport').onclick=()=>{$('importFile').value='';$('importFile').click();};
  $('blankWorld').onclick=()=>changeWorld(starterWorld(true),'Untitled World');
  $('demoWorld').onclick=()=>changeWorld(starterWorld(),'Cloud Run');
  if($('loadWorld'))$('loadWorld').onclick=()=>{
    const save=saves[Number($('savedWorlds').value)];
    try{changeWorld(parseWorld(save.world),save.title);}catch{toast('This saved world could not be read.');}
  };
}
$('importFile').addEventListener('change',async event=>{
  const file=event.target.files[0];
  if(!file||playing)return;
  try{
    if(file.size>3e6)throw Error('The file is too large for a Marble World save.');
    const data=JSON.parse(await file.text());
    const imported=parseWorld(data);
    const name=typeof data.title==='string'&&data.title.trim()?data.title.trim().slice(0,60):file.name.replace(/(?:\.marbleworld)?\.json$/i,'');
    changeWorld(imported,name);toast('World imported.');
  }catch(error){toast(error instanceof SyntaxError?'That file contains invalid JSON.':error.message);}
});
function showHelp(){
  const controls=[
    ['Select or place','Click / tap'],['Preview and confirm placement on touch','Tap twice, or tap the check'],['Pan','Drag with Select · Two fingers'],['Zoom','Scroll · Pinch · + / −'],['Rotate view','Q / E'],['Top-down','T'],['Raise / lower plane','Page Up / Down'],['Frame build','F'],['Rotate part','R'],['Delete selected piece','Delete'],['Undo / redo','Ctrl or Cmd + Z / Shift + Z'],['Return to Select','Esc']
  ];
  showDialog('Controls & shortcuts','<dl class="shortcut-list">'+controls.map(([a,b])=>'<dt>'+a+'</dt><dd>'+b+'</dd>').join('')+'</dl>');
}
function fullscreen(){
  const el=document.documentElement;
  if(document.fullscreenElement){
    document.exitFullscreen().catch(()=>toast('Fullscreen could not be closed.'));
  }else if(el.requestFullscreen){
    el.requestFullscreen().catch(()=>toast('Fullscreen is unavailable in this window.'));
  }else if(el.webkitRequestFullscreen)el.webkitRequestFullscreen();
  else toast('The game already fills the browser window.');
}
$('undo').onclick=undo;$('redo').onclick=redo;$('hand').onclick=selectHand;
$('play').onclick=runAction;$('resetRun').onclick=()=>{clearRun();updateUi();requestDraw();};
$('connections').onclick=()=>{view.connections=!view.connections;updateUi();requestDraw();deferSave();};
$('cameraLeft').onclick=()=>setCamera(()=>{view.rotation=rotation(view.rotation-1);});
$('cameraRight').onclick=()=>setCamera(()=>{view.rotation=rotation(view.rotation+1);});
$('cameraMode').onclick=()=>setCamera(()=>{view.top=!view.top;});
$('zoomIn').onclick=()=>zoom(1.25);$('zoomOut').onclick=()=>zoom(.8);$('frame').onclick=fit;
$('layerUp').onclick=()=>setLayer(view.layer+1);$('layerDown').onclick=()=>setLayer(view.layer-1);
$('layerNumber').onclick=showLevel;$('layers').onclick=showLayers;
$('help').onclick=showHelp;$('paint').onclick=()=>showPaint();$('files').onclick=showWorld;
$('marbles').onclick=showSets;$('fullscreen').onclick=fullscreen;
$('about').onclick=()=>showDialog('Marble World','<img class="cover" src="marble-world-cover.png" alt="Marble World cover showing a colourful track among clouds and a galaxy marble">');
$('openParts').onclick=()=>$('library').classList.toggle('shown');$('closeParts').onclick=()=>$('library').classList.remove('shown');
for(const button of document.querySelectorAll('.tab'))button.onclick=()=>{group=button.dataset.group;renderCatalog();};
window.addEventListener('keydown',event=>{
  if(dialog.open||['INPUT','TEXTAREA','SELECT'].includes(event.target?.tagName))return;
  const name=event.key.toLowerCase();
  if((event.ctrlKey||event.metaKey)&&name==='z'){
    event.preventDefault();if(event.shiftKey)redo();else undo();return;
  }
  if((event.ctrlKey||event.metaKey)&&name==='y'){event.preventDefault();redo();return;}
  if(event.ctrlKey||event.metaKey||event.altKey)return;
  if(name===' '&&event.target?.tagName!=='BUTTON'){event.preventDefault();spaceHeld=true;}
  if(name==='escape')selectHand();
  if(name==='delete'||name==='backspace'){event.preventDefault();remove();}
  if(name==='r')rotatePart(event.shiftKey?-1:1);
  if(name==='q')$('cameraLeft').click();
  if(name==='e')$('cameraRight').click();
  if(name==='t')$('cameraMode').click();
  if(name==='f')fit();
  if(name==='+'||name==='=')zoom(1.25);
  if(name==='-')zoom(.8);
  if(name==='pageup'||name===']'){event.preventDefault();setLayer(view.layer+1);}
  if(name==='pagedown'||name==='['){event.preventDefault();setLayer(view.layer-1);}
  if(name==='enter'&&tool&&event.target?.tagName!=='BUTTON')place();
});
window.addEventListener('keyup',event=>{if(event.key===' ')spaceHeld=false;});
window.addEventListener('blur',()=>{spaceHeld=false;});
const layerControl=$('layerNumber');
let levelDrag=null,suppressLevel=false;
layerControl.style.touchAction='none';
layerControl.addEventListener('pointerdown',event=>{
  levelDrag={start:event.clientY,layer:view.layer};suppressLevel=false;layerControl.setPointerCapture(event.pointerId);
});
layerControl.addEventListener('pointermove',event=>{
  if(!levelDrag)return;
  const offset=Math.round((levelDrag.start-event.clientY)/19);
  if(offset)suppressLevel=true;
  if(suppressLevel)setLayer(levelDrag.layer+offset);
});
for(const type of ['pointerup','pointercancel'])layerControl.addEventListener(type,()=>{levelDrag=null;});
layerControl.onclick=()=>{if(!suppressLevel)showLevel();suppressLevel=false;};
const resize=new ResizeObserver(()=>{board.size();requestDraw();});
resize.observe($('scene'));
renderCatalog();updateUi();fit();
requestAnimationFrame(frame);
