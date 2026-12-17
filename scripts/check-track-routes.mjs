import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const root=new URL('../',import.meta.url);
const {version}=JSON.parse(readFileSync(new URL('version.json',root),'utf8'));
const {parts,edges,MARBLE_RADIUS,plateAperture,length3}=await import(new URL('app/'+version+'/world.js',root));

for(const [id,part] of Object.entries(parts)){
  if(part.type==='plate')assert.ok(plateAperture(part)>MARBLE_RADIUS,id+' drain must clear the marble radius');
  for(const shape of Object.values(part.variants??{default:part})){
    const routes=shape.branches??(shape.points?[shape.points]:[]);
    if(!routes.length||part.type==='elevator')continue;
    const ends=routes.flatMap(path=>[[path[0],path[1]],[path.at(-1),path.at(-2)]]);
    for(const port of part.ports){
      const [dx,dy]=edges[port.heading];
      const matches=ends.some(([point,inside])=>{
        if(length3(point,port.v)>1e-6)return false;
        const forward=(point[0]-inside[0])*dx+(point[1]-inside[1])*dy;
        return forward>length3(point,inside)*.25;
      });
      assert.ok(matches,id+' has an end whose route does not meet its port at '+port.v.join(', '));
    }
    if(!['split','gather'].includes(part.type))continue;
    const shared=part.type==='split'?[routes[0].at(-1),routes[1][0],routes[2][0]]:
      [routes[0].at(-1),routes[1].at(-1),routes[2][0]];
    assert.ok(shared.every(point=>length3(point,shared[0])<=1e-6),id+' branches must meet at one point');
  }
}
console.log('Checked swept-track ports, shared junction points and catch-plate openings.');
