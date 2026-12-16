import {parts, colors, effects, clone, clamp, rotation, key, cellsFor, portsFor, portFor, connects, portDisplayState, blocked, snapChoices, rotate, indexes, makePiece, starterWorld, parseWorld, Run, MAX_PARTS, active} from './world.js';
import {Board, camera} from './render.js';
import {sampleCourses} from './courses.js';

export function createGame(canvas, {update, notice, sceneChanged}, storage){
  if(!storage){
    try{storage=globalThis.localStorage;}catch{storage=null;}
  }
  const board=new Board(canvas);
  const motion=globalThis.matchMedia('(prefers-reduced-motion: reduce)');
  const storageKey='marble-world.workspace.1', libraryKey='marble-world.saves.1';
  function loadStorage(key,fallback){
    try{return JSON.parse(storage.getItem(key))??fallback;}catch{return fallback;}
  }
  const cached=loadStorage(storageKey,null);
  let world;
  try{world=cached?parseWorld(cached.world):starterWorld();}catch{world=starterWorld();}
  let map=indexes(world.pieces), title=typeof cached?.title==='string'?cached.title:'Cloud Run';
  let saves=loadStorage(libraryKey,[]);
  if(!Array.isArray(saves))saves=[];
  const view={layer:0,showPlane:true,top:false,rotation:0,above:'solid',below:'outline',support:'inherit',upperPlane:'off',lowerPlane:'off',connections:false,showIgnored:false,scale:58,panX:0,panY:0,placing:false};
  const preferences=cached?.view;
  if(preferences){
    if(Number.isInteger(preferences.layer))view.layer=clamp(preferences.layer,-10000,10000);
    for(const k of ['showPlane','top','connections','showIgnored'])if(typeof preferences[k]==='boolean')view[k]=preferences[k];
    if(Number.isInteger(preferences.rotation))view.rotation=rotation(preferences.rotation);
    if(['solid','dim','transparent','outline','hidden'].includes(preferences.above))view.above=preferences.above;
    if(['solid','dim','transparent','outline','hidden'].includes(preferences.below))view.below=preferences.below;
    if(['inherit','solid','dim','transparent','outline','hidden'].includes(preferences.support))view.support=preferences.support;
    for(const side of ['upperPlane','lowerPlane'])if(['off','grid','tint','outline'].includes(preferences[side]))view[side]=preferences[side];
  }
  let history=[],future=[],chosen=null,tool=null,preview=null,hover=null,mouse=null,dragPlan=null;
  let multi=false,batch=new Set(),copyGroup=null,groupDrag=null,brush=null,stroke=null;
  let cameraSwipe=null,touchPair=null;
  let attachmentIndex=null,pieceDrag=null, snapSource=null, snapCandidates=[], snapHover=null, snapOwners=null;
  let run=null, playing=false, complete=false, dirty=true, frameTime=0, runClock=0, framePending=false;
  let persistTimer, storageHealthy=true, touchArmed=false;
  const current=()=>map.byId.get(chosen);
  function scheduleFrame(){
    if(framePending)return;
    framePending=true;requestAnimationFrame(frame);
  }
  function requestDraw(){dirty=true;scheduleFrame();}
  board.canvas.parentElement?.querySelector('#geometry')?.addEventListener('webglcontextlost',event=>{
    event.preventDefault();requestDraw();
  });
  board.canvas.parentElement?.querySelector('#geometry')?.addEventListener('webglcontextrestored',()=>{
    board.restoreRenderer();updateUi();requestDraw();
  });
  function storeWorld(){
    clearTimeout(persistTimer);
    try{
      const {layer,showPlane,top,rotation,above,below,support,upperPlane,lowerPlane,connections,showIgnored}=view;
      storage.setItem(storageKey,JSON.stringify({world,title,view:{layer,showPlane,top,rotation,above,below,support,upperPlane,lowerPlane,connections,showIgnored}}));
      storageHealthy=true;
    }catch{
      if(storageHealthy)notice('Autosave is unavailable. Export to save a copy.');
      storageHealthy=false;
    }
  }
  function deferSave(){clearTimeout(persistTimer);persistTimer=setTimeout(storeWorld,180);}

  const snapshot=()=>({world:clone(world),title});
  function clearRun(){run=null;playing=false;complete=false;runClock=0;}
  function applyState(state){
    const previous=world.pieces, sameWorld=title===state.title;
    animations.clear();portFlash=null;
    world=state.world;title=state.title;chosen=null;tool=null;preview=null;hover=null;touchArmed=false;
    batch.clear();copyGroup=null;groupDrag=null;stroke=null;dragPlan=null;
    clearRun();refresh();
    if(sameWorld)animatePieces(previous);
  }
  function pushHistory(entry){
    history.push(entry);
    let budget=0;
    for(let i=history.length-1;i>=0;i--){
      budget+=history[i].world.pieces.length+1;
      if(budget>240000||history.length-i>150){history.splice(0,i+1);break;}
    }
  }
  function edit(callback, animate=false){
    if(playing)return;
    const previous=snapshot();
    pushHistory(previous);future.length=0;
    callback();
    clearRun();refresh();
    if(animate)animatePieces(previous.world.pieces);
  }
  function refresh(){
    clearConnection();
    map=indexes(world.pieces);
    batch=new Set([...batch].filter(id=>map.byId.has(id)));
    hover=null;
    if(tool&&mouse&&!touchArmed)updatePreview();
    else if(!tool)preview=null;
    updateUi();deferSave();requestDraw();
  }
  function undo(){
    if(playing||!history.length)return;
    future.push(snapshot());applyState(history.pop());
  }
  function redo(){
    if(playing||!future.length)return;
    pushHistory(snapshot());applyState(future.pop());
  }
  function selectTool(kind,variant={}){
    if(playing||!Object.hasOwn(parts,kind))return;
    clearConnection();batch.clear();multi=false;copyGroup=null;brush=null;
    tool={kind,r:0,option:0,anchorKey:'',variant:{...variant}};
    chosen=null;mouse=null;touchArmed=false;preview=null;hover=null;
    updateUi();requestDraw();
  }
  function changeToolVariant(variant){
    if(!tool||playing)return;
    tool.variant={...variant};
    if(mouse)updatePreview();
    updateUi();requestDraw();
  }
  function selectHand(){
    clearConnection();pieceDrag=null;groupDrag=null;stroke=null;brush=null;
    batch.clear();multi=false;copyGroup=null;
    tool=null;chosen=null;preview=null;hover=null;touchArmed=false;dragPlan=null;updateUi();requestDraw();
  }
  function toolAt(clientX,clientY,commit=false){
    if(!tool||playing)return;
    mouse=pointerPosition({clientX,clientY});
    updatePreview();
    if(commit&&preview?.valid)place();
    else {updateUi();requestDraw();}
  }
  function leaveTool(){
    if(tool&&!touchArmed){mouse=null;preview=null;hover=null;updateUi();requestDraw();}
  }
  function toolSnaps(target){
    return snapChoices(tool.kind,target).map(choice=>({...choice,piece:{...choice.piece,...tool.variant}}))
      .filter(choice=>active(choice.piece,choice.i))
      .sort((a,b)=>Number(blocked(a.piece,map))-Number(blocked(b.piece,map)));
  }
  function updatePreview(){
    if(!tool||!mouse||!board.cam||playing){preview=null;hover=null;return;}
    const {kind}=tool;
    const hit=board.at(mouse.x,mouse.y);
    hover=board.portAt(mouse.x,mouse.y);
    if(hover){
      const id=hover.piece.id+':'+hover.index;
      const choices=toolSnaps(hover);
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
    const piece={...makePiece('preview',kind,x,y,z,tool.r),...tool.variant};
    preview={piece,valid:Math.abs(x)<=10000&&Math.abs(y)<=10000&&Math.abs(z)<=10000&&!blocked(piece,map),stack:!!stack};
  }
  function rotatePart(direction=1){
    if(playing)return;
    if(tool){
      if(tool.anchorKey&&hover){
        const options=toolSnaps(hover);
        if(options.length)tool.option=(tool.option+direction+options.length)%options.length;
      }else tool.r=rotation(tool.r+direction);
      updatePreview();updateUi();requestDraw();
      return;
    }
    const piece=current();
    if(!piece)return;
    const proposal={...piece,r:rotation(piece.r+direction)};
    if(blocked(proposal,map,new Set([piece.id]))){notice('Rotation overlaps another piece.');return;}
    edit(()=>{piece.r=proposal.r;},true);
  }
  function place(){
    if(!tool||playing||!preview)return;
    if(!preview.valid){notice('That space is occupied.');return;}
    if(world.pieces.length>=MAX_PARTS){notice('This course already has 20,000 pieces.');return;}
    const piece={...preview.piece,id:world.next};
    edit(()=>{
      world.pieces.push(piece);world.next++;chosen=piece.id;tool=null;preview=null;touchArmed=false;
    });
  }
  function remove(){
    const piece=current();
    if(!piece||playing)return;
    edit(()=>{world.pieces=world.pieces.filter(p=>p.id!==piece.id);chosen=null;},true);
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
    result.valid=result.valid&&world.pieces.length+result.fill.length-result.removals.size<=MAX_PARTS&&
      ![result.piece,...result.fill].some(p=>blocked(p,map,excluded));
    return result;
  }
  function movePart(steps){
    const piece=current();
    if(!piece||playing||!steps)return;
    const plan=movement(piece,steps);
    if(!plan.valid){notice('That move overlaps a piece or exceeds the build limit.');return;}
    edit(()=>{
      piece.z=plan.piece.z;
      if(plan.removals.size)world.pieces=world.pieces.filter(p=>!plan.removals.has(p.id));
      for(const copy of plan.fill)world.pieces.push({...copy,id:world.next++});
    },true);
  }
  function runAction(){
    if(playing){playing=false;updateUi();requestDraw();return;}
    if(!run||complete){
      if(!world.pieces.some(p=>p.kind==='starter')){notice('Add a Marble starter from Special.');return;}
      run=new Run(world,map);runClock=0;complete=false;
    }
    selectHand();
    playing=true;frameTime=0;updateUi();requestDraw();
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
    if(!Number.isFinite(value))return;
    const level=clamp(Math.round(value),-10000,10000);
    if(level===view.layer)return;
    const now=performance.now();
    const from=planeMotion?interpolate(planeMotion,now):view.layer;
    planeMotion=motion.matches?null:tween(from,level,now,210);
    view.layer=level;
    if(tool)touchArmed=false;
    updateUi();requestDraw();deferSave();
  }
  function setCamera(change){
    const center=[board.width*.5,board.height*.565];
    const target=board.width&&board.height?camera(board.width,board.height,view).unproject(...center,view.layer):null;
    change();touchArmed=false;
    if(target){
      const updated=camera(board.width,board.height,view).project([...target,view.layer]);
      view.panX+=center[0]-updated[0];view.panY+=center[1]-updated[1];
    }
    updateUi();requestDraw();deferSave();
  }
  function fit(){
    board.size();
    const unit=camera(0,0,{...view,panX:0,panY:0,scale:1});
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    const measure=point=>{
      const [x,y]=unit.project(point);
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    };
    for(const piece of world.pieces)for(const [x,y,z] of cellsFor(piece)){
      for(const dx of [-.5,.5])for(const dy of [-.5,.5]){
        measure([x+dx,y+dy,z]);measure([x+dx,y+dy,z+1]);
      }
    }
    if(!world.pieces.length){measure([-3,-3,view.layer]);measure([3,3,view.layer]);}
    view.scale=clamp(Math.min((board.width-55)/(right-left+1.4),(board.height-80)/(bottom-top+1.6),100)*.88,5,120);
    view.panX=-(left+right)*view.scale/2;
    view.panY=-(top+bottom)*view.scale/2-board.height*.035;
    requestDraw();
  }
  function projectAfterView(){
    const effects=animationFrame();
    if(pieceDrag?.moved)effects.dragging=pieceDrag.id;
    effects.selected=batch;
    effects.moving=groupDrag?batch:null;
    effects.paint=stroke?{color:brush,ids:stroke.ids}:null;
    board.draw(world,map,view,run,dragPlan??snapHover??preview,pieceDrag?null:current(),hover,runClock,effects);
    if(sceneChanged)sceneChanged(interactionScene(effects));
  }
  function frame(time){
    framePending=false;
    const elapsed=frameTime?clamp((time-frameTime)/1000,0,.125):0;frameTime=time;
    if(playing&&run){
      const sections=Math.max(1,Math.ceil(elapsed/.0125));
      for(let i=0;i<sections;i++)run.update(elapsed/sections);
      runClock+=elapsed;dirty=true;
      updateUi();
      if(!run.remaining&&run.balls.every(ball=>ball.mode==='stopped')){
        playing=false;complete=true;updateUi();notice('Run complete · '+run.caught+' caught'+(run.lost?' · '+run.lost+' lost':''));
      }
    }
    if(dirty){
      const renderer=board.renderer;
      projectAfterView();
      if(board.renderer!==renderer)updateUi();
      if(tool&&mouse&&!touchArmed&&!pointerMoved&&pointers.size===0){
        updatePreview();projectAfterView();updateUi();
      }
      dirty=animations.size>0||!!planeMotion||!!visibilityMotion||!!portFlash;
    }
    if(playing||dirty)scheduleFrame();
  }

  const pointers=new Map();
  let pinch=null,pointerMoved=false,panning=false,spaceHeld=false,dragged=false;
  function pointerPosition(event){
    const rect=canvas.getBoundingClientRect();
    return {x:event.clientX-rect.left,y:event.clientY-rect.top};
  }
  function touchPreviewSignature(){
    const p=preview?.piece;
    return p?[p.kind,p.x,p.y,p.z,p.r].join(','):'';
  }
  function pointerDown(event){
    if(event.button>2)return;
    const position=pointerPosition(event);
    const id=board.at(position.x,position.y)?.id??null;
    pointers.set(event.pointerId,{start:position,last:position,id});
    if(pointers.size===1){
      pointerMoved=false;dragged=false;
      cameraSwipe=event.button===2?position:null;
      panning=(!tool||playing||spaceHeld||event.button===1)&&!cameraSwipe;
      if(event.button===0&&!playing&&!spaceHeld&&!event.altKey){
        if(brush){panning=false;stroke={point:position,ids:new Set()};paintStroke(event);}
        if(multi&&(copyGroup||id!=null))panning=false;
      }
    }else if(pointers.size===2){
      if(stroke)finishStroke(false);
      if(groupDrag)endBatchDrag(false);
      const [a,b]=[...pointers.values()].map(p=>p.last);
      pinch={x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
      touchPair={start:pinch,last:pinch,mode:''};
      dragged=true;touchArmed=false;cameraSwipe=null;
    }
  }
  function pointerMove(event){
    const at=pointerPosition(event),pointer=pointers.get(event.pointerId);
    if(pointer&&pointers.size>1){
      pointer.last=at;
      const [a,b]=[...pointers.values()].map(p=>p.last);
      const next={x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
      if(touchPair){
        const origin=touchPair.start,dx=next.x-origin.x,dy=next.y-origin.y,spread=Math.abs(next.d-origin.d);
        if(!touchPair.mode){
          const bothMoved=[...pointers.values()].every(p=>Math.hypot(p.last.x-p.start.x,p.last.y-p.start.y)>4);
          if(spread>14&&spread>Math.abs(dx)*.55&&(bothMoved||spread>55))touchPair.mode='pinch';
          else if(Math.abs(dx)>18&&Math.abs(dx)>Math.abs(dy)*1.4&&(bothMoved||spread<14))touchPair.mode='swipe';
          else if(Math.abs(dy)>16)touchPair.mode='pan';
        }
        if(pinch&&(touchPair.mode==='pinch'||touchPair.mode==='pan')){
          if(touchPair.mode==='pinch')zoom(next.d/(pinch.d||1),pinch.x,pinch.y);
          view.panX+=next.x-pinch.x;view.panY+=next.y-pinch.y;
        }
        touchPair.last=next;
      }
      pinch=next;pointerMoved=true;requestDraw();return;
    }
    if(pointer&&touchPair)return;
    if(pointer&&(cameraSwipe||stroke)){
      pointer.last=at;
      if(stroke)paintStroke(event);
      return;
    }
    if(multi&&copyGroup&&!playing&&board.cam){previewCopy(event,false);return;}
    if(pointer){
      const moved=Math.hypot(at.x-pointer.start.x,at.y-pointer.start.y)>6;
      if(moved)pointerMoved=true;
      if(multi&&!playing&&!panning&&pointerMoved){
        if(!groupDrag&&batch.has(pointer.id)){
          const rect=canvas.getBoundingClientRect();
          beginBatchDrag(pointer.id,{clientX:pointer.start.x+rect.left,clientY:pointer.start.y+rect.top});
        }
        if(groupDrag)moveBatchDrag(event);
        pointer.last=at;return;
      }
      if(panning&&pointerMoved){
        const prev=dragged?pointer.last:pointer.start;
        view.panX+=at.x-prev.x;view.panY+=at.y-prev.y;
        dragged=true;pointer.last=at;
        updateUi();
        mouse=null;preview=null;requestDraw();return;
      }
      pointer.last=at;
    }
    if(tool&&(event.pointerType!=='touch'||pointerMoved)){
      mouse=at;touchArmed=false;updatePreview();updateUi();requestDraw();
    }
  }
  function endPointer(event){
    const pointer=pointers.get(event.pointerId);
    if(!pointer)return;
    pointers.delete(event.pointerId);
    const commit=event.type==='pointerup';
    if(touchPair){
      if(pointers.size)return;
      const pair=touchPair;touchPair=null;pinch=null;
      const dx=pair.last.x-pair.start.x;
      if(commit&&pair.mode==='swipe'&&Math.abs(dx)>36)turn(dx<0?-1:1);
      if(commit&&!pair.mode)turn(1);
    }else if(cameraSwipe){
      const dx=pointer.last.x-cameraSwipe.x;
      if(commit)turn(dx<-18?-1:1);
    }else if(stroke){
      if(commit)paintStroke(event);
      finishStroke(commit);
    }else if(groupDrag){
      if(commit)moveBatchDrag(event);
      endBatchDrag(commit);
    }else if(!dragged&&commit&&event.button===0&&!playing){
      const at=pointerPosition(event);
      if(multi){
        if(copyGroup&&board.cam)previewCopy(event,true);
        else if(!pointerMoved)selectBatch(board.at(at.x,at.y)?.id??null);
      }else if(tool){
        const before=touchPreviewSignature();
        mouse=at;updatePreview();
        if(event.pointerType==='touch'&&(!touchArmed||before!==touchPreviewSignature())){
          touchArmed=true;
          updateUi();requestDraw();
        }else place();
      }else selectPiece(board.at(at.x,at.y)?.id??null);
    }
    cameraSwipe=null;dragged=false;panning=false;pointerMoved=false;updateUi();
  }
  function wheel(event){
    const at=pointerPosition(event);zoom(Math.exp(-event.deltaY*.0015),at.x,at.y);
  }


  const animations=new Map();
  let planeMotion=null,visibilityMotion=null,portFlash=null;
  let previousAbove=view.above==='transparent'?'solid':view.above;
  const tween=(from,to,start,duration)=>({from,to,start,duration});
  function interpolate({from,to,start,duration},now){
    const progress=clamp((now-start)/duration,0,1);
    return from+(to-from)*(1-(1-progress)**3);
  }
  const finished=(transition,now)=>now-transition.start>=transition.duration;
  function updateUi(){
    view.placing=!!tool&&!playing;
    update(state());
  }

  function state(){
    return {
      world, view, title, saves, selected:current(), tool, renderer:board.renderer, multi, selectedCount:batch.size, copying:!!copyGroup, brush,
      canPlace:!!preview?.valid, anchored:!!preview?.anchored, touchArmed,
      canUndo:!playing&&history.length>0, canRedo:!playing&&future.length>0,
      playing, complete, panModifier:spaceHeld, dragging:dragged&&panning||!!pieceDrag?.moved,
      snapSource, snapCount:availableSnaps().length,
      run:run?{caught:run.caught,lost:run.lost}:null
    };
  }
  function animatePieces(previous){
    if(motion.matches)return;
    const before=new Map(previous.map(piece=>[piece.id,piece]));
    const after=new Map(world.pieces.map(piece=>[piece.id,piece]));
    const changed=new Set();
    for(const [id,piece] of before){
      const next=after.get(id);
      if(!next||next.kind!==piece.kind||['x','y','z','r'].some(key=>next[key]!==piece[key]))changed.add(id);
    }
    for(const id of after.keys())if(!before.has(id))changed.add(id);
    if(!changed.size||changed.size>40)return;
    const now=performance.now();
    for(const id of changed){
      const old=before.get(id),next=after.get(id);
      const active=animations.get(id);
      const from=active?samplePiece(active,now):old;
      const start=from??{...next,z:next.z-.30,alpha:0};
      const end=next??{...old,z:old.z-.26,alpha:0};
      const fromAngle=start.visualRotation??start.r;
      const turn=(end.r-fromAngle+10)%4-2;
      animations.set(id,{
        piece:end, retained:!!next,
        x:tween(start.x,end.x,now,265), y:tween(start.y,end.y,now,265),
        z:tween(start.z,end.z,now,280),
        r:tween(fromAngle,fromAngle+turn,now,290),
        alpha:tween(start.alpha??1,end.alpha??1,now,240)
      });
    }
    const previousMap=indexes(previous);
    const marks=[];
    for(const piece of world.pieces){
      const old=before.get(piece.id);
      for(const port of portsFor(piece)){
        if(!port.active)continue;
        const next=portDisplayState(port,map);
        const oldState=old?.kind===piece.kind&&portDisplayState(portsFor(old)[port.index],previousMap);
        if(next==='ignored'&&!view.showIgnored)continue;
        if((oldState==='joined')!==(next==='joined')&&(next==='joined'||oldState==='joined'))marks.push({at:port.at,state:next});
      }
    }
    portFlash=marks.length?{until:now+580,marks:marks.slice(0,30)}:null;
    requestDraw();
  }
  function samplePiece(item,now){
    return {
      ...item.piece,
      x:interpolate(item.x,now),y:interpolate(item.y,now),z:interpolate(item.z,now),
      visualRotation:interpolate(item.r,now),alpha:interpolate(item.alpha,now)
    };
  }
  function animationFrame(){
    const now=performance.now();
    const pieces=new Map(), exiting=[];
    for(const [id,item] of animations){
      if(finished(item.r,now)){animations.delete(id);continue;}
      const piece=samplePiece(item,now);
      if(item.retained)pieces.set(id,piece);
      else exiting.push(piece);
    }
    if(planeMotion&&finished(planeMotion,now))planeMotion=null;
    if(visibilityMotion&&finished(visibilityMotion,now))visibilityMotion=null;
    if(portFlash&&now>=portFlash.until)portFlash=null;
    return {
      pieces,exiting,
      plane:planeMotion?interpolate(planeMotion,now):view.layer,
      above:visibilityMotion?interpolate(visibilityMotion,now):undefined,
      flashing:portFlash?.marks, pulse:portFlash?(portFlash.until-now)/580:0
    };
  }
  function selectPiece(id,clientX,clientY){
    if(playing||tool||multi||brush)return false;
    const piece=map.byId.get(id);
    if(chosen!==id){clearConnection();attachmentIndex=null;}
    const path=piece&&!parts[piece.kind].brick?parts[piece.kind].points:null;
    if(path&&Number.isFinite(clientX)&&board.cam){
      const at=pointerPosition({clientX,clientY});
      let nearest=Infinity;
      path.forEach(([x,y,z],index)=>{
        const [a,b]=rotate(x,y,piece.r);
        const [px,py]=board.cam.project([piece.x+a,piece.y+b,piece.z+1+z]);
        const distance=Math.hypot(px-at.x,py-at.y);
        if(distance<nearest){nearest=distance;attachmentIndex=index;}
      });
    }
    chosen=piece?.id??null;
    updateUi();requestDraw();
    return !!piece;
  }

  function pickAt(clientX,clientY){
    const at=pointerPosition({clientX,clientY});
    return board.at(at.x,at.y)?.id??null;
  }

  function beginPieceDrag(id,clientX,clientY){
    if(!board.cam||!selectPiece(id))return false;
    const piece=current(), at=pointerPosition({clientX,clientY});
    clearConnection();
    pieceDrag={id,origin:board.cam.unproject(at.x,at.y,piece.z),moved:false};
    requestDraw();
    return true;
  }

  function movePieceDrag(clientX,clientY){
    const piece=current();
    if(!pieceDrag||!piece||playing)return;
    const at=pointerPosition({clientX,clientY});
    const [x,y]=board.cam.unproject(at.x,at.y,piece.z);
    const [a,b]=pieceDrag.origin;
    const proposal={...piece,x:piece.x+Math.round(x-a),y:piece.y+Math.round(y-b)};
    const valid=Math.abs(proposal.x)<=10000&&Math.abs(proposal.y)<=10000&&!blocked(proposal,map,new Set([piece.id]));
    pieceDrag.moved=true;
    dragPlan={piece:proposal,valid};
    updateUi();requestDraw();
  }

  function finishPieceDrag(commit){
    if(!pieceDrag)return;
    const piece=current(),plan=dragPlan;
    pieceDrag=null;dragPlan=null;
    if(commit&&piece&&plan){
      if(plan.valid&&(piece.x!==plan.piece.x||piece.y!==plan.piece.y)){
        edit(()=>{
          piece.x=plan.piece.x;piece.y=plan.piece.y;
          delete piece.liftParent;
        },true);
      }else if(!plan.valid)notice('That position overlaps another piece.');
    }
    updateUi();requestDraw();
  }

  function clearConnection(){
    snapSource=null;snapCandidates=[];snapHover=null;snapOwners=null;
  }

  function chooseConnection(id,portIndex){
    if(playing||tool||multi||brush)return;
    if(snapSource?.id===id&&snapSource.index===portIndex){
      cancelConnection();return;
    }
    if(!selectPiece(id))return;
    const source=current();
    const own=parts[source.kind].ports[portIndex]&&portFor(source,portIndex);
    if(!own?.active||(!view.showIgnored&&portDisplayState(own,map)==='ignored'))return;
    const exclude=new Set([id]), candidates=[];
    for(const entries of map.ports.values()){
      for(const target of entries){
        if(!target.active||target.piece.id===id)continue;
        const joined=connects(target,map);
        if(joined&&joined.piece.id!==id)continue;
        const options=snapChoices(source.kind,target)
          .filter(choice=>choice.i===portIndex)
          .map(({piece})=>({...source,x:piece.x,y:piece.y,z:piece.z,r:piece.r}))
          .filter(piece=>[piece.x,piece.y,piece.z].every(n=>Math.abs(n)<=10000)&&!blocked(piece,map,exclude));
        const distance=piece=>Math.min(rotation(piece.r-source.r),rotation(source.r-piece.r));
        options.sort((a,b)=>distance(a)-distance(b));
        const proposal=options.find(piece=>['x','y','z','r'].some(axis=>piece[axis]!==source[axis]));
        if(proposal)candidates.push({key:target.piece.id+':'+target.index,at:target.at,proposal,owner:target.piece.id,kind:target.piece.kind,index:target.index,ignored:portDisplayState(target,map)==='ignored'});
      }
    }
    snapSource={id,index:portIndex,at:own.at,state:portDisplayState(own,map)};
    snapCandidates=candidates;snapOwners=new Map(candidates.map(candidate=>[candidate.key,candidate]));
    snapHover=null;updateUi();requestDraw();
  }

  function availableSnaps(){
    return view.showIgnored?snapCandidates:snapCandidates.filter(target=>!target.ignored);
  }

  function toggleIgnoredEnd(){
    if(playing||!snapSource)return false;
    const {id,index}=snapSource,piece=world.pieces.find(item=>item.id===id);
    if(!piece)return false;
    const port=portFor(piece,index);
    const state=portDisplayState(port,map);
    if(state==='joined'||state==='closed')return false;
    edit(()=>{piece.ignoredPorts=(piece.ignoredPorts||0)^(1<<index);});
    notice(state==='ignored'?'End restored.':'End ignored.');
    return true;
  }

  function previewConnection(candidateKey){
    const candidate=snapOwners?.get(candidateKey);
    snapHover=candidate&&(!candidate.ignored||view.showIgnored)?{piece:candidate.proposal,valid:true}:null;
    requestDraw();
  }

  function applyConnection(candidateKey){
    if(playing)return;
    const candidate=snapOwners?.get(candidateKey),piece=current();
    if(!candidate||!piece||(candidate.ignored&&!view.showIgnored))return;
    const {x,y,z,r}=candidate.proposal;
    edit(()=>{
      Object.assign(piece,{x,y,z,r});
      delete piece.liftParent;
    },true);
  }

  function cancelConnection(){
    if(!snapSource)return false;
    clearConnection();updateUi();requestDraw();
    return true;
  }

  function interactionScene(effects){
    const cam=board.cam;
    if(!cam||playing||multi||brush)return {width:board.width,height:board.height,ports:[],targets:[]};
    const selected=current();
    const onScreen=([x,y])=>x>-12&&y>-12&&x<board.width+12&&y<board.height+12;
    const portPosition=at=>cam.project([at[0],at[1],at[2]+.11]);
    const visible=board.hit.map(({piece})=>piece);
    const visibleIds=new Set(visible.map(piece=>piece.id));
    const ports=[],seenSites=new Set();
    for(const piece of tool?[]:selected?[selected]:view.connections?visible:[]){
      for(const port of portsFor(piece)){
        if(!port.active)continue;
        const state=portDisplayState(port,map);
        const site=key(...port.at);
        if((state==='ignored'&&!view.showIgnored)||(!selected&&(state==='joined'||seenSites.has(site))))continue;
        const point=portPosition(port.at);
        if(onScreen(point)){
          ports.push({id:piece.id,index:port.index,kind:piece.kind,point,state});
          seenSites.add(site);
        }
      }
    }
    const targets=availableSnaps().filter(target=>visibleIds.has(target.owner)).map(target=>({
      key:target.key,kind:target.kind,index:target.index,point:portPosition(target.at)
    })).filter(target=>onScreen(target.point));
    const visual=selected?(effects.pieces.get(selected.id)??selected):preview?.piece;
    const angle=(visual?.visualRotation??visual?.r??0)*Math.PI/2;
    const definition=visual&&parts[visual.kind];
    const points=definition?.points;
    const middle=points?.[selected&&attachmentIndex!==null?attachmentIndex:Math.floor(points.length/2)]??[0,0,0];
    const anchor=visual&&cam.project([
      visual.x+middle[0]*Math.cos(angle)-middle[1]*Math.sin(angle),
      visual.y+middle[0]*Math.sin(angle)+middle[1]*Math.cos(angle),
      visual.z+1+middle[2]+.13
    ]);
    return {
      width:board.width,height:board.height, selected, anchor, tool, canPlace:!!preview?.valid,
      ports,targets, active:snapSource?portPosition(snapSource.at):null, source:snapSource,
      dragging:!!pieceDrag?.moved||!!dragPlan, onScreen:anchor?onScreen(anchor):false
    };
  }

  function toggleMulti(){
    if(playing)return;
    const enable=!multi;
    selectHand();multi=enable;updateUi();requestDraw();
  }

  function batchPieces(){return [...batch].map(id=>map.byId.get(id)).filter(Boolean);}
  function selectBatch(id){
    if(id==null){batch.clear();}
    else if(batch.has(id))batch.delete(id);
    else if(map.byId.has(id))batch.add(id);
    updateUi();requestDraw();
  }
  function canTransform(pieces,exclude=batch){
    const placed=new Set();
    for(const piece of pieces){
      if([piece.x,piece.y,piece.z].some(n=>Math.abs(n)>10000)||blocked(piece,map,exclude))return false;
      for(const cell of cellsFor(piece)){
        const k=key(...cell);
        if(placed.has(k))return false;
        placed.add(k);
      }
    }
    return true;
  }
  function transformBatch(pieces){
    if(!canTransform(pieces)){notice('The selection would overlap another piece.');return;}
    edit(()=>{
      for(const item of pieces){
        const original=map.byId.get(item.id);
        Object.assign(original,{x:item.x,y:item.y,z:item.z,r:item.r});
        if(original.liftParent&&!batch.has(original.liftParent))delete original.liftParent;
      }
    },true);
  }
  function rotateBatch(direction){
    const originals=batchPieces(),pivot=originals[0];
    if(!pivot||playing)return;
    transformBatch(originals.map(piece=>{
      const [x,y]=rotate(piece.x-pivot.x,piece.y-pivot.y,direction);
      return {...piece,x:pivot.x+x,y:pivot.y+y,r:rotation(piece.r+direction)};
    }));
  }
  function deleteBatch(){
    if(!batch.size||playing)return;
    edit(()=>{world.pieces=world.pieces.filter(piece=>!batch.has(piece.id));batch.clear();},true);
  }
  function colorBatch(color){
    if(batch.size&&!playing)edit(()=>{for(const piece of batchPieces())piece.color=color;});
  }
  function startCopy(){
    const group=batchPieces();
    if(!group.length||playing)return;
    copyGroup=group.map(piece=>({...piece}));
    dragPlan=null;updateUi();requestDraw();
  }
  function previewCopy(event,commit){
    const point=pointerPosition(event);
    const pivot=copyGroup[0],z=view.layer;
    const [x,y]=board.cam.unproject(point.x,point.y,z).map(Math.round);
    const pieces=copyGroup.map(piece=>({...piece,x:piece.x+x-pivot.x,y:piece.y+y-pivot.y,z:piece.z+z-pivot.z}));
    const valid=world.pieces.length+pieces.length<=MAX_PARTS&&canTransform(pieces,new Set());
    dragPlan={piece:pieces[0],pieces,valid};
    if(!commit){requestDraw();return;}
    if(!valid){notice('The copies cannot fit there.');requestDraw();return;}
    edit(()=>{
      const ids=new Map(pieces.map((piece,index)=>[piece.id,world.next+index]));
      const copies=pieces.map(piece=>({...piece,id:ids.get(piece.id),liftParent:ids.get(piece.liftParent)}));
      world.next+=copies.length;world.pieces.push(...copies);
      batch=new Set(copies.map(piece=>piece.id));
      copyGroup=null;dragPlan=null;
    },true);
  }
  function beginBatchDrag(id,event){
    if(!batch.has(id)||!board.cam)return;
    const members=batchPieces(),point=pointerPosition(event);
    groupDrag={members,origin:board.cam.unproject(point.x,point.y,members[0].z)};
  }
  function moveBatchDrag(event){
    if(!groupDrag)return;
    const point=pointerPosition(event),{members,origin}=groupDrag;
    const [x,y]=board.cam.unproject(point.x,point.y,members[0].z);
    const dx=Math.round(x-origin[0]),dy=Math.round(y-origin[1]);
    const pieces=members.map(piece=>({...piece,x:piece.x+dx,y:piece.y+dy}));
    dragPlan={piece:pieces[0],pieces,valid:canTransform(pieces)};
    requestDraw();
  }
  function endBatchDrag(commit){
    const plan=dragPlan;
    groupDrag=null;dragPlan=null;
    if(commit&&plan?.valid&&plan.pieces.some(piece=>piece.x!==map.byId.get(piece.id).x||piece.y!==map.byId.get(piece.id).y)){
      transformBatch(plan.pieces);
    }else if(commit&&plan&&!plan.valid)notice('The selection would overlap another piece.');
    requestDraw();
  }
  function setBrush(color){
    if(playing)return;
    selectHand();brush=color;updateUi();requestDraw();
  }
  function paintStroke(event){
    const at=pointerPosition(event),last=stroke.point;
    const n=Math.max(1,Math.ceil(Math.hypot(at.x-last.x,at.y-last.y)/12));
    for(let i=1;i<=n;i++){
      const hit=board.at(last.x+(at.x-last.x)*i/n,last.y+(at.y-last.y)*i/n);
      if(hit&&hit.color!==brush)stroke.ids.add(hit.id);
    }
    stroke.point=at;requestDraw();
  }
  function finishStroke(commit){
    const ids=stroke.ids;stroke=null;
    if(commit&&ids.size)edit(()=>{for(const id of ids){const part=map.byId.get(id);if(part)part.color=brush;}});
    requestDraw();
  }
  function turn(direction){setCamera(()=>{view.rotation=rotation(view.rotation+direction);});}

  function previewHeight(steps){
    const piece=current();
    if(!piece||playing)return;
    const plan=movement(piece,steps);
    dragPlan=steps?{piece:plan.piece,pieces:[plan.piece,...plan.fill],valid:plan.valid}:null;
    requestDraw();
  }
  function finishHeight(steps){
    dragPlan=null;
    requestDraw();
    if(steps)movePart(steps);
  }
  function setViewOption(name,value){
    const allowed={
      above:['solid','dim','transparent','outline','hidden'],
      below:['solid','dim','transparent','outline','hidden'],
      showPlane:[true,false],
      connections:[true,false],
      showIgnored:[true,false],
      support:['inherit','solid','dim','transparent','outline','hidden'],
      upperPlane:['off','grid','tint','outline'],lowerPlane:['off','grid','tint','outline']
    };
    if(!allowed[name]?.includes(value)||view[name]===value)return;
    if(name==='above'){
      const now=performance.now();
      const alpha={solid:1,dim:1,transparent:.25,outline:.73,hidden:0};
      const from=visibilityMotion?interpolate(visibilityMotion,now):alpha[view.above];
      if(view.above!=='transparent')previousAbove=view.above;
      visibilityMotion=motion.matches?null:tween(from,alpha[value],now,220);
    }
    view[name]=value;
    if(name==='showIgnored'&&!value){
      if(snapSource?.state==='ignored')clearConnection();
      else snapHover=null;
    }
    updateUi();requestDraw();deferSave();
  }
  function paint(kind,id,color){
    const piece=id==null?null:world.pieces.find(piece=>piece.id===id);
    if(!Object.hasOwn(parts,kind)||(id!=null&&!piece))return;
    const target=piece??world.palette;
    const field=piece?'color':kind;
    if(target[field]===color||(!color&&!target[field]))return;
    edit(()=>{if(color)target[field]=color;else delete target[field];});
  }
  function configure(id,field,value){
    const piece=world.pieces.find(piece=>piece.id===id);
    if(!piece)return undefined;
    const type=parts[piece.kind].type;
    if(field==='count'&&type==='starter')value=clamp(Math.round(value)||1,1,120);
    else if(field==='mask'&&type==='fall'||field==='exits'&&type==='redirect')value=value&15;
    else if(field==='ccw'&&type==='redirect')value=!!value;
    else return undefined;
    if(piece[field]!==value)edit(()=>{piece[field]=value;});
    return piece[field];
  }
  function changeSets(action,index,value){
    const set=world.sets[world.set];
    const marble=set.marbles[index];
    const operations={
      select:()=>{world.set=index;},
      name:()=>{set.name=index.trim().slice(0,35);},
      color:()=>{marble.color=value;},
      effect:()=>{marble.effect=value;},
      addMarble:()=>{set.marbles.push({color:colors[(set.marbles.length*3+5)%colors.length],effect:'plain'});},
      deleteMarble:()=>{set.marbles.splice(index,1);},
      addSet:()=>{world.sets.push({name:'Custom set '+(world.sets.length+1),marbles:clone(set.marbles)});world.set=world.sets.length-1;},
      deleteSet:()=>{world.sets.splice(world.set,1);world.set=clamp(world.set,0,world.sets.length-1);}
    };
    const valid={
      select:Number.isInteger(index)&&!!world.sets[index]&&index!==world.set,
      name:typeof index==='string'&&!!index.trim(),
      color:!!marble&&typeof value==='string'&&/^#[\da-f]{6}$/i.test(value),
      effect:!!marble&&effects.includes(value),
      addMarble:set.marbles.length<32,
      deleteMarble:!!marble&&set.marbles.length>1,
      addSet:world.sets.length<64,
      deleteSet:world.sets.length>1
    };
    if(Object.hasOwn(operations,action)&&valid[action])edit(operations[action]);
  }
  function changeWorld(replacement,name){
    if(playing)return false;
    animations.clear();portFlash=null;
    selectHand();
    edit(()=>{world=replacement;title=name;});
    fit();
    return true;
  }
  function save(){
    const next={title,world:clone(world)},existing=saves.findIndex(save=>save.title===title);
    const updated=[...saves];
    if(existing>=0)updated[existing]=next;else updated.push(next);
    try{storage.setItem(libraryKey,JSON.stringify(updated));saves=updated;return true;}
    catch{notice('Browser storage is full or unavailable. Export a file to save a copy.');return false;}
  }
  function openSaved(index){
    const save=saves[index];
    if(!save)return false;
    try{return changeWorld(parseWorld(save.world),save.title);}
    catch{notice('This saved world could not be read.');return false;}
  }
  function start(){
    updateUi();fit();
  }
  return {
    start,state,storeWorld,undo,redo,selectHand,selectTool,place,rotatePart,remove,movePart,
    previewHeight,finishHeight,runAction,zoom,fit,setLayer,setViewOption,
    setSpaceHeld:value=>{spaceHeld=value;},
    resize:()=>{board.size();requestDraw();},
    resetRun:()=>{clearRun();updateUi();requestDraw();},
    turnCamera:turn,
    toggleTop:()=>setCamera(()=>{view.top=!view.top;}),
    fadeAbove:()=>setViewOption('above',view.above==='transparent'?previousAbove:'transparent'),
    pointerDown,pointerMove,endPointer,wheel,pickAt,selectPiece,toolAt,leaveTool,changeToolVariant,
    toggleMulti,rotateBatch,deleteBatch,colorBatch,startCopy,setBrush,
    beginPieceDrag,movePieceDrag,finishPieceDrag,
    chooseConnection,previewConnection,applyConnection,cancelConnection,toggleIgnoredEnd,
    paint,configure,changeSets,save,openSaved,
    setTheme:theme=>{if(['clouds','construction','laser'].includes(theme)&&theme!==world.theme)edit(()=>{world.theme=theme;});},
    rename:name=>{if(typeof name==='string'&&name.trim()&&name.trim()!==title)edit(()=>{title=name.trim().slice(0,60);});},
    openBuiltin:id=>{const course=sampleCourses.find(item=>item.id===id);return !!course&&changeWorld(course.create(),course.name);},
    openSample:blank=>changeWorld(starterWorld(blank),blank?'Untitled World':'Cloud Run'),
    importWorld:(data,name)=>changeWorld(parseWorld(data),name),
    exportWorld:()=>({format:'marble-world',version:1,title,world:clone(world)})
  };
}
