import {parts,headingFor,sideNames,screenHeading,isSource,canReplicate,isPortal} from './world.js';
import {createMarkingMenu,HOLD_DELAY} from './marking-menu.js';

const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const step=(dy)=>clamp(Math.round(-dy/26),-32,32);

export function createBuildControls(scene,canvas,game,{icon,mode,paint,details,portal,repeat,guides,showParts,hideParts,rotateDirection,rememberRotate,reserved=()=>[]}){
  const overlay=document.createElement('div');
  overlay.className='build-controls';
  scene.append(overlay);
  const portLayer=document.createElement('div');
  portLayer.className='port-layer';
  portLayer.setAttribute('role','group');
  portLayer.setAttribute('aria-label','Connection points');
  overlay.append(portLayer);
  const web=createMarkingMenu(overlay,{icon,mode});
  const endpointWeb=createMarkingMenu(overlay,{icon,mode});
  const grip=document.createElement('button');
  grip.className='piece-grip';grip.type='button';grip.hidden=true;
  overlay.append(grip);
  const ignore=document.createElement('button');
  ignore.type='button';ignore.className='button ignore-end';ignore.hidden=true;
  ignore.addEventListener('click',()=>game.toggleIgnoredEnd());
  overlay.append(ignore);
  const moveEnd=document.createElement('button');
  moveEnd.type='button';moveEnd.className='button move-end';moveEnd.hidden=true;
  moveEnd.innerHTML=icon('connections')+'<span>Move by end</span>';
  moveEnd.addEventListener('click',()=>{
    const end=frame.ports.find(port=>port.filter);
    if(end)game.chooseConnection(end.id,end.index);
  });
  overlay.append(moveEnd);
  const endpointNodes=new Map();
  const forwarded=new Set();
  let frame,session=null,cluster=null,gripKey='',dragHeight=0,obstacles=[];
  const position=(node,point)=>{
    node.style.left=point[0]+'px';node.style.top=point[1]+'px';
  };
  const previewGrip=()=>{
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const svg=grip.querySelector('svg');
    svg?.animate?.([{transform:'none'},{transform:'translate(4px,-4px)'},{transform:'none'}],{duration:370});
  };

  function options(piece){
    const type=parts[piece.kind].type;
    const change=(id,label,iconName,run,pressed)=>({id,label,icon:iconName,run,pressed});
    if(isSource(piece.kind)){
      return [
        change('less','Fewer','minus',()=>game.configure(piece.id,'count',piece.count-1)),
        change('more','More','plus',()=>game.configure(piece.id,'count',piece.count+1)),
        change('count',type==='drop'?'Drop options':String(piece.count)+' loaded','tune',()=>details(piece.id))
      ];
    }
    const field=type==='fall'?'mask':'exits';
    const sides=()=>parts[piece.kind].ports.map(({heading},index)=>{
      const direction=headingFor(piece,heading);
      const {angle}=screenHeading(direction,game.state().view);
      const toggle=change('side'+index,sideNames[direction],'heading',
        ()=>game.configure(piece.id,field,piece[field]^(1<<index)),!!(piece[field]&(1<<index)));
      return {...toggle,angle};
    });
    if(type==='fall')return sides();
    return [
      {id:'exits',label:'Exits',icon:'connections',children:sides},
      change('sequence',piece.ccw!==piece.mirrored?'Counterclockwise':'Clockwise',piece.ccw!==piece.mirrored?'turnLeft':'turnRight',
        ()=>game.configure(piece.id,'ccw',!piece.ccw),piece.ccw!==piece.mirrored)
    ];
  }

  function actions(){
    const {selected:piece}=game.state();
    const action=(id,label,iconName,run,effect)=>({id,label,icon:iconName,run,effect});
    if(!piece)return [];
    const turn=direction=>{rememberRotate(direction);game.rotatePart(direction);};
    const direction=rotateDirection();
    const rotate={
      ...action('rotate','Rotate',direction>0?'turnRight':'turnLeft',()=>turn(direction),'rotate'),
      title:'Rotate '+(direction>0?'clockwise':'counterclockwise'),expandLabel:'Rotation choices',
      children:()=>[
        {...action('clockwise','Clockwise','turnRight',()=>turn(1),'rotate'),pressed:direction===1,closeBranch:true},
        {...action('counterclockwise','Counterclockwise','turnLeft',()=>turn(-1),'rotate'),pressed:direction===-1,closeBranch:true}
      ]
    };
    const height={
      id:'height',label:'Height',icon:'move',effect:'height',
      title:'Height. Drag to move up or down, or tap for height and guides.',
      children:()=>[
        action('raise','Raise','up',()=>game.movePart(1),'height'),
        action('lower','Lower','down',()=>game.movePart(-1),'height'),
        ...(canReplicate(piece.kind)?[{...action('repeat','Replicate','copy',()=>repeat(piece.id)),title:'Replicate along'}]:[]),
        {...action('guides','Guides','frame',()=>guides(piece.id)),title:'Piece guides'}
      ],
      handle:{
        start:()=>{dragHeight=0;},
        move:(_x,_y,_dx,dy)=>{dragHeight=step(dy);game.previewHeight(dragHeight);},
        finish:commit=>game.finishHeight(commit?dragHeight:0)
      }
    };
    const list=[rotate,height,
      {...action('mirror','Mirror','mirror',game.mirrorPart),pressed:piece.mirrored},
      action('colour','Colour','paint',()=>paint(piece.kind,piece.id))];
    if(isSource(piece.kind)||['fall','redirect'].includes(parts[piece.kind].type)){
      list.push({id:'options',label:'Options',icon:'tune',children:()=>options(game.state().selected??piece)});
    }
    if(parts[piece.kind].settings)list.push(action('settings','Options','tune',()=>details(piece.id)));
    if(isPortal(piece))list.push({...action('portal','Link','portal',()=>portal(piece.id)),title:'Portal link'});
    list.push({...action('delete','Delete','trash',game.remove),danger:true,confirm:true});
    return list;
  }

  function spread(point,occupied,widthOfButton=46){
    const {width,height}=frame;
    const inset=widthOfButton/2+5;
    const centre=[clamp(point[0],inset,width-inset),clamp(point[1],26,height-26)];
    const candidates=[centre];
    for(const radius of [30,52,73]){
      for(let i=0;i<8;i++){
        const angle=Math.PI*i/4;
        const candidate=[centre[0]+Math.cos(angle)*radius,centre[1]+Math.sin(angle)*radius];
        if(candidate[0]>=inset&&candidate[1]>=25&&candidate[0]<=width-inset&&candidate[1]<=height-25)candidates.push(candidate);
      }
    }
    return candidates.find(([x,y])=>occupied.every(other=>near([x,y],other)>Math.max(49,inset+23))&&
      obstacles.every(box=>x+inset<box.left||x-inset>box.right||y+23<box.top||y-23>box.bottom))??centre;
  }

  function drawPorts(){
    const live=new Set(), positions=[];
    const active=frame.source;
    const ports=active
      ?frame.ports.filter(port=>port.id===active.id&&port.index===active.index)
      :frame.ports;
    const raw=[
      ...ports.map(port=>({...port,key:'port-'+port.id+':'+port.index,source:true})),
      ...frame.targets.map(target=>({...target,key:'target-'+target.key,targetKey:target.key}))
    ];
    if(frame.anchor&&!active)positions.push(frame.anchor);
    const groups=[];
    for(const item of raw){
      const group=!item.source&&groups.find(entries=>!entries[0].source&&entries.length<6&&near(entries[0].point,item.point)<33);
      if(group)group.push(item);else groups.push([item]);
    }
    for(const group of groups){
      const item=group[0],multiple=group.length>1;
      const key=multiple?'cluster-'+item.key:item.key;
      live.add(key);
      const point=spread(item.point,positions);positions.push(point);
      let node=endpointNodes.get(key);
      if(!node){
        const button=document.createElement('button');
        button.type='button';button.className='port-button';
        const line=document.createElement('span');
        line.className='port-leader';line.setAttribute('aria-hidden','true');
        button.addEventListener('click',()=>{
          const {item,group,point}=node;
          if(group.length>1){
            cluster=key;
            endpointWeb.open({id:key,anchor:point,bounds:{top:88,bottom:48},actions:()=>group.map(target=>({
              id:target.targetKey,label:'End '+(target.index+1),preview:active=>game.previewConnection(active?target.targetKey:null),title:'Snap to '+parts[target.kind].label+', end '+(target.index+1),icon:'connections',
              run:()=>{endpointWeb.close();cluster=null;if(game.applyConnection(target.targetKey))hideParts();}
            }))});
          }else if(item.source){
            endpointWeb.close();cluster=null;if(game.chooseBoardEnd(item.id,item.index))showParts();
          }else{
            endpointWeb.close();cluster=null;if(game.applyConnection(item.targetKey))hideParts();
          }
        });
        button.addEventListener('pointerenter',()=>{if(node.group.length===1&&!node.item.source)game.previewConnection(node.item.targetKey);});
        button.addEventListener('pointerleave',()=>game.previewConnection(null));
        button.addEventListener('focus',()=>{if(node.group.length===1&&!node.item.source)game.previewConnection(node.item.targetKey);});
        button.addEventListener('blur',()=>game.previewConnection(null));
        portLayer.append(line,button);node={button,line};endpointNodes.set(key,node);
      }
      Object.assign(node,{item,group,point});
      const {button,line}=node;
      const state=item.source?(active||item.filter?'chosen':item.state):'available';
      const label=multiple?group.length+' compatible connections':(item.source?'Connection on ':'Snap to ')+parts[item.kind].label+', end '+(item.index+1);
      button.setAttribute('aria-label',label);button.title=label;
      if(button.dataset.state!==state||button.dataset.count!==String(group.length)){
        button.dataset.state=state;button.dataset.count=group.length;
        button.innerHTML=multiple?String(group.length)+'<span class="web-dots" aria-hidden="true">•••</span>':icon(state==='joined'?'check':state==='blocked'?'close':state==='ignored'?'eyeOff':'connections');
      }
      position(button,point);position(line,item.point);
      line.style.width=near(item.point,point)+'px';
      line.style.transform='rotate('+Math.atan2(point[1]-item.point[1],point[0]-item.point[0])+'rad)';
      line.hidden=near(item.point,point)<6;
    }
    for(const [key,node] of endpointNodes)if(!live.has(key)){
      node.button.remove();node.line.remove();endpointNodes.delete(key);
    }
    if(cluster&&!live.has(cluster)){cluster=null;endpointWeb.close();}
    return positions;
  }

  function render(next){
    frame=next;obstacles=reserved();
    const positions=drawPorts();
    const end=frame.source;
    const filtered=frame.ports.find(port=>port.filter);
    const currentEnd=filtered??frame.ports.find(port=>port.id===end?.id&&port.index===end?.index);
    const canIgnore=['open','blocked','ignored'].includes(currentEnd?.state);
    ignore.hidden=!canIgnore;
    moveEnd.hidden=!filtered||!!frame.tool?.armed;
    if(canIgnore){
      const label=currentEnd.state==='ignored'?'Restore end':'Ignore end';
      if(ignore.dataset.label!==label){
        ignore.dataset.label=label;
        ignore.innerHTML=icon(currentEnd.state==='ignored'?'eye':'eyeOff')+'<span>'+label+'</span>';
      }
      const point=spread([currentEnd.point[0],currentEnd.point[1]-57],positions,116);
      position(ignore,point);positions.push(point);
    }
    if(!moveEnd.hidden)position(moveEnd,spread([filtered.point[0],filtered.point[1]+57],positions,126));
    if(!frame.onScreen||frame.source||frame.filterEnd||frame.tool?.armed){
      grip.hidden=true;web.close();return;
    }
    const {selected,anchor}=frame;
    const id='piece-'+selected.id;
    if(gripKey!==id){
      gripKey=id;grip.innerHTML=icon('grip')+'<span class="grip-ring" aria-hidden="true"></span>';
    }
    grip.hidden=false;
    grip.setAttribute('aria-label','Move '+parts[selected.kind].label+'. Drag to move or hold and slide for actions.');
    position(grip,anchor);
    overlay.classList.toggle('object-moving',frame.dragging);
    web.open({id,anchor,actions,bounds:{top:88,bottom:69,obstacles},avoid:positions.filter(point=>near(point,anchor)>1)});
  }

  function forward(event){
    forwarded.add(event.pointerId);game.pointerDown(event);
  }

  function begin(event,fromGrip=false){
    if(event.button>2)return;
    if(fromGrip&&game.state().tool?.armed)return;
    const surface=event.currentTarget;
    surface.setPointerCapture(event.pointerId);
    if(session){
      clearTimeout(session.timer);
      if(session.moving)game.finishPieceDrag(false);
      forward(session.down);session=null;forward(event);return;
    }
    const {playing,tool,multi,brush,selected,panModifier}=game.state();
    const id=fromGrip?selected?.id:game.pickAt(event.clientX,event.clientY);
    if(playing||tool?.armed||multi||brush||forwarded.size||event.button!==0||panModifier||event.shiftKey||event.altKey||!id){
      forward(event);return;
    }
    const track={down:event,id,moving:false,held:false,x:event.clientX,y:event.clientY,fromGrip};
    session=track;
    track.timer=setTimeout(()=>{
      if(session!==track)return;
      track.held=true;game.cancelConnection();game.selectPiece(id,track.x,track.y);
      if(fromGrip)previewGrip();
    },HOLD_DELAY);
    if(fromGrip)previewGrip();
  }

  function move(event){
    if(forwarded.has(event.pointerId)){game.pointerMove(event);return;}
    if(!session){if(event.currentTarget===canvas)game.pointerMove(event);return;}
    if(session.down.pointerId!==event.pointerId)return;
    if(session.held){web.trace(event.clientX,event.clientY);return;}
    if(!session.moving){
      if(Math.hypot(event.clientX-session.x,event.clientY-session.y)<8)return;
      clearTimeout(session.timer);
      session.moving=game.beginPieceDrag(session.id,session.x,session.y);
    }
    if(session.moving)game.movePieceDrag(event.clientX,event.clientY);
  }

  function end(event){
    if(forwarded.delete(event.pointerId)){game.endPointer(event);return;}
    if(session?.down.pointerId!==event.pointerId)return;
    const {id,timer,moving,held}=session;session=null;
    clearTimeout(timer);
    if(moving){game.finishPieceDrag(event.type==='pointerup');return;}
    if(event.type!=='pointerup')return;
    if(held){web.release(event.clientX,event.clientY);return;}
    game.selectPiece(id,event.clientX,event.clientY);
  }

  for(const surface of [canvas,grip]){
    surface.addEventListener('pointerdown',event=>begin(event,surface===grip));
    surface.addEventListener('pointermove',move);
    surface.addEventListener('pointerup',end);
    surface.addEventListener('pointercancel',end);
    surface.addEventListener('lostpointercapture',end);
  }
  grip.addEventListener('click',()=>{
    previewGrip();
  });
  canvas.addEventListener('wheel',event=>{event.preventDefault();game.wheel(event);},{passive:false});
  canvas.addEventListener('contextmenu',event=>event.preventDefault());
  scene.addEventListener('pointerleave',()=>{if(!forwarded.size)game.leaveTool();});
  return {render,deleteSelected:()=>web.invoke('delete'),refresh:()=>{if(frame)render(frame);}};
}
