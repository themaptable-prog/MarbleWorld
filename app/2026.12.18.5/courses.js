const worldRoot=new URL('../../worlds/',import.meta.url);
export const courseGroups={samples:'Samples',demos:'Part demos',submissions:'Submissions'};
export const courseFilePattern=/^[a-z\d][a-z\d ._-]{0,127}\.json$/i;

async function fetchJson(url){
  const response=await fetch(url,{cache:'no-cache'});
  if(!response.ok)throw Error('Could not load '+url.pathname.split('/').at(-1)+'.');
  return response.json();
}

export async function courseIndex(){
  const files=await fetchJson(new URL('index.json',worldRoot));
  if(!Array.isArray(files))throw Error('The world index is invalid.');
  return files.filter(item=>Object.hasOwn(courseGroups,item?.group)&&courseFilePattern.test(item.file)&&
    typeof item.title==='string'&&Number.isInteger(item.pieces)).map(item=>({
      ...item,id:item.group+'/'+item.file
    }));
}

export const openCourseFile=course=>fetchJson(new URL(course.group+'/'+encodeURIComponent(course.file),worldRoot));
