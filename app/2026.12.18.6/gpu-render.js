import {parts, MARBLE_RADIUS, routingMarks, makePiece, localShape, active, optionValue} from './world.js';
import {machineFaces,beltFaces,bumperFaces,liftPlatform,marblePosition,gatherMount,starterHopper,brickUndersideHeight} from './machine-geometry.js';

import {grooveWidth,grooveDepth,sweptPartSurfaces} from './track-geometry.js';
export const marbleElevation=MARBLE_RADIUS-grooveDepth;
const tau=2*Math.PI;
const rgb=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255);
const pi2=Math.PI/2;
const centerSegment=(point,a,b)=>{
  const dx=b[0]-a[0],dy=b[1]-a[1], length=dx*dx+dy*dy||1;
  const t=Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/length));
  return [Math.hypot(point[0]-a[0]-dx*t,point[1]-a[1]-dy*t),a[2]+(b[2]-a[2])*t];
};

function meshGeometry(){
  const vertices=[];
  function triangle(a,b,c,invert=false){
    const u=b.map((v,i)=>v-a[i]),v=c.map((p,i)=>p-a[i]);
    const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const length=Math.hypot(...normal);
    if(length<.0000001)return;
    for(const point of [a,b,c])vertices.push(...point,...normal.map(n=>n/length*(invert?-1:1)));
  }
  const quad=(a,b,c,d,invert)=>{triangle(a,b,c,invert);triangle(a,c,d,invert);};
  return {vertices,triangle,quad};
}
const branches=[
  [[-.5,0,0],[0,0,0]],[[0,-.5,0],[0,0,0]],[[.5,0,0],[0,0,0]],[[0,.5,0],[0,0,0]]
];
function topSurface(kind,mask){
  const definition=parts[kind], special=kind==='fall'||kind==='redirect';
  const channels=special?branches.filter((_,i)=>kind==='redirect'||mask&(1<<i)):[definition.points??[]];
  const segments=channels.flatMap(path=>path.slice(1).map((point,i)=>[path[i],point]));
  return (x,y)=>{
    let height=0;
    for(const [a,b] of segments){
      const [distance,z]=centerSegment([x,y],a,b);
      if(distance>=grooveWidth)continue;
      height=Math.min(height,z-grooveDepth*Math.sqrt(1-(distance/grooveWidth)**2));
    }
    const distance=Math.hypot(x,y), bowl=kind==='catch'?.407:kind==='redirect'?.354:kind==='fall'?.368:0;
    if(bowl&&distance<bowl)height=Math.min(height,(kind==='fall'?-.32:-.234)*Math.sqrt(1-(distance/bowl)**2));
    return height;
  };
}

function blockMesh(kind,mask,detail){
  const mesh=meshGeometry();
  const height=topSurface(kind,mask);
  const count=detail?18:7;
  const size=.5;
  const aperture=.33;
  const points=Array.from({length:count+1},(_,i)=>-.5+i/count);
  const top=(x,y)=>[x,y,height(x,y)];
  const underside=(x,y)=>[x,y,kind==='dropPoint'?-.16:brickUndersideHeight(x,y)];
  const shell=(a,b)=>mesh.quad(top(...a),underside(...a),underside(...b),top(...b));
  if(kind==='fall'||kind==='dropPoint'){
    const spokes=detail?48:24, rings=detail?5:3;
    const radial=(i,j)=>{
      const x=Math.cos(tau*i/spokes),y=Math.sin(tau*i/spokes);
      const radius=aperture+(size/Math.max(Math.abs(x),Math.abs(y))-aperture)*j/rings;
      return [x*radius,y*radius];
    };
    for(let i=0;i<spokes;i++){
      for(let j=0;j<rings;j++){
        const loop=[radial(i,j),radial(i,j+1),radial(i+1,j+1),radial(i+1,j)];
        mesh.quad(...loop.map(p=>top(...p)));
        mesh.quad(...loop.map(p=>underside(...p)),true);
      }
      const p=radial(i,0),q=radial(i+1,0);
      mesh.quad(top(...p),top(...q),underside(...q),underside(...p));
      shell(radial(i,rings),radial(i+1,rings));
    }
  }else{
    for(let j=0;j<count;j++)for(let i=0;i<count;i++){
      const x=points[i],y=points[j],u=points[i+1],v=points[j+1];
      mesh.quad(top(x,y),top(u,y),top(u,v),top(x,v));
      mesh.quad(underside(x,y),underside(u,y),underside(u,v),underside(x,v),true);
    }
    const walls=[t=>[-size,-t],t=>[t,-size],t=>[size,t],t=>[-t,size]];
    for(const wall of walls)for(let i=0;i<count;i++){
      shell(wall(points[i]),wall(points[i+1]));
    }
  }
  return mesh.vertices;
}

