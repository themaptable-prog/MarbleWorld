import {parts, colors, clone, clamp, rotation, key, cellsFor, portsFor, portFor, connects, portDisplayState, blocked, snapChoices, rotate, indexes, makePiece, starterWorld, parseWorld, Run, MAX_PARTS, active, worldPoint, isSource, isPortal, canReplicate, replicateAlong, normalizeSetting, normalizeGuides, guideDefaults, layerGuideDefaults, localShape, compatibleRoles, sideNames, liftTravel} from './world.js';
import {Board} from './render.js';
import {camera,cameraAngles,clampPitch,quarterTurn,wrapYaw} from './camera.js';
import {visibilityStyles,placementPlanes,nearbyPlanes,transparentStyle,opacityDefaults} from './view-settings.js';

export function createGame(canvas, {update, notice, sceneChanged}, storage){
  if(!storage){
    try{storage=globalThis.localStorage;}catch{storage=null;}
  }
  const board=new Board(canvas);
  const motion=globalThis.matchMedia('(prefers-reduced-motion: reduce)');
  const storageKey='marble-world.workspace.1', libraryKey='marble-world.saves.1', hiddenKey='marble-world.hidden-courses.1';
  function loadStorage(key,fallback){
    try{return JSON.parse(storage.getItem(key))??fallback;}catch{return fallback;}
  }
  const cached=loadStorage(storageKey,null);
  let world;
  try{world=cached?parseWorld(cached.world):starterWorld();}catch{world=starterWorld();}
  let map=indexes(world.pieces), title=typeof cached?.title==='string'?cached.title:'Cloud Run';
  let saves=loadStorage(libraryKey,[]);
  if(!Array.isArray(saves))saves=[];
  const hidden=loadStorage(hiddenKey,[]);
  let hiddenCourses=new Set(Array.isArray(hidden)?hidden.filter(id=>typeof id==='string'):[]);
  const view={layer:0,planeStyle:'solid',...opacityDefaults,cameraMode:'angled',rotation:0,yaw:0,pitch:0,invertOrbitX:true,invertOrbitY:false,above:'solid',below:'outline',support:'inherit',upperPlane:'off',lowerPlane:'off',connections:false,showIgnored:false,autoPartMenu:false,...layerGuideDefaults,scale:58,panX:0,panY:0,placing:false};
  const preferences=cached?.view;
  if(preferences){
    if(Number.isInteger(preferences.layer))view.layer=clamp(preferences.layer,-10000,10000);
    for(const k of ['connections','showIgnored','autoPartMenu','guideUp','guideDown','alignmentGuides','highlightLayer','highlightLayerBottom','invertOrbitX','invertOrbitY'])if(typeof preferences[k]==='boolean')view[k]=preferences[k];
    if(['angled','top','side'].includes(preferences.cameraMode))view.cameraMode=preferences.cameraMode;
    else if(preferences.cameraMode==='free'&&Number.isFinite(preferences.yaw)&&Number.isFinite(preferences.pitch)){
      view.cameraMode='free';view.yaw=wrapYaw(preferences.yaw);view.pitch=clampPitch(preferences.pitch);
    }else if(preferences.top===true)view.cameraMode='top';
    if(Number.isInteger(preferences.guideLength))view.guideLength=clamp(preferences.guideLength,1,12);
    if(Number.isInteger(preferences.rotation))view.rotation=rotation(preferences.rotation);
    for(const zone of ['above','below','support']){
      if(Object.hasOwn(visibilityStyles,preferences[zone]))view[zone]=preferences[zone];
      const opacity=zone+'Opacity';
      if(Number.isFinite(preferences[opacity]))view[opacity]=clamp(Math.round(preferences[opacity]),0,100);
    }
    if(Object.hasOwn(placementPlanes,preferences.planeStyle))view.planeStyle=preferences.planeStyle;
    else if(preferences.showPlane===false)view.planeStyle='off';
    for(const side of ['upperPlane','lowerPlane'])if(Object.hasOwn(nearbyPlanes,preferences[side]))view[side]=preferences[side];
  }
  let history=[],future=[],chosen=null,tool=null,preview=null,hover=null,mouse=null,dragPlan=null;
  let focusId=null,focusSample=null,filterEnd=null,filterCache=null,revision=0;
  const endKey=port=>port.piece.id+':'+port.index;
  const armed=()=>!!tool?.armed;
  let multi=false,selectEnabled=true,presentation=false,batch=new Set(),copyGroup=null,groupDrag=null,brush=null,stroke=null;
  let orbitDrag=null,touchPair=null,cameraAnchor=[0,0,0];
  let attachmentIndex=null,pieceDrag=null,snapSource=null,snapCandidates=[],snapHover=null,snapOwners=null;
  let snapSession=null,inspectSnaps=false,snapNote='',previewReason='',portalLinkSource=null;
  let run=null, playing=false, complete=false, dirty=true, frameTime=0, framePending=false;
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
      const {layer,planeStyle,aboveOpacity,belowOpacity,supportOpacity,cameraMode,rotation,yaw,pitch,invertOrbitX,invertOrbitY,above,below,support,upperPlane,lowerPlane,connections,showIgnored,
        autoPartMenu,guideUp,guideDown,guideLength,alignmentGuides,highlightLayer,highlightLayerBottom}=view;
      storage.setItem(storageKey,JSON.stringify({world,title,view:{layer,planeStyle,aboveOpacity,belowOpacity,supportOpacity,cameraMode,rotation,yaw,pitch,invertOrbitX,invertOrbitY,above,below,support,upperPlane,lowerPlane,connections,showIgnored,autoPartMenu,guideUp,guideDown,guideLength,alignmentGuides,highlightLayer,highlightLayerBottom}}));
      storageHealthy=true;
    }catch{
      if(storageHealthy)notice('Autosave is unavailable. Export to save a copy.');
      storageHealthy=false;
    }
  }
  function deferSave(){clearTimeout(persistTimer);persistTimer=setTimeout(storeWorld,180);}

  const snapshot=()=>({world:clone(world),title});
  function clearRun(){run=null;playing=false;complete=false;}
  function applyState(state){
    const previous=world.pieces, sameWorld=title===state.title;
    animations.clear();portFlash=null;
    world=state.world;title=state.title;chosen=null;focusId=null;focusSample=null;filterEnd=null;tool=null;preview=null;hover=null;touchArmed=false;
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
  function edit(callback, animate=false, keepRun=false){
    if(playing)return;
    const previous=snapshot();
    pushHistory(previous);future.length=0;
    callback();
    if(!keepRun)clearRun();
    refresh();
    if(animate)animatePieces(previous.world.pieces);
  }
  function refresh(){
    clearConnection();
    map=indexes(world.pieces);revision++;
    for(const piece of world.pieces){
      if(piece.portalTo&&map.byId.get(piece.portalTo)?.kind!=='portalOut')delete piece.portalTo;
    }
    if(filterEnd){
      const target=portByKey(filterEnd);
      if(!target)filterEnd=null;
    }
    if(tool?.end!=null)buildPickerTargets();
    batch=new Set([...batch].filter(id=>map.byId.has(id)));
    hover=null;
    if(armed()&&mouse&&!touchArmed)updatePreview();
    else if(!armed()||!mouse)preview=null;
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
  function selectTool(kind,variant={},options={}){
    if(playing||!Object.hasOwn(parts,kind))return;
    clearConnection();batch.clear();multi=false;copyGroup=null;brush=null;
    tool={kind,r:rotation(options.r??0),option:0,anchorKey:'',variant:{...variant},end:options.end??null,armed:!!options.armed};
    chosen=null;mouse=null;touchArmed=false;preview=null;hover=null;previewReason='';
    updateUi();requestDraw();
  }
  function setToolArmed(value){
    if(!tool||playing)return;
    tool.armed=value;
    if(!value){tool.end=null;tool.anchorKey='';clearConnection();}
    else if(tool.end!==null)buildPickerTargets();
    mouse=null;preview=null;hover=null;touchArmed=false;previewReason='';
    updateUi();requestDraw();
  }
  function chooseToolEnd(index){
    if(!tool||playing)return;
    tool.end=index===tool.end?null:index;
    tool.anchorKey='';touchArmed=false;
    if(tool.end!==null)buildPickerTargets();
    else clearConnection();
    if(armed()&&mouse)updatePreview();
    updateUi();requestDraw();
  }
  function changeToolVariant(variant){
    if(!tool||playing)return;
    tool.variant={...variant};
    touchArmed=false;tool.anchorKey='';
    if(tool.end!==null){
      if(active({...makePiece('preview',tool.kind,0,0,0),...variant},tool.end))buildPickerTargets();
      else {tool.end=null;clearConnection();}
    }
    if(armed()&&mouse)updatePreview();
    updateUi();requestDraw();
  }
  function clearTool(){
    if(!tool)return;
    tool=null;preview=null;hover=null;mouse=null;touchArmed=false;
    clearConnection();updateUi();requestDraw();
  }
  function selectHand(){
    clearConnection();pieceDrag=null;groupDrag=null;stroke=null;brush=null;filterEnd=null;
    batch.clear();multi=false;copyGroup=null;
    tool=null;chosen=null;preview=null;hover=null;touchArmed=false;dragPlan=null;updateUi();requestDraw();
  }
  function toolAt(clientX,clientY,commit=false){
    if(!armed()||playing)return;
    mouse=pointerPosition({clientX,clientY});
    updatePreview();
    if(commit&&preview?.valid)place();
    else {updateUi();requestDraw();}
  }
  function leaveTool(){
    if(armed()&&!touchArmed){mouse=null;preview=null;hover=null;previewReason='';updateUi();requestDraw();}
  }
  function portByKey(value){
    if(!value)return null;
    const [id,i]=value.split(':').map(Number),piece=map.byId.get(id);
    return piece&&parts[piece.kind].ports[i]?portFor(piece,i):null;
  }
  function inBounds(piece){
    return [piece.x,piece.y,piece.z].every(n=>Math.abs(n)<=10000)&&
      (piece.kind!=='elevator'||piece.z+liftTravel(piece)<=10000);
  }
  const kindLabel=kind=>parts[kind].label;
  function endDescription(port){
    const role=port.role==='in'?'inlet':port.role==='out'?'outlet':'end';
    return kindLabel(port.piece.kind)+' · '+sideNames[port.heading]+' '+role+' · layer '+(port.at[2]-1);
  }
  function pieceName(piece){return kindLabel(piece.kind)+' #'+piece.id;}
  function closedReason(port){
    switch(port.piece.kind){
      case 'fall':return 'That shutter is closed in the part’s Options.';
      case 'portalIn':return 'That side is inactive in the portal’s Entry setting.';
      case 'portalOut':return 'That side is inactive in the portal’s Local entry or Release setting.';
      case 'elevator':return 'The elevator uses a different upper exit.';
      default:return 'This end is closed in the part’s settings.';
    }
  }
  function targetFailure(target,source){
    if(!target)return 'That end is no longer available.';
    if(target.piece.id===source?.id)return 'This is another end on the same piece.';
    if(!target.active)return closedReason(target);
    const joined=connects(target,map);
    if(joined)return joined.piece.id===source?.id?'These pieces are already joined at this end.':
      'This end is already joined to '+pieceName(joined.piece)+'.';
    if(!view.showIgnored&&(target.piece.ignoredPorts&(1<<target.index)))return 'This end was ignored. Reveal it using View → Show ignored ends.';
    return '';
  }
  function planFailure(pieces,exclude=null,adding=pieces.length){
    if(world.pieces.length+adding>MAX_PARTS)return 'This course has reached its piece limit.';
    for(const item of pieces){
      if(!inBounds(item))return 'The aligned position is outside the build grid.';
      for(const cell of cellsFor(item)){
        const occupant=map.cells.get(key(...cell));
        if(occupant&&!exclude?.has(occupant.id))return 'Overlaps '+pieceName(occupant)+' at '+cell[0]+', '+cell[1]+' on layer '+cell[2]+'.';
      }
    }
    return '';
  }
  function placement(piece,variant,connection=null){
    const count=canReplicate(piece.kind)?clamp(Math.round(variant.repeat)||1,1,32):1;
    const end=connection===null?(variant.repeatEnd===0?0:1):1-connection;
    const pieces=[piece,...(count>1?replicateAlong(piece,end,count-1):[])];
    const reason=planFailure(pieces);
    return {piece,pieces,valid:!reason,reason};
  }
  function connectionChoices({kind,variant,ownEnd,source},target){
    const failure=targetFailure(target,source);
    const none=reason=>({options:[],reason});
    if(failure)return none(failure);
    const {repeat,repeatEnd,...settings}=variant;
    const sample={...makePiece('preview',kind,0,0,0),...settings};
    const ends=portsFor(sample).filter(port=>ownEnd===null||port.index===ownEnd);
    if(!ends.length)return none('This part has no side connection.');
    const enabled=ends.filter(port=>port.active);
    if(!enabled.length)return none(ownEnd===null?'All side connections are closed in the current settings.':closedReason(ends[0]));
    if(!enabled.some(end=>compatibleRoles(end,target))){
      const role=target.role==='out'?'outlets':'inlets';
      return none('Both ends are '+role+'. Choose an '+(target.role==='out'?'inlet':'outlet')+' or a two-way end.');
    }
    if(source?.kind==='elevator'&&ownEnd>0){
      const travel=target.at[2]-source.z-1;
      if(travel<=0)return none('Choose an inlet above the elevator base.');
      if(!Number.isInteger(travel)||normalizeSetting(kind,'liftTravel',travel)!==travel){
        const limit=parts.elevator.settings.find(setting=>setting.field==='liftTravel').max;
        return none('The elevator can reach ports on whole layers up to '+limit+' layers above its base.');
      }
      const worldExit=rotation(target.heading+2);
      const liftExit=rotation((worldExit-source.r)*(source.mirrored?-1:1));
      const piece={...source,liftTravel:travel,liftExit};
      const i=liftExit+1;
      if(key(...portFor(piece,i).at)!==key(...target.at)){
        return none('That inlet must face the elevator shaft. The base stays in place.');
      }
      const reason=planFailure([piece],new Set([source.id]),0);
      return reason?none(reason):{options:[{piece,valid:true,reason:'',i}],reason:''};
    }
    const aligned=snapChoices(kind,target,settings,ownEnd);
    if(!aligned.length)return none('The ends cannot meet at this grid position and height.');
    const exclude=source?new Set([source.id]):null;
    const plans=aligned.map(({piece,i})=>{
      if(!source)return {...placement(piece,variant,i),i};
      const proposal={...source,x:piece.x,y:piece.y,z:piece.z,r:piece.r};
      const reason=planFailure([proposal],exclude,0);
      return {piece:proposal,valid:!reason,reason,i};
    });
    const options=plans.filter(plan=>plan.valid);
    return {options,reason:options.length?'':plans[0].reason};
  }
  function toolConnections(target){
    return connectionChoices({kind:tool.kind,variant:tool.variant,ownEnd:tool.end},target);
  }
  function catalogueReason(kind,variant={},end=null){
    if(!filterEnd)return '';
    if(filterCache?.map!==map||filterCache.end!==filterEnd||filterCache.showIgnored!==view.showIgnored){
      filterCache={map,end:filterEnd,showIgnored:view.showIgnored,choices:new Map()};
    }
    const settings=parts[kind].settings?.map(({field})=>variant[field]);
    const stamp=JSON.stringify([kind,variant.mirrored,variant.mask,variant.exits,variant.repeat,settings,end]);
    if(!filterCache.choices.has(stamp)){
      filterCache.choices.set(stamp,connectionChoices({kind,variant,ownEnd:end},portByKey(filterEnd)).reason);
    }
    return filterCache.choices.get(stamp);
  }
  const catalogueFits=(kind,variant,end)=>!catalogueReason(kind,variant,end);
  function updatePreview(){
    previewReason='';
    if(!armed()||!mouse||!board.cam||playing){preview=null;hover=null;return;}
    const {kind,variant}=tool;
    hover=board.portAt(mouse.x,mouse.y);
    if(hover){
      const id=endKey(hover);
      const {options:choices,reason}=toolConnections(hover);
      if(choices.length&&(!filterEnd||filterEnd===id)){
        if(tool.anchorKey!==id){tool.anchorKey=id;tool.option=Math.max(0,choices.findIndex(({piece})=>piece.r===tool.r));}
        preview={...choices[tool.option%choices.length],anchored:true};
        return;
      }
      preview=null;tool.anchorKey='';
      previewReason=filterEnd&&filterEnd!==id?'This part is currently being fitted to the selected board end.':reason;
      return;
    }
    tool.anchorKey='';
    if(tool.end!==null||filterEnd){preview=null;return;}
    const hit=board.at(mouse.x,mouse.y);
    let x,y,z=view.layer;
    const definition=parts[kind];
    const stack=(definition.brick||definition.mount)&&hit&&parts[hit.kind].brick;
    if(stack){
      const seat=definition.mount??[0,0,-1];
      const anchor=worldPoint({x:0,y:0,z:0,r:tool.r,mirrored:variant.mirrored},seat);
      x=hit.x-anchor[0];y=hit.y-anchor[1];z=hit.z+1+(hit.kind==='elevator'?liftTravel(hit):0)-anchor[2];
    }else [x,y,z]=board.cam.placement(mouse.x,mouse.y,z,depthAnchor()).map(Math.round);
    const {repeat,repeatEnd,...settings}=variant;
    const piece={...makePiece('preview',kind,x,y,z,tool.r),...settings};
    preview={...placement(piece,variant),stack:!!stack};
    previewReason=preview.reason;
  }
  function rotatePart(direction=1){
    if(playing)return;
    if(tool){
      touchArmed=false;
      if(tool.anchorKey&&hover){
        const {options}=toolConnections(hover);
        if(options.length)tool.option=(tool.option+direction+options.length)%options.length;
      }else tool.r=rotation(tool.r+direction);
      if(tool.end!==null)buildPickerTargets();
      updatePreview();updateUi();requestDraw();
      return;
    }
    const piece=current();
    if(!piece)return;
    const proposal={...piece,r:rotation(piece.r+direction)};
    if(blocked(proposal,map,new Set([piece.id]))){notice('Rotation overlaps another piece.');return;}
    edit(()=>{piece.r=proposal.r;},true);
  }
  function commitPlacement(plan){
    if(!plan.valid){notice(plan.reason||'That placement does not fit.');return false;}
    edit(()=>{
      const first=world.next;
      for(const piece of plan.pieces)world.pieces.push({...piece,id:world.next++});
      chosen=selectEnabled?first:null;focusId=first;focusSample=null;attachmentIndex=null;
      filterEnd=null;tool=null;preview=null;touchArmed=false;
    });
    return true;
  }
  function place(){
    if(!armed()||playing)return false;
    if(!preview){if(previewReason)notice(previewReason);return false;}
    return commitPlacement(preview);
  }
  function mirrorPart(){
    if(playing)return;
    const piece=current();
    if(!piece)return;
    const proposal={...piece,mirrored:!piece.mirrored};
    if(blocked(proposal,map,new Set([piece.id]))){notice('Mirroring overlaps another piece.');return;}
    edit(()=>{piece.mirrored=proposal.mirrored;});
  }
  function repeatPiece(id,end,count){
    const piece=map.byId.get(id);
    if(playing||!piece||!canReplicate(piece.kind))return false;
    const copies=replicateAlong(piece,end===0?0:1,clamp(Math.round(count)||1,1,31));
    if(world.pieces.length+copies.length>MAX_PARTS||copies.some(item=>!inBounds(item)||blocked(item,map))){
      notice('Those copies overlap or exceed the build limit.');return false;
    }
    edit(()=>{for(const item of copies)world.pieces.push({...item,id:world.next++});});
    return true;
  }
  function remove(){
    const piece=current();
    if(!piece||playing)return;
    edit(()=>{world.pieces=world.pieces.filter(p=>p.id!==piece.id);chosen=null;},true);
  }
  function movement(piece,steps){
    const proposal={...piece,z:piece.z+steps};
    const result={piece:proposal,fill:[],removals:new Set(),valid:inBounds(proposal)};
    if(parts[piece.kind].brick&&!parts[piece.kind].mount&&!parts[piece.kind].settings&&piece.kind!=='beltBrick'&&piece.kind!=='dropPoint'&&steps>0){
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
      if(!world.pieces.some(p=>isSource(p.kind))){notice('Add a source from Spawn / Catch.');return;}
      run=new Run(world,map);complete=false;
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
  function depthAnchor(){
    const piece=map.byId.get(focusId);
    return piece?[piece.x,piece.y,piece.z]:cameraAnchor;
  }
  function cameraPivot(){
    const center=[board.width*.5,board.height*.5];
    const before=camera(board.width,board.height,view);
    const piece=current();
    if(piece){
      const points=localShape(piece).points;
      const sample=focusId===piece.id?focusSample:null;
      const target=worldPoint(piece,points?.[sample??Math.floor(points.length/2)]??[0,0,0]);
      const screen=before.project(target);
      if(screen[0]>=0&&screen[0]<=board.width&&screen[1]>=0&&screen[1]<=board.height)return {target,screen};
    }
    const closest=board.closestPieceToCenter();
    if(closest&&map.byId.has(closest.id)){
      return {target:closest.target,screen:before.project(closest.target),fallbackId:closest.id};
    }
    return {target:before.placement(...center,view.layer,depthAnchor()),screen:center};
  }
  function setCamera(change,{target,screen,fallbackId}=cameraPivot(),live=false){
    change();touchArmed=false;
    if(board.width&&board.height){
      const updated=camera(board.width,board.height,view).project(target);
      view.panX+=screen[0]-updated[0];view.panY+=screen[1]-updated[1];
    }
    cameraAnchor=target;
    if(fallbackId!==undefined){focusId=fallbackId;focusSample=null;}
    preview=null;hover=null;
    if(!live){updateUi();deferSave();}
    requestDraw();
  }
  function orbit(dx,dy,pivot,live=true){
    const [yaw,pitch]=cameraAngles(view);
    setCamera(()=>{
      view.cameraMode='free';
      view.yaw=wrapYaw(yaw+dx*.008);
      view.pitch=clampPitch(pitch+dy*.008);
    },pivot,live);
  }
  function dragOrbit(dx,dy,pivot){
    orbit(view.invertOrbitX?-dx:dx,view.invertOrbitY?-dy:dy,pivot);
  }
  function fit(){
    board.size();
    const unit=camera(0,0,{...view,panX:0,panY:0,scale:1});
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
    const measure=point=>{
      const [x,y]=unit.project(point);
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
      for(let axis=0;axis<3;axis++){
        low[axis]=Math.min(low[axis],point[axis]);high[axis]=Math.max(high[axis],point[axis]);
      }
    };
    for(const piece of world.pieces)for(const [x,y,z] of cellsFor(piece)){
      for(const dx of [-.5,.5])for(const dy of [-.5,.5]){
        measure([x+dx,y+dy,z]);measure([x+dx,y+dy,z+1]);
      }
    }
    if(!world.pieces.length)for(const x of [-3,3])for(const y of [-3,3])measure([x,y,view.layer]);
    view.scale=clamp(Math.min((board.width-55)/(right-left+1.4),(board.height-80)/(bottom-top+1.6),100)*.88,5,120);
    view.panX=-(left+right)*view.scale/2;
    view.panY=-(top+bottom)*view.scale/2-board.height*.035;
    cameraAnchor=low.map((value,axis)=>(value+high[axis])/2);
    requestDraw();
  }
  function projectAfterView(){
    const effects=animationFrame();
    if(presentation){
      const display={...view,planeStyle:'off',upperPlane:'off',lowerPlane:'off',guideUp:false,guideDown:false,
        alignmentGuides:false,highlightLayer:false,highlightLayerBottom:false,connections:false,placing:false};
      effects.flashing=null;
      board.draw(world,map,display,run,null,null,null,effects);
      if(sceneChanged)sceneChanged(interactionScene(effects));
      return;
    }
    if(pieceDrag?.moved)effects.dragging=pieceDrag.id;
    effects.selected=batch;
    effects.moving=groupDrag?batch:null;
    effects.paint=stroke?{color:brush,ids:stroke.ids}:null;
    view.sliceAnchor=depthAnchor();
    board.draw(world,map,view,run,dragPlan??snapHover??preview,pieceDrag?null:current(),hover,effects);
    if(sceneChanged)sceneChanged(interactionScene(effects));
  }
  function frame(time){
    framePending=false;
    const elapsed=frameTime?clamp((time-frameTime)/1000,0,.125):0;frameTime=time;
    if(playing&&run){
      const sections=Math.max(1,Math.ceil(elapsed/.009));
      for(let i=0;i<sections;i++)run.update(elapsed/sections);
      dirty=true;
      updateUi();
      if(!run.remaining&&!run.lifts.size&&run.balls.every(ball=>ball.mode==='stopped')){
        playing=false;complete=true;updateUi();notice('Run complete · '+run.caught+' caught'+(run.lost?' · '+run.lost+' lost':''));
      }
    }
    if(dirty){
      const renderer=board.renderer;
      projectAfterView();
      if(board.renderer!==renderer||orbitDrag?.moved||touchPair?.mode==='orbit')updateUi();
      if(!presentation&&armed()&&mouse&&!touchArmed&&!pointerMoved&&pointers.size===0){
        updatePreview();projectAfterView();updateUi();
      }
      dirty=animations.size>0||!!planeMotion||!!visibilityMotion||!!portFlash;
    }
    if(playing||dirty)scheduleFrame();
  }

  const pointers=new Map();
  let pinch=null,pointerMoved=false,panning=false,dragged=false;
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
    pointers.set(event.pointerId,{start:position,last:position,id,type:event.pointerType,time:event.timeStamp});
    if(pointers.size===1){
      pointerMoved=false;dragged=false;
      orbitDrag=event.button===2||event.button===0&&event.altKey?{pivot:cameraPivot(),moved:false}:null;
      panning=(presentation||!armed()||playing||event.button===1)&&!orbitDrag;
      if(event.button===0&&!playing&&!presentation&&!event.altKey){
        if(brush){panning=false;stroke={point:position,ids:new Set()};paintStroke(event);}
        if(multi&&(copyGroup||id!=null))panning=false;
      }
    }else if(pointers.size===2){
      if(stroke)finishStroke(false);
      if(groupDrag)endBatchDrag(false);
      const pair=[...pointers.values()];
      const [a,b]=pair.map(p=>p.last);
      pinch={x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
      touchPair={start:pinch,mode:'',pivot:cameraPivot(),time:Math.min(...pair.map(p=>p.time)),
        tap:pair.every(p=>p.type==='touch'&&Math.hypot(p.last.x-p.start.x,p.last.y-p.start.y)<=9)};
      dragged=true;touchArmed=false;orbitDrag=null;
    }else if(touchPair)touchPair.tap=false;
  }
  function pointerMove(event){
    const at=pointerPosition(event),pointer=pointers.get(event.pointerId);
    if(pointer&&touchPair&&Math.hypot(at.x-pointer.start.x,at.y-pointer.start.y)>9)touchPair.tap=false;
    if(pointer&&pointers.size>1){
      pointer.last=at;
      const [a,b]=[...pointers.values()].map(p=>p.last);
      const next={x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
      if(touchPair){
        const origin=touchPair.start,movement=Math.hypot(next.x-origin.x,next.y-origin.y),spread=Math.abs(next.d-origin.d);
        if(!touchPair.mode){
          const bothMoved=[...pointers.values()].every(p=>Math.hypot(p.last.x-p.start.x,p.last.y-p.start.y)>4);
          if(spread>14&&spread>movement*.7)touchPair.mode='pinch';
          else if(movement>10&&(bothMoved||spread<5))touchPair.mode='orbit';
          pinch=origin;
        }
        if(touchPair.mode==='pinch'){
          zoom(next.d/Math.max(1,pinch.d),pinch.x,pinch.y);
          view.panX+=next.x-pinch.x;view.panY+=next.y-pinch.y;
          mouse=null;preview=null;
        }else if(touchPair.mode==='orbit'){
          dragOrbit(next.x-pinch.x,next.y-pinch.y,touchPair.pivot);
        }
      }
      pinch=next;pointerMoved=true;requestDraw();return;
    }
    if(pointer&&touchPair)return;
    if(pointer&&orbitDrag){
      const previous=orbitDrag.moved?pointer.last:pointer.start;
      if(orbitDrag.moved||Math.hypot(at.x-previous.x,at.y-previous.y)>4){
        orbitDrag.moved=true;
        dragOrbit(at.x-previous.x,at.y-previous.y,orbitDrag.pivot);
      }
      pointer.last=at;
      return;
    }
    if(pointer&&stroke){
      pointer.last=at;
      paintStroke(event);
      return;
    }
    if(!presentation&&multi&&copyGroup&&!playing&&board.cam){previewCopy(event,false);return;}
    if(pointer){
      const moved=Math.hypot(at.x-pointer.start.x,at.y-pointer.start.y)>6;
      if(moved)pointerMoved=true;
      if(!presentation&&multi&&!playing&&!panning&&pointerMoved){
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
    if(!presentation&&armed()&&(event.pointerType!=='touch'||pointerMoved)){
      mouse=at;touchArmed=false;updatePreview();updateUi();requestDraw();
    }
  }
  function endPointer(event,openContextMenu){
    const pointer=pointers.get(event.pointerId);
    if(!pointer)return;
    pointers.delete(event.pointerId);
    const commit=event.type==='pointerup';
    if(touchPair){
      const at=pointerPosition(event);
      if(!commit||Math.hypot(at.x-pointer.start.x,at.y-pointer.start.y)>9)touchPair.tap=false;
      if(pointers.size)return;
      const pair=touchPair;touchPair=null;pinch=null;
      if(pair.tap&&!pair.mode&&event.timeStamp-pair.time<=350){
        const rect=canvas.getBoundingClientRect();
        if(!presentation)openContextMenu?.(rect.left+pair.start.x,rect.top+pair.start.y);
      }
      if(pair.mode==='orbit')deferSave();
    }else if(orbitDrag){
      if(commit&&!orbitDrag.moved&&event.button===2&&!presentation)openContextMenu?.(event.clientX,event.clientY);
      if(orbitDrag.moved)deferSave();
    }else if(stroke){
      if(commit)paintStroke(event);
      finishStroke(commit);
    }else if(groupDrag){
      if(commit)moveBatchDrag(event);
      endBatchDrag(commit);
    }else if(!dragged&&commit&&event.button===0&&!playing&&!presentation){
      const at=pointerPosition(event);
      if(multi){
        if(copyGroup&&board.cam)previewCopy(event,true);
        else if(!pointerMoved)selectBatch(board.at(at.x,at.y)?.id??null);
      }else if(armed()){
        const before=touchPreviewSignature();
        mouse=at;updatePreview();
        if(event.pointerType==='touch'&&(!touchArmed||before!==touchPreviewSignature())){
          touchArmed=!!preview;
          if(!preview&&previewReason)notice(previewReason);
          updateUi();requestDraw();
        }else place();
      }else selectPiece(board.at(at.x,at.y)?.id??null,event.clientX,event.clientY);
    }
    orbitDrag=null;dragged=false;panning=false;pointerMoved=false;updateUi();
  }
  function wheel(event){
    const at=pointerPosition(event);zoom(Math.exp(-event.deltaY*.0015),at.x,at.y);
  }


  const animations=new Map();
  let planeMotion=null,visibilityMotion=null,portFlash=null;
  const tween=(from,to,start,duration)=>({from,to,start,duration});
  function interpolate({from,to,start,duration},now){
    const progress=clamp((now-start)/duration,0,1);
    return from+(to-from)*(1-(1-progress)**3);
  }
  const finished=(transition,now)=>now-transition.start>=transition.duration;
  function updateUi(){
    view.placing=armed()&&!playing;
    update(state());
  }

  let boundsIndex,layerBounds;
  function getLayerBounds(){
    if(boundsIndex!==map){
      let low=0,high=0;
      for(const piece of world.pieces){
        for(const cell of localShape(piece).cells){
          const layer=piece.z+cell[2];
          low=Math.min(low,layer);high=Math.max(high,layer);
        }
      }
      boundsIndex=map;
      layerBounds=[Math.max(-10000,low-2),Math.min(10000,high+2)];
    }
    return layerBounds;
  }
  function state(){
    return {
      world, view, title, saves, hiddenCourses, revision, selected:current(), tool, renderer:board.renderer, multi, selectedCount:batch.size, selectionKey:[...batch].join(','), copying:!!copyGroup, brush,
      layerBounds:getLayerBounds(),
      guideLayer:current()?.z??preview?.piece.z??view.layer,
      canPlace:!!preview?.valid, anchored:!!preview?.anchored, touchArmed,
      canUndo:!playing&&history.length>0, canRedo:!playing&&future.length>0,
      playing, complete, presentation, selection:multi?'multi':selectEnabled?'single':'off',
      dragging:dragged&&panning||!!pieceDrag?.moved,
      filterEnd, filterLabel:filterEnd?endDescription(portByKey(filterEnd)):null,
      filterProblem:filterEnd?targetFailure(portByKey(filterEnd),null):'',
      snapSource,snapCount:availableSnaps().length,inspectSnaps,snapNote,portalLinking:portalLinkSource!==null,previewReason:armed()?previewReason:'',

      run:run?{caught:run.caught,lost:run.lost,hasMarbles:run.balls.length>0}:null
    };
  }
  function animatePieces(previous){
    if(motion.matches)return;
    const before=new Map(previous.map(piece=>[piece.id,piece]));
    const after=new Map(world.pieces.map(piece=>[piece.id,piece]));
    const changed=new Set();
    for(const [id,piece] of before){
      const next=after.get(id);
      if(!next||next.kind!==piece.kind||['x','y','z','r','mirrored'].some(key=>next[key]!==piece[key]))changed.add(id);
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
    if(playing||presentation||!selectEnabled||armed()||multi||brush)return false;
    const piece=map.byId.get(id);
    if(chosen!==id){clearConnection();filterEnd=null;attachmentIndex=null;}
    if(piece){
      if(focusId!==piece.id)focusSample=null;
      focusId=piece.id;
      if(tool){tool=null;preview=null;hover=null;}
    }
    const path=piece&&!parts[piece.kind].brick?localShape(piece).points:null;
    if(path&&Number.isFinite(clientX)&&board.cam){
      const at=pointerPosition({clientX,clientY});
      let nearest=Infinity;
      path.forEach((point,index)=>{
        const [px,py]=board.cam.project(worldPoint(piece,point));
        const distance=Math.hypot(px-at.x,py-at.y);
        if(distance<nearest){nearest=distance;attachmentIndex=index;}
      });
      focusSample=attachmentIndex;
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
    pieceDrag={id,origin:board.cam.unproject(at.x,at.y,piece.z,[piece.x,piece.y,piece.z]),moved:false};
    requestDraw();
    return true;
  }

  function movePieceDrag(clientX,clientY){
    const piece=current();
    if(!pieceDrag||!piece||playing)return;
    const at=pointerPosition({clientX,clientY});
    const [x,y]=board.cam.unproject(at.x,at.y,piece.z,[piece.x,piece.y,piece.z]);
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
    snapSource=null;snapCandidates=[];snapHover=null;snapOwners=null;snapSession=null;inspectSnaps=false;snapNote='';
    portalLinkSource=null;
  }

  function setFilterEnd(value){
    filterEnd=value;preview=null;hover=null;touchArmed=false;previewReason='';
    if(tool?.end!=null)buildPickerTargets();
    else clearConnection();
    updateUi();requestDraw();
  }
  function chooseBoardEnd(id,portIndex){
    if(playing||multi||brush)return false;
    const value=id+':'+portIndex,target=portByKey(value);
    if(!target)return false;
    if(snapSource&&!snapSource.picker&&snapSource.id===id&&snapSource.index===portIndex){
      cancelConnection();return false;
    }
    if(snapSession?.source&&snapSession.source.id===id){cancelConnection();return false;}
    if(snapOwners?.has(value)&&applyConnection(value))return false;
    if(armed()){
      const {options,reason}=toolConnections(target);
      const plan=options.find(option=>option.piece.r===tool.r)??options[0];
      if(plan&&(!filterEnd||filterEnd===value)&&commitPlacement(plan))return false;
      previewReason=filterEnd&&filterEnd!==value?'This part is being fitted to the selected board end.':reason;
      if(previewReason)notice(previewReason);
      updateUi();return false;
    }
    if(!selectPiece(id))return false;
    focusId=id;focusSample=null;
    filterEnd=value;
    if(!target.active||(!view.showIgnored&&portDisplayState(target,map)==='ignored')){
      clearConnection();snapNote=targetFailure(target,null);
      updateUi();requestDraw();return true;
    }
    const variant=Object.fromEntries((parts[target.piece.kind].settings??[]).map(({field})=>[field,target.piece[field]]));
    Object.assign(variant,{mirrored:target.piece.mirrored,mask:target.piece.mask,exits:target.piece.exits});
    startSnap({kind:target.piece.kind,variant,ownEnd:portIndex,source:target.piece},{
      id,index:portIndex,at:target.at,state:portDisplayState(target,map),label:endDescription(target),
      liftOutlet:target.piece.kind==='elevator'&&portIndex>0
    });
    updateUi();requestDraw();
    return true;
  }
  function startSnap(spec,origin){
    snapSession=spec;snapSource=origin;snapHover=null;snapNote='';
    const candidates=[];
    const preferred=spec.source?.r??tool?.r??0;
    const filter=filterEnd&&!spec.source;
    const entries=filter?[[portByKey(filterEnd)]]:map.ports.values();
    const distance=piece=>Math.min(rotation(piece.r-preferred),rotation(preferred-piece.r));
    for(const ports of entries)for(const target of ports){
      const {options}=connectionChoices(spec,target);
      if(!options.length)continue;
      options.sort((a,b)=>distance(a.piece)-distance(b.piece));
      const plan=options[0];
      candidates.push({
        key:endKey(target),at:target.at,plan:spec.source?null:plan,proposal:spec.source?plan.piece:null,
        owner:target.piece.id,kind:target.piece.kind,index:target.index,
        ignored:portDisplayState(target,map)==='ignored'
      });
    }
    snapCandidates=candidates;snapOwners=new Map(candidates.map(candidate=>[candidate.key,candidate]));
  }
  function buildPickerTargets(){
    startSnap({kind:tool.kind,variant:tool.variant,ownEnd:tool.end},{
      picker:true,index:tool.end,label:kindLabel(tool.kind)+' · end '+(tool.end+1)
    });
  }
  function inspectTargets(value){
    inspectSnaps=value;
    if(!value)snapNote='';
    updateUi();requestDraw();
  }
  function explainTarget(candidateKey){
    if(!snapSession)return;
    const target=portByKey(candidateKey);
    const {reason}=connectionChoices(snapSession,target);
    snapNote=reason?(target?endDescription(target)+' · ':'')+reason:'';
    updateUi();requestDraw();
  }
  function availableSnaps(){
    return view.showIgnored?snapCandidates:snapCandidates.filter(target=>!target.ignored);
  }

  function toggleIgnoredEnd(){
    const target=portByKey(filterEnd);
    const source=snapSource&&!snapSource.picker?portByKey(snapSource.id+':'+snapSource.index):null;
    const port=target??source;
    if(playing||!port)return false;
    const {piece,index}=port,state=portDisplayState(port,map);
    if(state==='joined'||state==='closed')return false;
    filterEnd=null;
    edit(()=>{piece.ignoredPorts=(piece.ignoredPorts||0)^(1<<index);});
    notice(state==='ignored'?'End restored.':'End ignored.');
    return true;
  }

  function previewConnection(candidateKey){
    const candidate=snapOwners?.get(candidateKey);
    snapHover=candidate&&(!candidate.ignored||view.showIgnored)?candidate.plan??{piece:candidate.proposal,valid:true}:null;
    requestDraw();
  }

  function applyConnection(candidateKey){
    if(playing)return false;
    const candidate=snapOwners?.get(candidateKey),piece=current();
    if(!candidate||(candidate.ignored&&!view.showIgnored))return false;
    if(candidate.plan)return commitPlacement(candidate.plan);
    if(!piece||piece.id!==candidate.proposal.id)return false;
    const {x,y,z,r,liftTravel,liftExit}=candidate.proposal;
    edit(()=>{
      if(snapSource?.liftOutlet)Object.assign(piece,{liftTravel,liftExit});
      else{
        Object.assign(piece,{x,y,z,r});
        delete piece.liftParent;
      }
      filterEnd=null;
    },true);
    return true;
  }

  function cancelConnection(){
    if(!snapSource&&!filterEnd&&portalLinkSource===null)return false;
    filterEnd=null;
    if(tool)tool.end=null;
    clearConnection();updateUi();requestDraw();
    return true;
  }

  function interactionScene(effects){
    const cam=board.cam;
    if(!cam||presentation||playing||multi||brush)return {width:board.width,height:board.height,ports:[],targets:[],available:0,moreUnavailable:false,autoPartMenu:view.autoPartMenu};
    const selected=current();
    const onScreen=([x,y])=>x>-12&&y>-12&&x<board.width+12&&y<board.height+12;
    const portPosition=at=>cam.cutaway&&(at[2]<cam.clip[0]||at[2]>cam.clip[1])?[-Infinity,-Infinity]:cam.project([at[0],at[1],at[2]+.11]);
    const visible=board.hit.map(({piece})=>piece);
    const visibleIds=new Set(visible.map(piece=>piece.id));
    const ports=[],seenSites=new Set();
    const filterPort=portByKey(filterEnd);
    const portPieces=tool?.end!=null?[]:filterPort
      ?[filterPort.piece]:selected?[selected]:view.connections?visible:[];
    for(const piece of portPieces){
      for(const port of portsFor(piece)){
        if((!port.active&&!selected)||(filterPort&&port.index!==filterPort.index))continue;
        const state=portDisplayState(port,map);
        const site=key(...port.at);
        if((state==='ignored'&&!view.showIgnored)||(!selected&&(state==='joined'||seenSites.has(site))))continue;
        const point=portPosition(port.at);
        if(onScreen(point)){
          ports.push({id:piece.id,index:port.index,kind:piece.kind,point,state,
            label:endDescription(port),reason:port.active?'':closedReason(port),filter:filterEnd===endKey(port)});
          seenSites.add(site);
        }
      }
    }
    const targets=availableSnaps().filter(target=>visibleIds.has(target.owner)).map(target=>({
      key:target.key,kind:target.kind,index:target.index,point:portPosition(target.at)
    })).filter(target=>onScreen(target.point));
    const available=targets.length;
    let moreUnavailable=false;
    if(inspectSnaps&&snapSession){
      const sites=new Map();
      for(const piece of visible){
        if(piece.id===snapSession.source?.id)continue;
        if(!snapSession.source&&filterEnd&&piece.id!==portByKey(filterEnd)?.piece.id)continue;
        for(const port of portsFor(piece)){
          const id=endKey(port);
          if(snapOwners?.has(id)||(!snapSession.source&&filterEnd&&id!==filterEnd))continue;
          if(port.active&&!view.showIgnored&&portDisplayState(port,map)==='ignored')continue;
          const point=portPosition(port.at);
          if(!onScreen(point))continue;
          const site=key(...port.at);
          if(!sites.has(site)||port.active)sites.set(site,{port,point});
        }
      }
      const nearCentre=({point})=>Math.hypot(point[0]-board.width*.5,point[1]-board.height*.5);
      const nearby=[...sites.values()].sort((a,b)=>nearCentre(a)-nearCentre(b));
      moreUnavailable=nearby.length>28;
      for(const {port,point} of nearby.slice(0,28)){
        const {reason}=connectionChoices(snapSession,port);
        if(reason)targets.push({key:endKey(port),kind:port.piece.kind,index:port.index,point,label:endDescription(port),reason});
      }
    }
    const visual=selected?(effects.pieces.get(selected.id)??selected):null;
    const angle=(visual?.visualRotation??visual?.r??0)*Math.PI/2;
    const definition=visual&&localShape(visual);
    const points=definition?.points;
    const middle=points?.[selected&&attachmentIndex!==null?attachmentIndex:Math.floor(points.length/2)]??[0,0,0];
    const anchor=visual&&cam.project([
      visual.x+middle[0]*Math.cos(angle)-(visual.mirrored?-middle[1]:middle[1])*Math.sin(angle),
      visual.y+middle[0]*Math.sin(angle)+(visual.mirrored?-middle[1]:middle[1])*Math.cos(angle),
      visual.z+1+middle[2]+.13
    ]);
    const links=[];
    if(isPortal(selected)&&!snapSource&&!filterEnd&&!armed()){
      const linking=portalLinkSource===selected.id;
      for(const piece of linking?[selected,...visible.filter(piece=>isPortal(piece)&&piece.kind!==selected.kind)]:[selected]){
        const drawn=effects.pieces.get(piece.id)??piece;
        const point=portPosition(worldPoint(drawn,[0,0,.35]));
        if(!onScreen(point))continue;
        const source=piece.id===selected.id;
        const connected=source
          ?selected.kind==='portalIn'?!!selected.portalTo:world.pieces.some(other=>other.portalTo===selected.id)
          :piece.portalTo===selected.id||selected.portalTo===piece.id;
        links.push({id:piece.id,key:'portal-link-'+piece.id,point,source,link:true,
          state:source?(linking?'chosen':'open'):'available',
          label:(source?'Link ':'Link to ')+parts[piece.kind].label+' #'+piece.id+(connected?' · linked':'')});
      }
    }
    return {
      width:board.width,height:board.height,selected,anchor,tool,autoPartMenu:view.autoPartMenu,links,portalLinking:portalLinkSource!==null,
      ports,targets,available,moreUnavailable,filterEnd, source:snapSource?.picker?null:snapSource,
      dragging:!!pieceDrag?.moved||!!dragPlan, onScreen:anchor?onScreen(anchor):false
    };
  }

  function cycleSelection(){
    if(playing)return;
    const next=multi?'single':selectEnabled?'off':'multi';
    selectHand();
    selectEnabled=next!=='off';
    multi=next==='multi';updateUi();requestDraw();
  }

  function setPresentation(active){
    if(active===presentation)return;
    presentation=active;
    mouse=null;
    updateUi();requestDraw();
  }

  function batchPieces(){return [...batch].map(id=>map.byId.get(id)).filter(Boolean);}
  function selectBatch(id){
    if(id==null){batch.clear();}
    else if(map.byId.has(id)){
      focusId=id;focusSample=null;
      if(batch.has(id))batch.delete(id);
      else batch.add(id);
    }
    updateUi();requestDraw();
  }
  function canTransform(pieces,exclude=batch){
    const placed=new Set();
    for(const piece of pieces){
      if(!inBounds(piece)||blocked(piece,map,exclude))return false;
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
    const pivot=copyGroup[0];
    const [x,y,z]=board.cam.placement(point.x,point.y,view.layer,depthAnchor()).map(Math.round);
    const pieces=copyGroup.map(piece=>({...piece,x:piece.x+x-pivot.x,y:piece.y+y-pivot.y,z:piece.z+z-pivot.z}));
    const valid=world.pieces.length+pieces.length<=MAX_PARTS&&canTransform(pieces,new Set());
    dragPlan={piece:pieces[0],pieces,valid};
    if(!commit){requestDraw();return;}
    if(!valid){notice('The copies cannot fit there.');requestDraw();return;}
    edit(()=>{
      const ids=new Map(pieces.map((piece,index)=>[piece.id,world.next+index]));
      const copies=pieces.map(piece=>({...piece,id:ids.get(piece.id),liftParent:ids.get(piece.liftParent),portalTo:ids.get(piece.portalTo)??piece.portalTo}));
      world.next+=copies.length;world.pieces.push(...copies);
      batch=new Set(copies.map(piece=>piece.id));
      copyGroup=null;dragPlan=null;
    },true);
  }
  function beginBatchDrag(id,event){
    if(!batch.has(id)||!board.cam)return;
    const members=batchPieces(),point=pointerPosition(event);
    const {x,y,z}=members[0];
    groupDrag={members,origin:board.cam.unproject(point.x,point.y,z,[x,y,z])};
  }
  function moveBatchDrag(event){
    if(!groupDrag)return;
    const point=pointerPosition(event),{members,origin}=groupDrag;
    const first=members[0], [x,y]=board.cam.unproject(point.x,point.y,first.z,[first.x,first.y,first.z]);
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
      if(hit){
        focusId=hit.id;focusSample=null;
        if(hit.color!==brush)stroke.ids.add(hit.id);
      }
    }
    stroke.point=at;requestDraw();
  }
  function finishStroke(commit){
    const ids=stroke.ids;stroke=null;
    if(commit&&ids.size)edit(()=>{for(const id of ids){const part=map.byId.get(id);if(part)part.color=brush;}});
    requestDraw();
  }
  function turn(direction){
    setCamera(()=>{
      if(view.cameraMode==='free')view.yaw=wrapYaw(view.yaw+direction*quarterTurn);
      else view.rotation=rotation(view.rotation+direction);
    });
  }
  function setCameraMode(mode,sideRotation){
    if(!['free','angled','top','side'].includes(mode))return;
    const [yaw,pitch]=cameraAngles(view);
    const snap=mode==='side'?sideRotation:view.cameraMode==='free'?Math.round(yaw/quarterTurn-(mode==='angled'?.5:0)):view.rotation;
    setCamera(()=>{
      view.cameraMode=mode;
      if(mode==='free'){view.yaw=wrapYaw(yaw);view.pitch=pitch;}
      else view.rotation=rotation(snap);
    });
  }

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
      above:Object.keys(visibilityStyles),below:Object.keys(visibilityStyles),support:['inherit',...Object.keys(visibilityStyles)],
      planeStyle:Object.keys(placementPlanes),upperPlane:Object.keys(nearbyPlanes),lowerPlane:Object.keys(nearbyPlanes),
      connections:[true,false],showIgnored:[true,false],invertOrbitX:[true,false],invertOrbitY:[true,false],autoPartMenu:[true,false],
      guideUp:[true,false],guideDown:[true,false],alignmentGuides:[true,false],highlightLayer:[true,false],highlightLayerBottom:[true,false]
    };
    const range=Object.hasOwn(opacityDefaults,name)?[0,100]:name==='guideLength'?[1,12]:null;
    if(range){
      if(!Number.isFinite(value))return;
      value=clamp(Math.round(value),...range);
    }else if(!allowed[name]?.includes(value))return;
    if(view[name]===value)return;
    if(name==='above'){
      const now=performance.now();
      const alpha=style=>transparentStyle(style)?view.aboveOpacity/100:style==='hidden'?0:style==='outline'?.73:1;
      const from=visibilityMotion?interpolate(visibilityMotion,now):alpha(view.above);
      visibilityMotion=motion.matches?null:tween(from,alpha(value),now,220);
    }else if(name==='aboveOpacity')visibilityMotion=null;
    view[name]=value;
    if(name==='showIgnored'){
      if(!value&&filterEnd&&portDisplayState(portByKey(filterEnd),map)==='ignored')cancelConnection();
      else if(snapSession)startSnap(snapSession,snapSource);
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
    if(field==='count'&&isSource(piece.kind))value=clamp(Math.round(value)||1,1,120);
    else if(field==='mask'&&type==='fall'||field==='exits'&&type==='redirect')value=value&15;
    else if(field==='ccw'&&type==='redirect')value=!!value;
    else if(field==='dropDirection'&&type==='drop')value=clamp(Math.round(value)||0,-1,3);
    else value=normalizeSetting(piece.kind,field,value);
    if(value===undefined)return undefined;
    if(field==='liftTravel'){
      const reason=planFailure([{...piece,liftTravel:value}],new Set([piece.id]),0);
      if(reason){notice(reason);return liftTravel(piece);}
    }
    if(field==='turnDrop'&&blocked({...piece,turnDrop:value},map,new Set([piece.id]))){
      notice('That drop location overlaps another piece.');return piece[field];
    }
    if(piece[field]!==value)edit(()=>{piece[field]=value;});
    return piece[field];
  }
  function updateGuides(id,changes){
    const piece=map.byId.get(id);
    if(!piece||playing)return null;
    const previous=piece.guides??guideDefaults,result=normalizeGuides({...previous,...changes});
    if(Object.keys(result).some(field=>result[field]!==previous[field])){
      edit(()=>{
        if(Object.keys(result).every(field=>result[field]===guideDefaults[field]))delete piece.guides;
        else piece.guides=result;
      },false,true);
    }
    return result;
  }
  function linkPortals(entranceId,exitId){
    const entrance=map.byId.get(entranceId);
    if(playing||entrance?.kind!=='portalIn'||(exitId!==null&&map.byId.get(exitId)?.kind!=='portalOut'))return false;
    if((entrance.portalTo??null)===exitId)return true;
    edit(()=>{
      if(exitId===null)delete entrance.portalTo;
      else entrance.portalTo=exitId;
    });
    return true;
  }
  function startPortalLink(id){
    if(playing||armed()||multi||brush||current()?.id!==id||!isPortal(current()))return false;
    if(portalLinkSource===id)return cancelConnection();
    cancelConnection();
    portalLinkSource=id;
    const opposite=current().kind==='portalIn'?'portalOut':'portalIn';
    if(!world.pieces.some(piece=>piece.kind===opposite))notice('Place '+parts[opposite].label.toLowerCase()+' to make a link.');
    updateUi();requestDraw();
    return true;
  }
  function applyPortalLink(id){
    const source=map.byId.get(portalLinkSource),target=map.byId.get(id);
    if(!isPortal(source)||!isPortal(target)||source.kind===target.kind)return false;
    const [entry,exit]=source.kind==='portalIn'?[source,target]:[target,source];
    if(!linkPortals(entry.id,exit.id))return false;
    cancelConnection();notice('Linked portal #'+entry.id+' to #'+exit.id+'.');
    return true;
  }
  function changeSets(action,index,value){
    const set=world.sets[world.set];
    const marble=set.marbles[index];
    const operations={
      select:()=>{world.set=index;},
      name:()=>{set.name=index.trim().slice(0,35);},
      color:()=>{marble.color=value;},
      addMarble:()=>{set.marbles.push({color:colors[(set.marbles.length*3+5)%colors.length],effect:'plain'});},
      deleteMarble:()=>{set.marbles.splice(index,1);},
      addSet:()=>{world.sets.push({name:'Custom set '+(world.sets.length+1),marbles:clone(set.marbles)});world.set=world.sets.length-1;},
      deleteSet:()=>{world.sets.splice(world.set,1);world.set=clamp(world.set,0,world.sets.length-1);}
    };
    const valid={
      select:Number.isInteger(index)&&!!world.sets[index]&&index!==world.set,
      name:typeof index==='string'&&!!index.trim(),
      color:!!marble&&typeof value==='string'&&/^#[\da-f]{6}$/i.test(value),
      addMarble:set.marbles.length<32,
      deleteMarble:!!marble&&set.marbles.length>1,
      addSet:world.sets.length<64,
      deleteSet:world.sets.length>1
    };
    if(Object.hasOwn(operations,action)&&valid[action])edit(operations[action]);
  }
  function changeWorld(replacement,name){
    if(playing)return false;
    animations.clear();portFlash=null;focusId=null;focusSample=null;
    selectHand();
    edit(()=>{world=replacement;title=name;});
    fit();
    return true;
  }
  function save(){
    const next={title,world:clone(world)},existing=saves.findIndex(save=>save.title===title);
    const updated=[...saves];
    if(existing>=0)updated[existing]=next;else updated.push(next);
    return writeSaves(updated);
  }
  function writeSaves(updated){
    try{storage.setItem(libraryKey,JSON.stringify(updated));saves=updated;return true;}
    catch{notice('Browser storage is full or unavailable.');return false;}
  }
  function deleteSaved(index){
    if(!saves[index])return false;
    return writeSaves(saves.filter((_,i)=>index!==i));
  }
  function setCourseHidden(id,value){
    const next=new Set(hiddenCourses);
    if(value)next.add(id);else next.delete(id);
    return writeHidden(next);
  }
  function writeHidden(next){
    try{storage.setItem(hiddenKey,JSON.stringify([...next]));hiddenCourses=next;return true;}
    catch{notice('Browser storage is unavailable.');return false;}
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
    start,state,storeWorld,undo,redo,selectHand,selectTool,clearTool,place,rotatePart,remove,movePart,
    mirrorPart,repeatPiece,previewHeight,finishHeight,runAction,zoom,fit,setLayer,setViewOption,
    setPresentation,
    resize:()=>{board.size();requestDraw();},
    resetRun:()=>{clearRun();updateUi();requestDraw();},
    turnCamera:turn,orbitCamera:(dx,dy)=>orbit(dx,dy,cameraPivot(),false),
    setCameraMode,toggleTop:()=>setCameraMode(view.cameraMode==='top'?'angled':'top'),
    pointerDown,pointerMove,endPointer,wheel,pickAt,selectPiece,toolAt,leaveTool,changeToolVariant,setToolArmed,chooseToolEnd,catalogueFits,catalogueReason,
    cycleSelection,rotateBatch,deleteBatch,colorBatch,startCopy,setBrush,
    beginPieceDrag,movePieceDrag,finishPieceDrag,
    chooseBoardEnd,clearFilter:()=>{if(snapSession?.source)cancelConnection();else setFilterEnd(null);},
    inspectTargets,explainTarget,previewConnection,applyConnection,cancelConnection,toggleIgnoredEnd,
    paint,configure,updateGuides,linkPortals,startPortalLink,applyPortalLink,changeSets,save,openSaved,deleteSaved,setCourseHidden,
    restoreCourses:()=>writeHidden(new Set()),
    setTheme:theme=>{if(['clouds','construction','laser'].includes(theme)&&theme!==world.theme)edit(()=>{world.theme=theme;});},
    rename:name=>{if(typeof name==='string'&&name.trim()&&name.trim()!==title)edit(()=>{title=name.trim().slice(0,60);});},
    openSample:blank=>changeWorld(starterWorld(blank),blank?'Untitled World':'Cloud Run'),
    importWorld:(data,name)=>changeWorld(parseWorld(data),name),
    exportWorld:()=>({format:'marble-world',version:1,title,world:clone(world)})
  };
}
