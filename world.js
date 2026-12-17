import {gridLoopPath,loopCells} from './loop-layout.js';
import {trackFrames,unit} from './track-geometry.js';
import {reviewedLayouts} from './reviewed-layouts.js';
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
const uturn=(n,hand=1)=>flatten(
  bezier(west,[n-.94,0],[n-.86,.18],[n-.86,.5],24),
  bezier([n-.86,.5],[n-.86,.82],[n-.94,1],[-.5,1],24)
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
const compactTurnSections=[
  line(west,[.5,0,0]),
  arc(.5,.5,.5,-Math.PI/2,0),
  line([1,.5,0],[1,1.5,0]),
  arc(.5,1.5,.5,0,Math.PI/2),
  line([.5,2,0],[-.5,2,0])
];
const compactTurnCells=[[0,0,0],[1,0,0],[1,1,0],[1,2,0],[0,2,0]];
const compactTurn=flatten(...compactTurnSections);
const gradedTurns=new Map([1,2,3].map(section=>[section,{
  points:flatten(...compactTurnSections.map((path,i)=>i===section?descent(path):path.map(([x,y])=>[x,y,i<section?0:-1]))),
  cells:compactTurnCells.flatMap(([x,y],i)=>i===section?[[x,y,0],[x,y,-1]]:[[x,y,i<section?0:-1]])
}]));
const stackedTurn=n=>Array.from({length:41},(_,i)=>{
  const angle=i*Math.PI/40;
  return [-.5+(n-.29)*Math.sin(angle),0,(Math.cos(angle)-1)*.5];
});
const slopeCells=(length,drop)=>row(length).flatMap(([x])=>{
  const top=Math.floor(x*drop/length),bottom=Math.ceil((x+1)*drop/length);
  return Array.from({length:bottom-top+1},(_,i)=>[x,0,-top-i]);
});
const longRamp=drop=>flat(3).map(([x,y])=>[x,y,-(x+.5)*drop/3]);
const climbingTurn=descent(bend(1),-1);
const splitEntry=descent(line(west,[1,0,0],22));
const splitArm=hand=>bezier([1,0],[1.25,0],[.98,hand*.62],[1,hand*1.5],24)
  .map(([x,y],i)=>[x,y,-1-smooth(i/24)]);
const splitBranches=[splitArm(-1),splitArm(1)];
const splitPaths=splitBranches.map(branch=>flatten(splitEntry,branch));
// Two approaches meet at the lower outlet. The mounting seat lies under the join.
const gatherArm=hand=>bezier([0,hand*1.5],[0,hand*.64],[-.28,0],[0,0],24)
  .map(([x,y],i)=>[x,y,-smooth(i/24)]);
const gatherBranches=[gatherArm(-1),gatherArm(1)];
const gatherOutlet=line([0,0,-1],[.5,0,-1]);
const gatherPaths=gatherBranches.map(branch=>flatten(branch,gatherOutlet));
const verticalLoop=Array.from({length:81},(_,i)=>{
  const t=i/80,angle=t*2*Math.PI;
  return [1.16+1.10*Math.sin(angle),.66*smooth(t),1.32*(1-Math.cos(angle))];
});
const loopReturn=bezier(verticalLoop.at(-1),[2.44,.66],[2.20,1.12],[1.12,1],24);
const loopPoints=flatten(line(west,verticalLoop[0],20),verticalLoop,loopReturn,line([1.12,1,0],[-.5,1,0],20));
const levelCells=(base,n)=>Array.from({length:n},(_,z)=>base.map(([x,y])=>[x,y,z])).flat();
const numeric=(field,label,min,max,value)=>({field,label,min,max,value});
const choices=(field,label,value,options)=>({field,label,value,options});
const sides=edges.map((_,heading)=>[heading,heading]);
const portalSettingsIn=[choices('portalEntry','Entry',0,[[0,'Start of brick'],[1,'End of brick'],[2,'Fall in from above']])];
const portalSettingsOut=[
  choices('portalIntake','Local entry',0,[[0,'From above'],[1,'From the side'],[2,'Above or side']]),
  choices('portalExit','Release',0,[[0,'Out the side'],[1,'Out the bottom']])
];
const elevatorSettings=[choices('liftExit','Upper exit',2,sides)];
const bumperSettings=[numeric('strength','Strength (grid units)',1,15,5)];
const specialTrack=(label,detail,color,type,branches,cells,ports,more={})=>({
  label,detail,color,type,group:'special',points:branches[0],branches,cells,ports,...more
});
const reviewedTrack=(kind,label,detail,color,more={})=>({
  ...reviewedLayouts[kind],label,detail,color,group:'tracks',...more
});
const plate=(label,size,drain,color)=>({
  label,detail:size+' × '+size+' funnel with a through-hole',color,type:'plate',group:'special',
  brick:true,cells:size===2?square(2):square(3).map(([x,y,z])=>[x-1,y-1,z]),
  ports:[],plateSize:size,mount:[...drain,-1],drain
});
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
  curve1x2:reviewedTrack('curve1x2','Curve 1×2','Quarter turn with a two-cell approach',colors[4],{tightTurn:true}),
  ramp1:track('Drop ramp ×1','Drops 1 level',colors[8],descent(flat(1)),0,2,bothLevels(row(1))),
  ramp2:track('Drop ramp ×2','Drops 1 level',colors[8],descent(flat(2)),0,2,bothLevels(row(2))),
  ramp3x2:track('Long ramp ×3','3 cells long · drops 2 levels',colors[8],longRamp(2),0,2,slopeCells(3,2)),
  ramp3:track('Steep ramp ×3','3 cells long · drops 3 levels',colors[8],longRamp(3),0,2,slopeCells(3,3)),
  steepRamp3x3:reviewedTrack('steepRamp3x3','Steep ramp 3×3','Three-cell drop with level ends',colors[8]),
  uCompact:track('U-turn','2 × 3 footprint · 5 cells',colors[4],compactTurn,0,0,compactTurnCells),
  uCompactRamp:{...track('U-turn ramp','2 × 3 footprint · drops 1 layer',colors[9],gradedTurns.get(2).points,0,0,gradedTurns.get(2).cells),
    settings:[choices('turnDrop','Drop location',2,[[1,'First turn'],[2,'Middle straight'],[3,'Second turn']])]},
  uTurn1x2:reviewedTrack('uTurn1x2','U-turn 1×2','Level return · 2-cell footprint',colors[4],{tightTurn:true}),
  uTurn1x3:reviewedTrack('uTurn1x3','U-turn 1×3','Level return · 3-cell footprint',colors[4]),
  uTurn1x4:reviewedTrack('uTurn1x4','U-turn 1×4','Level return · 4-cell footprint',colors[4]),
  uTurnRamp1x2:reviewedTrack('uTurnRamp1x2','U-turn ramp 1×2','Drops 1 level',colors[9]),
  uTurnRamp1x3:reviewedTrack('uTurnRamp1x3','U-turn ramp 1×3','Drops 1 level',colors[9],{tightTurn:true}),
  u2:track('U-turn ×2','1-cell lane spacing · 4 cells',colors[4],uturn(2),0,0,turnCells(2)),
  u3:track('U-turn ×3','1-cell lane spacing · 6 cells',colors[4],uturn(3),0,0,turnCells(3)),
  down:track('Special down','Stacked endpoints',colors[11],dropback,0,0,bothLevels([[0,0,0],[1,0,0],[0,1,0]])),
  rampSpiral2x2:reviewedTrack('rampSpiral2x2','Ramp Spiral 2×2','Curves down to an open drop',colors[11],{
    type:'spiral',group:'special'
  }),
  rampUL:track('Ramp U-turn ×2 L','1-cell lane spacing · drops 1',colors[9],descent(uturn(2,-1)),0,0,bothLevels(turnCells(2,-1))),
  rampUR:track('Ramp U-turn ×2 R','1-cell lane spacing · drops 1',colors[9],descent(uturn(2)),0,0,bothLevels(turnCells(2))),
  rampU3:track('Ramp U-turn ×3','1-cell lane spacing · drops 1',colors[9],descent(uturn(3)),0,0,bothLevels(turnCells(3))),
  stackedU2:{...track('Stacked U-turn ×2','1 × 2 · drops 1 level',colors[9],stackedTurn(2),0,0,bothLevels(row(2))),type:'stackedTurn',group:'special'},
  stackedU3:{...track('Stacked U-turn ×3','1 × 3 · drops 1 level',colors[9],stackedTurn(3),0,0,bothLevels(row(3))),type:'stackedTurn',group:'special'},
  bumper:{...brick('Bumper brick','Adds forward momentum',colors[0],'bumper',[p(west,0),p(east,2)],flat(1)),settings:bumperSettings,group:'special'},
  portalIn:{...brick('Entry portal brick','Sends to a linked exit portal',colors[10],'portalIn',[{...p(west,0),role:'in'},{...p(east,2),role:'in'}]),settings:portalSettingsIn,mount:[0,0,-1],group:'special'},
  portalOut:{...brick('Exit portal brick','Receives and releases marbles',colors[14],'portalOut',[{...p(west,0),role:'in'},{...p(east,2),role:'out'}]),settings:portalSettingsOut,mount:[0,0,-1],group:'special'},
  catchPlate:plate('Catch plate',2,[1,0],colors[6]),
  catchPlateLarge:plate('Centre-drain catch plate',3,[0,0],colors[5]),
  elevator:{...brick('Elevator brick','One marble at a time · rises 1 level',colors[1],'elevator',[
    {...p(west,0),role:'in'},...edges.map(([x,y],heading)=>({...p([x,y,1],heading),role:'out'}))
  ],line(west,[0,0,-.08])),cells:[[0,0,0],[0,0,1]],settings:elevatorSettings,group:'special'},
  loopGrid:specialTrack('Loop path','3 × 2 footprint · 3 layers',colors[11],'loop',[gridLoopPath],loopCells,[
    p(gridLoopPath[0],0),p(gridLoopPath.at(-1),2)
  ],{rollUntil:Infinity}),
  loop:specialTrack('Loop path (previous shape)','Same-level return · 3 levels high',colors[11],'loop',[loopPoints],levelCells(turnCells(3),3),[
    p(loopPoints[0],0),p(loopPoints.at(-1),0)
  ],{rollUntil:100,legacy:true}),
  loopPath:reviewedTrack('loopPath','Loop path','Same-level exit one row over · rises 2 levels',colors[11],{
    type:'loop',group:'special',rollUntil:Infinity
  }),
  split:specialTrack('Split ramp','Randomly chooses one of two downhill exits',colors[13],'split',[splitEntry,...splitBranches],[
    [0,0,0],[0,0,-1],[1,0,-1],[1,0,-2],[1,-1,-1],[1,-1,-2],[1,1,-1],[1,1,-2]
  ],[{...p(west,0),role:'in'},...splitBranches.map((branch,i)=>({...p(branch.at(-1),i?3:1),role:'out'}))],
  {routes:splitPaths,channelCaps:[[true,false],[false,true],[false,true]]}),
  gather:specialTrack('Gathering ramp brick','Two entries merge into one lower outlet',colors[12],'gather',[...gatherBranches,gatherOutlet],[
    [0,-1,0],[0,-1,-1],[0,1,0],[0,1,-1],[0,0,-1]
  ],[
    ...gatherPaths.map((branch,i)=>({...p(branch[0],i?3:1),role:'in'})),
    {...p([.5,0,-1],2),role:'out'}
  ],{routes:gatherPaths,mount:[0,0,-2],structural:true,channelCaps:[[true,false],[true,false],[false,true]]}),
  splitRamp:reviewedTrack('splitRamp','Split ramp','One entry and two lower exits',colors[13],{
    type:'split',group:'special',channelCaps:[[true,false],[false,true],[false,true]]
  }),
  gatheringRampBrick:reviewedTrack('gatheringRampBrick','Gathering ramp brick','Two higher entries and a lower side outlet',colors[12],{
    type:'gather',group:'special',mount:[0,0,-2],structural:true,channelCaps:[[true,false],[true,false],[false,true]]
  }),
  beltBrick:{...brick('Conveyor brick','Powered flat groove',colors[7],'belt',[{...p(west,0),role:'in'},{...p(east,2),role:'out'}],flat(1)),group:'special'},
  beltPath:specialTrack('Conveyor path','Powered flat path · 2 cells',colors[7],'belt',[flat(2)],row(2),[
    {...p(west,0),role:'in'},{...p(end(2),2),role:'out'}
  ]),
  beltClimb:specialTrack('Conveyor climb','Powered uphill · rises 1 level',colors[6],'belt',[descent(flat(2),-1)],levelCells(row(2),2),[
    {...p(west,0),role:'in'},{...p([1.5,0,1],2),role:'out'}
  ]),
  beltTurn:specialTrack('Conveyor climb turn','Powered uphill quarter turn · rises 1',colors[6],'belt',[climbingTurn],levelCells(cell,2),[
    {...p(west,0),role:'in'},{...p([0,.5,1],3),role:'out'}
  ]),
  starter:{...brick('Marble starter','Gravity feed',colors[1],'starter',[{...p(east,2),role:'out'}],starterPoints),group:'special'},
  dropPoint:{...brick('Marble drop point','Drops into open air',colors[0],'drop',[],[]),group:'special'},
  catch:{...brick('Catch bowl','Collects marbles',colors[12],'catch',[{...p(west,0),role:'in'}],catchPoints),group:'special'}
};
// The earlier shapes retain their original IDs and footprints for courses already saved.
for(const id of [
  'curve2','ramp3','uCompact','uCompactRamp','u2','u3','rampUL','rampUR','rampU3',
  'stackedU2','stackedU3','down','loopGrid','split','gather'
])parts[id].legacy=true;
const [reviewedSplitEntry,...reviewedSplitExits]=parts.splitRamp.branches;
parts.splitRamp.routes=reviewedSplitExits.map(branch=>flatten(reviewedSplitEntry,branch));
const [reviewedNorthEntry,reviewedSouthEntry,reviewedGatherExit]=parts.gatheringRampBrick.branches;
parts.gatheringRampBrick.routes=[reviewedNorthEntry,reviewedSouthEntry].map(branch=>flatten(branch,reviewedGatherExit));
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
export const isPortal=piece=>piece?.kind==='portalIn'||piece?.kind==='portalOut';
export const compatibleRoles=(a,b)=>!a.role||!b.role||a.role!==b.role;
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
export const localShape=piece=>piece.kind==='uCompactRamp'?gradedTurns.get(optionValue(piece,'turnDrop')):parts[piece.kind];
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
  const port=parts[piece.kind].ports[index];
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
export const guideDefaults=Object.freeze({below:'inherit',color:'#40b9e7'});
export const layerGuideDefaults=Object.freeze({guideUp:false,guideDown:false,guideLength:3,alignmentGuides:false,highlightLayer:false});
export const belowViews=Object.freeze({
  inherit:'Layer settings',highlight:'Highlight',tint:'Tint',solid:'Solid',
  dim:'Dim',transparent:'Transparent',outline:'Outline',hidden:'Hidden'
});
export function normalizeGuides(value={}){
  return {
    below:Object.hasOwn(belowViews,value.below)?value.below:guideDefaults.below,
    color:isPaint(value.color)?value.color:guideDefaults.color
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
      if(guides.below!==guideDefaults.below||guides.color!==guideDefaults.color)piece.guides=guides;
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
  const part=parts[piece.kind];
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
    case 'elevator':path=exit===undefined?part.points:line([0,0,.92],b);break;
    case 'split':path=part.routes[exit===2?1:0];break;
    case 'gather':path=part.routes[entry===1?1:0];break;
    case 'starter':path=starterPoints;break;
    case 'catch':path=a?catchPoints:line(center,[.12,0,-.085]);break;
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
function landingRoutes(piece){
  const part=parts[piece.kind],{type}=part;
  if(type==='plate'){
    const size=part.plateSize,centre=size===2?.5:0,radius=size*.493,steps=size*7;
    const points=[];
    for(let j=0;j<=steps;j++)for(let i=0;i<=steps;i++){
      const x=centre-radius+i*radius*2/steps,y=centre-radius+j*radius*2/steps;
      if(Math.hypot(x-centre,y-centre)<=radius)points.push(worldPoint(piece,[x,y,plateSurface(part,x,y)]));
    }
    return points;
  }
  if(type==='portalIn')return optionValue(piece,'portalEntry')===2?[worldPoint(piece,[0,0,0])]:[];
  if(type==='portalOut')return optionValue(piece,'portalIntake')!==1?[worldPoint(piece,[0,0,0])]:[];
  if(['fall','redirect','dead','catch'].includes(type))return [worldPoint(piece,[0,0,0])];
  if(['split','gather','elevator','loop','stackedTurn','belt','bumper'].includes(type))return [];
  return (localShape(piece).points??[]).map(point=>worldPoint(piece,point));
}
export class Run {
  constructor(world,index,random=Math.random){
    this.world=world;this.index=index;this.random=random;this.lifts=new Map();this.jammedLifts=new Set();this.merges=new Map();this.balls=[];this.redirects=new Map();this.caught=0;this.lost=0;this.released=0;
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
  enter(ball,piece,entry,speed,landing){
    const part=parts[piece.kind];
    let exit=entry===1?0:1;
    if(part.brick&&part.type!=='route')exit=undefined;
    if(part.type==='starter')exit=0;
    if(part.type==='spiral')exit=undefined;
    if(part.type==='bumper')exit=entry===1?0:1;
    if(part.type==='belt'){exit=1;ball.boosted=false;}
    if(part.type==='portalOut')exit=optionValue(piece,'portalExit')===0?1:undefined;
    if(part.type==='split')exit=this.random()<.5?1:2;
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
    this.lifts.set(id,{ball,elapsed:0,returning:false});
    ball.mode='lifting';ball.velocity=0;
  }
  liftHeight(id){
    const lift=this.lifts.get(id);
    if(!lift)return 0;
    return lift.returning?1-smooth(clamp(lift.elapsed/.52,0,1)):smooth(clamp(lift.elapsed/.72,0,1));
  }
  updateLifts(delta){
    for(const [id,lift] of this.lifts){
      lift.elapsed+=delta;
      if(lift.returning){
        if(lift.elapsed>=.52)this.lifts.delete(id);
        continue;
      }
      const {ball}=lift,piece=ball.piece;
      ball.pos=worldPoint(piece,[0,0,-.08+this.liftHeight(id)]);
      if(lift.elapsed<.72)continue;
      const exit=optionValue(piece,'liftExit')+1;
      const target=portFor(piece,exit);
      if(this.balls.some(other=>other!==ball&&['route','fall','stopped'].includes(other.mode)&&length3(other.pos,target.at)<marbleSpacing*.82)){
        if(lift.elapsed<4.72)continue;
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
    if(type==='fall'||type==='plate'||type==='spiral'||(type==='portalOut'&&ball.exit===undefined)){this.fall(ball,0);return;}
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
        const guided=['catch','redirect','fall','plate','portalIn','portalOut','belt','bumper'].includes(type);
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
        const prevZ=ball.pos[2];
        ball.vz=Math.max(-24,ball.vz-gravity*delta);
        ball.pos=[ball.pos[0]+ball.vx*delta,ball.pos[1]+ball.vy*delta,ball.pos[2]+ball.vz*delta];
        const [x,y,z]=ball.pos;
        const candidates=this.landings.get(key(Math.round(x),Math.round(y),0))??[];
        let landed,nearest=.27;
        for(const location of candidates){
          const [tx,ty,tz]=location.position;
          if(location.piece.id===ball.from||tz>prevZ+.001||tz<z)continue;
          const distance=Math.hypot(tx-x,ty-y);
          if(distance<nearest){landed=location;nearest=distance;}
        }
        if(landed){
          const {piece,position}=landed;
          const type=parts[piece.kind].type;
          if(['fall','redirect','dead','catch','plate','portalIn','portalOut'].includes(type))this.enter(ball,piece,undefined,Math.max(.8,Math.abs(ball.vz)*.35),position);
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
  if(['lifting','liftWait','portalWait','mergeWait'].includes(ball.mode))return {
    speed:0,mobility:0,apply:()=>{}
  };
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
        if(ball.route.normals)ball.surfaceNormal=unit(sample(ball.route,ball.at,ball.route.normals));
        ball.velocity=clamp(ball.velocity+projection*impulse,-maxSpeed,maxSpeed);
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
