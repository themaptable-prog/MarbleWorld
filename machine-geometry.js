import {active,edges,optionValue,parts,plateSurface} from './world.js';

const TAU=Math.PI*2;
const ring=(x,y,z,r,n=32)=>Array.from({length:n},(_,i)=>{
  const a=i*TAU/n;
  return [x+Math.cos(a)*r,y+Math.sin(a)*r,z];
});
const face=(points,ink='body')=>({points,ink});
const box=(x,y,bottom,sx,sy,sz,ink='body')=>{
  const base=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[x+u*sx/2,y+v*sy/2,bottom]);
  const top=base.map(([x,y,z])=>[x,y,z+sz]);
  return [face([...base].reverse(),ink),face(top,ink),...base.map((point,i)=>{
    const next=(i+1)%4;
    return face([point,base[next],top[next],top[i]],ink);
  })];
};
const trackTrim=new WeakMap();
const shapes=new Map(),verticalSurfaces=new WeakMap();

function plateFaces(part,detail){
  const centre=part.plateSize===2?.5:0,radius=part.plateSize*.493;
  const [cx,cy]=part.drain,aperture=part.plateSize===2?.272:.34;
  const slices=detail?40:24,tiers=detail?6:4;
  const rings=Array.from({length:tiers+1},(_,level)=>Array.from({length:slices},(_,i)=>{
    const a=i*TAU/slices,dx=Math.cos(a),dy=Math.sin(a);
    const offset=(centre-cx)*dx+(centre-cy)*dy;
    const boundary=offset+Math.sqrt(offset**2+radius**2-(centre-cx)**2-(centre-cy)**2);
    const distance=aperture+(boundary-aperture)*level/tiers;
    const x=cx+distance*dx,y=cy+distance*dy;
    return [x,y,plateSurface(part,x,y)];
  }));
  const underside=([x,y,z])=>[x,y,z-.18];
  const collar=ring(cx,cy,-.88,aperture,slices);
  const mounts=ring(cx,cy,-.91,aperture+.075,slices);
  const faces=[];
  for(let i=0;i<slices;i++){
    const j=(i+1)%slices;
    for(let level=0;level<tiers;level++){
      const set=[rings[level][i],rings[level+1][i],rings[level+1][j],rings[level][j]];
      faces.push(face(set),face(set.map(underside).reverse(),'dark'));
    }
    const [a,b]=[rings[0][i],rings[0][j]],[p,q]=[rings.at(-1)[i],rings.at(-1)[j]];
    faces.push(face([p,underside(p),underside(q),q]),face([a,b,collar[j],collar[i]],'dark'),
      face([collar[i],collar[j],mounts[j],mounts[i]],'accent'));
  }
  return faces;
}
function portalFaces(piece,detail){
  const isEntry=piece.kind==='portalIn';
  const open=isEntry?optionValue(piece,'portalEntry')===2:optionValue(piece,'portalIntake')!==1||optionValue(piece,'portalExit')===1;
  const activeSides=parts[piece.kind].ports.filter((_,i)=>active(piece,i)).map(port=>port.heading);
  const vertices=detail?36:24;
  const controls=Array.from({length:vertices},(_,i)=>{
    const angle=(i+.5)*TAU/vertices,dx=Math.cos(angle),dy=Math.sin(angle);
    const radius=.5/Math.max(Math.abs(dx),Math.abs(dy));
    const x=dx*radius,y=dy*radius;
    const grooved=activeSides.some(side=>{
      const [sx,sy]=edges[side];
      const along=x*sx+y*sy,across=x*sy-y*sx;
      return along>.24&&Math.abs(across)<.168;
    });
    return [x,y,grooved?-.205:.01];
  });
  const inner=controls.map(([x,y])=>{
    const scale=.323/Math.hypot(x,y);
    return [x*scale,y*scale,-.08];
  });
  const lining=inner.map(([x,y])=>[x*.91,y*.91,-.16]);
  const floor=lining.map(([x,y])=>[x,y,open?-.94:-.24]);
  const bottom=([x,y])=>[x,y,-.985];
  const geometry=[];
  for(let i=0;i<vertices;i++){
    const j=(i+1)%vertices,a=controls[i],b=controls[j];
    geometry.push(face([inner[i],a,b,inner[j]]),
      face([a,b,bottom(b),bottom(a)],'dark'),
      face([inner[i],inner[j],lining[j],lining[i]],'accent'),
      face([lining[i],lining[j],floor[j],floor[i]],'dark'),
      face([bottom(a),bottom(b),[floor[j][0],floor[j][1],-.985],[floor[i][0],floor[i][1],-.985]],'body'));
    if(!open)geometry.push(face([floor[i],floor[j],[0,0,-.24]],'dark'));
  }
  return geometry;
}
function elevatorFaces(piece){
  const direction=optionValue(piece,'liftExit');
  const [x,y]=edges[direction];
  return [
    ...box(0,0,-.94,.93,.93,.77),
    ...[-.45,.45].flatMap(x=>[-.45,.45].flatMap(y=>box(x,y,-.17,.11,.11,1.31,'dark'))),
    ...box(x*.57,y*.57,.78,x===0?.72:.42,y===0?.72:.42,.22),
    ...box(x*.93,y*.93,.98,x===0?.69:.066,y===0?.69:.066,.038,'accent'),
    ...box(0,0,-.22,.66,.66,.065,'dark')
  ];
}
const platformFaces=box(0,0,-.18,.65,.65,.095,'accent');
export function machineFaces(piece,detail=true){
  const type=parts[piece.kind].type;
  if(!['plate','portalIn','portalOut','elevator'].includes(type))return null;
  const key=[piece.kind,detail,piece.portalEntry,piece.portalIntake,piece.portalExit,piece.liftExit].join(':');
  if(shapes.has(key))return shapes.get(key);
  let faces;
  if(type==='plate')faces=plateFaces(parts[piece.kind],detail);
  else if(type==='portalIn'||type==='portalOut')faces=portalFaces(piece,detail);
  else if(type==='elevator')faces=elevatorFaces(piece);
  else return null;
  shapes.set(key,faces);
  return faces;
}
export function liftPlatform(height){
  if(!height)return platformFaces;
  return platformFaces.map(({points,ink})=>face(points.map(([x,y,z])=>[x,y,z+height]),ink));
}

