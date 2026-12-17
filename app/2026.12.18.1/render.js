import {createGpu, marbleElevation} from './gpu-render.js';
import { parts, worldPoint as gridPoint, cellsFor, portFor, portsFor, connects, portDisplayState, active, pieceColor, edges, clamp, key, MARBLE_RADIUS, routingMarks, localShape } from './world.js';
import {machineFaces,liftPlatform,gatherMount,beltFaces,bumperFaces,marblePosition} from './machine-geometry.js';
import {trackOptions,trackSection,trackSurfaces,unit,cross} from './track-geometry.js';
import {camera} from './camera.js';
import {planeLimits,transparentStyle} from './view-settings.js';

function worldPoint(piece,point){
  if(piece.visualRotation===undefined)return gridPoint(piece,point);
  const angle=piece.visualRotation*Math.PI/2;
  const cos=Math.cos(angle),sin=Math.sin(angle),[x,localY,z]=point,y=piece.mirrored?-localY:localY;
  return [piece.x+x*cos-y*sin,piece.y+x*sin+y*cos,piece.z+1+z];
}

const mixCache=new Map();
const hue=(hex,amount)=>{
  const key=hex+amount;
  if(mixCache.has(key))return mixCache.get(key);
  const value=parseInt(hex.slice(1),16), target=amount<0?0:255;
  const channels=[value>>16,(value>>8)&255,value&255].map(c=>Math.round(c+(target-c)*Math.abs(amount)));
  const mixed='#'+channels.map(c=>c.toString(16).padStart(2,'0')).join('');
  mixCache.set(key,mixed);
  return mixed;
};
const polygon=(c,points,fill,stroke,width=1)=>{
  if(!points.length)return;
  c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.closePath();
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
};
const path=(c,points,stroke,width=1)=>{
  if(!points.length)return;
  c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.strokeStyle=stroke;c.lineWidth=width;c.stroke();
};
const ellipse=(c,x,y,rx,ry,fill,stroke,width=1)=>{
  c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,Math.PI*2);
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
};
const simpleCircle = (c,x,y,r,color)=>ellipse(c,x,y,r,r,color);
const cloud=(c,x,y,s,opacity)=>{
  c.save();c.translate(x,y);c.scale(s,s);c.globalAlpha=opacity;
  c.beginPath();c.moveTo(-82,15);
  c.bezierCurveTo(-111,12,-111,-22,-83,-25);
  c.bezierCurveTo(-80,-51,-47,-58,-32,-41);
  c.bezierCurveTo(-15,-73,28,-69,43,-42);
  c.bezierCurveTo(72,-56,101,-31,97,-12);
  c.bezierCurveTo(123,0,116,22,89,25);
  c.lineTo(-62,25);c.bezierCurveTo(-77,25,-84,20,-82,15);c.closePath();
  const g=c.createLinearGradient(0,-55,0,25);g.addColorStop(0,'#ffffff');g.addColorStop(1,'#e7ecff');
  c.fillStyle=g;c.fill();c.restore();
};
function tree(c,x,y,s,base,leaves){
  c.save();c.translate(x,y);c.scale(s,s);
  ellipse(c,0,3,21,5,'#38667427');
  c.fillStyle=base;c.beginPath();c.roundRect(-3,-30,6,32,2);c.fill();
  ellipse(c,-9,-30,14,17,leaves[0]);ellipse(c,6,-34,15,20,leaves[1]);ellipse(c,0,-48,15,16,leaves[2]);ellipse(c,-5,-47,8,8,leaves[1]);
  c.restore();
}
function island(c,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s);
  polygon(c,[[-75,1],[-49,42],[-22,57],[34,51],[60,32],[78,0],[30,-13]],'#8495b5');
  polygon(c,[[-65,5],[-35,15],[-12,54],[-40,45]],'#a8b5d2');
  polygon(c,[[18,13],[39,10],[50,29],[29,49]],'#677f9c');
  ellipse(c,0,0,78,19,'#74be86');ellipse(c,-4,-4,74,14,'#a3d892');
  tree(c,-15,-4,1.15,'#987b68',['#5f9985','#6db68c','#83c99f']);
  tree(c,28,4,.64,'#9c8069',['#6aa888','#75bc8a','#91d39f']);
  c.restore();
}
function truck(c,x,y,s,flip){
  c.save();c.translate(x,y);c.scale(s*(flip?-1:1),s);
  ellipse(c,1,11,67,9,'#91635330');
  polygon(c,[[-65,-10],[-12,-10],[-7,-36],[19,-42],[43,-24],[52,8],[-65,8]],'#d69157');
  polygon(c,[[-65,-15],[-70,-52],[-16,-42],[-12,-16]],'#efb46a');
  polygon(c,[[0,-31],[16,-35],[34,-24],[34,-12],[-1,-12]],'#9dc6c8');
  path(c,[[-59,-32],[-17,-26]],'#ffd397',3);
  simpleCircle(c,-43,8,12,'#665463');simpleCircle(c,29,8,12,'#665463');
  simpleCircle(c,-43,8,5,'#cab0a0');simpleCircle(c,29,8,5,'#cab0a0');
  c.restore();
}
function backdrop(c,w,h,theme){
  const gradient=c.createLinearGradient(0,0,0,h);
  if(theme==='laser'){
    gradient.addColorStop(0,'#222252');gradient.addColorStop(.62,'#3d3e77');gradient.addColorStop(1,'#695584');
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
    for(let i=0;i<55;i++){
      const x=((i*157+41)%1033)/1033*w,y=((i*71)%541)/541*h*.6;
      simpleCircle(c,x,y,i%8===0?1.6:.7,i%3===0?'#ffb8ea80':'#b9d9ff78');
    }
    for(let i=0;i<8;i++){
      const x=i*w/7+18, top=h*(.53+(i%3)*.065),bottom=h*.98;
      polygon(c,[[x-22,bottom],[x-25,top],[x+12,top-19],[x+39,top+1],[x+38,bottom]],i%2?'#47426c':'#53507c');
      path(c,[[x-24,top],[x+12,top-19],[x+38,top+1]],i%2?'#f996d99c':'#8cedfb9c',2);
    }
    c.save();c.globalCompositeOperation='screen';c.globalAlpha=.34;
    path(c,[[-30,h*.77],[w*.79,-10]],'#8247dc',10);
    path(c,[[w+30,h*.74],[w*.25,-10]],'#575bfb',11);
    path(c,[[-30,h*.77],[w*.79,-10]],'#e36bda',1.5);
    path(c,[[w+30,h*.74],[w*.25,-10]],'#7ee9ff',1.5);
    c.restore();
    return;
  }
  if(theme==='construction'){
    gradient.addColorStop(0,'#a9d5ed');gradient.addColorStop(.48,'#d2e1e7');gradient.addColorStop(1,'#eac6a1');
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
    simpleCircle(c,w*.82,h*.17,Math.max(22,h*.055),'#ffe5ad');
    cloud(c,w*.29,h*.14,.84,.55);cloud(c,w*.65,h*.21,.56,.64);
    c.fillStyle='#ddbea6';c.beginPath();c.moveTo(0,h*.6);c.quadraticCurveTo(w*.28,h*.45,w*.55,h*.63);c.quadraticCurveTo(w*.85,h*.50,w,h*.61);c.lineTo(w,h);c.lineTo(0,h);c.fill();
    c.fillStyle='#e9ccb0';c.beginPath();c.moveTo(0,h*.8);c.quadraticCurveTo(w*.36,h*.65,w*.63,h*.8);c.quadraticCurveTo(w*.9,h*.73,w,h*.75);c.lineTo(w,h);c.lineTo(0,h);c.fill();
    truck(c,w*.12,h*.74,.81,false);truck(c,w*.89,h*.76,.93,true);
    for(let i=0;i<4;i++) {
      const x=w*.92-i*21,y=h*.87+i%2*5;
      polygon(c,[[x-7,y+2],[x-2,y-11],[x+3,y-11],[x+8,y+2]],'#dc945e');
      path(c,[[x-5,y-2],[x+6,y-2]],'#fae5c8',2);
    }
    return;
  }
  gradient.addColorStop(0,'#8cc5fa');gradient.addColorStop(.42,'#b7dcfc');gradient.addColorStop(1,'#eef4ff');
  c.fillStyle=gradient;c.fillRect(0,0,w,h);
  const sunX=w*.83,sunY=h*.18,sunR=Math.max(20,Math.min(43,h*.059));
  const glow=c.createRadialGradient(sunX,sunY,sunR*.7,sunX,sunY,sunR*1.9);
  glow.addColorStop(0,'#ffe9a8c9');glow.addColorStop(1,'#fff0aa00');simpleCircle(c,sunX,sunY,sunR*1.9,glow);
  simpleCircle(c,sunX,sunY,sunR,'#ffe4a0');simpleCircle(c,sunX-2,sunY-2,sunR*.91,'#ffedb5');
  [
    [.13,.23,.81,.83],[.39,.13,.53,.58],[.57,.27,.74,.63],[.74,.34,.70,.62],[.93,.30,.73,.71],
    [.00,.56,.92,.60],[.99,.61,1.10,.58],[.15,.85,1.14,.68],[.43,.95,1.32,.68],[.79,.89,1.35,.82]
  ].forEach(([x,y,s,o])=>cloud(c,w*x,h*y,s*clamp(w/760,.58,1.43),o));
  island(c,w*.065,h*.77,clamp(w/1140,.45,1.05));
  island(c,w*.94,h*.80,clamp(w/1090,.48,1.09));
  cloud(c,w*.047,h*.92,1.25,.70);cloud(c,w*.98,h*.95,1.08,.68);
}
export {camera};
function elevationGrid(c,cam,w,h,view){
  const {scale,cx}=cam;
  const anchor=view.sliceAnchor??[0,0,0];
  const depth=anchor[0]*cam.forward[0]+anchor[1]*cam.forward[1];
  const origin=cam.project([cam.forward[0]*depth,cam.forward[1]*depth,0])[1];
  const step=-cam.down[2]*scale;
  const grid=view.theme==='laser'?'#c5bded3d':'#526e9c33';
  c.save();
  for(let x=cx+(Math.ceil(-cx/scale-.5)+.5)*scale;x<=w;x+=scale)path(c,[[x,0],[x,h]],grid,1);
  for(let z=Math.ceil((origin-h)/step);z<=origin/step;z++){
    const y=origin-z*step;
    path(c,[[0,y],[w,y]],grid,1);
  }
  const active=origin-view.layer*step;
  path(c,[[0,active],[w,active]],view.theme==='laser'?'#bbb1f1':'#677fae',1.5);
  c.restore();
}
function layerPlane(c,cam,w,h,view){
  const mode=view.planeStyle??'solid';
  if(!view.showPlane||mode==='off')return;
  const z=view.layer-.012, [midX,midY]=cam.unproject(w*.5,h*.57,z);
  const radius=clamp(Math.ceil(Math.min(w,h)/cam.scale*.40),4,24);
  const x=Math.round(midX), y=Math.round(midY);
  const x0=x-radius-.5,x1=x+radius+.5,y0=y-radius-.5,y1=y+radius+.5;
  const corners=[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]].map(cam.project);
  const night=view.theme==='laser', dirt=view.theme==='construction';
  const plane=dirt?'#f1dbc3':night?'#4a4876':'#d9ebfc';
  const grid=dirt?'#d9bfa7':night?'#62618a':'#bad3eb';
  if(!cam.top&&mode==='solid'){
    const thickness=corners.map(([px,py])=>[px,py+Math.min(7,cam.scale*.09)]);
    polygon(c,[...corners,...[...thickness].reverse()],'#465a921e');
    polygon(c,thickness,night?'#292849':dirt?'#c8a68a':'#8cb4d6');
  }
  polygon(c,corners,mode==='solid'||mode==='tint'?plane:undefined,night?'#8883b3':dirt?'#d6ac91':'#a4c3df',1.5);
  if(mode==='outline')return;
  for(let i=-radius;i<=radius+1;i++){
    const gx=x+i-.5,gy=y+i-.5;
    path(c,[[gx,y0,z],[gx,y1,z]].map(cam.project),grid,1);
    path(c,[[x0,gy,z],[x1,gy,z]].map(cam.project),grid,1);
  }
}
const localPoly=(c,cam,piece,verts,fill,stroke,width)=>polygon(c,verts.map(v=>cam.project(worldPoint(piece,v))),fill,stroke,width);
const brickHull=[[-.49,-.49,-.005],[.49,-.49,-.005],[.49,.49,-.005],[-.49,.49,-.005]];
const sideFaces=[
  [[-.49,.49],[-.49,-.49]], [[-.49,-.49],[.49,-.49]], [[.49,-.49],[.49,.49]], [[.49,.49],[-.49,.49]]
];
const grooveWidth=.344;
const grooveDepth=.232;
const profile=Array.from({length:11},(_,index)=>{
  const angle=(index/10-.5)*Math.PI;
  return [grooveWidth*Math.sin(angle),-grooveDepth*Math.cos(angle)];
});

