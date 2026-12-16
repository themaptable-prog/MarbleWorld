import {parts, colors, effects, names, sideNames, rotation} from './world.js';
import {drawIcon} from './render.js';
import {createBuildControls} from './build-controls.js';
import {createToolbarControls} from './toolbar-controls.js';
import {layouts} from './control-layouts.js';

const icons={
  folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  marble:'<circle cx="12" cy="12" r="8"/><path d="M4 14c4 3 7 2 9-2s4-5 7-3M9 7l1-.5"/>',
  fullscreen:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
  pointer:'<path d="m6 3 13 9-6 1-3 6z"/>',
  undo:'<path d="M8 7 4 11l4 4m-4-4h10a5 5 0 0 1 5 5v1"/>',
  redo:'<path d="m16 7 4 4-4 4m4-4H10a5 5 0 0 0-5 5v1"/>',
  connections:'<path d="M8 8l3 3m2 2 3 3"/><circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m15 6 3 3m0-3-3 3M6 15l3 3m0-3-3 3"/>',
  reset:'<path d="M4 6v5h5m-4-.3A7 7 0 1 1 6 17"/>',
  play:'<path d="m8 5 12 7-12 7z" fill="currentColor" stroke-width="1"/>',
  pause:'<path d="M9 5v14m6-14v14" stroke-width="3"/>',
  paint:'<path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1.7-3c-.6-1 .1-2 1.3-2h2a3 3 0 0 0 3-3 9 9 0 0 0-9-10Z"/><path d="M7 10h.01M10 7h.01M15 7h.01M17.5 11h.01" stroke-width="3"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  turnLeft:'<path d="M5 4v5h5m-5 0a8 8 0 1 1 0 7"/>',
  turnRight:'<path d="M19 4v5h-5m5 0a8 8 0 1 0 0 7"/>',
  isometric:'<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>',
  top:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 4v16M4 12h16"/>',
  up:'<path d="m6 14 6-6 6 6"/>',
  down:'<path d="m6 10 6 6 6-6"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  minus:'<path d="M5 12h14"/>',
  frame:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4"/><rect x="9" y="9" width="6" height="6" rx="1"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4.3 1.7c-1 1-1.8 1.3-1.8 2.6M12 16.5h.01"/>',
  parts:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7"/>',
  tune:'<path d="M4 7h4m4 0h8M4 12h9m4 0h3M4 17h3m4 0h9"/><circle cx="10" cy="7" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="17" r="2"/>',
  grip:'<path d="M12 3v18M3 12h18m-4-3 4 3-4 3M7 9l-4 3 4 3m2-8 3-4 3 4m-6 10 3 4 3-4"/>',
  orbit:'<circle cx="12" cy="12" r="2.3"/><path d="M6 12a6 6 0 0 1 6-6m6 6a6 6 0 0 1-6 6"/><circle cx="6" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/>',
  fork:'<path d="M5 19h3l8-8h4m-9 3 3-9h4m-4 6 6 6"/>',
  move:'<path d="M12 4v16m-4-12 4-4 4 4m-8 8 4 4 4-4"/>',
  check:'<path d="m5 12 4 4L19 6"/>'
};
const svg=(name)=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';
const escapeText=text=>String(text).replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const markup=`
  <header class="app-header">
    <button class="brand" id="about" title="Marble World cover art">
      <span class="brand-marble" aria-hidden="true"></span>
      <span>Marble <b>World</b></span>
    </button>
    <div class="header-actions">
      <button id="files" aria-label="World" class="button" data-icon="folder"><span class="compact-label">World</span></button>
      <button id="marbles" aria-label="Marbles" class="button" data-icon="marble"><span class="compact-label">Marbles</span></button>
      <button id="fullscreen" class="button icon-button" data-icon="fullscreen" title="Fullscreen" aria-label="Fullscreen"></button>
    </div>
  </header>
  <main class="workspace">
    <div class="command-bar">
      <div class="commands">
        <button id="hand" aria-label="Select" class="button tool active" data-icon="pointer" title="Select or pan (Esc)"><span class="compact-label">Select</span></button>
        <span class="divider"></span>
        <button id="undo" class="button tool icon-button" data-icon="undo" title="Undo (Ctrl+Z)" aria-label="Undo"></button>
        <button id="redo" class="button tool icon-button" data-icon="redo" title="Redo (Ctrl+Shift+Z)" aria-label="Redo"></button>
        <span class="divider"></span>
        <button id="connections" aria-label="Connections" class="button tool" data-icon="connections" aria-pressed="false"><span class="compact-label">Connections</span></button>
      </div>
      <div class="commands run-commands">
        <button id="resetRun" class="button tool icon-button" data-icon="reset" title="Reset run" aria-label="Reset run"></button>
        <button id="play" class="button primary" data-icon="play">Run marbles</button>
      </div>
    </div>
    <div class="editor">
      <aside class="library" id="library" aria-label="Part picker">
        <div class="library-heading">
          <h1>Parts</h1>
          <button id="paint" class="button icon-button" data-icon="paint" title="Part colours" aria-label="Part colours"></button>
          <button id="closeParts" class="button icon-button mobile-only" data-icon="close" title="Close parts" aria-label="Close parts"></button>
        </div>
        <div class="tabs" role="group" aria-label="Part categories">
          <button class="tab active" data-group="bricks">Bricks</button>
          <button class="tab" data-group="tracks">Paths</button>
          <button class="tab" data-group="special">Special</button>
        </div>
        <div id="catalog" class="catalog"></div>
        <button id="help" class="help" data-icon="help">Controls &amp; shortcuts</button>
      </aside>
      <section id="scene" class="scene" aria-label="Marble run editor">
        <canvas id="board" tabindex="0" aria-label="Marble run building area"></canvas>
        <div class="board-top">
          <div id="runInfo" class="board-badge" aria-live="polite"></div>
          <div class="board-tools">
            <button id="viewHub" class="button hub" type="button" data-icon="isometric">View</button>
            <button id="layerNumber" title="Tap for layer controls, hold and slide, or drag the layer height" class="button hub" type="button" data-icon="layers">Layer <span id="level">0</span></button>
          </div>
        </div>
        <div id="legend" class="legend" hidden>
          <span><i class="joined">✓</i> Joined</span><span><i class="open">○</i> Open</span><span><i class="blocked">×</i> Blocked</span>
        </div>
        <div class="board-bottom">
          <button id="openParts" class="button primary mobile-only" data-icon="parts">Parts</button>
        </div>
        <div id="toast" class="toast" role="status" hidden></div>
      </section>
    </div>
    <footer class="statusbar">
      <span id="status">Choose a part to build · Drag to pan · Scroll to zoom</span>
      <span id="pieceCount"></span>
    </footer>
  </main>
  <dialog id="dialog"><div id="dialogContent"></div></dialog>
  <input type="file" id="importFile" accept=".json,.marbleworld,application/json" hidden>
`;

