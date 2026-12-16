// Rows are north to south. Layers are top to bottom.
export const loopLayers=[
  ['NYN','NYN'],
  ['YYY','YYY'],
  ['YYN','NYY']
];
export const loopCells=loopLayers.flatMap((rows,level)=>rows.flatMap((row,y)=>
  Array.from(row).flatMap((value,x)=>value==='Y'?[[x,y,2-level]]:[])
));

// Side elevation of the loop. The two lane transitions use the wide middle layer.
const sections=[
  [[.500,0],[.880,0],[1.408,0],[1.598,0]],
  [[1.598,0],[1.715,0],[2.084,.203],[2.084,.375]],
  [[2.084,.375],[2.084,.553],[1.667,.551],[1.394,.715]],
  [[1.394,.715],[1.079,.906],[1.182,1.608],[1.000,1.608]],
  [[1.000,1.608],[.818,1.608],[.921,.906],[.606,.715]],
  [[.606,.715],[.333,.551],[-.084,.553],[-.084,.375]],
  [[-.084,.375],[-.084,.203],[.285,0],[.402,0]],
  [[.402,0],[.592,0],[1.160,0],[1.500,0]]
];
function ease(value){
  const t=Math.max(0,Math.min(1,value));
  return t*t*(3-2*t);
}
const steps=32;
export const gridLoopPath=sections.flatMap(([a,b,c,d],section)=>Array.from(
  {length:steps+(section===sections.length-1?1:0)},(_,step)=>{
    const t=step/steps,m=1-t,phase=section+t;
    const [x,z]=a.map((value,i)=>m**3*value+3*m*m*t*b[i]+3*m*t*t*c[i]+t**3*d[i]);
    const y=1-.48*ease((phase-1.479)/1.452)-.52*ease((phase-5.107)/1.491);
    return [x,y,z];
  }
));
