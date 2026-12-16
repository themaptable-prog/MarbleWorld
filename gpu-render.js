import {parts, MARBLE_RADIUS} from './world.js';

const grooveWidth=.344, grooveDepth=.232;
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
  const tunnel=t=>Math.abs(t)<.35?-.99+.51*Math.sqrt(1-(t/.35)**2):-.99;
  const underside=(x,y)=>[x,y,Math.max(tunnel(x),tunnel(y))];
  const shell=(a,b)=>mesh.quad(top(...a),underside(...a),underside(...b),top(...b));
  if(kind==='fall'){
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
  if(kind==='starter'){
    const corners=[[-.47,-.38],[-.47,.38],[.18,.28],[.18,-.28]];
    const at=(point,z)=>[...point,z];
    const topEdge=point=>point[0]<0?.29:.16;
    for(const [i,a] of corners.entries()){
      const b=corners[(i+1)%4];
      if(i===2)continue;
      mesh.quad(at(a,topEdge(a)),at(b,topEdge(b)),at(b,.08),at(a,.08),true);
    }
    mesh.quad(...[corners[0],corners[3],corners[2],corners[1]].map(point=>at(point,point[0]<0?.15:.05)));
  }
  return mesh.vertices;
}

function trackMesh(points,detail){
  const mesh=meshGeometry();
  const increments=detail?8:5;
  const width=.366;
  const section=points.map(([x,y,z],i)=>{
    const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
    const length=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
    const dx=-(b[1]-a[1])/length,dy=(b[0]-a[0])/length;
    const at=(offset,height)=>[x+dx*offset,y+dy*offset,z+height];
    const profile=[at(-width,0)];
    for(let n=0;n<=increments;n++){
      const t=(n/increments-.5)*Math.PI;
      profile.push(at(grooveWidth*Math.sin(t),-grooveDepth*Math.cos(t)));
    }
    profile.push(at(width,0),at(width,-.27),at(-width,-.27));
    return profile;
  });
  for(let i=1;i<section.length;i++){
    if(!detail&&i%3&&i!==section.length-1)continue;
    const a=section[detail?i-1:Math.floor((i-1)/3)*3],b=section[i];
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length;
      mesh.quad(a[j],b[j],b[k],a[k]);
    }
  }
  for(const [i,line] of [[0,section[0]],[1,section.at(-1)]]){
    const base=line.at(-1),far=line.at(-2);
    for(let j=0;j<line.length-3;j++){
      const a=line[j],b=line[j+1];
      const floorA=[a[0],a[1],base[2]],floorB=[b[0],b[1],far[2]];
      mesh.quad(a,b,floorB,floorA,!!i);
    }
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
uniform vec4 camera;
uniform float zoom;
uniform float depthCenter;
out vec3 surface;
out vec3 local;
out vec4 color;
flat out vec2 effect;
vec2 turn(vec2 xy,float angle){float c=cos(angle),s=sin(angle);return mat2(c,s,-s,c)*xy;}
void main(){
  vec3 p=vec3(turn(vertex.xy*finish.y,instance.w),vertex.z*finish.y)+instance.xyz;
  vec2 uv=turn(p.xy,camera.x);
  float depth=camera.y>.5?p.z:(uv.x+uv.y)*.665+p.z*.73;
  vec2 projected=camera.y>.5?uv:vec2((uv.x-uv.y)*.8660254,(uv.x+uv.y)*.465-p.z*.94);
  vec2 pixel=screen.zw+projected*zoom;
  gl_Position=vec4(pixel.x/screen.x*2.-1.,1.-pixel.y/screen.y*2.,-(depth-depthCenter)/35000.,1.);
  surface=vec3(turn(normal.xy,instance.w),normal.z);
  local=vertex;color=ink;effect=finish;
}`;
const fragmentSource=`#version 300 es
precision highp float;
in vec3 surface;
in vec3 local;
in vec4 color;
flat in vec2 effect;
out vec4 pixel;
void main(){
  float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453);
  if(color.a<.995&&grain>color.a)discard;
  vec3 n=normalize(surface);
  vec3 lamp=normalize(vec3(-.48,-.48,1.));
  float light=.63+.33*max(0.,dot(n,lamp));
  vec3 base=color.rgb*light+.065*max(n.z,0.);
  if(effect.x>.5){
    float stripe=smoothstep(.18,.24,abs(sin(local.x*12.+local.z*17.)));
    float shine=pow(max(0.,dot(n,lamp)),24.);
    float purple=effect.x>1.5&&effect.x<2.5?(.4+.6*sin(33.*local.x+45.*local.z)):0.;
    base=mix(base,vec3(.82,.94,1.),.14*(1.-stripe))+.68*shine+purple*vec3(.20,.08,.35);
    if(purple>.7&&grain>.975)base+=vec3(.8);
  }
  pixel=vec4(clamp(base,0.,1.),1.);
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
  return piece.kind+':'+(piece.kind==='fall'?piece.mask:0)+':'+(detail?1:0);
}
function modelFor(key){
  if(key==='marble')return sphereMesh(10,16,MARBLE_RADIUS);
  if(key==='particle')return sphereMesh(4,6,.11);
  const [kind,mask,detail]=key.split(':');
  const part=parts[kind];
  return part.brick?blockMesh(kind,Number(mask),detail==='1'):trackMesh(part.points,detail==='1');
}