function trackMesh(part,shape,detail){
  const mesh=meshGeometry();
  for(const {points} of sweptPartSurfaces(part,detail,shape)){
    for(let i=1;i<points.length-1;i++)mesh.triangle(points[0],points[i],points[i+1]);
  }
  return mesh.vertices;
}

function sphereMesh(rows,cols,radius){
  const vertices=[];
  const at=(r,t)=>{
    const latitude=pi2-r*Math.PI/rows,longitude=t*tau/cols;
    const normal=[Math.cos(latitude)*Math.cos(longitude),Math.cos(latitude)*Math.sin(longitude),Math.sin(latitude)];
    return [...normal.map(n=>n*radius),...normal];
  };
  for(let r=0;r<rows;r++)for(let t=0;t<cols;t++)vertices.push(...at(r,t),...at(r+1,t),...at(r+1,t+1),...at(r,t),...at(r+1,t+1),...at(r,t+1));
  return vertices;
}

const vertexSource=`#version 300 es
layout(location=0) in vec3 vertex;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 instance;
layout(location=3) in vec4 ink;
layout(location=4) in vec2 finish;
uniform vec4 screen;
uniform vec3 screenRight;
uniform vec3 screenDown;
uniform vec3 cameraDepth;
uniform float zoom;
uniform float depthCenter;
out vec3 surface;
out vec4 color;
flat out float marble;
out float worldHeight;
vec2 turn(vec2 xy,float angle){float c=cos(angle),s=sin(angle);return mat2(c,s,-s,c)*xy;}
void main(){
  float mirror=finish.x<0.?-1.:1.;
  vec3 p=vec3(turn(vec2(vertex.x,vertex.y*mirror),instance.w),vertex.z)+instance.xyz;
  float depth=dot(p,cameraDepth);
  vec2 projected=vec2(dot(p,screenRight),dot(p,screenDown));
  vec2 pixel=screen.zw+projected*zoom;
  gl_Position=vec4(pixel.x/screen.x*2.-1.,1.-pixel.y/screen.y*2.,-(depth-depthCenter)/35000.,1.);
  surface=vec3(turn(vec2(normal.x,normal.y*mirror),instance.w),normal.z);
  color=ink;marble=finish.y;worldHeight=p.z;
}`;
const fragmentSource=`#version 300 es
precision highp float;
in vec3 surface;
in vec4 color;
flat in float marble;
in float worldHeight;
uniform vec2 layerClip;
out vec4 pixel;
void main(){
  if(worldHeight<layerClip.x-.0001||worldHeight>layerClip.y+.0001)discard;
  if(marble<1.5&&color.a<.995){
    float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453);
    if(grain>color.a)discard;
  }
  vec3 n=normalize(surface);
  vec3 lamp=normalize(vec3(-.48,-.48,1.));
  float lit=max(0.,dot(n,lamp));
  vec3 base=color.rgb*(.63+.33*lit)+.065*max(n.z,0.);
  if(marble>.5&&marble<1.5)base+=.52*pow(lit,24.);
  pixel=vec4(clamp(base,0.,1.),marble>1.5?color.a:1.);
}`;

function makeProgram(gl){
  const compile=(type,source)=>{
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]){
    const shader=compile(type,source);gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  return program;
}

