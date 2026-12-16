export const colors = [
  '#fa7060','#f99748','#ffca55','#f5e46e','#a7d85e','#56bb76','#42c4a3','#38b8bf','#54c7ed','#5993ef',
  '#626ee7','#9580ec','#b68ce5','#e58ad1','#f482a9','#fff5dc','#d7dfea','#8295a9','#4a5071','#28304e'
];
export const MARBLE_RADIUS = .315;
export const MAX_PARTS=20000;
const marbleSpacing = MARBLE_RADIUS * 2;
const contactCell=(x,y,z)=>[x,y,z].map(value=>Math.floor(value/marbleSpacing));
export const effects = ['plain','galaxy','trail','confetti','puff'];
const sideNames = ['West','North','East','South'];
export { sideNames };
export const edges = [[-.5,0,0],[0,-.5,0],[.5,0,0],[0,.5,0]];
const line = (a,b,n=12) => Array.from({length:n+1},(_,i)=>a.map((v,j)=>v+(b[j]-v)*i/n));
const arc = (cx,cy,r,from,to,n=20) => Array.from({length:n+1},(_,i)=>{
  const a=from+(to-from)*i/n;
  return [cx+Math.cos(a)*r,cy+Math.sin(a)*r,0];
});
const west = edges[0];
const east = edges[2];
const end = (length) => [length-.5,0,0];
const flatten = (...lists) => lists.flatMap((list,i)=>i?list.slice(1):list);
const smooth = t=>t*t*(3-2*t);
const descent = (points,amount=1) => points.map(([x,y],i)=>[x,y,-amount*smooth(i/(points.length-1))]);
const flat = (n) => line(west,end(n),n*12);
const bend = n => arc(-.5,n-.5,n-.5,-Math.PI/2,0,24);
const uturn = (n,hand=1) => flatten(
  line(west,[n-1,0,0]),arc(n-1,.5,.5,-Math.PI/2,Math.PI/2),line([n-1,1,0],[-.5,1,0])
).map(([x,y,z])=>[x,y*hand,z]);
const bezier = (a,b,c,d,n=14)=>Array.from({length:n+1},(_,i)=>{
  const t=i/n,m=1-t;
  return [0,1].map(axis=>m**3*a[axis]+3*m*m*t*b[axis]+3*m*t*t*c[axis]+t**3*d[axis]).concat(0);
});
const dropback = descent(flatten(
  bezier(west,[-.05,0],[.86,0],[1.12,0]),
  bezier([1.12,0],[1.36,0],[1.33,.22],[1.06,.22]),
  bezier([1.06,.22],[.65,.22],[.21,.27],[.19,.66]),
  bezier([.19,.66],[.32,1.24],[-.31,1.24],[-.22,.64]),
  bezier([-.22,.64],[-.21,.47],[.05,.40],[0,.16]),
  bezier([0,.16],[-.02,.05],[-.13,0],west)
));
const cell = [[0,0,0]];
const row = n=>Array.from({length:n},(_,i)=>[i,0,0]);
const square = n=>row(n).flatMap(([x])=>row(n).map(([y])=>[x,y,0]));
const bothLevels = cells=>[...cells,...cells.map(([x,y])=>[x,y,-1])];
const turnCells = (n,hand=1)=>row(n).flatMap(([x])=>[[x,0,0],[x,hand,0]]);
const p = (v,heading)=>({v,heading});
const track = (label,detail,color,points,from,to,cells)=>({label,detail,color,group:'tracks',points,cells,ports:[p(points[0],from),p(points.at(-1),to)]});
const brick = (label,detail,color,type,ports,points)=>({label,detail,color,group:'bricks',brick:true,type,cells:cell,ports,points});
const starterPoints = line([-.22,0,.18],east);
const catchPoints = line(west,[.12,0,-.085]);
export const parts = {
  brickStraight:brick('Straight brick','Through groove',colors[3],'route',[p(west,0),p(east,2)],flat(1)),
  brickCurve:brick('Curve brick','Quarter turn',colors[2],'route',[p(west,0),p(edges[3],3)],bend(1)),
  fall:brick('Fall-through','Four shutters',colors[10],'fall',edges.map(p)),
  redirect:brick('Fall redirect','Cycles exits',colors[11],'redirect',edges.map(p)),
  dead:brick('Dead end','Uphill stop',colors[0],'dead',[p(west,0)],line(west,[.43,0,.28])),
  straight1:track('Straight ×1','1 cell',colors[7],flat(1),0,2,row(1)),
  straight2:track('Straight ×2','2 cells',colors[7],flat(2),0,2,row(2)),
  straight3:track('Straight ×3','3 cells',colors[7],flat(3),0,2,row(3)),
  curve1:track('Curve ×1','1 × 1 turn',colors[4],bend(1),0,3,cell),
  curve2:track('Curve ×2','2 × 2 turn',colors[4],bend(2),0,3,square(2)),
  ramp1:track('Drop ramp ×1','Drops 1 level',colors[8],descent(flat(1)),0,2,bothLevels(row(1))),
  ramp2:track('Drop ramp ×2','Drops 1 level',colors[8],descent(flat(2)),0,2,bothLevels(row(2))),
  u2:track('U-turn ×2','Same-level return',colors[4],uturn(2),0,0,turnCells(2)),
  u3:track('U-turn ×3','Same-level return',colors[4],uturn(3),0,0,turnCells(3)),
  down:track('Special down','Stacked endpoints',colors[11],dropback,0,0,bothLevels([[0,0,0],[1,0,0],[0,1,0]])),
  rampUL:track('Ramp U-turn L','Drops 1 level',colors[9],descent(uturn(2,-1)),0,0,bothLevels(turnCells(2,-1))),
  rampUR:track('Ramp U-turn R','Drops 1 level',colors[9],descent(uturn(2)),0,0,bothLevels(turnCells(2))),
  rampU3:track('Ramp U-turn ×3','Long downhill return',colors[9],descent(uturn(3)),0,0,bothLevels(turnCells(3))),
  starter:{...brick('Marble starter','Gravity feed',colors[1],'starter',[p(east,2)],starterPoints),group:'special'},
  dropPoint:{...brick('Marble drop point','Drops into open air',colors[0],'drop',[],[]),group:'special'},
  catch:{...brick('Catch bowl','Collects marbles',colors[12],'catch',[p(west,0)],catchPoints),group:'special'}
};
parts.down.group='special';
parts.rampUL.group='special';
parts.rampUR.group='special';
parts.rampU3.group='special';
export const stockSets = [
  {name:'Glassworks',marbles:[{color:colors[0],effect:'plain'},{color:colors[8],effect:'trail'},{color:colors[10],effect:'galaxy'},{color:colors[2],effect:'plain'},{color:colors[4],effect:'plain'}]},
  {name:'Night Sky',marbles:[{color:colors[12],effect:'galaxy'},{color:colors[8],effect:'trail'},{color:colors[14],effect:'galaxy'}]},
  {name:'Party Pack',marbles:[{color:colors[2],effect:'confetti'},{color:colors[5],effect:'puff'},{color:colors[13],effect:'trail'}]}
];
export const clone = v=>JSON.parse(JSON.stringify(v));
export const clamp = (v,min,max)=>Math.min(max,Math.max(min,v));
export const rotation = r=>((r%4)+4)%4;
export function rotate(x,y,r) {
  switch(rotation(r)){case 1:return [-y,x];case 2:return [-x,-y];case 3:return [y,-x];default:return [x,y];}
}
export function screenHeading(heading,view){
  const [a,b]=edges[heading];
  const [x,y]=rotate(a,b,view.rotation);
  const vector=view.top?[x,y]:[(x-y)*.866,(x+y)*.465];
  return {vector,angle:Math.atan2(vector[1],vector[0])};
}
export const headingFor=(piece,heading)=>rotation((piece.mirrored?-heading:heading)+piece.r);
export const isSource=kind=>['starter','drop'].includes(parts[kind].type);
export const canReplicate=kind=>['brickStraight','straight1','straight2','straight3','ramp1','ramp2'].includes(kind);
export const worldPoint = (piece,point)=>{
  const [x,y]=rotate(point[0],piece.mirrored?-point[1]:point[1],piece.r);
  return [piece.x+x,piece.y+y,piece.z+1+point[2]];
};
export const key = (x,y,z)=>[x,y,z].map(v=>Math.round(v*1000)/1000).join(',');
export const cellsFor = piece=>parts[piece.kind].cells.map(([x,y,z])=>{
  const [u,v]=rotate(x,piece.mirrored?-y:y,piece.r);return [u+piece.x,v+piece.y,z+piece.z];
});
export const active = (piece,index)=>parts[piece.kind].type!=='fall'||!!(piece.mask&(1<<index));
export const portFor = (piece,index)=>{
  const port=parts[piece.kind].ports[index];
  return {piece,index,at:worldPoint(piece,port.v),heading:headingFor(piece,port.heading),active:active(piece,index)};
};
export const portsFor = piece=>parts[piece.kind].ports.map((_,i)=>portFor(piece,i));
export const makePiece=(id,kind,x,y,z,r=0)=>({id,kind,x,y,z,r,mask:15,ignoredPorts:0,exits:15,ccw:false,count:16,mirrored:false,dropDirection:-1});
export const pieceColor=(world,piece)=>piece.color || world.palette[piece.kind] || parts[piece.kind].color;
export function indexes(pieces) {
  const cells=new Map(), ports=new Map(), columns=new Map(), byId=new Map();
  for(const piece of pieces){
    byId.set(piece.id,piece);
    for(const position of cellsFor(piece)) cells.set(key(...position),piece);
    for(const port of portsFor(piece)){
      const k=key(...port.at);
      if(!ports.has(k)) ports.set(k,[]);
      ports.get(k).push(port);
    }
    if (parts[piece.kind].brick) {
      const k=key(piece.x,piece.y,0);
      if(!columns.has(k)) columns.set(k,[]);
      columns.get(k).push(piece);
    }
  }
  for(const column of columns.values()) column.sort((a,b)=>b.z-a.z);
  const index={cells,ports,columns,byId,supports:new Set()};
  for(const piece of pieces){
    if(!parts[piece.kind].brick)continue;
    const above=cells.get(key(piece.x,piece.y,piece.z+1));
    if(above&&parts[above.kind].brick&&above.kind!=='fall'&&!portsFor(piece).some(port=>connects(port,index))){
      index.supports.add(piece.id);
    }
  }
  return index;
}
export function connects(port, index) {
  if(!port.active)return undefined;
  return index.ports.get(key(...port.at))?.find(other=>other.piece.id!==port.piece.id&&other.active&&rotation(other.heading+2)===port.heading);
}
export function portState(port,index) {
  if(!port.active)return 'closed';
  if(connects(port,index))return 'joined';
  const [dx,dy]=edges[port.heading];
  const [x,y,z]=port.at;
  const adjacent=index.cells.get(key(x+dx,y+dy,z-1));
  return adjacent&&adjacent.id!==port.piece.id?'blocked':'open';
}
export function portDisplayState(port,index){
  const state=portState(port,index);
  return (state==='open'||state==='blocked')&&(port.piece.ignoredPorts&(1<<port.index))?'ignored':state;
}
export function blocked(piece,index,exclude=new Set()){
  return cellsFor(piece).some(cell=>index.cells.has(key(...cell))&&!exclude.has(index.cells.get(key(...cell)).id));
}
export function snapChoices(kind,target,variant={},endIndex=null) {
  const choices=[];
  for(let r=0;r<4;r++){
    for(let i=0;i<parts[kind].ports.length;i++){
      if(endIndex!==null&&i!==endIndex)continue;
      const port=parts[kind].ports[i];
      const piece={...makePiece('preview',kind,0,0,0,r),...variant,r};
      if(!active(piece,i)||rotation(headingFor(piece,port.heading)+2)!==target.heading)continue;
      const [x,y,z]=worldPoint(piece,port.v);
      [piece.x,piece.y,piece.z]=target.at.map((value,axis)=>Math.round(value-[x,y,z][axis]));
      if(key(...portFor(piece,i).at)===key(...target.at))choices.push({piece,i});
    }
  }
  return choices;
}

