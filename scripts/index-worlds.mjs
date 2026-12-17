import {readdirSync,readFileSync,writeFileSync} from 'node:fs';

const root=new URL('../',import.meta.url);
const {version}=JSON.parse(readFileSync(new URL('version.json',root),'utf8'));
const {parseWorld}=await import(new URL('app/'+version+'/world.js',root));
const {courseGroups,courseFilePattern}=await import(new URL('app/'+version+'/courses.js',root));
const index=[];
for(const group of Object.keys(courseGroups)){
  const dir=new URL('worlds/'+group+'/',root);
  const files=readdirSync(dir,{withFileTypes:true}).filter(entry=>entry.isFile()&&/\.json$/i.test(entry.name));
  for(const {name:file} of files.sort((a,b)=>a.name.localeCompare(b.name,'en'))){
    if(!courseFilePattern.test(file))throw Error('Unsupported name: '+file);
    try{
      const data=JSON.parse(readFileSync(new URL(encodeURIComponent(file),dir),'utf8'));
      const world=parseWorld(data);
      const title=typeof data.title==='string'&&data.title.trim()?data.title.trim().slice(0,100):file.replace(/(?:\.marbleworld)?\.json$/i,'');
      const description=typeof data.description==='string'?data.description.trim().slice(0,240):'';
      index.push({group,file,title,description,pieces:world.pieces.length});
    }catch(error){
      throw Error(group+'/'+file+': '+error.message);
    }
  }
}
writeFileSync(new URL('worlds/index.json',root),JSON.stringify(index,null,2)+'\n');
console.log('Indexed '+index.length+' world files.');