export function mountInterface(root){
  root.innerHTML=markup;
  const style=document.createElement('link');
  style.rel='stylesheet';
  style.href=new URL('./interface.css',import.meta.url);
  const ready=new Promise((resolve,reject)=>{
    style.addEventListener('load',resolve,{once:true});
    style.addEventListener('error',()=>reject(Error('Marble World controls could not load.')),{once:true});
  });
  document.head.append(style);
  const $=id=>root.querySelector('#'+id);
  for(const control of root.querySelectorAll('[data-icon]'))control.insertAdjacentHTML('afterbegin',svg(control.dataset.icon));
  let game, buildControls, toolbar, group='bricks', toastTimer;
  function toast(message){
    const popup=$('dialog').open?$('dialogNotice'):$('toast');
    $('toast').hidden=true;
    clearTimeout(toastTimer);
    popup.textContent=message;popup.hidden=false;
    toastTimer=setTimeout(()=>{popup.hidden=true;},3200);
  }
  function drawCatalog(){
    const catalog=$('catalog');
    catalog.replaceChildren();
    for(const [kind,definition] of Object.entries(parts)){
      if(definition.group!==group)continue;
      const button=document.createElement('button');
      button.className='part-card';button.dataset.kind=kind;
      const image=document.createElement('canvas');image.setAttribute('aria-hidden','true');
      const label=document.createElement('b');label.textContent=definition.label;
      const detail=document.createElement('small');detail.textContent=definition.detail;
      button.append(image,label,detail);catalog.append(button);
      drawIcon(image,kind,game.state().world.palette[kind]||definition.color);
      button.addEventListener('click',()=>{game.selectTool(kind);$('library').classList.remove('shown');});
    }
  }
  function renderCatalog(){
    drawCatalog();
    for(const button of root.querySelectorAll('.tab')){
      button.classList.toggle('active',button.dataset.group===group);
      button.setAttribute('aria-pressed',button.dataset.group===group);
    }
    updateCatalogControls();
  }
  function updateCatalogControls(){
    const {tool,playing}=game.state();
    for(const card of root.querySelectorAll('.part-card')){
      card.classList.toggle('active',card.dataset.kind===tool?.kind);
      card.setAttribute('aria-pressed',card.dataset.kind===tool?.kind);
      card.disabled=playing;
    }
  }

  const dialog=$('dialog');
  function showDialog(label,html){
    const body=$('dialogContent');
    body.innerHTML='<div class="dialog-inner"><div class="dialog-heading"><h2>'+escapeText(label)+'</h2><button type="button" id="dismiss" class="button icon-button" aria-label="Close">'+svg('close')+'</button></div>'+html+'<div id="dialogNotice" class="dialog-notice" role="status" hidden></div></div>';
    $('dismiss').onclick=()=>dialog.close();
    if(!dialog.open)dialog.showModal();
  }
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
  const optionList=(options,value)=>options.map(([v,label])=>'<option value="'+escapeText(v)+'"'+(v===value?' selected':'')+'>'+escapeText(label)+'</option>').join('');
  function showLayers(){
    const {view,world,playing}=game.state();
    const options=[['solid','Full colour'],['dim','Dimmed'],['transparent','Transparent'],['hidden','Hidden']];
    showDialog('Layers & scenery',
      '<div class="fields"><label class="field inline">Show placement plane<input type="checkbox" id="showPlane"'+(view.showPlane?' checked':'')+'></label>'+
      '<label class="field">Above active layer<select id="aboveStyle">'+optionList(options,view.above)+'</select></label>'+
      '<label class="field">Below active layer<select id="belowStyle">'+optionList([...options.slice(0,3),['outline','Dashed outlines'],options[3]],view.below)+'</select></label>'+
      '<label class="field">Scenery<select id="theme"'+(playing?' disabled':'')+'>'+optionList([['clouds','Sun & clouds'],['construction','Construction yard'],['laser','Night laser tag']],world.theme)+'</select></label></div>');
    for(const [id,prop] of [['aboveStyle','above'],['belowStyle','below'],['showPlane','showPlane']]){
      $(id).onchange=event=>{
        game.setViewOption(prop,id==='showPlane'?event.target.checked:event.target.value);
      };
    }
    $('theme').onchange=e=>game.setTheme(e.target.value);
  }
  function showLevel(){
    const {view}=game.state();
    showDialog('Go to layer','<form id="layerForm"><label class="field">Placement layer<input id="layerInput" type="number" min="-10000" max="10000" value="'+view.layer+'" required></label><div class="dialog-buttons"><button class="button primary">Set layer</button></div></form>');
    $('layerForm').onsubmit=event=>{event.preventDefault();game.setLayer(Number($('layerInput').value));dialog.close();};
  }
  function showPaint(kind,id){
    const {world,tool,selected,playing}=game.state();
    if(playing){toast('Pause to change part colours.');return;}
    const piece=()=>world.pieces.find(p=>p.id===id);
    const target=piece();
    kind=kind||tool?.kind||selected?.kind||'brickStraight';
    const selectedColor=target?(target.color||world.palette[target.kind]||parts[target.kind].color):world.palette[kind]||parts[kind].color;
    const controls=target?'<p>Applies to this '+escapeText(parts[kind].label.toLowerCase())+'.</p>'
      :'<label class="field">Part type<select id="paintType">'+optionList(Object.entries(parts).map(([key,part])=>[key,part.label]),kind)+'</select></label><p>Applies to all '+escapeText(parts[kind].label.toLowerCase())+' pieces using the default colour.</p>';
    showDialog(target?'Piece colour':'Part colours',controls+'<div class="swatches">'+colors.map((color,i)=>'<button type="button" class="swatch'+(color===selectedColor?' selected':'')+'" data-color="'+color+'" style="background:'+color+'" aria-label="Colour '+(i+1)+' '+color+'" title="'+color+'">'+(color===selectedColor?'✓':'')+'</button>').join('')+'</div><div class="dialog-buttons"><button class="button" id="clearPaint">'+(target?'Use part colour':'Restore original colour')+'</button></div>');
    if($('paintType'))$('paintType').onchange=e=>showPaint(e.target.value);
    for(const button of root.querySelectorAll('.swatch'))button.onclick=()=>{
      game.paint(kind,id,button.dataset.color);
      showPaint(kind,id);
    };
    $('clearPaint').onclick=()=>{
      game.paint(kind,id,null);
      showPaint(kind,id);
    };
  }
  function showPartSettings(id){
    const {world,playing}=game.state();
    const piece=world.pieces.find(p=>p.id===id);
    if(!piece||playing)return;
    const data=parts[piece.kind];
    let markup='';
    if(data.type==='starter')markup='<label class="field">Marbles loaded<input id="marbleCount" type="number" min="1" max="120" value="'+piece.count+'"></label>';
    else {
      const redirect=data.type==='redirect',field=redirect?'exits':'mask';
      markup='<p>'+(redirect?'Choose which sides marbles can exit.':'Open or close each side entry.')+'</p><div class="fields">'+sideNames.map((_,i)=>'<label class="field inline">'+sideNames[rotation(i+piece.r)]+'<input type="checkbox" data-side="'+i+'"'+(piece[field]&(1<<i)?' checked':'')+'></label>').join('')+'</div>';
      if(redirect)markup+='<label class="field">Exit sequence<select id="redirectOrder">'+optionList([['cw','Clockwise'],['ccw','Anticlockwise']],piece.ccw?'ccw':'cw')+'</select></label>';
    }
    showDialog(data.label,markup);
    if($('marbleCount'))$('marbleCount').onchange=e=>{
      e.target.value=game.configure(id,'count',Number(e.target.value));
    };
    for(const choice of root.querySelectorAll('[data-side]')){
      choice.onchange=e=>{
        const field=data.type==='redirect'?'exits':'mask', bit=1<<Number(e.target.dataset.side);
        game.configure(id,field,e.target.checked?piece[field]|bit:piece[field]&~bit);
      };
    }
    if($('redirectOrder'))$('redirectOrder').onchange=e=>game.configure(id,'ccw',e.target.value==='ccw');
  }
  function showSets(){
    const {world,playing}=game.state();
    if(playing){toast('Pause to change marble sets.');return;}
    const set=world.sets[world.set];
    showDialog('Marble sets','<div class="fields"><label class="field">Active set<select id="marbleSet">'+optionList(world.sets.map((item,i)=>[String(i),item.name]),String(world.set))+'</select></label><label class="field">Set name<input id="setName" maxlength="35" value="'+escapeText(set.name)+'"></label></div>'+
      '<div class="set-list">'+set.marbles.map((entry,i)=>'<div class="set-row"><input type="color" value="'+entry.color+'" data-marble-color="'+i+'" aria-label="Marble '+(i+1)+' colour"><select aria-label="Marble '+(i+1)+' effect" data-effect="'+i+'">'+optionList(effects.map(effect=>[effect,names[effect]]),entry.effect)+'</select><button class="button icon-button" data-delete-marble="'+i+'" aria-label="Remove marble '+(i+1)+'"'+(set.marbles.length<2?' disabled':'')+'>'+svg('trash')+'</button></div>').join('')+'</div>'+
      '<div class="dialog-buttons"><button id="newMarble" class="button"'+(set.marbles.length>=32?' disabled':'')+'>Add marble</button><button id="newSet" class="button primary"'+(world.sets.length>=64?' disabled':'')+'>New set</button><button id="removeSet" class="button"'+(world.sets.length<2?' disabled':'')+'>Delete set</button></div>');
    $('marbleSet').onchange=e=>{game.changeSets('select',Number(e.target.value));showSets();};
    $('setName').onchange=e=>{
      const name=e.target.value.trim()||set.name;
      if(name!==set.name){game.changeSets('name',name);$('marbleSet').selectedOptions[0].textContent=name;}
      e.target.value=name;
    };
    for(const input of root.querySelectorAll('[data-marble-color]'))input.onchange=e=>game.changeSets('color',Number(e.target.dataset.marbleColor),e.target.value);
    for(const input of root.querySelectorAll('[data-effect]'))input.onchange=e=>game.changeSets('effect',Number(e.target.dataset.effect),e.target.value);
    for(const button of root.querySelectorAll('[data-delete-marble]')){
      button.onclick=()=>{game.changeSets('deleteMarble',Number(button.dataset.deleteMarble));showSets();};
    }
    $('newMarble').onclick=()=>{game.changeSets('addMarble');showSets();};
    $('newSet').onclick=()=>{
      game.changeSets('addSet');
      showSets();$('setName').focus();$('setName').select();
    };
    $('removeSet').onclick=()=>{game.changeSets('deleteSet');showSets();};
  }
  function exportWorld(){
    const payload=game.exportWorld();
    const {title}=payload;
    const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
    const anchor=document.createElement('a');
    anchor.href=url;anchor.download=(title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'marble-world')+'.marbleworld.json';
    anchor.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
  }
  function showWorld(){
    const {saves,title,playing}=game.state();
    const saveOptions=saves.map((save,i)=>[String(i),String(save.title??'Saved world')]);
    showDialog('World',
      '<label class="field">World name<input id="worldName" value="'+escapeText(title)+'" maxlength="60"'+(playing?' disabled':'')+'></label><div class="dialog-buttons">'+
      '<button id="saveWorld" class="button primary">Save world</button><button id="exportWorld" class="button">Export file</button><button id="chooseImport" class="button"'+(playing?' disabled':'')+'>Import file</button></div>'+
      '<div class="dialog-buttons"><button id="blankWorld" class="button"'+(playing?' disabled':'')+'>New blank world</button><button id="demoWorld" class="button"'+(playing?' disabled':'')+'>Open sample</button></div>'+
      (saves.length?'<div class="dialog-buttons"><label class="field">Saved worlds<select id="savedWorlds">'+optionList(saveOptions,'0')+'</select></label><button id="loadWorld" class="button"'+(playing?' disabled':'')+'>Open saved world</button></div>':''));
    $('worldName').onchange=e=>{
      const next=e.target.value.trim()||title;
      game.rename(next);
      e.target.value=game.state().title;
    };
    $('saveWorld').onclick=()=>{
      if(game.save()){showWorld();toast('World saved.');}
    };
    $('exportWorld').onclick=exportWorld;
    $('chooseImport').onclick=()=>{$('importFile').value='';$('importFile').click();};
    $('blankWorld').onclick=()=>{if(game.openSample(true))dialog.close();};
    $('demoWorld').onclick=()=>{if(game.openSample(false))dialog.close();};
    if($('loadWorld'))$('loadWorld').onclick=()=>{
      if(game.openSaved(Number($('savedWorlds').value)))dialog.close();
    };
  }
  $('importFile').addEventListener('change',async event=>{
    const file=event.target.files[0];
    if(!file||game.state().playing)return;
    try{
      if(file.size>3e6)throw Error('The file is too large for a Marble World save.');
      const data=JSON.parse(await file.text());
      const name=typeof data.title==='string'&&data.title.trim()?data.title.trim().slice(0,60):file.name.replace(/(?:\.marbleworld)?\.json$/i,'');
      if(game.importWorld(data,name)){dialog.close();toast('World imported.');}
    }catch(error){toast(error instanceof SyntaxError?'That file contains invalid JSON.':error.message);}
  });
  function showHelp(){
    const controls=[
      ['Open piece actions','Tap a brick or path'],['Use the action web','Hold, slide along a strand, release'],['Move a piece','Drag it along its layer'],['Change piece height','Drag the Height handle'],['Snap two ends','Tap an end, then a green target'],['Pan','Drag empty space · Two fingers'],['Zoom','Scroll · Pinch · + / −'],['Rotate view','Q / E'],['Top-down','T'],['Raise / lower plane','Page Up / Down'],['Frame build','F'],['Rotate part','R'],['Delete selected piece','Delete'],['Undo / redo','Ctrl or Cmd + Z / Shift + Z'],['Return to Select','Esc']
    ];
    showDialog('Controls & shortcuts','<dl class="shortcut-list">'+controls.map(([a,b])=>'<dt>'+a+'</dt><dd>'+b+'</dd>').join('')+'</dl>');
  }
  function fullscreen(){
    const el=document.documentElement;
    if(document.fullscreenElement){
      document.exitFullscreen().catch(()=>toast('Fullscreen could not be closed.'));
    }else if(el.requestFullscreen){
      el.requestFullscreen().catch(()=>toast('Fullscreen is unavailable in this window.'));
    }else if(el.webkitRequestFullscreen)el.webkitRequestFullscreen();
    else toast('The game already fills the browser window.');
  }

  const canvas=$('board');
  let catalogKey='',uiKey='',layout='orbit';
  try{
    const preference=localStorage.getItem('marble-world.control-layout.1');
    if(Object.hasOwn(layouts,preference))layout=preference;
  }catch{}
  const mode=()=>layout;
  function selectLayout(next){
    layout=next;
    try{localStorage.setItem('marble-world.control-layout.1',next);}catch{}
    toolbar.close();buildControls.refresh();
    toast(layouts[next]+' controls');
  }
  function toolbarActions(id){
    const {view,playing,world}=game.state();
    const action=(id,label,icon,run,details={})=>({id,label,icon,run,...details});
    const openDialog=show=>()=>{toolbar.close();show();};
    switch(id){
      case 'viewHub':return [
        action('left','Turn left','turnLeft',()=>game.turnCamera(-1),{effect:'rotate'}),
        action('right','Turn right','turnRight',()=>game.turnCamera(1),{effect:'rotate'}),
        action('angle',view.top?'Isometric':'Top-down',view.top?'isometric':'top',game.toggleTop),
        {id:'zoom',label:'Zoom',icon:'plus',children:()=>[
          action('in','Zoom in','plus',()=>game.zoom(1.25)),
          action('out','Zoom out','minus',()=>game.zoom(.8)),
          action('fit','Fit build','frame',game.fit)
        ]},
        {id:'controls',label:'Controls',icon:'orbit',children:()=>Object.entries(layouts).map(([key,label])=>
          action(key,label,key==='orbit'?'orbit':'fork',()=>selectLayout(key),{pressed:key===layout}))}
      ];
      case 'layerNumber':return [
        action('up','Plane up','up',()=>game.setLayer(game.state().view.layer+1),{effect:'height'}),
        action('down','Plane down','down',()=>game.setLayer(game.state().view.layer-1),{effect:'height'}),
        action('fade','Fade above','layers',game.fadeAbove,{pressed:view.above==='transparent'}),
        action('goto','Go to layer','frame',openDialog(showLevel)),
        action('details','Visibility','tune',openDialog(showLayers),{title:'Visibility and scenery'})
      ];
      case 'files':return [
        action('save','Save','check',()=>{if(game.save())toast('World saved.');}),
        action('export','Export','down',openDialog(exportWorld)),
        ...(!playing?[action('import','Import','up',openDialog(()=>{$('importFile').value='';$('importFile').click();}))]:[]),
        action('world','World details','folder',openDialog(showWorld))
      ];
      case 'marbles':return [
        action('sets','Marble sets','tune',openDialog(showSets)),
        ...(!playing?[
          action('previous','Prior set','turnLeft',()=>changeActiveSet(-1)),
          action('next','Next set','turnRight',()=>changeActiveSet(1)),
          ...world.sets.slice(0,3).map(({name},index)=>action('set'+index,name,'marble',()=>{
            game.changeSets('select',index);toast(name);
          },{pressed:world.set===index}))
        ]:[])
      ];
      default:return [];
    }
  }
  function changeActiveSet(direction){
    const {world}=game.state();
    const index=(world.set+direction+world.sets.length)%world.sets.length;
    game.changeSets('select',index);toast(world.sets[index].name);
  }
  function update(model){
    const {view,world,playing,complete,run,title,tool,selected,canUndo,canRedo,canPlace,anchored,dragging,snapSource,snapCount}=model;
    const catalogVersion=JSON.stringify(world.palette);
    if(catalogKey!==catalogVersion){catalogKey=catalogVersion;renderCatalog();}
    const label=run?(playing?'Running':complete?'Complete':'Paused')+' · '+run.caught+' caught'+(run.lost?' · '+run.lost+' lost':''):title;
    const nextKey=JSON.stringify([view.connections,view.layer,view.top,view.above,playing,complete,!!run,label,tool?.kind,selected?.id,canUndo,canRedo,canPlace,anchored,dragging,world.pieces.length,snapSource?.id,snapSource?.index,snapCount,world.set]);
    if(uiKey===nextKey)return;
    uiKey=nextKey;
    $('undo').disabled=!canUndo;$('redo').disabled=!canRedo;$('resetRun').disabled=!run;
    $('hand').classList.toggle('active',!tool);$('hand').setAttribute('aria-pressed',!tool);
    $('connections').setAttribute('aria-pressed',view.connections);$('legend').hidden=!view.connections;
    canvas.classList.toggle('placing',!!tool&&!playing);canvas.classList.toggle('dragging',dragging);
    $('level').textContent=view.layer;
    const playLabel=playing?'Pause':complete?'Run again':run?'Resume':'Run marbles';
    $('play').innerHTML=svg(playing?'pause':'play')+'<span class="compact-label">'+playLabel+'</span>';
    $('play').setAttribute('aria-label',playLabel);
    $('pieceCount').textContent=world.pieces.length+(world.pieces.length===1?' piece':' pieces');
    $('status').textContent=playing?'Pause to edit'
      :snapSource?(snapCount?'Tap a green target to snap ('+snapCount+')':'No compatible targets · Tap the end again to cancel')
      :tool?(anchored?'Connection aligned · Tap the preview to place':'Tap a cell, brick top or connection')
      :selected?parts[selected.kind].label+' · Drag to move · Hold and slide for actions'
      :'Tap a piece for actions · Drag empty space to pan';
    if($('runInfo').textContent!==label)$('runInfo').textContent=label;
    updateCatalogControls();toolbar?.refresh();
  }
  function connect(controller){
    game=controller;
    const bind=(id,action)=>{$(id).addEventListener('click',action);};
    toolbar=createToolbarControls(root,{icon:svg,mode});
    buildControls=createBuildControls($('scene'),canvas,game,{icon:svg,mode,paint:showPaint,details:showPartSettings,notice:toast});
    let layerStart=0;
    for(const id of ['viewHub','layerNumber','files','marbles']){
      toolbar.bind($(id),()=>toolbarActions(id),id==='layerNumber'?{
        start:()=>{layerStart=game.state().view.layer;},
        move:dy=>game.setLayer(layerStart-Math.round(dy/24))
      }:null);
    }
    bind('undo',game.undo);bind('redo',game.redo);bind('hand',game.selectHand);
    bind('play',()=>{toolbar.close();game.runAction();});bind('resetRun',game.resetRun);
    bind('connections',()=>game.setViewOption('connections',!game.state().view.connections));
    bind('help',showHelp);bind('paint',()=>showPaint());bind('fullscreen',fullscreen);
    bind('about',()=>showDialog('Marble World','<img class="cover" src="marble-world-cover.png" alt="Marble World cover showing a colourful track among clouds and a galaxy marble">'));
    bind('openParts',()=>{toolbar.close();$('library').classList.toggle('shown');});
    bind('closeParts',()=>$('library').classList.remove('shown'));
    for(const button of root.querySelectorAll('.tab'))button.onclick=()=>{group=button.dataset.group;renderCatalog();};
    window.addEventListener('keydown',event=>{
      if(dialog.open||['INPUT','TEXTAREA','SELECT'].includes(event.target?.tagName))return;
      const name=event.key.toLowerCase();
      if((event.ctrlKey||event.metaKey)&&name==='z'){
        event.preventDefault();if(event.shiftKey)game.redo();else game.undo();return;
      }
      if((event.ctrlKey||event.metaKey)&&name==='y'){event.preventDefault();game.redo();return;}
      if(event.ctrlKey||event.metaKey||event.altKey)return;
      if(name===' '&&event.target?.tagName!=='BUTTON'){event.preventDefault();game.setSpaceHeld(true);}
      if(name==='escape'){if(!toolbar.close(true)&&!game.cancelConnection())game.selectHand();}
      if(name==='delete'||name==='backspace'){event.preventDefault();game.remove();}
      if(name==='r')game.rotatePart(event.shiftKey?-1:1);
      if(name==='q')game.turnCamera(-1);
      if(name==='e')game.turnCamera(1);
      if(name==='t')game.toggleTop();
      if(name==='f')game.fit();
      if(name==='+'||name==='=')game.zoom(1.25);
      if(name==='-')game.zoom(.8);
      if(name==='pageup'||name===']'){event.preventDefault();game.setLayer(game.state().view.layer+1);}
      if(name==='pagedown'||name==='['){event.preventDefault();game.setLayer(game.state().view.layer-1);}
      if(name==='enter'&&game.state().tool&&event.target?.tagName!=='BUTTON')game.place();
    });
    window.addEventListener('keyup',event=>{if(event.key===' ')game.setSpaceHeld(false);});
    window.addEventListener('blur',()=>game.setSpaceHeld(false));
    window.addEventListener('pagehide',game.storeWorld);
    const resize=new ResizeObserver(()=>{game.resize();toolbar.refresh();});
    resize.observe($('scene'));
  }
  function sceneChanged(frame){
    buildControls?.render(frame);
    if(!frame.source)return;
    const total=game.state().snapCount;
    if(!total)return;
    const message=frame.targets.length?'Tap a green target to snap ('+frame.targets.length+' in view)':'No targets in view · Pan or reveal another layer';
    if($('status').textContent!==message)$('status').textContent=message;
  }
  return {canvas,ready,connect,update,notice:toast,sceneChanged};
}