export function createGpu(canvas){
  if(!canvas)return null;
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true,powerPreference:'high-performance'});
  if(!gl)return null;
  let program;
  try{program=makeProgram(gl);}catch{return null;}
  const uniforms=Object.fromEntries(['screen','camera','zoom','depthCenter'].map(key=>[key,gl.getUniformLocation(program,key)]));
  const meshes=new Map(), persistent=new Map();
  const effectIds={plain:1,galaxy:2,trail:3,confetti:4,puff:5};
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
  const live=new Map();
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
  function registerPiece(grouped,piece,color,alpha,detail){
    group(grouped,meshKey(piece,detail),[
      piece.x,piece.y,piece.z+1,(piece.visualRotation??piece.r)*pi2,...rgb(color),alpha,0,1
    ]);
  }
  function registerBall(grouped,ball,time){
    const [x,y,z]=ball.pos,ink=rgb(ball.color);
    group(grouped,'marble',[x,y,z+marbleElevation,time,...ink,1,effectIds[ball.effect]??1,1]);
    if(ball.effect==='trail'){
      for(let i=3;i<ball.trail.length;i+=3){
        const point=ball.trail[i],factor=(i+2)/(ball.trail.length+2);
        group(grouped,'particle',[point[0],point[1],point[2]+marbleElevation,0,...ink,factor*.65,1,1.55*factor]);
      }
    }
    if(ball.effect==='confetti'||ball.effect==='puff'){
      for(let i=0;i<5;i++){
        const angle=time*3+x+i*tau/5,distance=.36+i*.07;
        const color=ball.effect==='confetti'?rgb(['#fb8aa8','#ffdc76','#9d91ff','#68f4cf','#ffffff'][i]):rgb('#b5c88b');
        group(grouped,'particle',[x+Math.cos(angle)*distance,y+Math.sin(angle)*distance,z+.12+i*.045,0,...color,.77,0,ball.effect==='puff'?.91:.55]);
      }
    }
  }
  return {
    draw(view,width,height,id,objects,moving,balls,time){
      if(gl.isContextLost())return false;
      calls=0;
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
      gl.useProgram(program);
      gl.uniform4f(uniforms.screen,width,height,width*.5+view.panX,height*.565+view.panY);
      gl.uniform4f(uniforms.camera,view.rotation*pi2,view.top?1:0,0,0);
      gl.uniform1f(uniforms.zoom,view.scale);
      gl.uniform1f(uniforms.depthCenter,0);
      const detail=view.scale>=26;
      if(staticKey!==id){
        const grouped=new Map();
        for(const obj of objects)registerPiece(grouped,obj.piece,obj.color,obj.alpha,detail);
        upload(grouped,persistent,gl.STATIC_DRAW);
        staticKey=id;
      }
      const dynamic=new Map();
      for(const obj of moving)registerPiece(dynamic,obj.piece,obj.color,obj.alpha,detail);
      for(const ball of balls)registerBall(dynamic,ball,time);
      upload(dynamic,live,gl.DYNAMIC_DRAW);
      for(const prepared of [persistent,live])for(const item of prepared.values()){
        if(!item.count)continue;
        gl.bindVertexArray(item.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,item.vertices,item.count);calls++;
      }
      return true;
    },
    get calls(){return calls;}
  };
}