export function trackSection(path,index,width,depth,vertical=null){
  const [x,y,z]=path[index],previous=path[Math.max(0,index-1)],next=path[Math.min(path.length-1,index+1)];
  const dx=next[0]-previous[0],dy=next[1]-previous[1],dz=next[2]-previous[2];
  if(vertical==='stacked')return [x,y+width,z+depth];
  if(vertical==='loop'&&(z>0.0001||(Math.abs(y)<.001&&dx>=0))){
    const norm=Math.hypot(dx,dz)||1;
    return [x-depth*dz/norm,y+width,z+depth*dx/norm];
  }
  const norm=Math.hypot(dx,dy)||1;
  return [x-width*dy/norm,y+width*dx/norm,z+depth];
}
export function beltFaces(part){
  if(trackTrim.has(part))return trackTrim.get(part);
  const line=part.points;
  let distance=0,next=.13;
  const ribs=[];
  for(let i=1;i<line.length;i++){
    distance+=Math.hypot(...line[i].map((value,axis)=>value-line[i-1][axis]));
    if(distance<next||i===line.length-1)continue;
    const a=trackSection(line,i,-.16,-.18),b=trackSection(line,i,.16,-.18);
    const tangent=line[i].map((value,axis)=>value-line[i-1][axis]);
    const length=Math.hypot(...tangent)||1;
    const offset=point=>point.map((value,axis)=>value+tangent[axis]*.049/length);
    ribs.push(face([a,offset(a),offset(b),b],ribs.length%3===0?'accent':'dark'));
    next=distance+.15;
  }
  trackTrim.set(part,ribs);
  return ribs;
}
export const bumperFaces=[face([[-.12,-.21,-.14],[.12,-.21,-.14],[.12,.21,-.14],[-.12,.21,-.14]],'accent')];

export function marblePosition(ball,elevation){
  if(ball.mode!=='route'||ball.piece.kind!=='loop'||ball.pos[2]<=ball.piece.z+1.16){
    return [ball.pos[0],ball.pos[1],ball.pos[2]+elevation];
  }
  const {r}=ball.piece;
  const angle=r*Math.PI/2,side=[Math.cos(angle),Math.sin(angle),0];
  const tangent=ball.tangent??side;
  const dx=tangent[0]*side[0]+tangent[1]*side[1],dz=tangent[2];
  const sign=ball.entry===1?-1:1;
  const scale=sign*elevation/(Math.hypot(dx,dz)||1);
  return [ball.pos[0]-side[0]*dz*scale,ball.pos[1]-side[1]*dz*scale,ball.pos[2]+dx*scale];
}

export const gatherMount=box(0,0,-1.98,.82,.82,.76,'body');

export function verticalFaces(part,detail){
  const levels=verticalSurfaces.get(part)??[null,null],level=Number(detail);
  if(levels[level])return levels[level];
  const path=part.points,faces=[];
  const vertical=part.type==='loop'?'loop':'stacked';
  const profile=[[-.366,0],[-.31,-.085],[-.19,-.19],[0,-.231],[.19,-.19],[.31,-.085],[.366,0],[.366,-.27],[-.366,-.27]];
  const sections=path.map((_,i)=>profile.map(([width,depth])=>trackSection(path,i,width,depth,vertical)));
  const stride=detail?2:4;
  for(let i=0;i<path.length-1;i+=stride){
    const a=sections[i],b=sections[Math.min(i+stride,path.length-1)];
    profile.forEach((_,j)=>{
      const k=(j+1)%profile.length;
      faces.push(face([a[j],b[j],b[k],a[k]],j>=1&&j<=4?'dark':'body'));
    });
  }
  levels[level]=faces;verticalSurfaces.set(part,levels);
  return faces;
}
