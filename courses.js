import {makePiece,starterWorld,colors} from './world.js';

function add(course,kind,x,y,z,r=0,details={}){
  course.pieces.push({...makePiece(course.next++,kind,x,y,z,r),...details});
}
function dropGarden(){
  const course=starterWorld(true);
  course.theme='construction';
  for(const [y,tint] of [[-2,colors[1]],[2,colors[7]]]){
    add(course,'starter',-5,y,3,0,{count:12,color:tint});
    add(course,'ramp2',-4,y,3);
    add(course,'straight3',-2,y,2);
    add(course,'ramp2',1,y,2);
    add(course,'straight2',3,y,1);
    add(course,'ramp1',5,y,1);
    add(course,'catch',6,y,0);
    for(const [x,height] of [[-5,3],[-1,2],[3,1]])for(let z=0;z<height;z++)add(course,'brickStraight',x,y,z,0,{color:tint});
  }
  return course;
}
function midnightBends(){
  const course=starterWorld(true);
  course.theme='laser';course.set=1;
  add(course,'starter',-2,0,3,0,{count:20});
  add(course,'straight2',-1,0,3);
  add(course,'rampUR',1,0,3);
  add(course,'straight2',0,1,2,2);
  add(course,'ramp2',-2,1,2,2);
  add(course,'brickCurve',-4,1,1,3);
  add(course,'ramp1',-4,2,1,1);
  add(course,'catch',-4,3,0,1);
  for(const [x,y,height] of [[-2,0,3],[0,0,3],[-1,1,2],[-4,1,1]])for(let z=0;z<height;z++)add(course,'brickStraight',x,y,z,0,{color:colors[11]});
  return course;
}
function bigBuild(){
  const course=dropGarden();
  // Decorative terraces exercise a large, editable board while the two runs stay usable.
  for(let y=5;y<63;y++)for(let x=-32;x<=32;x++){
    const height=(Math.abs(x)+y)%3===0?2:1;
    for(let z=0;z<height;z++)add(course,z===height-1?'brickCurve':'brickStraight',x,y,z,(x+y)&3,{
      color:colors[((x+32)+y*3+z)%12],ignoredPorts:3
    });
  }
  return course;
}
export const sampleCourses=[
  {id:'cloud',name:'Cloud Run',description:'The original two-ramp course.',create:()=>starterWorld()},
  {id:'garden',name:'Drop Garden',description:'Two parallel downhill courses with 24 marbles.',create:dropGarden},
  {id:'bends',name:'Midnight Bends',description:'A downhill U-turn and night scenery.',create:midnightBends},
  {id:'big',name:'Terrace Test',description:'Over 5,000 pieces with two working runs.',create:bigBuild}
];