function meshKey(piece,detail){
  const variant=piece.kind==='fall'?piece.mask:piece.kind==='uCompactRamp'?piece.turnDrop??2:0;
  return piece.kind+':'+variant+':'+(detail?1:0);
}
function markMesh(kind,exits,ccw,direction){
  const mesh=meshGeometry(),height=topSurface(kind,0);
  const point=([x,y])=>[x,y,height(x,y)+.031];
  for(const polygon of routingMarks(kind,exits,ccw,direction)){
    if(polygon.length===3){mesh.triangle(...polygon.map(point));continue;}
    const end=polygon.length-1;
    for(let i=0;i<end/2-1;i++)mesh.quad(...[polygon[i],polygon[i+1],polygon[end-i-1],polygon[end-i]].map(point));
  }
  return mesh.vertices;
}
function inkMesh(faces,ink){
  const mesh=meshGeometry();
  for(const {points,ink:surface} of faces){
    if(surface!==ink)continue;
    for(let i=1;i<points.length-1;i++)mesh.triangle(points[0],points[i],points[i+1]);
  }
  return mesh.vertices;
}
function machineKey(piece,detail,ink){
  return ['machine',piece.kind,Number(detail),ink,piece.portalEntry??0,piece.portalIntake??0,piece.portalExit??0,piece.liftExit??2,piece.liftTravel??1].join(':');
}
function modelFor(key){
  if(key==='marble')return sphereMesh(10,16,MARBLE_RADIUS);
  const [kind,mask,detail,direction,...options]=key.split(':');
  if(kind==='gatherMount')return inkMesh(gatherMount,'body');
  if(kind==='platform')return inkMesh(liftPlatform(0),'accent');
  if(kind==='starterHopper')return inkMesh(starterHopper,mask);
  if(kind==='machine'){
    const piece={...makePiece(0,mask,0,0,0),portalEntry:+options[0],portalIntake:+options[1],portalExit:+options[2],liftExit:+options[3],liftTravel:+options[4]};
    return inkMesh(machineFaces(piece,detail==='1'),direction);
  }
  if(kind==='beltTrim')return inkMesh(beltFaces(parts[mask]),detail);
  if(kind==='bumperTrim')return inkMesh(bumperFaces,'accent');
  if(kind==='redirectMark')return markMesh('redirect',Number(mask),detail==='1',-1);
  if(kind==='dropMark')return markMesh('dropPoint',0,false,Number(direction));
  const part=parts[kind];
  return part.brick?blockMesh(kind,Number(mask),detail==='1'):
    trackMesh(part,localShape({kind,turnDrop:Number(mask)}),detail==='1');
}

export function pieceModelObj(piece){
  const part=parts[piece.kind],shape=localShape(piece),type=part.type;
  const models=machineFaces(piece,true)?['body','dark','accent'].map(ink=>machineKey(piece,true,ink)):[meshKey(piece,true)];
  if(type==='elevator')models.push('platform');
  if(type==='gather')models.push('gatherMount');
  if(type==='belt')models.push('beltTrim:'+piece.kind+':dark','beltTrim:'+piece.kind+':accent');
  if(type==='bumper')models.push('bumperTrim');
  if(type==='starter')models.push('starterHopper:body','starterHopper:dark','starterHopper:accent');
  if(type==='redirect')models.push('redirectMark:'+piece.exits+':'+Number(piece.ccw));
  if(type==='drop'&&piece.dropDirection>=0)models.push('dropMark:0:0:'+piece.dropDirection);

  const lines=['# '+part.label,'# Marble World. Z is up, one unit per grid cell.'];
  const vertices=new Map();
  const vertex=([x,y,z])=>{
    const at=[x,piece.mirrored?-y:y,z].map(value=>Number(value.toFixed(6))).join(' ');
    if(!vertices.has(at)){vertices.set(at,vertices.size+1);lines.push('v '+at);}
    return vertices.get(at);
  };
  for(const model of models){
    const coordinates=modelFor(model);
    lines.push('g '+model.replaceAll(':','-'));
    for(let i=0;i<coordinates.length;i+=18){
      const face=[i,i+6,i+12].map(offset=>vertex(coordinates.slice(offset,offset+3)));
      if(new Set(face).size===3)lines.push('f '+(piece.mirrored?face.reverse():face).join(' '));
    }
  }
  lines.push('g centrelines');
  const paths=shape.branches??[shape.points??[]];
  if(type==='elevator'){
    const {v}=shape.ports[optionValue(piece,'liftExit')+1];
    paths.push([shape.points.at(-1),[0,0,v[2]-.08],v]);
  }
  for(const path of paths){
    if(path.length>1)lines.push('l '+path.map(vertex).join(' '));
  }
  const headings=['-X','-Y','+X','+Y'];
  for(const [index,port] of shape.ports.entries()){
    if(!active(piece,index))continue;
    const heading=(piece.mirrored?4-port.heading:port.heading)%4;
    const role=piece.kind==='redirect'&&!(piece.exits&(1<<index))?'in':port.role;
    lines.push('# marble-port '+vertex(port.v)+' '+(role==='in'?'inlet':role==='out'?'outlet':'either')+' '+headings[heading]);
  }
  return lines.join('\n')+'\n';
}

