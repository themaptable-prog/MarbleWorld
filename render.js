import { parts, worldPoint as gridPoint, cellsFor, portFor, portsFor, connects, portDisplayState, active, pieceColor, rotate, clamp, key, MARBLE_RADIUS } from './world.js';

function worldPoint(piece,point){
  if(piece.visualRotation===undefined)return gridPoint(piece,point);
  const angle=piece.visualRotation*Math.PI/2;
  const cos=Math.cos(angle),sin=Math.sin(angle),[x,y,z]=point;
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
export function camera(width,height,view){
  const scale=view.scale;
  const cx=width*.5+view.panX,cy=height*.565+view.panY;
  const project=([x,y,z])=>{
    const [u,v]=rotate(x,y,view.rotation);
    if(view.top)return [cx+u*scale,cy+v*scale,z];
    return [cx+(u-v)*.8660254*scale,cy+((u+v)*.465-z*.94)*scale,(u+v)*.665+z*.73];
  };
  const unproject=(sx,sy,z)=>{
    if(view.top)return rotate((sx-cx)/scale,(sy-cy)/scale,-view.rotation);
    const diff=(sx-cx)/(.8660254*scale),sum=((sy-cy)/scale+z*.94)/.465;
    return rotate((sum+diff)/2,(sum-diff)/2,-view.rotation);
  };
  return {project,unproject,scale,top:view.top,rotation:view.rotation};
}
function layerPlane(c,cam,w,h,view){
  if(!view.showPlane)return;
  const z=view.layer-.012, [midX,midY]=cam.unproject(w*.5,h*.57,z);
  const radius=clamp(Math.ceil(Math.min(w,h)/cam.scale*.40),4,24);
  const x=Math.round(midX), y=Math.round(midY);
  const x0=x-radius-.5,x1=x+radius+.5,y0=y-radius-.5,y1=y+radius+.5;
  const corners=[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]].map(cam.project);
  const night=view.theme==='laser', dirt=view.theme==='construction';
  const plane=dirt?'#f1dbc3':night?'#4a4876':'#d9ebfc';
  const grid=dirt?'#d9bfa7':night?'#62618a':'#bad3eb';
  if(!cam.top){
    const thickness=corners.map(([px,py])=>[px,py+Math.min(7,cam.scale*.09)]);
    polygon(c,[...corners,...[...thickness].reverse()],'#465a921e');
    polygon(c,thickness,night?'#292849':dirt?'#c8a68a':'#8cb4d6');
  }
  polygon(c,corners,plane,night?'#8883b3':dirt?'#d6ac91':'#a4c3df',1.5);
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
const grooveWidth=.253;
const grooveDepth=.176;
const marbleElevation=MARBLE_RADIUS-grooveDepth;
const profile=Array.from({length:11},(_,index)=>{
  const angle=(index/10-.5)*Math.PI;
  return [grooveWidth*Math.sin(angle),-grooveDepth*Math.cos(angle)];
});

function faceShading(c,cam,piece,color){
  const ports=parts[piece.kind].ports;
  for(let i=0;i<4;i++){
    const [a,b]=sideFaces[i];
    const angle=(i-2+(piece.visualRotation??piece.r)+cam.rotation)*Math.PI/2;
    if(cam.top||Math.cos(angle)+Math.sin(angle)<=.0001)continue;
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
  return points.map(([x,y,z],i)=>{
    const prev=points[Math.max(0,i-1)],next=points[Math.min(i+1,points.length-1)];
    const dx=next[0]-prev[0],dy=next[1]-prev[1],d=Math.hypot(dx,dy)||1;
    return [x-dy/d*width,y+dx/d*width,z+zOffset];
  });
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
  const left=ribbonEdges(points,-.285,0),right=ribbonEdges(points,.285,0);
  const lowerLeft=ribbonEdges(points,-.285,-.215),lowerRight=ribbonEdges(points,.285,-.215);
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
const wellOpening=disk(.295,0);
function brickChannel(points){
  const mesh=channel(points);
  if(!mesh.aperture)mesh.aperture=mesh.cavity.map(([x,y])=>[x,y,0]);
  return mesh;
}
function drawWell(c,cam,piece,color,shaft){
  const profile=[wellOpening,disk(.244,-.13),disk(.226,-.19)];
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
  faceShading(c,cam,piece,color);
  if(well)drawWell(c,cam,piece,color,part.type==='fall');
  for(const mesh of meshes)paintTrough(c,cam,piece,mesh,color);
  if(well){
    const inside=disk(.232,-.13);
    localPoly(c,cam,piece,inside,part.type==='fall'?hue(color,-.72):hue(color,-.30));
    if(part.type==='redirect')localPoly(c,cam,piece,disk(.074,-.105),hue(color,.18),hue(color,-.36),.8);
  }
  cutTop(c,cam,piece,meshes,well?wellOpening:null,color);
  if(part.type==='redirect'){
    for(let i=0;i<4;i++){
      if(!(piece.exits&(1<<i)))continue;
      const [x,y]=part.ports[i].v,[tx,ty]=[-y*.16,x*.16];
      localPoly(c,cam,piece,[[x*.86,y*.86,-.115],[x*.62+tx,y*.62+ty,-.115],[x*.62-tx,y*.62-ty,-.115]],'#fff2c9');
    }
  }
  if(part.type==='starter')drawStarter(c,cam,piece,color);
  if(part.type==='catch')drawCatch(c,cam,piece,color);
}
function drawStarter(c,cam,piece,color){
  for(const [k,v] of [[.36,.33],[.32,.30]]){
    const fill=k>.34?hue(color,.30):hue(color,-.20);
    localPoly(c,cam,piece,[[-.48,-k,v],[.26,-k,v],[.26,k,v],[-.48,k,v]],fill,hue(color,-.20),1);
  }
  for(const [x,y,col] of [[-.29,-.15,'#fb7f8c'],[-.09,.13,'#a58df4']]){
    const projected=cam.project(worldPoint(piece,[x,y,.32]));
    glass(c,projected[0],projected[1],Math.max(2,cam.scale*.158),col,'plain',0);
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
function glass(c,x,y,r,color,effect,t){
  if(r<1)return;
  const gradient=c.createRadialGradient(x-r*.29,y-r*.38,r*.08,x,y,r);
  gradient.addColorStop(0,hue(color,.84));gradient.addColorStop(.43,effect==='galaxy'?hue(color,.12):hue(color,.22));gradient.addColorStop(.88,hue(color,-.26));gradient.addColorStop(1,hue(color,-.46));
  simpleCircle(c,x,y,r,gradient);
  c.save();c.beginPath();c.arc(x,y,r*.95,0,Math.PI*2);c.clip();
  if(effect==='galaxy'){
    c.save();c.translate(x,y);c.rotate(-.62+t*.12);
    for(let i=0;i<4;i++)ellipse(c,0,0,r*(.82-i*.15),r*(.37-i*.05),undefined,['#7de4ff6c','#f6a1ffab','#aaf4ffb0','#ffd4ffdb'][i],Math.max(.45,r*.09));
    c.restore();
    for(let n=0;n<10;n++){
      const a=n*2.39,d=r*(.23+(n%5)*.13);
      simpleCircle(c,x+Math.cos(a)*d,y+Math.sin(a)*d,Math.max(.4,r*(n%4===0?.105:.052)),'#fff6e9');
    }
  }else{
    c.beginPath();c.moveTo(x-r*1.08,y+r*.25);
    c.bezierCurveTo(x-r*.29,y+r*.83,x-.08*r,y-r*.64,x+r*1.12,y-r*.34);
    c.strokeStyle=hue(color,.66);c.lineWidth=Math.max(1,r*.23);c.stroke();
  }
  c.restore();
  c.save();c.translate(x-r*.34,y-r*.43);c.rotate(-.55);
  ellipse(c,0,0,r*.32,r*.155,'#ffffffe8');c.restore();
}
const piecePoints = piece => {
  const data=parts[piece.kind];
  if(!data.brick)return data.points.map(p=>worldPoint(piece,p));
  return brickHull.map(p=>worldPoint(piece,p));
};
function centerOf(piece){
  const points=piecePoints(piece);
  return points.reduce(([x,y,z],v)=>[x+v[0]/points.length,y+v[1]/points.length,z+v[2]/points.length],[0,0,0]);
}
const styleFor=(piece,view)=>{
  const preference=piece.z>view.layer?view.above:piece.z<view.layer?view.below:'solid';
  return preference??'solid';
};
function drawPiece(c,cam,piece,color,style){
  if(style==='hidden')return;
  if(style==='outline'){
    c.save();c.setLineDash([3,3]);c.globalAlpha=.73;
    if(parts[piece.kind].brick)localPoly(c,cam,piece,brickHull,'#b3cae831','#53658c',1.4);
    else path(c,piecePoints(piece).map(cam.project),'#53658c',Math.max(1.5,cam.scale*.055));
    c.restore();return;
  }
  if(parts[piece.kind].brick)drawBrick(c,cam,piece,color);
  else drawRibbon(c,cam,piece,parts[piece.kind].points,color);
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
function framePiece(c,cam,piece,state){
  const color=state==='invalid'?'#d93559':state==='preview'?'#6b5fea':'#6549db';
  c.save();c.lineJoin='round';c.setLineDash(state==='selected'?[]:[5,4]);
  for(const [x,y,z] of parts[piece.kind].cells){
    const h=parts[piece.kind].brick?z-.986:z+.01;
    const corners=[[-.46,-.46],[.46,-.46],[.46,.46],[-.46,.46]].map(([u,v])=>cam.project(worldPoint(piece,[x+u,y+v,h])));
    polygon(c,corners,state==='invalid'?'#f34b702c':undefined,color,state==='selected'?2.5:1.8);
  }
  c.restore();
}
function drawBall(c,cam,ball,t){
  const p=cam.project([ball.pos[0],ball.pos[1],ball.pos[2]+marbleElevation]);
  const r=Math.max(1.15,cam.scale*MARBLE_RADIUS);
  if(ball.effect==='trail'&&ball.trail.length>1){
    const points=ball.trail.map(pos=>cam.project([pos[0],pos[1],pos[2]+marbleElevation]));
    for(let i=1;i<points.length;i++){
      c.globalAlpha=i/points.length*.46;
      path(c,[points[i-1],points[i]],ball.color,Math.max(1,r*i/points.length*.72));
    }
    c.globalAlpha=1;
  }
  if(ball.effect==='confetti'||ball.effect==='puff'){
    const phase=t*3+ball.pos[0]*1.5;
    for(let i=0;i<5;i++){
      const a=phase+i*1.25,d=r*(1.3+(i%3)*.34);
      const x=p[0]+Math.cos(a)*d,y=p[1]+Math.sin(a)*d*.65;
      if(ball.effect==='confetti'){
        c.fillStyle=['#fb8aa8','#ffdc76','#9d91ff','#68f4cf','#fff'][i];
        c.fillRect(x,y,Math.max(1,r*.23),Math.max(1,r*.14));
      }else simpleCircle(c,x,y,Math.max(1,r*(.32-i*.03)),'#b5c88b87');
    }
  }
  if(!cam.top&&ball.mode!=='fall')ellipse(c,p[0],p[1]+r*.76,r*.94,r*.26,'#28224640');
  glass(c,p[0],p[1],r,ball.color,ball.effect,t);
}
const pointDistance=(p,a,b)=>{
  const x=b[0]-a[0],y=b[1]-a[1],t=clamp(((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1),0,1);
  return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y);
};
const contains=(pts,x,y)=>pts.reduce((hit,[xi,yi],i)=>{
  const [xj,yj]=pts[(i+pts.length-1)%pts.length];
  return (yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi?!hit:hit;
},false);
// Place a marble after its exposed groove, even at the end of a long piece whose
// centre sorts in front of the ball. A brick physically over the marble still covers it.
export function marbleDrawSlot(ball,index,cam,drawables,pieceSlots){
  const [x,y,z]=ball.pos;
  const depth=cam.project([x,y,z+marbleElevation])[2];
  let left=0,right=drawables.length;
  while(left<right){
    const middle=(left+right)>>>1;
    if(drawables[middle].depth<=depth)left=middle+1;
    else right=middle;
  }
  let slot=left;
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
  }
  size(){
    const box=this.canvas.getBoundingClientRect();
    this.width=box.width;this.height=box.height;
    const dpr=Math.min(2,window.devicePixelRatio||1);
    const w=Math.round(box.width*dpr),h=Math.round(box.height*dpr);
    if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
    this.ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  draw(world,index,view,run,preview,selected,hoverPort,time,effects={}){
    if(!this.width||!this.height)return;
    const c=this.ctx;
    const cam=camera(this.width,this.height,view);this.cam=cam;
    backdrop(c,this.width,this.height,world.theme);
    layerPlane(c,cam,this.width,this.height,{...view,layer:effects.plane??view.layer,theme:world.theme,showPlane:view.showPlane&&!preview?.stack});
    const items=world.pieces.map(piece=>({piece,visual:effects.pieces?.get(piece.id)??piece,style:styleFor(piece,view),pickable:true}));
    for(const visual of effects.exiting??[])items.push({piece:visual,visual,style:styleFor(visual,view),pickable:false});
    const drawables=[];
    for(const item of items){
      const {piece,visual,style}=item;
      const fading=piece.z>view.layer&&effects.above!==undefined;
      if(style==='hidden'&&!fading)continue;
      const [x,y,depth]=cam.project(centerOf(visual)),pad=cam.scale*4;
      if(x>=-pad&&x<=this.width+pad&&y>=-pad&&y<=this.height+pad)drawables.push({...item,depth,fading});
    }
    drawables.sort((a,b)=>a.depth-b.depth);
    this.hit=drawables.filter(item=>item.pickable&&item.style!=='hidden');
    const pieceSlots=new Map();
    drawables.forEach((item,i)=>{if(item.pickable)pieceSlots.set(item.piece.id,i);});
    const groups=new Map();
    for(const ball of run?.balls??[]){
      const slot=marbleDrawSlot(ball,index,cam,drawables,pieceSlots);
      if(!groups.has(slot))groups.set(slot,[]);
      groups.get(slot).push(ball);
    }
    for(let i=0;i<=drawables.length;i++){
      const balls=groups.get(i);
      if(balls){
        balls.sort((a,b)=>cam.project(a.pos)[2]-cam.project(b.pos)[2]);
        for(const ball of balls)drawBall(c,cam,ball,time);
      }
      if(i===drawables.length)break;
      const {piece,visual,style,fading}=drawables[i];
      c.save();
      const alpha=fading?effects.above:style==='transparent'?.25:1;
      c.globalAlpha=alpha*(visual.alpha??1)*(piece.id===effects.dragging ? .28 : 1);
      const color=pieceColor(world,piece);
      drawPiece(c,cam,visual,style==='dim'?hue(color,-.38):color,style==='hidden'?'solid':style);
      c.restore();
    }
    if(selected)framePiece(c,cam,effects.pieces?.get(selected.id)??selected,'selected');
    if(preview){
      c.save();c.globalAlpha=preview.valid?.7:.52;
      for(const piece of preview.pieces??[preview.piece])drawPiece(c,cam,piece,preview.valid?pieceColor(world,piece):'#eb5a7e','solid');
      c.restore();
      framePiece(c,cam,preview.piece,preview.valid?'preview':'invalid');
    }
    this.targets=[];
    if(view.connections||view.placing||preview){
      const seen=new Set();
      for(const {piece,style} of this.hit){
        if(style!=='solid'&&piece.z!==view.layer&&!view.connections)continue;
        for(const port of portsFor(piece)){
          if(!port.active)continue;
          const state=portDisplayState(port,index);
          if(state==='closed'||(state==='ignored'&&!view.showIgnored))continue;
          const point=cam.project([port.at[0],port.at[1],port.at[2]+.115]);
          const mark=port.at.join(',');
          if(view.placing&&state!=='joined')this.targets.push({port,state,point});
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
  at(x,y){
    if(!this.cam)return undefined;
    const {cam}=this;
    const order=[...this.hit].reverse();
    const ordered=[...order.filter(i=>i.style==='solid'||i.style==='dim'),...order.filter(i=>i.style==='transparent'||i.style==='outline')];
    for(const {piece} of ordered){
      const points=piecePoints(piece).map(cam.project);
      if(parts[piece.kind].brick){
        if(contains(points,x,y))return piece;
        if(!cam.top){
          const b=brickHull.map(([x,y])=>cam.project(worldPoint(piece,[x,y,-1])));
          for(let i=0;i<4;i++)if(contains([points[i],points[(i+1)%4],b[(i+1)%4],b[i]],x,y))return piece;
        }
      }else{
        for(let i=1;i<points.length;i++)if(pointDistance([x,y],points[i-1],points[i])<Math.max(6,cam.scale*.24))return piece;
      }
    }
    return undefined;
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
export function drawIcon(canvas,kind,color){
  const dpr=2,w=100,h=60;canvas.width=w*dpr;canvas.height=h*dpr;
  const c=canvas.getContext('2d');c.scale(dpr,dpr);
  const piece={kind,x:0,y:0,z:0,r:0,mask:15,exits:15};
  const isBrick=parts[kind].brick;
  const scale=isBrick?32:clamp(77/Math.max(1.6,Math.sqrt(cellsFor(piece).length)*1.52),18,39);
  const view={scale,rotation:0,top:false,panX:0,panY:0};
  const base=camera(w,h,view), center=base.project(centerOf(piece));
  view.panX=w*.5-center[0];view.panY=h*(isBrick?.33:.47)-center[1];
  const cam=camera(w,h,view);
  drawPiece(c,cam,piece,color,'solid');
}