export function replicateAlong(piece,endIndex,count){
  const from=portFor(piece,1-endIndex).at,to=portFor(piece,endIndex).at;
  return Array.from({length:count},(_,i)=>({
    ...piece,id:'repeat-'+i,
    x:Math.round(piece.x+(to[0]-from[0])*(i+1)),
    y:Math.round(piece.y+(to[1]-from[1])*(i+1)),
    z:Math.round(piece.z+(to[2]-from[2])*(i+1)),
    liftParent:undefined
  }));
}
export function starterWorld(blank=false){
  const world={pieces:[],palette:{},sets:clone(stockSets),set:0,theme:'clouds',next:1};
  if(blank)return world;
  const add=(kind,x,y,z,r,paint)=>{
    const piece=makePiece(world.next++,kind,x,y,z,r);
    if(paint)piece.color=paint;
    world.pieces.push(piece);
  };
  add('starter',-4,-2,2,0);
  add('straight2',-3,-2,2,0);
  add('brickCurve',-1,-2,2,0);
  add('ramp2',-1,-1,2,1);
  add('brickStraight',-1,1,1,1,colors[6]);
  add('brickCurve',-1,2,1,2,colors[0]);
  add('straight1',0,2,1,0,colors[0]);
  add('ramp1',1,2,1,0);
  add('catch',2,2,0,0);
  add('brickStraight',-4,-2,1,0,colors[0]);
  add('brickStraight',-4,-2,0,0,colors[1]);
  add('brickStraight',-1,-2,1,0,colors[11]);
  add('brickStraight',-1,-2,0,1,colors[7]);
  add('brickStraight',-1,1,0,1,colors[8]);
  add('brickStraight',-1,2,0,2,colors[1]);
  return world;
}
function isPaint(value){return typeof value==='string'&&/^#[\da-f]{6}$/i.test(value);}
export function parseWorld(value) {
  const input=value?.world??value;
  if(!input||!Array.isArray(input.pieces)||input.pieces.length>MAX_PARTS)throw Error('Choose a valid Marble World file (up to 20,000 pieces).');
  const result=starterWorld(true), occupied=new Set(),ids=new Set();
  for(const data of input.pieces){
    if(!data||!Object.hasOwn(parts,data.kind)||![data.x,data.y,data.z].every(n=>Number.isInteger(n)&&Math.abs(n)<=10000)) throw Error('A piece in this file has an invalid position or type.');
    const id=Number.isSafeInteger(data.id)&&data.id>0&&data.id<1e9&&!ids.has(data.id)?data.id:result.next;
    ids.add(id);
    result.next=Math.max(result.next,id+1);
    const piece=makePiece(id,data.kind,data.x,data.y,data.z,rotation(Number.isInteger(data.r)?data.r:0));
    if(isPaint(data.color))piece.color=data.color;
    if(Number.isInteger(data.mask))piece.mask=data.mask&15;
    if(Number.isInteger(data.ignoredPorts))piece.ignoredPorts=data.ignoredPorts&((1<<parts[piece.kind].ports.length)-1);
    if(Number.isInteger(data.exits))piece.exits=data.exits&15;
    if(data.ccw===true)piece.ccw=true;
    if(data.mirrored===true)piece.mirrored=true;
    if(Number.isInteger(data.dropDirection)&&data.dropDirection>=-1&&data.dropDirection<4)piece.dropDirection=data.dropDirection;
    if(Number.isInteger(data.count))piece.count=clamp(data.count,1,120);
    if(Number.isSafeInteger(data.liftParent)&&data.liftParent>0)piece.liftParent=data.liftParent;
    for(const position of cellsFor(piece)){
      const k=key(...position);
      if(occupied.has(k))throw Error('Two pieces in the file occupy the same grid space.');
      occupied.add(k);
    }
    result.pieces.push(piece);
  }
  for(const [kind,color] of Object.entries(input.palette??{}))if(Object.hasOwn(parts,kind)&&isPaint(color))result.palette[kind]=color;
  if(Array.isArray(input.sets)){
    const sets=input.sets.slice(0,64).filter(set=>set&&typeof set.name==='string'&&Array.isArray(set.marbles)).map(set=>({
      name:set.name.trim().slice(0,35)||'Marble set',
      marbles:set.marbles.slice(0,32).filter(m=>m&&isPaint(m.color)).map(m=>({color:m.color,effect:effects.includes(m.effect)?m.effect:'plain'}))
    })).filter(set=>set.marbles.length);
    if(sets.length)result.sets=sets;
  }
  result.set=Number.isInteger(input.set)?clamp(input.set,0,result.sets.length-1):0;
  if(['clouds','construction','laser'].includes(input.theme))result.theme=input.theme;
  return result;
}
export const length3=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
export const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const center = [0,0,-.055];
export const routeFor = (piece,entry,exit)=>{
  const part=parts[piece.kind];
  const a=part.ports[entry]?.v;
  const b=part.ports[exit]?.v;
  let path;
  switch(part.type){
    case 'starter':path=starterPoints;break;
    case 'catch':path=a?catchPoints:line(center,[.12,0,-.085]);break;
    case 'fall':path=a?line(a,[0,0,-.14]):line([0,0,.12],[0,0,-.17]);break;
    case 'redirect':path=flatten(line(a??[0,0,.10],center),line(center,b??[0,0,-.04]));break;
    case 'dead':path=a?part.points:line([0,0,.10],west);break;
    default:path=entry===1?[...part.points].reverse():part.points;
  }
  return path.map(v=>worldPoint(piece,v));
};
function measure(points){
  const distance=[0];
  for(let i=1;i<points.length;i++)distance.push(distance[i-1]+length3(points[i-1],points[i]));
  return {points,distance,length:distance.at(-1)};
}
function sample(route,at){
  const {distance,points}=route;
  const bounded=clamp(at,0,route.length);
  let i=1;
  while(i<distance.length-1&&distance[i]<bounded)i++;
  return lerp(points[i-1],points[i],(bounded-distance[i-1])/(distance[i]-distance[i-1]||1));
}
function landingRoutes(piece){
  const type=parts[piece.kind].type;
  if(['fall','redirect','dead','catch'].includes(type))return [worldPoint(piece,[0,0,0])];
  return (parts[piece.kind].points??[]).map(point=>worldPoint(piece,point));
}
export class Run {
  constructor(world,index){
    this.world=world;this.index=index;this.balls=[];this.redirects=new Map();this.caught=0;this.lost=0;this.released=0;
    this.starters=world.pieces.filter(p=>isSource(p.kind)).map(piece=>({piece,remaining:piece.count,wait:.1}));
    this.remaining=this.starters.reduce((sum,s)=>sum+s.remaining,0);
    this.landings=new Map();
    this.bottom=Math.min(0,...world.pieces.map(p=>p.z))-6;
    for(const piece of world.pieces){
      if(isSource(piece.kind))continue;
      for(const position of landingRoutes(piece)){
        const k=key(Math.round(position[0]),Math.round(position[1]),0);
        if(!this.landings.has(k))this.landings.set(k,[]);
        this.landings.get(k).push({piece,position});
      }
    }
    this.marbleSet=world.sets[world.set]?.marbles??stockSets[0].marbles;
  }
  enter(ball,piece,entry,speed){
    const part=parts[piece.kind];
    let exit=entry===1?0:1;
    if(part.brick&&part.type!=='route')exit=undefined;
    if(part.type==='starter')exit=0;
    if(part.type==='dead')exit=entry===undefined?0:undefined;
    if(part.type==='redirect'){
      const direction=piece.ccw?-1:1;
      const first=this.redirects.get(piece.id)??(piece.ccw?3:0);
      const candidates=Array.from({length:4},(_,i)=>rotation(first+i*direction)).filter(i=>piece.exits&(1<<i));
      exit=candidates.find(i=>i!==entry)??candidates[0];
      if(exit!==undefined)this.redirects.set(piece.id,rotation(exit+direction));
    }
    ball.piece=piece;ball.entry=entry;ball.exit=exit;ball.mode='route';ball.at=0;ball.velocity=speed;
    ball.next=exit===undefined?undefined:connects(portFor(piece,exit),this.index);
    ball.route=measure(routeFor(piece,entry,exit));
    ball.pos=ball.route.points[0];
  }
  fall(ball,horizontal,port){
    const [dx,dy]=port?edges[port.heading]:[0,0];
    ball.mode='fall';ball.vx=dx*2*horizontal;ball.vy=dy*2*horizontal;ball.vz=0;ball.from=ball.piece.id;
    ball.pos=[...ball.pos];ball.pos[0]+=dx*.035;ball.pos[1]+=dy*.035;
  }
  finishRoute(ball,backward=false){
    if(backward){
      const port=ball.entry===undefined?null:portFor(ball.piece,ball.entry);
      const next=port&&connects(port,this.index);
      if(next)this.enter(ball,next.piece,next.index,-ball.velocity*.92);
      else if(port&&portState(port,this.index)==='open')this.fall(ball,-ball.velocity,port);
      else {ball.mode='stopped';ball.velocity=0;}
      return;
    }
    const {piece}=ball;
    const type=parts[piece.kind].type;
    if(type==='catch'){ball.mode='caught';ball.time=.65;this.caught++;return;}
    if(type==='fall'){this.fall(ball,0);return;}
    if(type==='redirect'&&ball.exit===undefined){ball.mode='stopped';return;}
    if(type==='dead'&&ball.exit===undefined){
      this.fall(ball,ball.velocity,{heading:headingFor(piece,2)});
      return;
    }
    const port=portFor(piece,ball.exit);
    const next=ball.next;
    if(next)this.enter(ball,next.piece,next.index,ball.velocity*.98);
    else if(portState(port,this.index)==='blocked'){ball.mode='stopped';ball.velocity=0;}
    else this.fall(ball,ball.velocity,port);
  }
  release(source,contacts){
    const {piece}=source,dropping=parts[piece.kind].type==='drop';
    const origin=worldPoint(piece,dropping?[0,0,-.10]:starterPoints[0]);
    const obstruction=nearbyBalls(contacts,origin).find(ball=>length3(ball.pos,origin)<marbleSpacing+.025);
    if(obstruction){
      if(obstruction.mode==='stopped'&&obstruction.piece.id===piece.id){
        this.remaining-=source.remaining;source.remaining=0;
      }
      return;
    }
    const {color}=this.marbleSet[this.released%this.marbleSet.length];
    const ball={color,order:this.released++};
    if(dropping){
      const [dx,dy]=piece.dropDirection<0?[0,0]:edges[headingFor(piece,piece.dropDirection)];
      Object.assign(ball,{mode:'fall',piece,from:piece.id,pos:origin,vx:dx*2.2,vy:dy*2.2,vz:-.5});
    }else this.enter(ball,piece,undefined,.88);
    this.balls.push(ball);indexBall(contacts,ball);
    source.remaining--;this.remaining--;source.wait=.40;
  }
  update(delta){
    if(delta<=0)return;
    if(this.remaining){
      const contacts=new Map();
      for(const ball of this.balls)if(ball.mode!=='caught')indexBall(contacts,ball);
      for(const source of this.starters){
        if(!source.remaining)continue;
        source.wait-=delta;
        if(source.wait<=0)this.release(source,contacts);
      }
    }
    for(const ball of this.balls){
      if(ball.mode==='caught'){ball.time-=delta;continue;}
      if(ball.mode==='route'){
        const tangent=routeTangent(ball);
        const type=parts[ball.piece.kind].type;
        const guided=['catch','redirect','fall'].includes(type);
        const drag=.10*Math.sign(ball.velocity)+ball.velocity*(type==='route'?.085:.065);
        const speed=ball.velocity+(-tangent[2]*9.8-drag)*delta;
        ball.velocity=clamp(speed,-6.5,6.5);
        if(type==='dead'&&ball.entry!==undefined&&speed<.025&&speed>-.035){
          ball.mode='stopped';ball.velocity=0;continue;
        }
        if(guided&&ball.velocity>=0)ball.velocity=Math.max(.46,ball.velocity);
        if(!guided&&Math.abs(ball.velocity)<.015&&Math.abs(tangent[2])<.015){
          ball.mode='stopped';ball.velocity=0;continue;
        }
        ball.at=clamp(ball.at+ball.velocity*delta,0,ball.route.length);
        ball.pos=sample(ball.route,ball.at);
        if(ball.velocity>0&&ball.at>=ball.route.length-.0001)this.finishRoute(ball);
        if(ball.velocity<0&&ball.at<=.0001)this.finishRoute(ball,true);
      }else if(ball.mode==='fall'){
        const prevZ=ball.pos[2];
        ball.vz=Math.max(-24,ball.vz-9.8*delta);
        ball.pos=[ball.pos[0]+ball.vx*delta,ball.pos[1]+ball.vy*delta,ball.pos[2]+ball.vz*delta];
        const [x,y,z]=ball.pos;
        const candidates=this.landings.get(key(Math.round(x),Math.round(y),0))??[];
        let landed, nearest=.27;
        for(const location of candidates){
          const [tx,ty,tz]=location.position;
          if(location.piece.id===ball.from||tz>prevZ+.001||tz<z)continue;
          const distance=Math.hypot(tx-x,ty-y);
          if(distance<nearest){landed=location;nearest=distance;}
        }
        if(landed){
          const {piece,position}=landed;
          const type=parts[piece.kind].type;
          if(['fall','redirect','dead','catch'].includes(type))this.enter(ball,piece,undefined,Math.max(.8,Math.abs(ball.vz)*.35));
          else{
            const [dx,dy]=rotate(1,0,piece.r);
            const entry=ball.vx*dx+ball.vy*dy<-.05?1:0;
            this.enter(ball,piece,entry,Math.max(.62,Math.abs(ball.vz)*.35));
            let best=Infinity;
            ball.route.points.forEach((point,i)=>{
              const distance=length3(point,position);
              if(distance<best){best=distance;ball.at=ball.route.distance[i];}
            });
            ball.pos=sample(ball.route,ball.at);
          }
        }else if(z<this.bottom){ball.mode='lost';this.lost++;}
      }
    }
    this.balls=this.balls.filter(ball=>ball.mode!=='lost'&&(ball.mode!=='caught'||ball.time>0));
    collideBalls(this.balls);
  }
}

function routeTangent(ball){
  const a=sample(ball.route,ball.at-.023),b=sample(ball.route,ball.at+.023);
  const length=length3(a,b)||1;
  return b.map((value,i)=>(value-a[i])/length);
}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function indexBall(grid,ball){
  const key=contactCell(...ball.pos).join(',');
  if(!grid.has(key))grid.set(key,[]);
  grid.get(key).push(ball);
}
function nearbyBalls(grid,point){
  const low=contactCell(...point.map(value=>value-marbleSpacing-.025));
  const high=contactCell(...point.map(value=>value+marbleSpacing+.025));
  const result=[];
  for(let z=low[2];z<=high[2];z++){
    for(let y=low[1];y<=high[1];y++){
      for(let x=low[0];x<=high[0];x++){
        const cell=grid.get(x+','+y+','+z);
        if(cell)result.push(...cell);
      }
    }
  }
  return result;
}
function contactMotion(ball,normal){
  const falling=ball.mode==='fall';
  const tangent=falling?normal:routeTangent(ball);
  const projection=dot(tangent,normal);
  const speed=falling?dot([ball.vx,ball.vy,ball.vz],normal):ball.velocity*projection;
  const atBoundary=!falling&&((projection<0&&ball.at<=.0001)||(projection>0&&ball.at>=ball.route.length-.0001));
  return {
    speed,mobility:atBoundary?0:projection*projection,
    apply(separation,impulse){
      if(falling){
        ball.pos=ball.pos.map((value,i)=>value+normal[i]*separation);
        ball.vx+=normal[0]*impulse;ball.vy+=normal[1]*impulse;ball.vz+=normal[2]*impulse;
      }else if(!atBoundary){
        ball.at=clamp(ball.at+projection*separation,0,ball.route.length);
        ball.pos=sample(ball.route,ball.at);
        ball.velocity=clamp(ball.velocity+projection*impulse,-6.5,6.5);
        if(Math.abs(ball.velocity)>.025)ball.mode='route';
      }
    }
  };
}
function collideBalls(balls){
  const moving=balls.filter(ball=>ball.mode!=='caught');
  if(moving.length<2)return;
  for(let pass=0;pass<3;pass++){
    const grid=new Map();
    let changed=false;
    for(const ball of moving){
      for(const other of nearbyBalls(grid,ball.pos)){
        const distance=length3(other.pos,ball.pos);
        if(distance>=marbleSpacing-.002)continue;
        const normal=distance>.00001?ball.pos.map((value,i)=>(value-other.pos[i])/distance)
          :ball.mode==='fall'?[1,0,0]:routeTangent(ball);
        const a=contactMotion(ball,normal),b=contactMotion(other,normal.map(n=>-n));
        const mobility=a.mobility+b.mobility;
        if(mobility<.04)continue;
        const separate=Math.min(.34,(marbleSpacing-distance-.002)/mobility);
        const approach=a.speed+b.speed;
        const impulse=approach<0?Math.min(9,-approach*(approach<-.35?1.27:1)/mobility):0;
        a.apply(separate,impulse);b.apply(separate,impulse);changed=true;
      }
      indexBall(grid,ball);
    }
    if(!changed)break;
  }
}

// The two renderers share the marks for configured exits and drop direction.
export function routingMarks(kind,exits,ccw,dropDirection){
  const arrow=(x,y,dx,dy,size)=>[
    [x+dx*size,y+dy*size],
    [x-dx*size*.7-dy*size*.67,y-dy*size*.7+dx*size*.67],
    [x-dx*size*.7+dy*size*.67,y-dy*size*.7-dx*size*.67]
  ];
  if(kind==='dropPoint'){
    if(dropDirection<0)return [];
    const [x,y]=edges[dropDirection];
    return [arrow(x*.82,y*.82,x*2,y*2,.09)];
  }
  const marks=edges.flatMap(([x,y],i)=>exits&(1<<i)?[arrow(x*.88,y*.88,x*2,y*2,.082)]:[]);
  const direction=ccw?-1:1,radius=.17;
  const sweep=Array.from({length:13},(_,i)=>{
    const angle=-Math.PI*.75+direction*(i/12)*Math.PI*1.30;
    return [Math.cos(angle),Math.sin(angle)];
  });
  const band=radius=>sweep.map(([x,y])=>[x*radius,y*radius]);
  const [x,y]=sweep.at(-1);
  marks.push([...band(radius+.014),...band(radius-.014).reverse()]);
  marks.push(arrow(x*radius,y*radius,-y*direction,x*direction,.055));
  return marks;
}
