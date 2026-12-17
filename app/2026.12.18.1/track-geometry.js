export const grooveWidth=.344;
export const grooveDepth=.232;
const halfWidth=.366;
export const trackBodyDepth=-.27;
const frameCache=new WeakMap();
const surfaceCache=new WeakMap();

export function unit(vector){
  const length=Math.hypot(...vector)||1;
  return vector.map(value=>value/length);
}
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function trackFrames(path,rollUntil=-1,fixedSide=false){
  let variants=frameCache.get(path);
  if(!variants){variants=new Map();frameCache.set(path,variants);}
  const key=[rollUntil,fixedSide].join(':');
  if(variants.has(key))return variants.get(key);
  // The submitted loop starts toward -X. Choose the cross-lane direction
  // that points its first groove upward for either loop orientation.
  const rollSide=rollUntil>=0&&path[1]?.[0]<path[0][0]?-1:1;
  const frames=path.map((point,i)=>{
    const previous=path[Math.max(0,i-1)],next=path[Math.min(i+1,path.length-1)];
    const tangent=unit(next.map((value,axis)=>value-previous[axis]));
    const [x,y,z]=tangent;
    const flatSide=Math.hypot(x,y)>.00001?unit([-y,x,0]):[0,1,0];
    if(i>rollUntil)return {point,side:fixedSide?[0,1,0]:flatSide,up:[0,0,1]};
    // Project the cross-lane axis into the section plane. The cross product keeps
    // the groove pointed inward continuously through the vertical and inverted sections.
    const side=(Math.abs(y)<.9999?unit([-y*x,1-y*y,-y*z]):flatSide).map(value=>value*rollSide);
    return {point,side,up:unit(cross(tangent,side))};
  });
  variants.set(key,frames);
  return frames;
}
function fromFrame({point,side,up},width,depth){
  return point.map((value,axis)=>value+side[axis]*width+up[axis]*depth);
}
export function trackSection(path,index,width,depth,rollUntil=-1){
  return fromFrame(trackFrames(path,rollUntil)[index],width,depth);
}

export function trackOptions(part,detail,index=0){
  return {
    detail,rollUntil:part.rollUntil??-1,fixedSide:part.type==='stackedTurn',
    caps:part.channelCaps?.[index]??[true,true],tightTurn:part.tightTurn??false
  };
}

function turnWidths(path){
  const widths=path.map(()=>[halfWidth,halfWidth]);
  for(let i=1;i<path.length-1;i++){
    const a=path[i-1],b=path[i],c=path[i+1];
    const u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]];
    const turn=u[0]*v[1]-u[1]*v[0];
    if(Math.abs(turn)<1e-10)continue;
    const radius=Math.hypot(...u)*Math.hypot(...v)*Math.hypot(c[0]-a[0],c[1]-a[1])/(2*Math.abs(turn));
    // The inside wall must stay inside the local turn radius to avoid folding over.
    widths[i][turn>0?1:0]=Math.min(halfWidth,radius*.92);
  }
  // Open the groove gradually from the tightest section.
  for(const direction of [1,-1]){
    for(let step=1;step<path.length;step++){
      const i=direction===1?step:path.length-1-step;
      const previous=i-direction;
      const allowance=Math.hypot(path[i][0]-path[previous][0],path[i][1]-path[previous][1]);
      for(let side=0;side<2;side++)widths[i][side]=Math.min(widths[i][side],widths[previous][side]+allowance);
    }
  }
  return widths;
}

export function trackSurfaces(path,{detail=true,rollUntil=-1,fixedSide=false,caps=[true,true],tightTurn=false}={}){
  let variants=surfaceCache.get(path);
  if(!variants){variants=new Map();surfaceCache.set(path,variants);}
  const key=[detail,rollUntil,fixedSide,tightTurn,...caps].join(':');
  if(variants.has(key))return variants.get(key);
  const steps=detail?10:6;
  const crossSection=[[-halfWidth,0]];
  for(let i=0;i<=steps;i++){
    const angle=(i/steps-.5)*Math.PI;
    crossSection.push([grooveWidth*Math.sin(angle),-grooveDepth*Math.cos(angle)]);
  }
  crossSection.push([halfWidth,0],[halfWidth,trackBodyDepth],[-halfWidth,trackBodyDepth]);
  const frames=trackFrames(path,rollUntil,fixedSide);
  const widths=tightTurn?turnWidths(path):null;
  const widthAt=(i,w)=>widths?w*widths[i][w<0?0:1]/halfWidth:w;
  const rings=frames.map((frame,i)=>crossSection.map(([w,d])=>fromFrame(frame,widthAt(i,w),d)));
  const surfaces=[];
  const add=(points,ink)=>surfaces.push({points,ink});
  const stride=detail?1:2;
  for(let i=0;i<rings.length-1;i+=stride){
    const a=rings[i],b=rings[Math.min(i+stride,rings.length-1)];
    for(let j=0;j<crossSection.length;j++){
      const k=(j+1)%crossSection.length;
      add([a[j],b[j],b[k],a[k]],j>=1&&j<=steps?'dark':'body');
    }
  }
  // End closures are cut in the same local plane as the swept groove.
  for(const [side,index] of [[0,0],[1,rings.length-1]]){
    if(!caps[side])continue;
    const frame=frames[index],ring=rings[index];
    for(let j=0;j<crossSection.length-3;j++){
      const floorA=fromFrame(frame,widthAt(index,crossSection[j][0]),trackBodyDepth);
      const floorB=fromFrame(frame,widthAt(index,crossSection[j+1][0]),trackBodyDepth);
      const points=[ring[j],ring[j+1],floorB,floorA];
      add(side===0?points:points.reverse(),'body');
    }
  }
  variants.set(key,surfaces);
  return surfaces;
}
