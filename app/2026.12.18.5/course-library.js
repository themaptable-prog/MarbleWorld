import {courseGroups,courseIndex,openCourseFile} from './courses.js';
import {confirmPress} from './marking-menu.js';

const filters={all:'All',local:'Saved',...courseGroups,hidden:'Hidden'};
const nameOrder=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
const sorts={
  'title-asc':(a,b)=>nameOrder.compare(a.title,b.title),
  'title-desc':(a,b)=>nameOrder.compare(b.title,a.title),
  'count-asc':(a,b)=>a.pieces-b.pieces||nameOrder.compare(a.title,b.title),
  'count-desc':(a,b)=>b.pieces-a.pieces||nameOrder.compare(a.title,b.title)
};

export function createCourseBrowser({game,dialog,showDialog,toast,importFile,exportWorld,icon}){
  let category='all',search='',sort='title-asc',catalog=[],loaded=false;

  function show(){
    const {title,playing}=game.state();
    showDialog('Worlds',`
      <div id="courseFilters" class="course-filters" role="group" aria-label="Filter courses"></div>
      <div class="course-search">
        <label class="field">Find a world<input type="search" id="courseSearch" maxlength="100" placeholder="Name or part"></label>
        <label class="field">Sort<select id="courseSort">
          <option value="title-asc">Name A–Z</option><option value="title-desc">Name Z–A</option>
          <option value="count-desc">Most pieces</option><option value="count-asc">Fewest pieces</option>
        </select></label>
      </div>
      <div id="courseRestore" class="dialog-buttons" hidden><button type="button" class="button" id="restoreCourses">Restore all hidden worlds</button></div>
      <div id="courseList" class="course-library" aria-label="Worlds"></div>
      <form id="saveCourseForm">
        <label class="field course-save-name">Current world name<input id="saveCourseName" maxlength="60" required></label>
        <div class="dialog-buttons">
          <button class="button primary" id="saveCourse">Save current world</button>
          <button type="button" class="button" id="newCourse">New blank world</button>
          <button type="button" class="button" id="courseImport">Import file</button>
          <button type="button" class="button" id="courseExport">Export file</button>
        </div>
      </form>`);
    const find=id=>dialog.querySelector('#'+id);
    const list=find('courseList'), filterBar=find('courseFilters');
    const undoHide=find('courseRestore');
    find('courseSearch').value=search;
    find('courseSort').value=sort;
    find('saveCourseName').value=title;
    for(const id of ['saveCourseName','newCourse','courseImport'])find(id).disabled=playing;
    for(const [value,label] of Object.entries(filters)){
      const button=document.createElement('button');
      button.type='button';button.className='button';
      button.textContent=label;button.dataset.filter=value;
      button.onclick=()=>{category=value;render();};
      filterBar.append(button);
    }

    function pageEntries(){
      const state=game.state();
      const saved=state.saves.map((item,index)=>({
        group:'local',title:String(item.title??'Saved world'),pieces:item.world?.pieces?.length??0,index
      }));
      const term=search.trim().toLowerCase();
      return [...saved,...catalog].filter(item=>{
        const hidden=state.hiddenCourses.has(item.id);
        const groupMatches=category==='hidden'?hidden:!hidden&&(category==='all'||category===item.group);
        return groupMatches&&(!term||(item.title+' '+(item.description??'')).toLowerCase().includes(term));
      }).sort(sorts[sort]);
    }

    function entry(item){
      const row=document.createElement('div');
      row.className='course-row';
      const main=document.createElement('button');
      main.type='button';main.className='button course-item';main.disabled=playing;
      const title=document.createElement('b'), detail=document.createElement('small');
      title.textContent=item.title;
      detail.textContent=[item.group==='local'?'Saved':courseGroups[item.group],item.pieces.toLocaleString()+' pieces',item.description].filter(Boolean).join(' · ');
      main.append(title,detail);
      main.onclick=async()=>{
        if(item.group==='local'){
          if(game.openSaved(item.index))dialog.close();
          return;
        }
        main.disabled=true;
        try{
          const data=await openCourseFile(item);
          if(list.isConnected&&dialog.open&&game.importWorld(data,item.title))dialog.close();
        }catch(error){if(list.isConnected)toast(error.message);}
        finally{main.disabled=playing;}
      };

      const action=document.createElement('button');
      action.type='button';action.className='button course-action';
      if(item.group==='local'){
        action.innerHTML=icon('trash');
        action.setAttribute('aria-label','Delete '+item.title);
        action.onclick=()=>confirmPress(action,String(item.index),'Delete '+item.title,()=>{
          if(game.deleteSaved(item.index)){render();toast('Saved world deleted.');}
        });
      }else{
        const restore=category==='hidden';
        action.textContent=restore?'Restore':'Hide';
        action.setAttribute('aria-label',(restore?'Restore ':'Hide ')+item.title);
        action.onclick=()=>{if(game.setCourseHidden(item.id,!restore))render();};
      }
      row.append(main,action);
      return row;
    }

    let loadError='';
    function render(){
      for(const button of filterBar.children)button.setAttribute('aria-pressed',String(button.dataset.filter===category));
      undoHide.hidden=category!=='hidden'||game.state().hiddenCourses.size===0;
      const entries=pageEntries();
      list.replaceChildren(...entries.map(entry));
      if(!entries.length||loadError){
        const status=document.createElement('p');
        status.textContent=loadError||(!loaded&&category!=='local'?'Loading published worlds…':
          category==='hidden'?'No matching hidden worlds.':category==='submissions'?'No matching submissions.':'No matching worlds.');
        list.append(status);
      }
    }

    find('restoreCourses').onclick=()=>{if(game.restoreCourses()){category='all';render();}};
    find('courseSearch').oninput=event=>{search=event.target.value;render();};
    find('courseSort').onchange=event=>{sort=event.target.value;render();};
    find('saveCourseForm').onsubmit=event=>{
      event.preventDefault();
      if(!playing)game.rename(find('saveCourseName').value.trim());
      if(game.save()){category='local';search='';find('courseSearch').value='';render();toast('World saved.');}
    };
    find('newCourse').onclick=()=>{if(game.openSample(true))dialog.close();};
    find('courseImport').onclick=()=>{importFile.value='';importFile.click();};
    find('courseExport').onclick=exportWorld;
    render();
    courseIndex().then(index=>{catalog=index;loaded=true;}).catch(error=>{loadError=error.message;})
      .finally(()=>{if(list.isConnected)render();});
  }
  return show;
}
