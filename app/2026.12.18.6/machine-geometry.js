import {active,edges,optionValue,parts,plateSurface,plateAperture,plateDrainLip,liftTravel} from './world.js';
import {trackSection,trackSurfaces} from './track-geometry.js';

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
const shapes=new Map();

export const archRoof=t=>Math.abs(t)<.35?-.99+.51*Math.sqrt(1-(t/.35)**2):-.99;
export const brickUndersideHeight=(x,y)=>Math.max(archRoof(x),archRoof(y));

const undersideMeshes=new Map();
export function brickUnderside(shaft,detail){
  const key=shaft+':'+detail;
  if(undersideMeshes.has(key))return undersideMeshes.get(key);
  const faces=[];
  const bottom=(x,y)=>[x,y,brickUndersideHeight(x,y)];
  if(shaft){
    const spokes=detail?40:24,tiers=detail?5:3;
    const section=(i,j)=>{
      const angle=TAU*i/spokes,x=Math.cos(angle),y=Math.sin(angle);
      const distance=.33+(.49/Math.max(Math.abs(x),Math.abs(y))-.33)*j/tiers;
      return bottom(x*distance,y*distance);
    };
    for(let i=0;i<spokes;i++)for(let j=0;j<tiers;j++){
      faces.push(face([section(i,j),section(i+1,j),section(i+1,j+1),section(i,j+1)],'dark'));
    }
  }else{
    const count=detail?12:4,grid=i=>-.49+.98*i/count;
    for(let i=0;i<count;i++)for(let j=0;j<count;j++){
      const [a,b,c,d]=[grid(i),grid(i+1),grid(j),grid(j+1)];
      faces.push(face([bottom(a,c),bottom(a,d),bottom(b,d),bottom(b,c)],'dark'));
    }
  }
  undersideMeshes.set(key,faces);
  return faces;
}

// The starter has an open throat and a rounded, tapering hopper with a thick rim.
export const starterHopper=(()=>{
  const sections=[[-.48,.33,.55],[-.40,.41,.62],[-.18,.41,.57],[.09,.38,.43],[.30,.375,.22],[.49,.37,.075]];
  const faces=[];
  for(const side of [-1,1]){
    const rings=sections.map(([x,y,z])=>[
      [x,side*y,0],[x,side*y,z],[x,side*(y-.045),z],[x,side*(y-.027),0]
    ]);
    for(let i=1;i<rings.length;i++){
      for(const [j,ink] of [[0,'body'],[1,'accent'],[2,'dark']]){
        const points=[rings[i-1][j],rings[i][j],rings[i][j+1],rings[i-1][j+1]];
        faces.push(face(side<0?points.reverse():points,ink));
      }
    }
    faces.push(face(rings.at(-1),'body'));
  }
  const [x,y,z]=sections[0];
  faces.push(face([[x,-y,0],[x,-y,z],[x,y,z],[x,y,0]]),
    face([[x,-y,z],[x+.043,-y+.043,z],[x+.043,y-.043,z],[x,y,z]],'accent'),
    face([[x+.043,-y+.043,0],[x+.043,y-.043,0],[x+.043,y-.043,z],[x+.043,-y+.043,z]],'dark'));
  return faces;
})();

function plateFaces(part,detail){
  const centre=part.plateSize===2?.5:0,radius=part.plateSize*.493;
  const [cx,cy]=part.drain,aperture=plateAperture(part);
  const slices=detail?40:24,tiers=detail?6:4;
  const rings=Array.from({length:tiers+1},(_,level)=>Array.from({length:slices},(_,i)=>{
    const a=i*TAU/slices,dx=Math.cos(a),dy=Math.sin(a);
    const offset=(centre-cx)*dx+(centre-cy)*dy;
    const boundary=Math.max(aperture+plateDrainLip,offset+Math.sqrt(offset**2+radius**2-(centre-cx)**2-(centre-cy)**2));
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
function elevatorFaces(piece,detail){
  const direction=optionValue(piece,'liftExit');
  const [x,y]=edges[direction];
  const travel=liftTravel(piece);
  const outlet=trackSurfaces([[x*.28,y*.28,travel-.04],[x,y,travel]],{detail});
  return [
    ...box(0,0,-.94,.93,.93,.77),
    ...[-.445,.445].flatMap(x=>[-.445,.445].flatMap(y=>box(x,y,-.17,.10,.10,travel+.31,'dark'))),
    ...outlet,
    ...box(0,0,-.22,.66,.66,.065,'dark')
  ];
}
const platformFaces=box(0,0,-.18,.65,.65,.095,'accent');
export function machineFaces(piece,detail=true){
  const type=parts[piece.kind].type;
  if(!['plate','portalIn','portalOut','elevator'].includes(type))return null;
  const key=[piece.kind,detail,piece.portalEntry,piece.portalIntake,piece.portalExit,piece.liftExit,piece.liftTravel].join(':');
  if(shapes.has(key))return shapes.get(key);
  let faces;
  if(type==='plate')faces=plateFaces(parts[piece.kind],detail);
  else if(type==='portalIn'||type==='portalOut')faces=portalFaces(piece,detail);
  else if(type==='elevator')faces=elevatorFaces(piece,detail);
  else return null;
  shapes.set(key,faces);
  return faces;
}
export function liftPlatform(height){
  if(!height)return platformFaces;
  return platformFaces.map(({points,ink})=>face(points.map(([x,y,z])=>[x,y,z+height]),ink));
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
  const up=ball.mode==='route'?ball.surfaceNormal:null;
  return up?ball.pos.map((value,axis)=>value+up[axis]*elevation):
    [ball.pos[0],ball.pos[1],ball.pos[2]+elevation];
}

export const gatherMount=box(0,0,-1.98,.82,.82,.76,'body');

