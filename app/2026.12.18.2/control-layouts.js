export const layouts={orbit:'Orbit',reach:'Reach fan'};
const tau=Math.PI*2;
const turn=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

export function actionPositions(anchor,count,bounds,layout='orbit',avoid=[],outward){
  const [x,y]=anchor,{width,height}=bounds;
  const minY=Math.min(height*.35,bounds.top??35),maxY=height-Math.min(height*.30,bounds.bottom??35);
  const overlaps=([a,b])=>(bounds.obstacles??[]).some(box=>a+34>=box.left&&a-34<=box.right&&b+32>=box.top&&b-32<=box.bottom);
  const towardCenter=Math.atan2(height/2-y,width/2-x);
  const preferred=outward??towardCenter;
  const fan=layout==='reach'||outward!==undefined;
  const result=[];
  const rings=outward===undefined?[88,111,139,169,198]:[79,106,132,158,188];
  const directions=Array.from({length:32},(_,i)=>i*tau/32);
  for(let index=0;index<count;index++){
    const fraction=count>1?index/(count-1):.5;
    const ideal=fan?preferred+(fraction-.5)*Math.min(2.9,count*.55):-Math.PI/2+index*tau/count;
    let best,bestCost=Infinity;
    for(const radius of rings){
      for(const angle of directions){
        const point=[x+Math.cos(angle)*radius,y+Math.sin(angle)*radius];
        if(point[0]<37||point[0]>width-37||point[1]<minY||point[1]>maxY)continue;
        if(overlaps(point)||result.some(other=>near(point,other)<68)||avoid.some(other=>near(point,other)<55))continue;
        const cost=turn(ideal,angle)*48+radius*.44+(fan?turn(preferred,angle)*8:0);
        if(cost<bestCost){best=point;bestCost=cost;}
      }
    }
    if(!best){
      const fallbacks=rings.flatMap(radius=>directions.map(angle=>[
        Math.min(width-35,Math.max(35,x+Math.cos(angle)*radius)),
        Math.min(maxY,Math.max(minY,y+Math.sin(angle)*radius))
      ]));
      const neighbors=[...result,...avoid,anchor];
      const clearance=point=>Math.min(...neighbors.map(neighbor=>near(neighbor,point)))-(overlaps(point)?120:0);
      best=fallbacks.reduce((a,b)=>clearance(b)>clearance(a)?b:a);

    }
    result.push(best);
  }
  return result;
}