function faceShading(c,cam,piece,color){
  const ports=parts[piece.kind].ports;
  const centerDepth=cam.project(worldPoint(piece,[0,0,0]))[2];
  for(let i=0;i<4;i++){
    const [a,b]=sideFaces[i];
    if(cam.project(worldPoint(piece,edges[i]))[2]<=centerDepth+.0001)continue;
    const faceAt=(t,z)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,z];
    const cut=[faceAt(0,0)];
    if(ports.some((port,index)=>port.heading===i&&active(piece,index))){
      for(const [width,depth] of profile)cut.push(faceAt(.5+width/.98,depth));
    }
    cut.push(faceAt(1,0),faceAt(1,-.99),faceAt(.78,-.99));
    for(let t=0;t<=10;t++){
      const theta=t*Math.PI/10;
      cut.push(faceAt(.5+.28*Math.cos(theta),-.80+.28*Math.sin(theta)));
    }
    cut.push(faceAt(.22,-.99),faceAt(0,-.99));
    localPoly(c,cam,piece,cut,hue(color,i%2?-.26:-.15),hue(color,-.30),.85);
  }
}
function ribbonEdges(points,width,zOffset){
  return points.map((_,i)=>trackSection(points,i,width,zOffset));
}
const ribbonHull=(left,right)=>[...left,...right.slice().reverse()];
const disk=(radius,z,n=32)=>Array.from({length:n},(_,i)=>[Math.cos(i/n*Math.PI*2)*radius,Math.sin(i/n*Math.PI*2)*radius,z]);
const channelCache=new WeakMap();
function channel(points){
  let mesh=channelCache.get(points);
  if(!mesh){
    const rim=[ribbonEdges(points,-grooveWidth,0),ribbonEdges(points,grooveWidth,0)];
    mesh={rim,cavity:ribbonHull(...rim),strips:profile.map(([width,depth])=>ribbonEdges(points,width,depth))};
    channelCache.set(points,mesh);
  }
  return mesh;
}
function tracePolygon(c,points){
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.closePath();
}
function cutTop(c,cam,piece,meshes,opening,color){
  const screen=verts=>verts.map(point=>cam.project(worldPoint(piece,point)));
  const top=screen(brickHull);
  c.save();
  // Intersect the tile with the complement of each opening. Crossing cuts therefore
  // share a cavity, and the flat top cannot paint across a groove mouth.
  for(const hole of [...meshes.map(mesh=>mesh.aperture??mesh.cavity),...(opening?[opening]:[])]){
    c.beginPath();tracePolygon(c,top);tracePolygon(c,screen(hole));c.clip('evenodd');
  }
  const gradient=c.createLinearGradient(top[0][0],Math.min(...top.map(point=>point[1])),top[0][0],Math.max(...top.map(point=>point[1])));
  gradient.addColorStop(0,hue(color,.40));gradient.addColorStop(1,hue(color,.14));
  polygon(c,top,gradient,hue(color,-.20),.9);
  c.restore();
}
function paintTrough(c,cam,piece,mesh,color){
  const screen=verts=>verts.map(point=>cam.project(worldPoint(piece,point)));
  polygon(c,screen(mesh.cavity),hue(color,-.49));
  const detailed=cam.scale>=42;
  const steps=detailed?[0,1,2,3,4,5,6,7,8,9,10]:[0,2,4,6,8,10];
  const strips=steps.map(index=>screen(mesh.strips[index]));
  const selectedSide=strips[0][0][1]<strips.at(-1)[0][1]?1:-1;
  const shades=strips.map((_,i)=>{
    const t=i/(strips.length-1)*2-1;
    return hue(color,-.46+.29*Math.abs(t)+.17*t*selectedSide);
  });
  const last=strips[0].length-1,sectionSize=detailed?6:Math.max(1,last),facets=[];
  for(let start=0;start<last;start+=sectionSize){
    const end=Math.min(last,start+sectionSize);
    for(let i=0;i<strips.length-1;i++){
      const near=strips[i].slice(start,end+1),far=strips[i+1].slice(start,end+1);
      const mid=Math.floor(near.length/2),a=near[mid],b=far[mid];
      facets.push({shape:ribbonHull(near,far),a,b,i,depth:(a[2]+b[2])*.5});
    }
  }
  facets.sort((a,b)=>a.depth-b.depth);
  for(const {shape,a,b,i} of facets){
    if(detailed){
      const gradient=c.createLinearGradient(a[0],a[1],b[0],b[1]);
      gradient.addColorStop(0,shades[i]);gradient.addColorStop(1,shades[i+1]);
      polygon(c,shape,gradient);
    }else polygon(c,shape,shades[i]);
  }
  for(const [i,lip] of mesh.rim.entries())path(c,screen(lip),hue(color,i===0?.34:-.27),cam.scale>30?1.05:.55);
}
function drawRibbon(c,cam,piece,points,color){
  const mesh=channel(points);
  const left=ribbonEdges(points,-.366,0),right=ribbonEdges(points,.366,0);
  const lowerLeft=ribbonEdges(points,-.366,-.27),lowerRight=ribbonEdges(points,.366,-.27);
  const rim=hue(color,-.27);
  if(!cam.top){
    localPoly(c,cam,piece,ribbonHull(lowerLeft,lowerRight),hue(color,-.36));
    for(const [side,lower] of [[left,lowerLeft],[right,lowerRight]]){
      localPoly(c,cam,piece,ribbonHull(side,lower),hue(color,-.21),rim,.5);
    }
    for(const i of [0,left.length-1]){
      const mouth=mesh.strips.map(strip=>strip[i]);
      localPoly(c,cam,piece,[left[i],...mouth,right[i],lowerRight[i],lowerLeft[i]],hue(color,-.12),rim,.6);
    }
  }
  localPoly(c,cam,piece,ribbonHull(left,mesh.rim[0]),hue(color,.32));
  localPoly(c,cam,piece,ribbonHull(mesh.rim[1],right),hue(color,.07));
  paintTrough(c,cam,piece,mesh,color);
}
const branchPaths=[[-.5,0,0],[0,-.5,0],[.5,0,0],[0,.5,0]].map(point=>[point,[0,0,0]]);
const wellOpening=disk(.38,0);
function brickChannel(points){
  const mesh=channel(points);
  if(!mesh.aperture)mesh.aperture=mesh.cavity.map(([x,y])=>[x,y,0]);
  return mesh;
}
function drawWell(c,cam,piece,color,shaft){
  const profile=[wellOpening,disk(.336,-.13),disk(.321,-.19)];
  localPoly(c,cam,piece,profile[0],hue(color,-.28),hue(color,-.30),.9);
  const [x,y]=cam.project(worldPoint(piece,[-.06,-.06,0]));
  const [cx,cy]=cam.project(worldPoint(piece,[0,0,-.12]));
  const light=c.createRadialGradient(x,y,cam.scale*.02,cx,cy,cam.scale*.35);
  light.addColorStop(0,hue(color,.16));light.addColorStop(.45,hue(color,-.29));light.addColorStop(1,hue(color,-.60));
  localPoly(c,cam,piece,profile[1],light);
  localPoly(c,cam,piece,profile[2],shaft?hue(color,-.78):hue(color,-.39));
  if(!shaft)localPoly(c,cam,piece,disk(.074,-.105),hue(color,.19),hue(color,-.36),.8);
}
function drawBrick(c,cam,piece,color){
  const part=parts[piece.kind];
  const well=part.type==='fall'||part.type==='redirect';
  const meshes=well?branchPaths.filter((_,i)=>active(piece,i)).map(brickChannel):[brickChannel(part.points)];
  if(part.type==='drop'){
    drawDrop(c,cam,piece,color);return;
  }
  faceShading(c,cam,piece,color);
  if(cam.below){
    const screen=points=>points.map(point=>cam.project(worldPoint(piece,point)));
    const lower=brickHull.map(([x,y])=>[x,y,-.99]);
    c.beginPath();tracePolygon(c,screen(lower));
    if(part.type==='fall')tracePolygon(c,screen(disk(.33,-.99)));
    c.fillStyle=hue(color,-.43);c.fill('evenodd');
    return;
  }
  if(well)drawWell(c,cam,piece,color,part.type==='fall');
  for(const mesh of meshes)paintTrough(c,cam,piece,mesh,color);
  if(well){
    const inside=disk(.325,-.13);
    localPoly(c,cam,piece,inside,part.type==='fall'?hue(color,-.72):hue(color,-.30));
    if(part.type==='redirect')localPoly(c,cam,piece,disk(.074,-.105),hue(color,.18),hue(color,-.36),.8);
  }
  cutTop(c,cam,piece,meshes,well?wellOpening:null,color);
  if(part.type==='redirect')drawRoutingMarks(c,cam,piece,-.105);
  if(part.type==='starter')drawStarter(c,cam,piece,color);
  if(part.type==='catch')drawCatch(c,cam,piece,color);
}
function drawRoutingMarks(c,cam,piece,height){
  for(const shape of routingMarks(piece.kind,piece.exits,piece.ccw,piece.dropDirection)){
    localPoly(c,cam,piece,shape.map(([x,y])=>[x,y,Math.hypot(x,y)>.29?Math.max(height,-.08):height]),'#fff0bc','#503459',.45);
  }
}
function drawDrop(c,cam,piece,color){
  if(!cam.top){
    const lower=brickHull.map(([x,y])=>[x,y,-.16]);
    for(let i=0;i<brickHull.length;i++){
      const j=(i+1)%brickHull.length;
      localPoly(c,cam,piece,[brickHull[i],brickHull[j],lower[j],lower[i]],hue(color,i%2?-.36:-.22));
    }
    const top=disk(.33,0),bottom=disk(.33,-.16);
    for(let i=0;i<top.length;i++){
      const j=(i+1)%top.length;
      localPoly(c,cam,piece,[top[i],bottom[i],bottom[j],top[j]],hue(color,-.43));
    }
    if(cam.below){
      const lower=brickHull.map(([x,y])=>[x,y,-.16]);
      c.beginPath();
      const trace=points=>tracePolygon(c,points.map(point=>cam.project(worldPoint(piece,point))));
      trace(lower);trace(bottom);c.fillStyle=hue(color,-.40);c.fill('evenodd');return;
    }
  }
  cutTop(c,cam,piece,[],disk(.33,0),color);
  drawRoutingMarks(c,cam,piece,.016);
}
function drawStarter(c,cam,piece,color){
  for(const [k,v] of [[.36,.33],[.32,.30]]){
    const fill=k>.34?hue(color,.30):hue(color,-.20);
    localPoly(c,cam,piece,[[-.48,-k,v],[.26,-k,v],[.26,k,v],[-.48,k,v]],fill,hue(color,-.20),1);
  }
  for(const [x,y,col] of [[-.29,-.15,'#fb7f8c'],[-.09,.13,'#a58df4']]){
    const projected=cam.project(worldPoint(piece,[x,y,.32]));
    glass(c,projected[0],projected[1],Math.max(2,cam.scale*.158),col);
  }
  localPoly(c,cam,piece,[[-.49,.32,.31],[.27,.32,.31],[.25,.37,.16],[-.48,.37,.16]],hue(color,.09),hue(color,-.13),.8);
}
function drawCatch(c,cam,piece,color){
  localPoly(c,cam,piece,disk(.43,.10),hue(color,.18),hue(color,-.21),1);
  const [x,y]=cam.project(worldPoint(piece,[-.15,-.10,.03]));
  const [cx,cy]=cam.project(worldPoint(piece,[.06,.05,-.04]));
  const gradient=c.createRadialGradient(x,y,cam.scale*.025,cx,cy,cam.scale*.39);
  gradient.addColorStop(0,hue(color,.23));gradient.addColorStop(.55,hue(color,-.30));gradient.addColorStop(1,hue(color,-.54));
  localPoly(c,cam,piece,disk(.36,.075),gradient,hue(color,-.34),.8);
}
function glass(c,x,y,r,color){
  if(r<1)return;
  const gradient=c.createRadialGradient(x-r*.29,y-r*.38,r*.08,x,y,r);
  gradient.addColorStop(0,hue(color,.84));gradient.addColorStop(.43,hue(color,.22));
  gradient.addColorStop(.88,hue(color,-.26));gradient.addColorStop(1,hue(color,-.46));
  simpleCircle(c,x,y,r,gradient);
  c.save();c.translate(x-r*.34,y-r*.43);c.rotate(-.55);
  ellipse(c,0,0,r*.32,r*.155,'#ffffffe8');c.restore();
}
const trackPaths=piece=>{const shape=localShape(piece);return shape.branches??[shape.points];};
function brickTop(piece){
  const size=parts[piece.kind].plateSize;
  if(!size)return brickHull;
  const c=size===2?.5:0,r=size*.5;
  return [[c-r,c-r,.12],[c+r,c-r,.12],[c+r,c+r,.12],[c-r,c+r,.12]];
}
function centerOf(piece){
  const def=parts[piece.kind];
  if(def.plateSize){
    const centre=def.plateSize===2?.5:0;
    return worldPoint(piece,[centre,centre,.08]);
  }
  if(def.brick)return worldPoint(piece,[0,0,def.type==='elevator'?.53:0]);
  const points=trackPaths(piece).flat();
  return worldPoint(piece,points.reduce(([x,y,z],v)=>[x+v[0]/points.length,y+v[1]/points.length,z+v[2]/points.length],[0,0,0]));
}
function paintMachineFaces(c,cam,piece,faces,color){
  const tint={body:color,dark:hue(color,-.40),accent:piece.kind==='portalIn'?'#a0ecff':piece.kind==='portalOut'?'#ffc5f5':'#ffe6a0'};
  const flat=faces.flatMap(({points,ink})=>{
    const vertices=clipHeight(points.map(point=>worldPoint(piece,point)),cam).map(cam.project);
    return vertices.length>=3?[{vertices,ink,depth:vertices.reduce((sum,v)=>sum+v[2],0)/vertices.length}]:[];
  }).sort((a,b)=>a.depth-b.depth);
  for(const {vertices,ink} of flat){
    const top=vertices[0][1]-vertices[1][1];
    polygon(c,vertices,ink==='body'?hue(tint[ink],top<=0?.13:-.12):tint[ink]);
  }
}
function clipHeight(points,cam){
  if(!cam.cutaway)return points;
  const [bottom,top]=cam.clip;
  for(const [height,sign] of [[bottom,1],[top,-1]]){
    if(!points.length)break;
    const out=[];
    let previous=points.at(-1), inside=(previous[2]-height)*sign>=-1e-7;
    for(const next of points){
      const nextInside=(next[2]-height)*sign>=-1e-7;
      if(inside!==nextInside){
        const t=(height-previous[2])/(next[2]-previous[2]);
        out.push([previous[0]+(next[0]-previous[0])*t,previous[1]+(next[1]-previous[1])*t,height]);
      }
      if(nextInside)out.push(next);
      previous=next;inside=nextInside;
    }
    points=out;
  }
  return points;
}
const projectedTracks=new WeakMap();
function projectedTrack(cam,piece,color,detail){
  const stamp=[cam.key,cam.clip,piece.x,piece.y,piece.z,piece.visualRotation??piece.r,piece.mirrored,color,detail].join('|');
  const cached=projectedTracks.get(piece);
  if(cached?.stamp===stamp)return cached.faces;
  const definition=parts[piece.kind],faces=[];
  const light=[-.37,-.47,.80],orientation=piece.mirrored?-1:1;
  for(const [branch,points] of trackPaths(piece).entries()){
    const geometry=trackSurfaces(points,trackOptions(definition,detail,branch));
    for(const {points,ink} of geometry){
      const world=points.map(point=>worldPoint(piece,point));
      const normal=unit(cross(...[world[1],world[2]].map(point=>point.map((value,i)=>value-world[0][i]))));
      const lightAmount=normal.reduce((sum,value,i)=>sum+orientation*value*light[i],0);
      const shade=ink==='dark'?-0.32:-0.08;
      const screen=clipHeight(world,cam).map(cam.project);
      if(screen.length<3)continue;
      const fill=hue(color,shade+.26*lightAmount);
      let shape=null;
      if(typeof Path2D==='function'){
        shape=new Path2D();tracePolygon(shape,screen);
      }
      faces.push({screen,shape,fill,depth:screen.reduce((sum,point)=>sum+point[2],0)/screen.length});
    }
  }
  faces.sort((a,b)=>a.depth-b.depth);
  projectedTracks.set(piece,{stamp,faces});
  return faces;
}
function drawSweptTrack(c,cam,piece,color,detail,balls){
  const faces=projectedTrack(cam,piece,color,detail);
  const rolling=balls.map(ball=>({ball,depth:cam.project(marblePosition(ball,marbleElevation))[2]})).sort((a,b)=>a.depth-b.depth);
  let i=0;
  c.lineWidth=.4;
  for(const face of faces){
    while(i<rolling.length&&rolling[i].depth<face.depth)drawBall(c,cam,rolling[i++].ball);
    if(face.shape){
      c.fillStyle=face.fill;c.fill(face.shape);
      c.strokeStyle=face.fill;c.stroke(face.shape);
    }else polygon(c,face.screen,face.fill,face.fill,.4);
  }
  while(i<rolling.length)drawBall(c,cam,rolling[i++].ball);
}
const styleFor=(piece,view,index)=>{
  const zone=view.support!=='inherit'&&index.supports?.has(piece.id)?'support':
    piece.z>view.layer?'above':piece.z<view.layer?'below':null;
  return zone?{style:view[zone],opacity:view[zone+'Opacity'],zone}:{style:'solid',opacity:100,zone:null};
};
function drawPiece(c,cam,piece,color,style,balls=[]){
  if(style==='hidden')return;
  if(style==='outline'){
    c.save();c.setLineDash([3,3]);c.globalAlpha=.73;
    if(parts[piece.kind].brick)localPoly(c,cam,piece,brickTop(piece),'#b3cae831','#53658c',1.4);
    else for(const vertices of trackPaths(piece)){
      const world=vertices.map(point=>worldPoint(piece,point));
      if(!cam.cutaway)path(c,world.map(cam.project),'#53658c',Math.max(1.5,cam.scale*.055));
      else for(let i=1;i<world.length;i++){
        const segment=clipHeight([world[i-1],world[i]],cam);
        if(segment.length>=2)path(c,segment.map(cam.project),'#53658c',Math.max(1.5,cam.scale*.055));
      }
    }
    c.restore();return;
  }
  const definition=parts[piece.kind],detail=cam.scale>=28;
  const machine=machineFaces(piece,detail);
  if(machine){
    const faces=definition.type==='elevator'?[...machine,...liftPlatform(piece.liftHeight??0)]:machine;
    paintMachineFaces(c,cam,piece,faces,color);
    return;
  }
  if(definition.type==='gather')paintMachineFaces(c,cam,piece,gatherMount,color);
  if(definition.tightTurn||(cam.below||cam.cutaway)&&!definition.brick||['loop','stackedTurn','split','gather','spiral'].includes(definition.type)||piece.kind==='down'){
    drawSweptTrack(c,cam,piece,color,cam.scale>=40,balls);
    return;
  }
  if(cam.scale<24&&!cam.below&&!['redirect','drop','belt','bumper'].includes(definition.type)){
    if(!definition.brick){
      for(const points of trackPaths(piece)){
        const track=points.map(point=>cam.project(worldPoint(piece,point)));
        path(c,track,hue(color,-.24),cam.scale*.65);
        path(c,track,color,cam.scale*.32);
      }
      return;
    }
    const top=brickHull.map(v=>cam.project(worldPoint(piece,v)));
    if(!cam.top){
      const lower=brickHull.map(([x,y])=>cam.project(worldPoint(piece,[x,y,piece.kind==='dropPoint'?-.16:-1])));
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        if(top[i][0]>top[j][0])polygon(c,[top[i],top[j],lower[j],lower[i]],hue(color,i%2?-.17:-.29));
      }
    }
    polygon(c,top,color);
    if(definition.points){
      const groove=definition.points.map(v=>cam.project(worldPoint(piece,v)));
      path(c,groove,hue(color,-.31),Math.max(1,cam.scale*.21));
    }else{
      const center=cam.project(worldPoint(piece,[0,0,0]));
      ellipse(c,center[0],center[1],cam.scale*.20,cam.scale*(cam.top?.20:.11),hue(color,-.35));
    }
    return;
  }
  if(definition.brick)drawBrick(c,cam,piece,color);
  else for(const points of trackPaths(piece))drawRibbon(c,cam,piece,points,color);
  if(definition.type==='belt')paintMachineFaces(c,cam,piece,beltFaces(definition),'#68818d');
  if(definition.type==='bumper')paintMachineFaces(c,cam,piece,bumperFaces,color);
}
function marker(c,pt,state,scale,hover){
  const [x,y]=pt;
  if(state==='joined'){
    ellipse(c,x,y,clamp(scale*.048,2,4.5),clamp(scale*.048,2,4.5),'#008968','#defbf0',1);
    return;
  }
  const radius=clamp(scale*.092,5.5,9)+(hover?2:0);
  const color=state==='blocked'?'#b72e50':state==='ignored'?'#676d88':'#9a6808';
  const back=state==='blocked'?'#ffe0e7':state==='ignored'?'#eff0fa':'#fff4c6';
  ellipse(c,x,y,radius,radius,back,color,1.35);
  c.lineCap='round';
  if(state==='blocked'){
    path(c,[[x-2.5,y-2.5],[x+2.5,y+2.5]],color,1.45);
    path(c,[[x-2.5,y+2.5],[x+2.5,y-2.5]],color,1.45);
  }else if(state==='ignored')path(c,[[x-2.7,y],[x+2.7,y]],color,1.3);
  else ellipse(c,x,y,2.2,2.2,undefined,color,1.3);
}
function footprintColumns(piece){
  const columns=new Map();
  for(const [x,y,z] of cellsFor(piece)){
    const cell=key(x,y,0),column=columns.get(cell);
    if(column){column.bottom=Math.min(column.bottom,z);column.top=Math.max(column.top,z+1);}
    else columns.set(cell,{x,y,bottom:z,top:z+1});
  }
  return columns;
}
function focusFootprint(piece,index){
  const columns=footprintColumns(piece),below=new Set();
  if(piece.guides.below!=='inherit'){
    for(const other of index.byId.values()){
      if(other.id===piece.id)continue;
      if(cellsFor(other).some(([x,y,z])=>z<(columns.get(key(x,y,0))?.bottom??-Infinity)))below.add(other.id);
    }
  }
  return {piece,index,below};
}
export function footprintCorners(piece){
  const columns=footprintColumns(piece),corners=new Map();
  for(const {x,y,top} of columns.values()){
    for(const u of [-1,1])for(const v of [-1,1]){
      const adjacentX=columns.get(key(x+u,y,0))?.top===top;
      const adjacentY=columns.get(key(x,y+v,0))?.top===top;
      const diagonal=columns.get(key(x+u,y+v,0))?.top===top;
      if(adjacentX!==adjacentY||(adjacentX&&adjacentY&&diagonal))continue;
      const corner=[x+u*.5,y+v*.5,top];
      corners.set(key(...corner),corner);
    }
  }
  return [...corners.values()];
}
function buildVerticalGuides(cam,anchors,view,width,height){
  return [-1,1].flatMap(direction=>{
    if(!(direction<0?view.guideDown:view.guideUp))return [];
    const segments=[],dots=[],levelDepth=view.guideLength;
    for(const [x,y,z] of anchors){
      const from=cam.project([x,y,z]),to=cam.project([x,y,z+direction*levelDepth]);
      if(from[0]<-4||from[0]>width+4||Math.max(from[1],to[1])<-4||Math.min(from[1],to[1])>height+4)continue;
      if(!cam.top){
        segments.push([from,to]);
        if(cam.scale>=20){
          for(let step=1;step<=levelDepth;step++){
            const mark=cam.project([x,y,z+step*direction]);
            segments.push([[mark[0]-2.5,mark[1]],[mark[0]+2.5,mark[1]]]);
          }
        }
      }
      dots.push(from);
    }
    return [{segments,dots,direction,color:direction<0?'#6247a2':'#147c8b'}];
  });
}
function drawVerticalGuides(c,groups,scale){
  c.save();
  c.globalAlpha=scale<20?.44:.66;
  c.lineWidth=scale<20?1:1.3;
  c.setLineDash([4,4]);
  for(const {segments,dots,color,direction} of groups){
    c.strokeStyle=color;
    c.beginPath();
    for(const [[x1,y1],[x2,y2]] of segments){c.moveTo(x1,y1);c.lineTo(x2,y2);}
    c.stroke();
    c.fillStyle=color;
    const radius=(scale<20?1.3:2.1)*(direction>0&&groups.length===2?.56:1);
    c.beginPath();
    for(const [x,y] of dots){c.moveTo(x+radius,y);c.arc(x,y,radius,0,Math.PI*2);}
    c.fill();
  }
  c.restore();
}
export function alignmentGeometry(piece,layer,cam,width,height){
  const z=layer+1.015;
  const cells=cellsFor(piece).filter(cell=>cell[2]===layer);
  if(cam.edgeOn){
    const [,y]=cam.project([piece.x,piece.y,z]);
    return {rows:cells.length?[[[0,y],[width,y]]]:[],columns:[]};
  }
  const bounds=[[-20,-20],[width+20,-20],[width+20,height+20],[-20,height+20]].map(point=>cam.unproject(...point,z));
  const [minX,minY]=[0,1].map(i=>Math.min(...bounds.map(point=>point[i])));
  const [maxX,maxY]=[0,1].map(i=>Math.max(...bounds.map(point=>point[i])));
  return {
    rows:[...new Set(cells.map(cell=>cell[1]))].map(y=>[cam.project([minX,y,z]),cam.project([maxX,y,z])]),
    columns:[...new Set(cells.map(cell=>cell[0]))].map(x=>[cam.project([x,minY,z]),cam.project([x,maxY,z])])
  };
}
function drawAlignmentGuides(c,cam,piece,layer,width,height){
  const {rows,columns}=alignmentGeometry(piece,layer,cam,width,height);
  c.save();
  c.globalAlpha=.77;c.setLineDash([8,5]);
  for(const points of rows)path(c,points,'#ab650d',1.6);
  for(const points of columns)path(c,points,'#247ba3',1.6);
  c.restore();
}
function layerHighlights(cam,pieces,layer,excludedId,top){
  const seen=new Set(),polygons=[];
  for(const {piece} of pieces){
    if(piece.id===excludedId)continue;
    for(const [x,y,z] of cellsFor(piece)){
      if(z!==layer)continue;
      const id=key(x,y,z);
      if(seen.has(id))continue;
      seen.add(id);
      const corners=[[-.44,-.44],[.44,-.44],[.44,.44],[-.44,.44]].map(([u,v])=>cam.project([x+u,y+v,z+(top?1.018:.018)]));
      polygons.push(corners);
    }
  }
  return polygons;
}
function drawLayerHighlight(c,polygons,top){
  c.save();
  c.beginPath();
  for(const corners of polygons)tracePolygon(c,corners);
  c.fillStyle=top?'#73ffd234':'#a797ff40';c.fill();
  c.strokeStyle=top?'#008c75':'#7658d1';c.lineWidth=2.1;c.stroke();
  c.restore();
}
function framePiece(c,cam,piece,state,guideColor){
  const color=guideColor??(state==='invalid'?'#d93559':state==='preview'?'#6b5fea':'#6549db');
  c.save();c.lineJoin='round';c.setLineDash(state==='selected'?[]:[5,4]);
  for(const [x,y,z] of localShape(piece).cells){
    const h=parts[piece.kind].brick?z-.986:z+.01;
    const corners=[[-.46,-.46],[.46,-.46],[.46,.46],[-.46,.46]].map(([u,v])=>cam.project(worldPoint(piece,[x+u,y+v,h])));
    if(cam.edgeOn){
      const [px,py]=cam.project(worldPoint(piece,[x,y,z-.5]));
      const halfWidth=(Math.abs(cam.right[0])+Math.abs(cam.right[1]))*cam.scale*.46;
      const halfHeight=cam.scale*.46;
      polygon(c,[[px-halfWidth,py-halfHeight],[px+halfWidth,py-halfHeight],[px+halfWidth,py+halfHeight],[px-halfWidth,py+halfHeight]],
        state==='invalid'?'#f34b702c':undefined,color,state==='selected'?2.5:1.8);
      continue;
    }
    polygon(c,corners,state==='invalid'?'#f34b702c':undefined,color,state==='selected'?2.5:1.8);
  }
  c.restore();
}
function drawBall(c,cam,ball){
  const p=cam.project(marblePosition(ball,marbleElevation));
  const r=Math.max(1.15,cam.scale*MARBLE_RADIUS);
  if(!cam.top&&!cam.below&&ball.mode!=='fall'&&parts[ball.piece.kind].type!=='loop')ellipse(c,p[0],p[1]+r*.76,r*.94,r*.26,'#28224640');
  glass(c,p[0],p[1],r,ball.color);
}
const contains=(pts,x,y)=>pts.reduce((hit,[xi,yi],i)=>{
  const [xj,yj]=pts[(i+pts.length-1)%pts.length];
  return (yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi?!hit:hit;
},false);
function faceDepth(polygon,x,y){
  if(!contains(polygon,x,y))return -Infinity;
  const [a,b,c]=polygon;
  const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1];
  const determinant=ux*vy-uy*vx;
  if(Math.abs(determinant)<1e-8)return -Infinity;
  const u=((x-a[0])*vy-(y-a[1])*vx)/determinant;
  const v=(ux*(y-a[1])-uy*(x-a[0]))/determinant;
  return a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);
}
function pathDepth(points,x,y,radius){
  let nearest=Infinity,depth=-Infinity;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b[0]-a[0],dy=b[1]-a[1];
    const length=dx*dx+dy*dy;
    const t=length?clamp(((x-a[0])*dx+(y-a[1])*dy)/length,0,1):a[2]>b[2]?0:1;
    const distance=(x-a[0]-dx*t)**2+(y-a[1]-dy*t)**2;
    const sample=a[2]+(b[2]-a[2])*t;
    if(distance<=radius**2&&(distance<nearest||distance===nearest&&sample>depth)){
      nearest=distance;depth=sample;
    }
  }
  return depth;
}
// Place a marble after its exposed groove, even at the end of a long piece whose
// centre sorts in front of the ball. A brick physically over the marble still covers it.
export function marbleDrawSlot(ball,index,cam,drawables,pieceSlots){
  const [x,y,z]=ball.pos;
  const depth=cam.project(marblePosition(ball,marbleElevation))[2];
  let left=0,right=drawables.length;
  while(left<right){
    const middle=(left+right)>>>1;
    if(drawables[middle].depth<=depth)left=middle+1;
    else right=middle;
  }
  let slot=left;
  if(cam.below)return slot;
  if(ball.mode!=='fall'){
    const support=pieceSlots.get(ball.piece.id);
    if(support!==undefined)slot=Math.max(slot,support+1);
    for(const portIndex of [ball.entry,ball.exit]){
      if(portIndex===undefined)continue;
      const port=portFor(ball.piece,portIndex);
      if(Math.hypot(x-port.at[0],y-port.at[1],z-port.at[2])>MARBLE_RADIUS*1.45)continue;
      const neighbor=pieceSlots.get(connects(port,index)?.piece.id);
      if(neighbor!==undefined)slot=Math.max(slot,neighbor+1);
    }
  }
  const layer=Math.ceil(z-.045);
  if(layer<z+MARBLE_RADIUS*2){
    const candidate=index.cells.get(key(Math.round(x),Math.round(y),layer));
    const cover=pieceSlots.get(candidate?.id);
    if(cover!==undefined&&candidate.id!==ball.piece.id&&parts[candidate.kind].brick&&
       ['solid','dim'].includes(drawables[cover].style)){
      slot=Math.min(slot,cover);
    }
  }
  if(ball.mode==='fall'&&ball.piece.kind==='fall'){
    const shaft=pieceSlots.get(ball.piece.id);
    if(shaft!==undefined&&z<ball.piece.z+1-.03&&Math.hypot(x-ball.piece.x,y-ball.piece.y)<.25&&z>ball.piece.z-.12){
      slot=Math.min(slot,shaft);
    }
  }
  return slot;
}
export class Board {
  constructor(canvas){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');this.hit=[];
    const host=canvas.parentElement;
    this.background=host?.querySelector('#terrain');
    this.geometry=host?.querySelector('#geometry');
    this.bg=this.background?.getContext('2d');
    this.restoreRenderer();
  }
  restoreRenderer(){
    this.gpu=createGpu(this.geometry);
    this.renderer=this.gpu?'WebGL 2':'Canvas 2D';
    if(this.geometry)this.geometry.hidden=!this.gpu;
  }
  size(){
    const box=this.canvas.getBoundingClientRect();
    this.width=box.width;this.height=box.height;
    const dpr=Math.min(1.75,window.devicePixelRatio||1);
    const w=Math.round(box.width*dpr),h=Math.round(box.height*dpr);
    for(const layer of [this.canvas,this.background,this.geometry]){
      if(layer&&(layer.width!==w||layer.height!==h)){layer.width=w;layer.height=h;}
    }
    this.ctx.setTransform(dpr,0,0,dpr,0,0);
    this.bg?.setTransform(dpr,0,0,dpr,0,0);
  }
  sceneBackground(c,world,cam,view,preview,effects){
    const plane=effects.plane??view.layer,showPlane=view.planeStyle!=='off'&&(!preview?.stack||cam.cutaway);
    const stamp=[this.width,this.height,this.canvas.width,world.theme,cam.key,plane,showPlane,view.planeStyle,view.upperPlane,view.lowerPlane,cam.edgeOn?view.sliceAnchor?.join(','):''].join('|');
    if(this.bg&&this.backgroundStamp===stamp)return;
    this.backgroundStamp=stamp;
    const layer=this.bg??c;
    backdrop(layer,this.width,this.height,world.theme);
    if(cam.edgeOn){
      if(showPlane)elevationGrid(layer,cam,this.width,this.height,{...view,theme:world.theme,layer:plane});
      return;
    }
    layerPlane(layer,cam,this.width,this.height,{...view,layer:plane,theme:world.theme,showPlane,planeStyle:cam.cutaway?'solid':view.planeStyle});
    for(const [offset,planeStyle] of [[-1,view.lowerPlane],[1,view.upperPlane]]){
      if(!planeStyle||planeStyle==='off')continue;
      layer.save();layer.globalAlpha=planeStyle==='tint'?.36:.55;
      layerPlane(layer,cam,this.width,this.height,{...view,layer:plane+offset,theme:world.theme,showPlane:true,planeStyle});
      layer.restore();
    }
  }
  viewItems(world,index,view,cam,effects){
    const stamp=[this.width,this.height,cam.key,cam.clip,view.layer,view.above,view.below,view.support,view.aboveOpacity,view.belowOpacity,view.supportOpacity,effects.focus?.piece.id,effects.focus?.piece.guides?.opacity].join('|');
    const active=!!(effects.pieces?.size||effects.exiting?.length||effects.above!==undefined||effects.dragging||effects.moving||effects.paint||effects.lifts?.size);
    if(!active&&this.viewCache?.stamp===stamp&&this.viewCache.index===index)return this.viewCache;
    const make=(piece,visual,pickable)=>{
      if(cam.cutaway&&!cellsFor(piece).some(([, , z])=>z>=cam.clip[0]&&z<cam.clip[1]))return null;
      const below=effects.focus?.below.has(piece.id)?effects.focus.piece.guides:null;
      const override=below&&below.below!=='inherit'?below.below:null;
      const preference=styleFor(piece,view,index);
      const style=override==='tint'||override==='highlight'?'solid':override??preference.style;
      const fading=!override&&preference.zone==='above'&&effects.above!==undefined;
      if(style==='hidden'&&!fading)return null;
      const [x,y,depth]=cam.project(centerOf(visual)),pad=cam.scale*4;
      if(x<-pad||x>this.width+pad||y<-pad||y>this.height+pad)return null;
      const color=below?.below==='tint'?below.color:
        effects.paint?.ids.has(piece.id)?effects.paint.color:pieceColor(world,piece);
      const opacity=fading?effects.above:transparentStyle(style)?(override?below.opacity??25:preference.opacity)/100:1;
      const moving=piece.id===effects.dragging||effects.moving?.has(piece.id);
      const alpha=opacity*(visual.alpha??1)*(moving?.28:1);
      return {piece,visual,style,x,y,depth,pickable,color:style==='dim'?hue(color,-.38):color,alpha};
    };
    const drawables=[];
    for(const piece of world.pieces){
      const visual=effects.pieces?.get(piece.id)??piece;
      const liftHeight=effects.lifts?.get(piece.id);
      const item=make(piece,liftHeight===undefined?visual:{...visual,liftHeight},true);
      if(item)drawables.push(item);
    }
    for(const visual of effects.exiting??[]){
      const item=make(visual,visual,false);
      if(item)drawables.push(item);
    }
    drawables.sort((a,b)=>a.depth-b.depth);
    const hit=drawables.filter(item=>item.pickable&&item.style!=='hidden'&&item.alpha>0);
    const pieceSlots=new Map();
    drawables.forEach((item,i)=>{if(item.pickable)pieceSlots.set(item.piece.id,i);});
    const model={
      stamp,index,drawables,hit,pieceSlots,
      solids:drawables.filter(item=>item.style!=='outline'&&item.alpha>0).map(item=>({piece:item.visual,color:item.color,alpha:item.alpha,blend:item.style==='transparent',depth:item.depth})),
      outlines:drawables.filter(item=>item.style==='outline')
    };
    model.elevators=model.solids.filter(item=>item.piece.kind==='elevator');
    if(!active)this.viewCache=model;
    return model;
  }
  drawCanvasPieces(c,cam,model,balls,index){
    const paint=(context,{visual,style,alpha,color},rolling=[])=>{
      context.save();context.globalAlpha=alpha;
      drawPiece(context,cam,visual,color,style==='hidden'?'solid':style,rolling);
      context.restore();
    };
    let clip;
    // At a fixed camera, reuse the board raster and only composite the region
    // around moving marbles. Replay that region in the original depth order.
    if(balls.length&&model.drawables.length>300&&model===this.viewCache&&this.bg){
      this.pieceRaster??=typeof OffscreenCanvas==='function'?new OffscreenCanvas(1,1):document.createElement('canvas');
      const raster=this.pieceRaster;
      if(this.rasterModel!==model||raster.width!==this.canvas.width||raster.height!==this.canvas.height){
        raster.width=this.canvas.width;raster.height=this.canvas.height;
        const context=raster.getContext('2d');
        context.setTransform(raster.width/this.width,0,0,raster.height/this.height,0,0);
        for(const item of model.drawables)paint(context,item);
        this.rasterModel=model;
      }
      const bounds=[Infinity,Infinity,-Infinity,-Infinity],padding=cam.scale*1.25+12;
      for(const ball of balls){
        const [x,y]=cam.project(marblePosition(ball,marbleElevation));
        bounds[0]=Math.min(bounds[0],x-padding);bounds[1]=Math.min(bounds[1],y-padding);
        bounds[2]=Math.max(bounds[2],x+padding);bounds[3]=Math.max(bounds[3],y+padding);
      }
      const [left,top,right,bottom]=bounds;
      c.drawImage(raster,0,0,this.width,this.height);
      if(left>this.width||top>this.height||right<0||bottom<0)return;
      const box=[Math.max(0,Math.floor(left)),Math.max(0,Math.floor(top)),Math.min(this.width,Math.ceil(right)),Math.min(this.height,Math.ceil(bottom))];
      c.save();c.beginPath();c.rect(box[0],box[1],box[2]-box[0],box[3]-box[1]);c.clip();
      c.clearRect(0,0,this.width,this.height);
      clip=box;
    }
    const groups=new Map(),loopBalls=new Map();
    for(const ball of balls){
      const host=model.drawables[model.pieceSlots.get(ball.piece.id)];
      if(ball.mode==='route'&&parts[ball.piece.kind].type==='loop'&&host&&['solid','dim','transparent','dithered'].includes(host.style)){
        if(!loopBalls.has(ball.piece.id))loopBalls.set(ball.piece.id,[]);
        loopBalls.get(ball.piece.id).push(ball);
        continue;
      }
      const slot=marbleDrawSlot(ball,index,cam,model.drawables,model.pieceSlots);
      if(!groups.has(slot))groups.set(slot,[]);
      groups.get(slot).push(ball);
    }
    const pad=cam.scale*4;
    for(let i=0;i<=model.drawables.length;i++){
      const group=groups.get(i);
      if(group){
        group.sort((a,b)=>cam.project(a.pos)[2]-cam.project(b.pos)[2]);
        for(const ball of group)drawBall(c,cam,ball);
      }
      const item=model.drawables[i];
      if(item&&(!clip||item.x+pad>=clip[0]&&item.x-pad<=clip[2]&&item.y+pad>=clip[1]&&item.y-pad<=clip[3])){
        paint(c,item,loopBalls.get(item.piece.id));
      }
    }
    if(clip)c.restore();
  }
  worldGuides(c,cam,view,model){
    if(!view.guideUp&&!view.guideDown)return;
    const {index}=model,stamp=[view.guideUp,view.guideDown,view.guideLength].join(':');
    if(this.guideAnchors?.index!==index)this.guideAnchors={index,byPiece:new Map()};
    if(this.projectedGuides?.model!==model||this.projectedGuides.stamp!==stamp){
      const anchors=new Map(),{byPiece}=this.guideAnchors;
      for(const {piece} of model.hit){
        if(!byPiece.has(piece.id))byPiece.set(piece.id,footprintCorners(piece));
        for(const point of byPiece.get(piece.id)){
          anchors.set(cam.top?key(point[0],point[1],0):key(...point),point);
        }
      }
      const groups=buildVerticalGuides(cam,[...anchors.values()],view,this.width,this.height);
      this.projectedGuides={model,stamp,groups};
    }
    drawVerticalGuides(c,this.projectedGuides.groups,cam.scale);
  }
  draw(world,index,view,run,preview,selected,hoverPort,effects={}){
    if(!this.width||!this.height)return;
    const c=this.ctx;
    const cam=camera(this.width,this.height,view);
    cam.clip=planeLimits(view);cam.cutaway=cam.clip[0]!==-30002||cam.clip[1]!==30002;this.cam=cam;
    if(this.bg)c.clearRect(0,0,this.width,this.height);
    this.sceneBackground(c,world,cam,view,preview,effects);
    if(selected?.guides){
      if(this.focusCache?.piece!==selected||this.focusCache?.index!==index)this.focusCache=focusFootprint(selected,index);
      effects.focus=this.focusCache;
    }
    const liftHeights=run?.lifts.size?new Map([...run.lifts.keys()].map(id=>[id,run.liftHeight(id)])):null;
    if(this.renderer==='Canvas 2D')effects.lifts=liftHeights;
    const model=this.viewItems(world,index,view,cam,effects);
    this.hit=model.hit;
    const previewParts=preview?.pieces??(preview?[preview.piece]:[]);
    const balls=(run?.balls??[]).filter(ball=>!cam.cutaway||ball.pos[2]>=cam.clip[0]&&ball.pos[2]<=cam.clip[1]);
    let gpu=false;
    if(this.gpu){
      const ghosts=previewParts.map(piece=>({piece,color:preview.valid?pieceColor(world,piece):'#eb5a7e',alpha:preview.valid?.64:.48}));
      gpu=this.gpu.draw(cam,this.width,this.height,model,model.solids,ghosts,balls,liftHeights);
      this.geometry.hidden=!gpu;
      this.renderer=gpu?'WebGL 2':'Canvas 2D';
    }
    if(gpu){
      for(const item of model.outlines)drawPiece(c,cam,item.visual,item.color,'outline');
    }else{
      this.drawCanvasPieces(c,cam,model,balls,index);
      if(preview){
        c.save();c.globalAlpha=preview.valid?.7:.52;
        for(const piece of previewParts)drawPiece(c,cam,piece,preview.valid?pieceColor(world,piece):'#eb5a7e','solid');
        c.restore();
      }
    }
    if(effects.focus?.piece.guides.below==='highlight'){
      for(const {piece,visual} of this.hit){
        if(effects.focus.below.has(piece.id))framePiece(c,cam,visual,'selected',effects.focus.piece.guides.color);
      }
    }
    this.worldGuides(c,cam,view,model);
    const alignment=selected??preview?.piece,layer=alignment?.z??view.layer;
    if(view.highlightLayer||view.highlightLayerBottom){
      const id=alignment?.id;
      if(this.layerHighlights?.model!==model||this.layerHighlights.layer!==layer||this.layerHighlights.id!==id){
        this.layerHighlights={model,layer,id,top:layerHighlights(cam,model.hit,layer,id,true),bottom:layerHighlights(cam,model.hit,layer,id,false)};
      }
      if(view.highlightLayerBottom)drawLayerHighlight(c,this.layerHighlights.bottom,false);
      if(view.highlightLayer)drawLayerHighlight(c,this.layerHighlights.top,true);
    }
    if(view.alignmentGuides&&alignment)drawAlignmentGuides(c,cam,alignment,layer,this.width,this.height);
    if(selected)framePiece(c,cam,effects.pieces?.get(selected.id)??selected,'selected');
    if(effects.selected?.size)for(const {piece} of this.hit){
      if(effects.selected.has(piece.id))framePiece(c,cam,piece,'selected');
    }
    if(preview)for(const piece of previewParts)framePiece(c,cam,piece,preview.valid?'preview':'invalid');
    for(const piece of [...(selected?[selected]:[]),...previewParts]){
      const seat=parts[piece.kind].mount;
      if(!seat)continue;
      const position=worldPoint(piece,seat);
      const support=index.cells.get(key(position[0],position[1],position[2]-1));
      const seated=support&&parts[support.kind].brick;
      const corners=[[-.28,-.28],[.28,-.28],[.28,.28],[-.28,.28]].map(([x,y])=>cam.project(worldPoint(piece,[seat[0]+x,seat[1]+y,seat[2]+.016])));
      c.save();c.setLineDash(seated?[]:[3,3]);
      polygon(c,corners,seated?'#50d6b57a':'#3c3a831c',seated?'#1b9d83':'#6051bd',2);
      c.restore();
    }
    if(selected&&(selected.kind==='portalIn'||selected.kind==='portalOut')){
      const related=selected.kind==='portalIn'?[index.byId.get(selected.portalTo)]:
        world.pieces.filter(piece=>piece.kind==='portalIn'&&piece.portalTo===selected.id);
      c.save();c.setLineDash([5,5]);
      for(const partner of related){
        if(!partner||partner.kind===selected.kind)continue;
        const a=cam.project(worldPoint(selected,[0,0,.08])),b=cam.project(worldPoint(partner,[0,0,.08]));
        path(c,[a,b],'#7d55d1',2);
        ellipse(c,b[0],b[1],6,6,'#f4e4ff','#7d55d1',1.4);
      }
      c.restore();
    }
    this.targets=[];
    if(view.connections||view.placing||preview){
      const seen=new Set();
      for(const {piece,style} of this.hit){
        if(style!=='solid'&&piece.z!==view.layer&&!view.connections)continue;
        for(const port of portsFor(piece)){
          if(!port.active||cam.cutaway&&(port.at[2]<cam.clip[0]||port.at[2]>cam.clip[1]))continue;
          const state=portDisplayState(port,index);
          if(state==='closed'||(state==='ignored'&&!view.showIgnored))continue;
          const point=cam.project([port.at[0],port.at[1],port.at[2]+.115]);
          const mark=port.at.join(',');
          if(view.placing)this.targets.push({port,state,point});
          if(!(view.connections||view.placing&&state!=='joined')||seen.has(mark))continue;
          seen.add(mark);marker(c,point,state,cam.scale,port.piece.id===hoverPort?.piece.id&&port.index===hoverPort.index);
        }
      }
      if(preview?.valid){
        for(const port of portsFor(preview.piece)){
          const state=portDisplayState(port,index);
          if(state==='closed'||(state==='ignored'&&!view.showIgnored))continue;
          const point=cam.project([port.at[0],port.at[1],port.at[2]+.12]);
          marker(c,point,state,cam.scale,true);
        }
      }
    }
    for(const {at,state} of effects.flashing??[]){
      const point=cam.project([at[0],at[1],at[2]+.12]);
      c.save();
      c.globalAlpha=Math.min(1,effects.pulse*2);
      marker(c,point,state,cam.scale,true);
      ellipse(c,point[0],point[1],(state==='joined'?5:10)+(1-effects.pulse)*13,(state==='joined'?5:10)+(1-effects.pulse)*13,undefined,state==='joined'?'#269f80':'#a96919',1.4);
      c.restore();
    }
  }
  pickGrid(){
    if(this.pickCache?.hit===this.hit)return this.pickCache.grid;
    const grid=new Map(),{cam}=this,order=[...this.hit].reverse();
    const ordered=[...order.filter(i=>i.style==='solid'||i.style==='dim'),...order.filter(i=>transparentStyle(i.style)||i.style==='outline')];
    for(const {piece,visual,style} of ordered){
      const definition=parts[piece.kind];
      const polygons=[],paths=[];
      if(definition.brick){
        const localTop=brickTop(piece);
        const top=localTop.map(point=>cam.project(worldPoint(visual,point)));
        if(!cam.below)polygons.push(top);
        if(!cam.top){
          const shape=localTop.map(([x,y])=>cam.project(worldPoint(visual,[x,y,piece.kind==='dropPoint'?-.16:-1])));
          for(let i=0;i<4;i++){
            const j=(i+1)%4;
            polygons.push([top[i],top[j],shape[j],shape[i]]);
          }
          if(cam.below)polygons.push(shape);
        }else if(cam.below){
          polygons.push(localTop.map(([x,y])=>cam.project(worldPoint(visual,[x,y,piece.kind==='dropPoint'?-.16:-1]))));
        }
        if(definition.type==='elevator')polygons.push(localTop.map(([x,y])=>cam.project(worldPoint(visual,[x,y,1.12]))));
      }else for(const points of trackPaths(visual))paths.push(points.map(point=>cam.project(worldPoint(visual,point))));
      const radius=polygons.length?0:Math.max(6,cam.scale*.30);
      let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
      for(const [x,y] of polygons.length?polygons.flat():paths.flat()){
        left=Math.min(left,x-radius);right=Math.max(right,x+radius);
        top=Math.min(top,y-radius);bottom=Math.max(bottom,y+radius);
      }
      const entry={piece,paths,polygons,radius,solid:style==='solid'||style==='dim'};
      for(let y=Math.floor(top/64);y<=Math.floor(bottom/64);y++){
        for(let x=Math.floor(left/64);x<=Math.floor(right/64);x++){
          const key=x+':'+y;
          if(!grid.has(key))grid.set(key,[]);
          grid.get(key).push(entry);
        }
      }
    }
    this.pickCache={hit:this.hit,grid};
    return grid;
  }
  closestPieceToCenter(){
    const cx=this.width*.5,cy=this.height*.5;
    let closest,distance=Infinity;
    for(const item of this.hit){
      const {x,y}=item;
      if(x<0||x>this.width||y<0||y>this.height)continue;
      const next=(x-cx)**2+(y-cy)**2;
      if(next<=distance){closest=item;distance=next;}
    }
    return closest?{id:closest.piece.id,target:centerOf(closest.visual)}:null;
  }
  at(x,y){
    if(!this.cam)return undefined;
    const bucket=this.pickGrid().get(Math.floor(x/64)+':'+Math.floor(y/64))??[];
    let picked,nearest=-Infinity;
    for(const entry of bucket){
      const {paths,polygons,radius,solid}=entry;
      if(picked?.solid&&!solid)break;
      const depth=polygons.length?Math.max(...polygons.map(polygon=>faceDepth(polygon,x,y))):
        Math.max(...paths.map(chain=>pathDepth(chain,x,y,radius)));
      if(depth>nearest){picked=entry;nearest=depth;}
    }
    return picked?.piece;
  }
  portAt(x,y){
    const max=Math.min(19,Math.max(11,(this.cam?.scale??44)*.20));
    let shortest=max, target;
    for(const item of this.targets??[]){
      const distance=Math.hypot(x-item.point[0],y-item.point[1]);
      if(distance<=shortest){target=item.port;shortest=distance;}
    }
    return target;
  }
}
export function drawIcon(canvas,kind,color,variant={}){
  const dpr=2,w=100,h=60;canvas.width=w*dpr;canvas.height=h*dpr;
  const c=canvas.getContext('2d');c.scale(dpr,dpr);
  const piece={kind,x:0,y:0,z:0,r:0,mask:15,exits:15,dropDirection:-1,...variant};
  const isBrick=parts[kind].brick;
  const singleBrick=isBrick&&!parts[kind].plateSize&&kind!=='elevator';
  const scale=singleBrick?32:clamp(77/Math.max(1.6,Math.sqrt(cellsFor(piece).length)*1.52),18,39);
  const view={scale,rotation:0,top:false,panX:0,panY:0};
  const base=camera(w,h,view), center=base.project(centerOf(piece));
  view.panX=w*.5-center[0];view.panY=h*(singleBrick?.33:.47)-center[1];
  const cam=camera(w,h,view);
  drawPiece(c,cam,piece,color,'solid');
}
