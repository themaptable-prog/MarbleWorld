import {parts,headingFor,sideNames,screenHeading,isSource,canReplicate,isPortal} from './world.js';
import {createMarkingMenu,createMenuExpander,HOLD_DELAY} from './marking-menu.js';

const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const step=(dy)=>clamp(Math.round(-dy/26),-32,32);

export function createBuildControls(scene,canvas,game,{icon,mode,paint,details,portal,repeat,belowPiece,exportModel,showParts,hideParts,rotateDirection,rememberRotate,reserved=()=>[]}){
  const overlay=document.createElement('div');
  overlay.className='build-controls';
  scene.append(overlay);
  const portLayer=document.createElement('div');
  portLayer.className='port-layer';
  portLayer.setAttribute('role','group');
  portLayer.setAttribute('aria-label','Connection points');
  overlay.append(portLayer);
  const web=createMarkingMenu(overlay,{icon,mode});
  web.element.id='placed-part-menu';
  web.element.setAttribute('aria-label','Part actions');
  const endpointWeb=createMarkingMenu(overlay,{icon,mode});
  const grip=document.createElement('button');
  grip.className='piece-grip';grip.type='button';grip.hidden=true;
  const gripToggle=createMenuExpander(icon,()=>{
    if(!closePartMenu())openPartMenu(frame.selected.id);
  });
  gripToggle.classList.add('piece-grip-toggle');gripToggle.hidden=true;
  gripToggle.setAttribute('aria-controls',web.element.id);
  overlay.append(grip,gripToggle);
  const ignore=document.createElement('button');
  ignore.type='button';ignore.className='button ignore-end';ignore.hidden=true;
  ignore.addEventListener('click',()=>game.toggleIgnoredEnd());
  overlay.append(ignore);
  const endpointNodes=new Map();
  const forwarded=new Set();
  let frame,session=null,cluster=null,gripKey='',dragHeight=0,obstacles=[];
  let partMenu=null,selectedId=null,autoPartMenu=false;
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
      title:'Height. Drag to move up or down, or tap for height and view options.',
      children:()=>[
        action('raise','Raise','up',()=>game.movePart(1),'height'),
        action('lower','Lower','down',()=>game.movePart(-1),'height'),
        ...(canReplicate(piece.kind)?[{...action('repeat','Replicate','copy',()=>repeat(piece.id)),title:'Replicate along'}]:[]),
        {...action('below','Below','frame',()=>belowPiece(piece.id)),title:'View below this piece'}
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
    if(isPortal(piece))list.push({...action('portal','Link','portal',()=>{
      closePartMenu();game.startPortalLink(piece.id);
    }),title:'Choose a portal on the board',expandLabel:'Choose a portal from the list',expand:()=>portal(piece.id)});
    list.push({...action('model','OBJ','isometric',()=>exportModel(piece)),title:'Export rendered part as an OBJ model'});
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
      ...(!frame.portalLinking?ports.map(port=>({...port,key:'port-'+port.id+':'+port.index,source:true})):[]),
      ...frame.targets.map(target=>({...target,key:'target-'+target.key,targetKey:target.key})),
      ...(frame.links??[])
    ];
    if(frame.anchor&&!active)positions.push(frame.anchor);
    const groups=[];
    for(const item of raw){
      const group=!item.source&&groups.find(entries=>!entries[0].source&&entries[0].link===item.link&&entries.length<6&&!!entries[0].reason===!!item.reason&&near(entries[0].point,item.point)<33);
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
        const activate=target=>{
          endpointWeb.close();cluster=null;
          if(target.link)game.applyPortalLink(target.id);
          else if(target.reason)game.explainTarget(target.targetKey);
          else if(game.applyConnection(target.targetKey))hideParts();
        };
        button.addEventListener('click',()=>{
          const {item,group,point}=node;
          if(group.length>1){
            cluster=key;
            endpointWeb.open({id:key,anchor:point,bounds:{top:88,bottom:48},actions:()=>group.map(target=>({
              id:target.targetKey??target.key,label:target.link?'#'+target.id:'End '+(target.index+1),
              preview:target.reason||target.link?undefined:active=>game.previewConnection(active?target.targetKey:null),
              title:target.link?target.label:target.reason?target.label+' · '+target.reason:'Snap to '+parts[target.kind].label+', end '+(target.index+1),
              icon:target.link?'portal':target.reason?'help':'connections',run:()=>activate(target)
            }))});
          }else if(item.link&&item.source){
            closePartMenu();game.startPortalLink(item.id);
          }else if(item.source){
            endpointWeb.close();cluster=null;
            if(game.chooseBoardEnd(item.id,item.index)&&!game.state().snapSource)showParts();
          }else activate(item);
        });
        const preview=active=>{
          const {item,group}=node;
          if(group.length===1&&!item.source&&!item.reason&&!item.link)game.previewConnection(active?item.targetKey:null);
        };
        for(const event of ['pointerenter','focus'])button.addEventListener(event,()=>preview(true));
        for(const event of ['pointerleave','blur'])button.addEventListener(event,()=>preview(false));
        portLayer.append(line,button);node={button,line};endpointNodes.set(key,node);
        if(item.link&&item.source){
          node.expander=createMenuExpander(icon,()=>portal(node.item.id));
          node.expander.title='Choose a portal from the list';
          node.expander.setAttribute('aria-label',node.expander.title);
          node.expander.setAttribute('aria-haspopup','dialog');
          portLayer.append(node.expander);
        }
      }
      Object.assign(node,{item,group,point});
      const {button,line}=node;
      const state=item.link?item.state:item.source?(active||item.filter?'chosen':item.state):item.reason?'unavailable':'available';
      const base=item.link?item.label:item.kind==='elevator'&&item.source?item.label:
        (item.source?'Connection on ':item.reason?'Check ':'Snap to ')+parts[item.kind].label+', end '+(item.index+1);
      const label=item.link?(multiple?group.length+' portal link targets':item.label):
        multiple?group.length+(item.reason?' unavailable connections':' compatible connections'):base+(item.reason?' · '+item.reason:'');
      button.setAttribute('aria-label',label);button.title=label;
      if(button.dataset.state!==state||button.dataset.count!==String(group.length)){
        button.dataset.state=state;button.dataset.count=group.length;
        button.innerHTML=multiple?String(group.length)+'<span class="web-dots" aria-hidden="true">•••</span>':icon(item.link?'portal':state==='joined'?'check':state==='blocked'?'close':state==='ignored'?'eyeOff':state==='unavailable'||state==='closed'?'help':'connections');
      }
      if(node.expander){
        const side=point[0]+43<frame.width?1:-1;
        const menuPoint=[point[0]+side*28,point[1]+13];
        position(node.expander,menuPoint);positions.push(menuPoint);
      }
      position(button,point);position(line,item.point);
      line.style.width=near(item.point,point)+'px';
      line.style.transform='rotate('+Math.atan2(point[1]-item.point[1],point[0]-item.point[0])+'rad)';
      line.hidden=near(item.point,point)<6;
    }
    for(const [key,node] of endpointNodes)if(!live.has(key)){
      node.button.remove();node.line.remove();node.expander?.remove();endpointNodes.delete(key);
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
    if(canIgnore){
      const label=currentEnd.state==='ignored'?'Restore end':'Ignore end';
      if(ignore.dataset.label!==label){
        ignore.dataset.label=label;
        ignore.innerHTML=icon(currentEnd.state==='ignored'?'eye':'eyeOff')+'<span>'+label+'</span>';
      }
      const point=spread([currentEnd.point[0],currentEnd.point[1]-57],positions,116);
      position(ignore,point);positions.push(point);
    }
    const {selected,anchor}=frame;
    const active=selected?.id??null;
    const automatic=!!frame.autoPartMenu;
    if(active!==selectedId||automatic!==autoPartMenu){
      if(active===null||partMenu?.id!==active||automatic!==autoPartMenu){
        partMenu=automatic&&active!==null?{id:active,point:null}:null;
      }
      selectedId=active;autoPartMenu=automatic;
    }
    const available=selected&&!frame.source&&!frame.filterEnd&&!frame.tool?.armed;
    const hasGrip=Boolean(available&&frame.onScreen);
    const menuPoint=available&&!frame.portalLinking&&partMenu?.id===active?(partMenu.point??(hasGrip?anchor:null)):null;
    grip.hidden=gripToggle.hidden=!hasGrip;
    overlay.classList.toggle('object-moving',!!frame.dragging);
    if(hasGrip){
      const label='Move '+parts[selected.kind].label+'. Drag to move or hold for actions.';
      if(gripKey!==label){
        gripKey=label;grip.innerHTML=icon('grip')+'<span class="grip-ring" aria-hidden="true"></span>';
        grip.setAttribute('aria-label',label);
      }
      position(grip,anchor);
      const side=anchor[0]+50<overlay.clientWidth?1:-1;
      const togglePoint=[anchor[0]+side*31,anchor[1]+14];
      position(gripToggle,togglePoint);
      positions.push(anchor,togglePoint);
      const toggleLabel=menuPoint?'Hide part menu':'Show part menu';
      gripToggle.title=toggleLabel;gripToggle.setAttribute('aria-label',toggleLabel);
      gripToggle.setAttribute('aria-expanded',Boolean(menuPoint));
    }
    if(!menuPoint){web.close();return;}
    web.open({id:'piece-'+active,anchor:menuPoint,actions,bounds:{top:88,bottom:69,obstacles},avoid:positions.filter(point=>near(point,menuPoint)>1)});
  }

  function openPartMenu(id,point=null){
    partMenu={id,point};
    if(frame?.selected?.id===id&&!frame.source&&!frame.filterEnd&&!frame.portalLinking)render(frame);
  }

  function closePartMenu(){
    if(!web.current)return false;
    partMenu=null;render(frame);
    return true;
  }

  function contextMenu(x,y){
    const {selected,playing,presentation,multi,brush,tool}=game.state();
    if(!selected||playing||presentation||multi||brush||tool?.armed)return false;
    game.cancelConnection();
    openPartMenu(selected.id,web.toLocal(x,y));
    return true;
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
    const {playing,tool,selection,presentation,multi,brush,selected}=game.state();
    if(presentation||selection==='off'){forward(event);return;}
    const id=fromGrip?selected?.id:game.pickAt(event.clientX,event.clientY);
    if(playing||tool?.armed||multi||brush||forwarded.size||event.button!==0||event.shiftKey||event.altKey||!id){
      forward(event);return;
    }
    const track={down:event,id,moving:false,held:false,x:event.clientX,y:event.clientY,fromGrip};
    session=track;
    track.timer=setTimeout(()=>{
      if(session!==track)return;
      track.held=true;game.cancelConnection();
      if(game.selectPiece(id,track.x,track.y))openPartMenu(id);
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
    if(forwarded.delete(event.pointerId)){game.endPointer(event,contextMenu);return;}
    if(session?.down.pointerId!==event.pointerId)return;
    const {id,timer,moving,held,x,y}=session;session=null;
    clearTimeout(timer);
    if(moving){game.finishPieceDrag(event.type==='pointerup');return;}
    if(event.type!=='pointerup')return;
    if(held){
      if(Math.hypot(event.clientX-x,event.clientY-y)>=8)web.release(event.clientX,event.clientY);
      return;
    }
    const alreadyActive=game.state().selected?.id===id;
    if(alreadyActive)game.cancelConnection();
    if(game.selectPiece(id,event.clientX,event.clientY)&&alreadyActive)openPartMenu(id);
  }

  for(const surface of [canvas,grip]){
    surface.addEventListener('pointerdown',event=>begin(event,surface===grip));
    surface.addEventListener('pointermove',move);
    surface.addEventListener('pointerup',end);
    surface.addEventListener('pointercancel',end);
    surface.addEventListener('lostpointercapture',end);
  }
  grip.addEventListener('click',event=>{if(event.detail===0&&frame?.selected)openPartMenu(frame.selected.id);});
  canvas.addEventListener('wheel',event=>{event.preventDefault();game.wheel(event);},{passive:false});
  scene.addEventListener('contextmenu',event=>{
    if(event.target===canvas||overlay.contains(event.target))event.preventDefault();
    if(overlay.contains(event.target)&&!grip.contains(event.target))contextMenu(event.clientX,event.clientY);
  });
  scene.addEventListener('pointerleave',()=>{if(!forwarded.size)game.leaveTool();});
  function deleteSelected(){
    const {selected,playing,multi,brush,tool}=game.state();
    if(!selected||playing||multi||brush||tool?.armed)return;
    if(web.current!=='piece-'+selected.id){
      game.cancelConnection();
      const point=frame?.onScreen?null:[overlay.clientWidth/2,overlay.clientHeight/2];
      openPartMenu(selected.id,point);
    }
    web.invoke('delete');
  }
  return {render,closePartMenu,deleteSelected,refresh:()=>{if(frame)render(frame);}};
}