export function createGpu(canvas){
  if(!canvas)return null;
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true,powerPreference:'high-performance'});
  if(!gl)return null;
  let program;
  try{program=makeProgram(gl);}catch{return null;}
  const uniforms=Object.fromEntries(['screen','screenRight','screenDown','cameraDepth','zoom','depthCenter','layerClip'].map(key=>[key,gl.getUniformLocation(program,key)]));
  const meshes=new Map(), persistent=new Map();
  let staticKey=null,calls=0;
  function objectFor(key,cache){
    let obj=cache.get(key);
    if(obj)return obj;
    let mesh=meshes.get(key);
    if(!mesh){
      const vertices=new Float32Array(modelFor(key));
      const buffer=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
      mesh={buffer,count:vertices.length/6};meshes.set(key,mesh);
    }
    const vao=gl.createVertexArray(),data=gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
    for(let i=0;i<2;i++){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,12*i);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,data);
    for(const [loc,size,offset] of [[2,4,0],[3,4,16],[4,2,32]]){
      gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,40,offset);gl.vertexAttribDivisor(loc,1);
    }
    obj={vao,data,vertices:mesh.count,count:0};cache.set(key,obj);
    return obj;
  }
  const live=new Map(),transparentBuffers=new Map();
  let translucent=[];
  const group=(map,key,values)=>{
    if(!map.has(key))map.set(key,[]);
    map.get(key).push(...values);
  };
  function upload(records,cache,usage){
    for(const entry of cache.values())entry.count=0;
    for(const [key,values] of records){
      const entry=objectFor(key,cache);
      gl.bindBuffer(gl.ARRAY_BUFFER,entry.data);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),usage);
      entry.count=values.length/10;
    }
  }
  function registerPiece(grouped,piece,color,alpha,detail,blend=false){
    const position=[piece.x,piece.y,piece.z+1,(piece.visualRotation??piece.r)*pi2];
    const finish=[piece.mirrored?-1:1,blend?2:0];
    const {type}=parts[piece.kind];
    if(['plate','portalIn','portalOut','elevator'].includes(type)){
      const ink=rgb(color);
      const accent=type==='portalIn'?[.52,.85,1]:type==='portalOut'?[1,.73,.96]:[1,.91,.65];
      for(const [style,tint] of [['body',ink],['dark',ink.map(value=>value*.61)],['accent',accent]]){
        group(grouped,machineKey(piece,detail,style),[...position,...tint,alpha,...finish]);
      }
    }else group(grouped,meshKey(piece,detail),[...position,...rgb(color),alpha,...finish]);
    if(type==='starter'){
      const ink=rgb(color);
      for(const [style,tint] of [['body',ink],['dark',ink.map(value=>value*.67)],['accent',[1,.79,.42]]]){
        group(grouped,'starterHopper:'+style,[...position,...tint,alpha,...finish]);
      }
    }
    if(type==='belt'){
      group(grouped,'beltTrim:'+piece.kind+':dark',[...position,.13,.24,.28,alpha,...finish]);
      group(grouped,'beltTrim:'+piece.kind+':accent',[...position,.75,1,.88,alpha,...finish]);
    }
    if(type==='gather')group(grouped,'gatherMount',[...position,...rgb(color),alpha,...finish]);
    if(type==='bumper')group(grouped,'bumperTrim',[...position,1,.84,.48,alpha,...finish]);
    if(piece.kind==='redirect'){
      group(grouped,'redirectMark:'+piece.exits+':'+Number(piece.ccw),[...position,1,.84,.57,alpha,...finish]);
    }
    if(piece.kind==='dropPoint'&&piece.dropDirection>=0){
      group(grouped,'dropMark:0:0:'+piece.dropDirection,[...position,1,.84,.57,alpha,...finish]);
    }
  }
  function registerPlatform(grouped,piece,alpha,height,blend=false){
    group(grouped,'platform',[
      piece.x,piece.y,piece.z+1+height,(piece.visualRotation??piece.r)*pi2,
      .96,.78,.30,alpha,piece.mirrored?-1:1,blend?2:0
    ]);
  }
  function registerBall(grouped,ball){
    const center=marblePosition(ball,marbleElevation);
    group(grouped,'marble',[...center,0,...rgb(ball.color),1,1,1]);
  }
  function drawAlpha(objects,detail,liftHeights){
    if(!objects.length)return;
    const commands=[];
    for(const obj of objects){
      const draws=new Map();
      registerPiece(draws,obj.piece,obj.color,obj.alpha,detail,true);
      if(obj.piece.kind==='elevator')registerPlatform(draws,obj.piece,obj.alpha,liftHeights?.get(obj.piece.id)??0,true);
      for(const [key,values] of draws){
        const last=commands.at(-1);
        if(last?.key===key)last.values.push(...values);
        else commands.push({key,values});
      }
    }
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    for(const {key,values} of commands){
      const item=objectFor(key,transparentBuffers);
      gl.bindBuffer(gl.ARRAY_BUFFER,item.data);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.DYNAMIC_DRAW);
      gl.bindVertexArray(item.vao);
      gl.drawArraysInstanced(gl.TRIANGLES,0,item.vertices,values.length/10);
      calls++;
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  return {
    draw(cam,width,height,model,objects,moving,balls,liftHeights){
      if(gl.isContextLost())return false;
      calls=0;
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
      gl.useProgram(program);
      gl.uniform4f(uniforms.screen,width,height,cam.cx,cam.cy);
      gl.uniform3fv(uniforms.screenRight,cam.right);
      gl.uniform3fv(uniforms.screenDown,cam.down);
      gl.uniform3fv(uniforms.cameraDepth,cam.toward);
      gl.uniform1f(uniforms.zoom,cam.scale);
      gl.uniform1f(uniforms.depthCenter,0);
      gl.uniform2fv(uniforms.layerClip,cam.clip);
      const detail=cam.scale>=26;
      if(staticKey!==model){
        const grouped=new Map();
        translucent=objects.filter(obj=>obj.blend&&obj.alpha<.995);
        for(const obj of objects)if(!obj.blend||obj.alpha>=.995)registerPiece(grouped,obj.piece,obj.color,obj.alpha,detail);
        upload(grouped,persistent,gl.STATIC_DRAW);
        staticKey=model;
      }
      const dynamic=new Map();
      for(const obj of moving)registerPiece(dynamic,obj.piece,obj.color,obj.alpha,detail);
      for(const obj of [...model.elevators,...moving.filter(obj=>obj.piece.kind==='elevator')]){
        if(!obj.blend||obj.alpha>=.995)registerPlatform(dynamic,obj.piece,obj.alpha,liftHeights?.get(obj.piece.id)??0);
      }
      for(const ball of balls)registerBall(dynamic,ball);
      upload(dynamic,live,gl.DYNAMIC_DRAW);
      for(const prepared of [persistent,live])for(const item of prepared.values()){
        if(!item.count)continue;
        gl.bindVertexArray(item.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,item.vertices,item.count);calls++;
      }
      drawAlpha(translucent,detail,liftHeights);
      return true;
    },
    get calls(){return calls;}
  };
}
