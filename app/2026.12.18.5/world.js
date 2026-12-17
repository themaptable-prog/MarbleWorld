import {trackFrames,unit,cross,grooveWidth} from './track-geometry.js';
import {parts} from './part-data.js';
import {cameraBasis} from './camera.js';

export const colors = [
  '#fa7060','#f99748','#ffca55','#f5e46e','#a7d85e','#56bb76','#42c4a3','#38b8bf','#54c7ed','#5993ef',
  '#626ee7','#9580ec','#b68ce5','#e58ad1','#f482a9','#fff5dc','#d7dfea','#8295a9','#4a5071','#28304e'
];
export const MARBLE_RADIUS = .315;
export const MAX_PARTS=20000;
const marbleSpacing = MARBLE_RADIUS * 2;
const gravity=9.8, maxSpeed=20;
const contactCell=(x,y,z)=>[x,y,z].map(value=>Math.floor(value/marbleSpacing));
export const effects = ['plain','galaxy','trail','confetti','puff'];
const sideNames = ['West','North','East','South'];
export { sideNames };
export const edges = [[-.5,0,0],[0,-.5,0],[.5,0,0],[0,.5,0]];
const line = (a,b,n=12) => Array.from({length:n+1},(_,i)=>a.map((v,j)=>v+(b[j]-v)*i/n));
const west=edges[0];
const flatten=(...lists)=>lists.flatMap((list,i)=>i?list.slice(1):list);
const smooth=t=>t*t*(3-2*t);
export {parts};
for(const part of Object.values(parts)){
  if(part.rollUntil==='continuous')part.rollUntil=Infinity;
  if(!part.branches)continue;
  part.points=part.branches[0];
  const [a,b,c]=part.branches;
  if(part.type==='split')part.routes=[flatten(a,b),flatten(a,c)];
  if(part.type==='gather')part.routes=[flatten(a,c),flatten(b,c)];
}
const starterPoints=parts.starter.points,catchPoints=parts.catch.points;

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
export function screenHeading(heading,view,compass=false){
  const [a,b]=edges[heading];
  const {right,forward,rise}=cameraBasis(view);
  const across=a*right[0]+b*right[1],depth=a*forward[0]+b*forward[1];
  const vector=[across,compass?depth:depth*rise];
  // For a connection pointing into the camera axis, use the overhead direction.
  return {vector,angle:Math.atan2(Math.hypot(...vector)<.01?depth:vector[1],across)};
}
export const headingFor=(piece,heading)=>rotation((piece.mirrored?-heading:heading)+piece.r);
export const isSource=kind=>['starter','drop'].includes(parts[kind].type);
export const canReplicate=kind=>['brickStraight','straight1','straight2','straight3','ramp1','ramp2','ramp3x2','ramp3','steepRamp3x3','beltBrick','beltPath','beltClimb'].includes(kind);
export function normalizeSetting(kind,field,value){
  const setting=parts[kind].settings?.find(setting=>setting.field===field);
  if(!setting)return undefined;
  if(setting.options)return setting.options.some(([id])=>id===value)?value:setting.value;
  return clamp(Number.isFinite(value)?Math.round(value):setting.value,setting.min,setting.max);
}
export const optionValue=(piece,field)=>piece[field]??parts[piece.kind].settings?.find(setting=>setting.field===field)?.value;
export const liftTravel=piece=>optionValue(piece,'liftTravel');
export const isPortal=piece=>piece?.kind==='portalIn'||piece?.kind==='portalOut';
export const compatibleRoles=(a,b)=>!a.role||!b.role||a.role!==b.role;
export const plateAperture=part=>part.plateSize===2?.34:.36;
export const plateDrainLip=.065;
export const plateSurface=(part,x,y)=>{
  const centre=part.plateSize===2?.5:0;
  const radius=part.plateSize*.493;
  const t=Math.min(1,Math.hypot(x-part.drain[0],y-part.drain[1])/(radius+(part.plateSize===2?.60:0)));
  const rim=Math.min(1,Math.hypot(x-centre,y-centre)/radius);
  return -.16+.29*t+.06*rim**4;
};
export const worldPoint = (piece,point)=>{
  const [x,y]=rotate(point[0],piece.mirrored?-point[1]:point[1],piece.r);
  return [piece.x+x,piece.y+y,piece.z+1+point[2]];
};
export const key = (x,y,z)=>[x,y,z].map(v=>Math.round(v*1000)/1000).join(',');
const liftShapes=new Map();
export const localShape=piece=>{
  const part=parts[piece.kind];
  if(part.type==='elevator'){
    const travel=liftTravel(piece);
    if(travel===1)return part;
    if(!liftShapes.has(travel)){
      const cells=Array.from({length:travel+1},(_,z)=>[0,0,z]);
      const ports=part.ports.map(({v,...port},i)=>({...port,v:i?[v[0],v[1],travel]:v}));
      liftShapes.set(travel,{...part,cells,ports});
    }
    return liftShapes.get(travel);
  }
  return part.variants?.[optionValue(piece,'turnDrop')]??part;
};
export const cellsFor = piece=>localShape(piece).cells.map(([x,y,z])=>{
  const [u,v]=rotate(x,piece.mirrored?-y:y,piece.r);return [u+piece.x,v+piece.y,z+piece.z];
});
export function active(piece,index){
  switch(parts[piece.kind].type){
    case 'fall':return !!(piece.mask&(1<<index));
    case 'portalIn':return index===optionValue(piece,'portalEntry');
    case 'portalOut':return index===0?optionValue(piece,'portalIntake')!==0:optionValue(piece,'portalExit')===0;
    case 'elevator':return index===0||index===optionValue(piece,'liftExit')+1;
    default:return true;
  }
}
export const portFor = (piece,index)=>{
  const port=(piece.kind==='elevator'?localShape(piece):parts[piece.kind]).ports[index];
  const role=piece.kind==='redirect'&&!(piece.exits&(1<<index))?'in':port.role;
  return {piece,index,at:worldPoint(piece,port.v),heading:headingFor(piece,port.heading),role,active:active(piece,index)};
};
export const portsFor = piece=>parts[piece.kind].ports.map((_,i)=>portFor(piece,i));
export const makePiece=(id,kind,x,y,z,r=0)=>({id,kind,x,y,z,r,mask:15,ignoredPorts:0,exits:15,ccw:false,count:16,mirrored:false,dropDirection:-1,
  ...Object.fromEntries((parts[kind].settings??[]).map(setting=>[setting.field,setting.value]))
});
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
    if(above&&(parts[above.kind].brick||parts[above.kind].mount)&&!['fall','plate','portalIn','portalOut'].includes(parts[above.kind].type)&&!portsFor(piece).some(port=>connects(port,index))){
      index.supports.add(piece.id);
    }
  }
  return index;
}
export function connects(port, index) {
  if(!port.active)return undefined;
  return index.ports.get(key(...port.at))?.find(other=>other.piece.id!==port.piece.id&&other.active&&compatibleRoles(port,other)&&rotation(other.heading+2)===port.heading);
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
  const base={...makePiece('preview',kind,0,0,0),...variant};
  for(let r=0;r<4;r++){
    const rotated={...base,r};
    for(let i=0;i<parts[kind].ports.length;i++){
      if(endIndex!==null&&i!==endIndex)continue;
      const from=portFor(rotated,i);
      if(!from.active||!compatibleRoles(from,target)||rotation(from.heading+2)!==target.heading)continue;
      const [x,y,z]=target.at.map((value,axis)=>Math.round(value-from.at[axis]));
      const piece={...rotated,x,y,z};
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
export const guideDefaults=Object.freeze({below:'inherit',color:'#40b9e7',opacity:25});
export const layerGuideDefaults=Object.freeze({guideUp:false,guideDown:false,guideLength:3,alignmentGuides:false,highlightLayer:false,highlightLayerBottom:false});
export const belowViews=Object.freeze({
  inherit:'Layer settings',highlight:'Highlight',tint:'Tint',solid:'Solid',
  dim:'Dim',transparent:'Transparent',dithered:'Dithered',outline:'Outline',hidden:'Hidden'
});
export function normalizeGuides(value={}){
  return {
    below:Object.hasOwn(belowViews,value.below)?value.below:guideDefaults.below,
    color:isPaint(value.color)?value.color:guideDefaults.color,
    opacity:Number.isFinite(value.opacity)?clamp(Math.round(value.opacity),0,100):guideDefaults.opacity
  };
}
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
    if(data.guides&&typeof data.guides==='object'){
      const guides=normalizeGuides(data.guides);
      if(Object.keys(guideDefaults).some(key=>guides[key]!==guideDefaults[key]))piece.guides=guides;
    }
    for(const {field} of parts[piece.kind].settings??[])piece[field]=normalizeSetting(piece.kind,field,data[field]);
    if(piece.kind==='portalIn'&&Number.isSafeInteger(data.portalTo)&&data.portalTo>0)piece.portalTo=data.portalTo;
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
  const exitIds=new Set(result.pieces.filter(piece=>piece.kind==='portalOut').map(piece=>piece.id));
  for(const piece of result.pieces)if(piece.portalTo&&!exitIds.has(piece.portalTo))delete piece.portalTo;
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
export const routeFor = (piece,entry,exit,landing)=>{
  const part=piece.kind==='elevator'?localShape(piece):parts[piece.kind];
  const a=part.ports[entry]?.v;
  const b=part.ports[exit]?.v;
  let path;
  switch(part.type){
    case 'plate':{
      const [x,y]=part.drain, rim=landing??worldPoint(piece,[x,y,.02]),hole=worldPoint(piece,[x,y,-.19]);
      return line(rim,hole,16);
    }
    case 'portalIn':path=line(a??[0,0,.03],[0,0,-.15]);break;
    case 'portalOut':path=flatten(line(a??[0,0,-.05],[0,0,-.10]),line([0,0,-.10],b??[0,0,-.24]));break;
    case 'elevator':path=exit===undefined?part.points:line([0,0,liftTravel(piece)-.08],b);break;
    case 'split':path=part.routes[exit===2?1:0];break;
    case 'gather':path=part.routes[entry===1?1:0];break;
    case 'starter':path=starterPoints;break;
    case 'catch':{
      const finish=worldPoint(piece,[.12,0,-.085]);
      if(landing)return line(landing,finish);
      path=a?catchPoints:line(center,[.12,0,-.085]);break;
    }
    case 'fall':path=a?line(a,[0,0,-.14]):line([0,0,.12],[0,0,-.17]);break;
    case 'redirect':path=flatten(line(a??[0,0,.10],center),line(center,b??[0,0,-.04]));break;
    case 'dead':path=a?part.points:line([0,0,.10],west);break;
    default:{
      const points=localShape(piece).points;
      path=entry===1?[...points].reverse():points;
    }
  }
  return path.map(v=>worldPoint(piece,v));
};
function measure(points,normals=null){
  const distance=[0];
  for(let i=1;i<points.length;i++)distance.push(distance[i-1]+length3(points[i-1],points[i]));
  return {points,distance,length:distance.at(-1),normals};
}
function sample(route,at,values=route.points){
  const {distance}=route;
  const bounded=clamp(at,0,route.length);
  let lo=1,hi=distance.length-1;
  while(lo<hi){
    const middle=Math.floor((lo+hi)/2);
    if(distance[middle]<bounded)lo=middle+1;
    else hi=middle;
  }
  return lerp(values[lo-1],values[lo],(bounded-distance[lo-1])/(distance[lo]-distance[lo-1]||1));
}
function loopNormals(piece,part,entry){
  const origin=worldPoint(piece,[0,0,0]);
  const normals=trackFrames(part.points,part.rollUntil).map(({up})=>worldPoint(piece,up).map((value,i)=>value-origin[i]));
  return entry===1?normals.reverse():normals;
}
const trackCatchWidth=grooveWidth*.80;
const circularReceivers={fall:.33,redirect:.35,dead:.30,catch:.36,portalIn:.32,portalOut:.32};

function landingSegments(path){
  if(path.length<2)return [];
  // A straight groove needs one receiver for the whole line. Keep samples on
  // curves and changing grades, where each span defines a different surface.
  const first=path[0],last=path.at(-1);
  const direction=last.map((value,i)=>value-first[i]);
  const span=dot(direction,direction);
  const straight=span>1e-8&&path.every(point=>{
    const offset=point.map((value,i)=>value-first[i]),along=dot(offset,direction);
    return along>=-1e-8&&along<=span+1e-8&&Math.hypot(...cross(offset,direction))<1e-7;
  });
  return straight?[[first,last]]:path.slice(1).map((point,i)=>[path[i],point]);
}

function landingSurfaces(piece){
  const part=parts[piece.kind],{type}=part;
  if(type==='plate'){
    const centre=part.plateSize===2?.5:0;
    const radius=part.plateSize*.493;
    const drainLip=plateAperture(part)+plateDrainLip;
    const local=(x,y)=>{
      const [a,b]=rotate(x-piece.x,y-piece.y,-piece.r);
      return [a,piece.mirrored?-b:b];
    };
    return [{
      piece,centre:worldPoint(piece,[centre,centre,0]),
      radius:Math.max(radius,Math.hypot(part.drain[0]-centre,part.drain[1]-centre)+drainLip),
      accepts(x,y){
        const [a,b]=local(x,y);
        return Math.hypot(a-centre,b-centre)<=radius||
          Math.hypot(a-part.drain[0],b-part.drain[1])<=drainLip;
      },
      height(x,y){
        return piece.z+1+plateSurface(part,...local(x,y));
      }
    }];
  }
  if(type==='portalIn'&&optionValue(piece,'portalEntry')!==2||
     type==='portalOut'&&optionValue(piece,'portalIntake')===1)return [];
  if(Object.hasOwn(circularReceivers,type)){
    const centre=worldPoint(piece,[0,0,0]);
    return [{piece,centre,radius:circularReceivers[type],height:()=>centre[2]}];
  }
  if(isSource(piece.kind)||['elevator','loop','stackedTurn'].includes(type))return [];
  const shape=localShape(piece);
  const branches=shape.branches??[shape.points??[]];
  return branches.flatMap((path,branch)=>landingSegments(path).flatMap(([start,end])=>{
    const a=worldPoint(piece,start),b=worldPoint(piece,end);
    const [dx,dy]=[b[0]-a[0],b[1]-a[1]],span=dx*dx+dy*dy;
    if(span<1e-8)return [];
    const along=(x,y)=>clamp(((x-a[0])*dx+(y-a[1])*dy)/span,0,1);
    return [{
      piece,a,b,branch,radius:trackCatchWidth,
      height:(x,y)=>a[2]+(b[2]-a[2])*along(x,y),
      centerAt:(x,y)=>lerp(a,b,along(x,y))
    }];
  }));
}

function registerLandings(pieces){
  const grid=new Map();
  for(const piece of pieces)for(const surface of landingSurfaces(piece)){
    const {centre,a,b,radius}=surface,from=centre??a,to=centre??b;
    const low=from.map((value,axis)=>Math.floor(Math.min(value,to[axis])-radius+.5));
    const high=from.map((value,axis)=>Math.floor(Math.max(value,to[axis])+radius+.5));
    for(let x=low[0];x<=high[0];x++)for(let y=low[1];y<=high[1];y++){
      const site=key(x,y,0);
      if(!grid.has(site))grid.set(site,[]);
      grid.get(site).push(surface);
    }
  }
  return grid;
}

function surfaceHit(grid,from,to,origin){
  if(to[2]>=from[2])return null;
  const low=from.map((value,i)=>Math.round(Math.min(value,to[i])));
  const high=from.map((value,i)=>Math.round(Math.max(value,to[i])));
  const tested=new Set();
  let best=null;
  for(let x=low[0];x<=high[0];x++)for(let y=low[1];y<=high[1];y++){
    for(const surface of grid.get(key(x,y,0))??[]){
      if(tested.has(surface)||surface.piece.id===origin)continue;
      tested.add(surface);
      const above=from[2]-surface.height(from[0],from[1]);
      const below=to[2]-surface.height(to[0],to[1]);
      if(above<-.003||below>0||above<=below)continue;
      const time=clamp(above/(above-below),0,1);
      const [u,v]=lerp(from,to,time);
      const nearest=surface.centerAt?.(u,v)??surface.centre;
      const distance=Math.hypot(u-nearest[0],v-nearest[1]);
      if(surface.accepts?!surface.accepts(u,v):distance>surface.radius)continue;
      if(best&&(time>best.time+.001||Math.abs(time-best.time)<=.001&&distance>=best.distance))continue;
      best={surface,time,distance,point:surface.centerAt?nearest:[u,v,surface.height(u,v)]};
    }
  }
  return best;
}
export class Run {
  constructor(world,index,random=Math.random){
    this.world=world;this.index=index;this.random=random;this.lifts=new Map();this.jammedLifts=new Set();this.merges=new Map();this.balls=[];this.redirects=new Map();this.caught=0;this.lost=0;this.released=0;
    this.starters=world.pieces.filter(p=>isSource(p.kind)).map(piece=>({piece,remaining:piece.count,wait:.1}));
    this.remaining=this.starters.reduce((sum,s)=>sum+s.remaining,0);
    this.landings=registerLandings(world.pieces);
    this.bottom=Math.min(0,...world.pieces.map(p=>p.z))-6;
    this.marbleSet=world.sets[world.set]?.marbles??stockSets[0].marbles;
  }
  enter(ball,piece,entry,speed,landing,branchExit){
    const part=parts[piece.kind];
    let exit=entry===1?0:1;
    if(part.brick&&part.type!=='route')exit=undefined;
    if(part.type==='starter')exit=0;
    if(part.type==='bumper')exit=entry===1?0:1;
    if(part.type==='belt'){exit=1;ball.boosted=false;}
    if(part.type==='portalOut')exit=optionValue(piece,'portalExit')===0?1:undefined;
    if(part.type==='split')exit=branchExit??(this.random()<.5?1:2);
    if(part.type==='gather')exit=2;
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
    const normals=part.type==='loop'?loopNormals(piece,part,entry):null;
    ball.route=measure(routeFor(piece,entry,exit,landing),normals);
    ball.pos=ball.route.points[0];
    ball.surfaceNormal=normals?.[0];
  }
  portalRelease(ball){
    const target=this.index.byId.get(ball.piece.portalTo);
    if(target?.kind!=='portalOut'){ball.mode='stopped';ball.velocity=0;return;}
    const position=worldPoint(target,[0,0,-.05]);
    if(this.balls.some(other=>other!==ball&&other.mode!=='caught'&&length3(other.pos,position)<marbleSpacing)){
      ball.mode='portalWait';
      ball.waited??=0;
      if(ball.waited>4){ball.mode='stopped';ball.velocity=0;delete ball.waited;}
      return;
    }
    delete ball.waited;
    this.enter(ball,target,undefined,Math.max(1.1,ball.velocity));
  }
  queueLift(ball){
    const id=ball.piece.id,lift=this.lifts.get(id);
    if(this.jammedLifts.has(id)){ball.mode='stopped';ball.velocity=0;return;}
    if(lift){ball.mode='liftWait';ball.velocity=0;return;}
    const travel=liftTravel(ball.piece);
    this.lifts.set(id,{ball,travel,riseTime:.72*travel,returnTime:.52*travel,elapsed:0,returning:false});
    ball.mode='lifting';ball.velocity=0;
  }
  liftHeight(id){
    const lift=this.lifts.get(id);
    if(!lift)return 0;
    const progress=smooth(clamp(lift.elapsed/(lift.returning?lift.returnTime:lift.riseTime),0,1));
    return lift.travel*(lift.returning?1-progress:progress);
  }
  updateLifts(delta){
    for(const [id,lift] of this.lifts){
      lift.elapsed+=delta;
      if(lift.returning){
        if(lift.elapsed>=lift.returnTime)this.lifts.delete(id);
        continue;
      }
      const {ball}=lift,piece=ball.piece;
      ball.pos=worldPoint(piece,[0,0,-.08+this.liftHeight(id)]);
      if(lift.elapsed<lift.riseTime)continue;
      const exit=optionValue(piece,'liftExit')+1;
      const target=portFor(piece,exit);
      if(this.balls.some(other=>other!==ball&&['route','fall','stopped'].includes(other.mode)&&length3(other.pos,target.at)<marbleSpacing*.82)){
        if(lift.elapsed<lift.riseTime+4)continue;
        ball.mode='stopped';this.jammedLifts.add(id);
      }else{
        ball.exit=exit;ball.entry=undefined;ball.mode='route';ball.at=0;ball.velocity=1.7;
        ball.next=connects(target,this.index);
        ball.route=measure(routeFor(piece,undefined,exit));ball.pos=ball.route.points[0];ball.surfaceNormal=null;
      }
      lift.elapsed=0;lift.returning=true;
    }
  }
  reserveMerge(ball){
    const id=ball.piece.id,owner=this.merges.get(id);
    if(owner===ball)return true;
    if(owner){
      const outlet=portFor(ball.piece,2).at;
      if(owner.mode!=='caught'&&owner.mode!=='lost'&&
        (owner.piece.id===id||length3(owner.pos,outlet)<marbleSpacing))return false;
    }
    this.merges.set(id,ball);return true;
  }
  fall(ball,horizontal,port){
    const [dx,dy]=port?edges[port.heading]:[0,0];
    ball.mode='fall';ball.vx=dx*horizontal;ball.vy=dy*horizontal;ball.vz=0;ball.from=ball.piece.id;
    ball.verticalTransfer=!port;
    ball.drainReleaseZ=null;
    ball.pos=[...ball.pos];ball.pos[0]+=dx*.035;ball.pos[1]+=dy*.035;
  }
  drain(ball){
    const {piece,pos}=ball;
    const occupied=this.balls.some(other=>other!==ball&&other.mode==='fall'&&other.from===piece.id&&
      pos[2]-other.pos[2]<marbleSpacing*1.35);
    if(occupied){ball.mode='drainWait';ball.velocity=0;return;}
    this.fall(ball,0);
    ball.drainReleaseZ=pos[2];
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
    if(type==='fall'||type==='plate'||(type==='portalOut'&&ball.exit===undefined)){this.drain(ball);return;}
    if(type==='portalIn'){this.portalRelease(ball);return;}
    if(type==='elevator'&&ball.exit===undefined){this.queueLift(ball);return;}
    if(type==='bumper'){
      const launch=Math.sqrt(2*gravity*optionValue(piece,'strength'));
      if(launch>ball.velocity){ball.boosted=true;ball.velocity=launch;}
    }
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
  land(ball,position){
    const hit=surfaceHit(this.landings,ball.pos,position,ball.from);
    if(!hit){ball.pos=position;return;}
    const {surface,point}=hit,{piece}=surface,part=parts[piece.kind];
    const speed=Math.max(.8,Math.abs(ball.vz)*.35);
    if(!surface.centerAt){
      this.enter(ball,piece,undefined,speed,point);
      return;
    }
    const {a,b,branch}=surface;
    const [dx,dy,dz]=unit(b.map((value,i)=>value-a[i]));
    const along=ball.vx*dx+ball.vy*dy;
    let entry=0,branchExit;
    if(part.type==='split')branchExit=branch||undefined;
    else if(part.type==='gather')entry=branch===1?1:0;
    else if(!part.ports.some(port=>port.role)){
      // A vertical arrival moves downhill. Deliberate travel along the groove
      // carries its direction through the landing instead.
      entry=Math.abs(along)>.65&&!ball.verticalTransfer?Number(along<0):Number(dz>.025);
    }
    this.enter(ball,piece,entry,Math.max(speed,Math.abs(along)*.70),undefined,branchExit);
    let best=Infinity;
    const {points,distance}=ball.route;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],offset=points[i].map((value,axis)=>value-a[axis]);
      const span=dot(offset,offset);
      if(!span)continue;
      const t=clamp(dot(offset,point.map((value,axis)=>value-a[axis]))/span,0,1);
      const gap=length3(lerp(a,points[i],t),point);
      if(gap<best){best=gap;ball.at=distance[i-1]+(distance[i]-distance[i-1])*t;}
    }
    ball.pos=sample(ball.route,ball.at);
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
      Object.assign(ball,{mode:'fall',piece,from:piece.id,pos:origin,vx:dx*2.2,vy:dy*2.2,vz:-.5,verticalTransfer:piece.dropDirection<0});
    }else this.enter(ball,piece,undefined,.88);
    this.balls.push(ball);indexBall(contacts,ball);
    source.remaining--;this.remaining--;source.wait=.40;
  }
  update(delta){
    if(delta<=0)return;
    this.updateLifts(delta);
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
      if(ball.mode==='portalWait'){ball.waited+=delta;this.portalRelease(ball);continue;}
      if(ball.mode==='liftWait'){this.queueLift(ball);continue;}
      if(ball.mode==='drainWait'){this.drain(ball);continue;}
      if(ball.mode==='mergeWait'){
        if(!this.reserveMerge(ball)){
          if(this.merges.get(ball.piece.id)?.mode==='stopped')ball.mode='stopped';
          continue;
        }
        ball.mode='route';ball.velocity=.85;
      }
      if(ball.mode==='route'){
        const tangent=routeTangent(ball);
        ball.tangent=tangent;
        const part=parts[ball.piece.kind],{type}=part;
        const guided=['catch','redirect','fall','plate','portalIn','portalOut','belt','bumper','split','gather'].includes(type);
        const boosted=ball.boosted&&ball.velocity>0;
        const drag=boosted?gravity*Math.hypot(tangent[0],tangent[1]):.10*Math.sign(ball.velocity)+ball.velocity*(type==='route'?.085:.065);
        const speed=ball.velocity+(-tangent[2]*gravity-drag)*delta;
        ball.velocity=clamp(speed,-maxSpeed,maxSpeed);
        if(boosted&&ball.velocity<=0){ball.boosted=false;ball.velocity=0;}
        if(type==='belt')ball.velocity=Math.max(2.7,ball.velocity);
        if(type==='loop'&&ball.velocity<0&&Math.abs(tangent[2])<.035){ball.mode='stopped';ball.velocity=0;continue;}
        const surfaceZ=ball.surfaceNormal?.[2]??1;
        const unsupported=part.rollUntil===Infinity?surfaceZ<0&&ball.velocity**2<gravity*.78*-surfaceZ:
          type==='loop'&&ball.pos[2]>ball.piece.z+2.42&&ball.velocity**2<gravity*1.1;
        if(unsupported){
          this.fall(ball,0);
          [ball.vx,ball.vy,ball.vz]=tangent.map(component=>component*ball.velocity);
          ball.verticalTransfer=false;
          continue;
        }
        if(type==='dead'&&ball.entry!==undefined&&speed<.025&&speed>-.035){
          ball.mode='stopped';ball.velocity=0;continue;
        }
        if(guided&&ball.velocity>=0)ball.velocity=Math.max(type==='plate'?.79:.46,ball.velocity);
        if(!guided&&Math.abs(ball.velocity)<.015&&Math.abs(tangent[2])<.015){
          ball.mode='stopped';ball.velocity=0;continue;
        }
        const nextAt=clamp(ball.at+ball.velocity*delta,0,ball.route.length);
        const gate=ball.route.length-1.45;
        if(type==='gather'&&ball.velocity>0&&nextAt>=gate&&!this.reserveMerge(ball)){
          ball.at=gate;ball.pos=sample(ball.route,gate);ball.mode='mergeWait';ball.velocity=0;
          continue;
        }
        ball.at=nextAt;
        ball.pos=sample(ball.route,ball.at);
        if(ball.route.normals)ball.surfaceNormal=unit(sample(ball.route,ball.at,ball.route.normals));
        if(ball.velocity>0&&ball.at>=ball.route.length-.0001)this.finishRoute(ball);
        if(ball.velocity<0&&ball.at<=.0001)this.finishRoute(ball,true);
      }else if(ball.mode==='fall'){
        ball.vz=Math.max(-24,ball.vz-gravity*delta);
        this.land(ball,[ball.pos[0]+ball.vx*delta,ball.pos[1]+ball.vy*delta,ball.pos[2]+ball.vz*delta]);
        if(ball.mode==='fall'&&ball.pos[2]<this.bottom){ball.mode='lost';this.lost++;}
      }
    }
    this.balls=this.balls.filter(ball=>ball.mode!=='lost'&&(ball.mode!=='caught'||ball.time>0));
    collideBalls(this.balls,(ball,position)=>this.land(ball,position));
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
function contactMotion(ball,normal,land){
  if(['lifting','liftWait','portalWait','mergeWait','drainWait'].includes(ball.mode))return {
    speed:0,mobility:0,apply:()=>{}
  };
  const falling=ball.mode==='fall';
  const inDrain=falling&&ball.drainReleaseZ!=null&&ball.pos[2]>ball.drainReleaseZ-1;
  const tangent=inDrain?[0,0,1]:falling?normal:routeTangent(ball);
  const projection=dot(tangent,normal);
  const speed=falling?dot([ball.vx,ball.vy,ball.vz],normal):ball.velocity*projection;
  const atBoundary=!falling&&((projection<0&&ball.at<=.0001)||(projection>0&&ball.at>=ball.route.length-.0001));
  return {
    speed,mobility:atBoundary?0:projection*projection,
    apply(separation,impulse){
      if(falling){
        const correction=tangent.map(component=>component*projection);
        ball.vx+=correction[0]*impulse;ball.vy+=correction[1]*impulse;ball.vz+=correction[2]*impulse;
        land(ball,ball.pos.map((value,i)=>value+correction[i]*separation));
      }else if(!atBoundary){
        ball.at=clamp(ball.at+projection*separation,0,ball.route.length);
        ball.pos=sample(ball.route,ball.at);
        if(ball.route.normals)ball.surfaceNormal=unit(sample(ball.route,ball.at,ball.route.normals));
        ball.velocity=clamp(ball.velocity+projection*impulse,-maxSpeed,maxSpeed);
        if(Math.abs(ball.velocity)>.025)ball.mode='route';
      }
    }
  };
}
function collideBalls(balls,land){
  const moving=balls.filter(ball=>ball.mode!=='caught'&&ball.piece.kind!=='catch');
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
        const a=contactMotion(ball,normal,land),b=contactMotion(other,normal.map(n=>-n),land);
        const mobility=a.mobility+b.mobility;
        if(mobility<.04)continue;
        const separate=Math.min(.34,(marbleSpacing-distance-.002)/mobility);
        const approach=a.speed+b.speed;
        const glancing=a.mobility<.35||b.mobility<.35;
        const impulse=approach<0?Math.min(9,-approach*(approach<-.35&&!glancing?1.22:1)/mobility):0;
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
