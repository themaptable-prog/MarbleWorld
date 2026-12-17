import {readFileSync,writeFileSync} from 'node:fs';

const root=new URL('../',import.meta.url);
const version=JSON.parse(readFileSync(new URL('version.json',root),'utf8')).version;
const read=name=>JSON.parse(readFileSync(new URL('parts/'+name+'.json',root),'utf8'));
const ids=read('order');
if(new Set(ids).size!==ids.length)throw Error('Duplicate part ID in parts/order.json');
const catalog=ids.map(id=>{
  if(!/^[a-z][a-z\d]*$/i.test(id))throw Error('Invalid part ID '+id);
  const {id:declared,...part}=read(id);
  if(declared!==id||!part.label||!part.cells?.length||!Array.isArray(part.ports))throw Error('Invalid part definition '+id);
  return '  '+id+':'+JSON.stringify(part);
});
writeFileSync(new URL('app/'+version+'/part-data.js',root),
  '// Generated from parts/*.json by scripts/build-parts.mjs.\nexport const parts={\n'+catalog.join(',\n')+'\n};\n');
console.log('Built '+ids.length+' part definitions.');
