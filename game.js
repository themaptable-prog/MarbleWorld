import {parts, colors, effects, clone, clamp, rotation, key, cellsFor, portsFor, portFor, connects, portDisplayState, blocked, snapChoices, rotate, indexes, makePiece, starterWorld, parseWorld, Run} from './world.js';
import {Board, camera} from './render.js';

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
  const view={layer:0,showPlane:true,top:false,rotation:0,above:'solid',below:'outline',connections:false,showIgnored:false,scale:58,panX:0,panY:0,placing:false};
  const preferences=cached?.view;
  if(preferences){
    if(Number.isInteger(preferences.layer))view.layer=clamp(preferences.layer,-10000,10000);
    for(const k of ['showPlane','top','connections','showIgnored'])if(typeof preferences[k]==='boolean')view[k]=preferences[k];
    if(Number.isInteger(preferences.rotation))view.rotation=rotation(preferences.rotation);
    if(['solid','dim','transparent','hidden'].includes(preferences.above))view.above=preferences.above;
    if(['solid','dim','transparent','outline','hidden'].includes(preferences.below))view.below=preferences.below;
  }
  let history=[],future=[],chosen=null,tool=null,preview=null,hover=null,mouse=null,dragPlan=null;
  let attachmentIndex=null,pieceDrag=null, snapSource=null, snapCandidates=[], snapHover=null, snapOwners=null;
  let run=null, playing=false, complete=false, dirty=true, frameTime=0, runClock=0;
  let persistTimer, storageHealthy=true, touchArmed=false;
  const current=()=>world.pieces.find(p=>p.id===chosen);
  const requestDraw=()=>{dirty=true;};
  function storeWorld(){
    clearTimeout(persistTimer);
    try{
      const {layer,showPlane,top,rotation,above,below,connections,showIgnored}=view;
      storage.setItem(storageKey,JSON.stringify({world,title,view:{layer,showPlane,top,rotation,above,below,connections,showIgnored}}));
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
    clearRun();refresh();
    if(sameWorld)animatePieces(previous);
  }
  function edit(callback, animate=false){
    if(playing)return;
    const previous=snapshot();
    history.push(previous);future.length=0;
    callback();
    clearRun();refresh();
    if(animate)animatePieces(previous.world.pieces);
  }
  function refresh(){
    clearConnection();
    map=indexes(world.pieces);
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
    history.push(snapshot());applyState(future.pop());
  }
  function selectTool(kind){
    if(playing||!Object.hasOwn(parts,kind))return;
    clearConnection();
    tool={kind,r:0,option:0,anchorKey:''};chosen=null;touchArmed=false;preview=null;
    if(mouse)updatePreview();
    updateUi();requestDraw();
  }
  function selectHand(){
    clearConnection();pieceDrag=null;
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
    if(blocked(proposal,map,new Set([piece.id]))){notice('Rotation overlaps another piece.');return;}
    edit(()=>{piece.r=proposal.r;},true);
  }
  function place(){
    if(!tool||playing||!preview)return;
    if(!preview.valid){notice('That space is occupied.');return;}
    if(world.pieces.length>=2500){notice('This world already has 2,500 pieces.');return;}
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
    result.valid=result.valid&&world.pieces.length+result.fill.length-result.removals.size<=2500&&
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
    clearConnection();pieceDrag=null;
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
    const effects=animationFrame();
    if(pieceDrag?.moved)effects.dragging=pieceDrag.id;
    board.draw(world,map,view,run,dragPlan??snapHover??preview,pieceDrag?null:current(),hover,runClock,effects);
    if(sceneChanged)sceneChanged(interactionScene(effects));
  }
  function frame(time){
    const elapsed=frameTime?clamp((time-frameTime)/1000,0,.05):0;frameTime=time;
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
      projectAfterView();
      if(tool&&mouse&&!touchArmed&&!pointerMoved&&pointers.size===0){
        updatePreview();projectAfterView();updateUi();
      }
      dirty=animations.size>0||!!planeMotion||!!visibilityMotion||!!portFlash;
    }
    requestAnimationFrame(frame);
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
    pointers.set(event.pointerId,{start:position,last:position});
    if(pointers.size===1){
      pointerMoved=false;dragged=false;panning=!tool||playing||spaceHeld||event.button!==0;
    }else{
      const [a,b]=[...pointers.values()].map(p=>p.last);
      pinch={x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
      dragged=true;touchArmed=false;
    }
  }
  function pointerMove(event){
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
        updateUi();
        mouse=null;preview=null;requestDraw();return;
      }
      pointer.last=at;
    }
    if(event.pointerType!=='touch'||pointerMoved){
      mouse=at;touchArmed=false;
      if(tool){updatePreview();updateUi();requestDraw();}
    }
  }
  function endPointer(event){
    if(!pointers.has(event.pointerId))return;
    pointers.delete(event.pointerId);
    if(pointers.size){pinch=null;dragged=true;return;}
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
        selectPiece(board.at(at.x,at.y)?.id??null);
      }
    }
    dragged=false;panning=false;pointerMoved=false;updateUi();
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
      world, view, title, saves, selected:current(), tool,
      canPlace:!!preview?.valid, anchored:!!preview?.anchored,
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
    if(playing||tool)return false;
    const piece=world.pieces.find(value=>value.id===id);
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
    if(playing||tool)return;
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
    if(!cam||playing)return {width:board.width,height:board.height,ports:[],targets:[]};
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
      above:['solid','dim','transparent','hidden'],
      below:['solid','dim','transparent','outline','hidden'],
      showPlane:[true,false],
      connections:[true,false],
      showIgnored:[true,false]
    };
    if(!allowed[name]?.includes(value)||view[name]===value)return;
    if(name==='above'){
      const now=performance.now();
      const alpha={solid:1,dim:1,transparent:.25,hidden:0};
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
    edit(()=>{world=replacement;title=name;chosen=null;tool=null;touchArmed=false;preview=null;});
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
    requestAnimationFrame(frame);
  }
  return {
    start,state,storeWorld,undo,redo,selectHand,selectTool,place,rotatePart,remove,movePart,
    previewHeight,finishHeight,runAction,zoom,fit,setLayer,setViewOption,
    setSpaceHeld:value=>{spaceHeld=value;},
    resize:()=>{board.size();requestDraw();},
    resetRun:()=>{clearRun();updateUi();requestDraw();},
    turnCamera:direction=>setCamera(()=>{view.rotation=rotation(view.rotation+direction);}),
    toggleTop:()=>setCamera(()=>{view.top=!view.top;}),
    fadeAbove:()=>setViewOption('above',view.above==='transparent'?previousAbove:'transparent'),
    pointerDown,pointerMove,endPointer,wheel,pickAt,selectPiece,
    beginPieceDrag,movePieceDrag,finishPieceDrag,
    chooseConnection,previewConnection,applyConnection,cancelConnection,toggleIgnoredEnd,
    paint,configure,changeSets,save,openSaved,
    setTheme:theme=>{if(['clouds','construction','laser'].includes(theme)&&theme!==world.theme)edit(()=>{world.theme=theme;});},
    rename:name=>{if(typeof name==='string'&&name.trim()&&name.trim()!==title)edit(()=>{title=name.trim().slice(0,60);});},
    openSample:blank=>changeWorld(starterWorld(blank),blank?'Untitled World':'Cloud Run'),
    importWorld:(data,name)=>changeWorld(parseWorld(data),name),
    exportWorld:()=>({format:'marble-world',version:1,title,world:clone(world)})
  };
}
