import {parts, colors, sideNames, headingFor, screenHeading, isSource, optionValue, guideDefaults, belowViews} from './world.js';
import {createCatalogue} from './catalogue.js';
import {sampleCourses} from './courses.js';
import {createBuildControls} from './build-controls.js';
import {bindDragHandle,confirmPress} from './marking-menu.js';
import {layouts} from './control-layouts.js';
import {sideViewNames} from './camera.js';

const icons={
  portal:'<circle cx="12" cy="12" r="8"/><path d="M7 12h8m-3-3 3 3-3 3"/>',
  mirror:'<path d="M12 3v18M9 6l-6 3v6l6 3zM15 6l6 3v6l-6 3z"/>',
  heading:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  moon:'<path d="M20.5 15.5A9 9 0 1 1 8.5 3.5 7.4 7.4 0 0 0 20.5 15.5Z"/>',
  brush:'<path d="m14 13-3-3L18.6 3l2.4 2.4L14 13ZM9 12c-3-.5-4.5 2-4 4.5L3 20c6.5.5 10-2 8-6Z"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  eyeOff:'<path d="m3 3 18 18M10.5 10.5a2.1 2.1 0 0 0 3 3M6.3 6.3C4.3 7.6 3 9.5 2 12c2 4.3 5.5 6.5 10 6.5 1.7 0 3.2-.3 4.5-1M10 5.7c.7-.1 1.3-.2 2-.2 4.5 0 8 2.2 10 6.5-.5 1-1 1.9-1.8 2.7"/>',
  eye:'<path d="M2 12c2-4.3 5.5-6.5 10-6.5s8 2.2 10 6.5c-2 4.3-5.5 6.5-10 6.5S4 16.3 2 12Z"/><circle cx="12" cy="12" r="2.6"/>',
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
  move:'<path d="M12 4v16m-4-12 4-4 4 4m-8 8 4 4 4-4"/>',
  check:'<path d="m5 12 4 4L19 6"/>'
};
const svg=(name)=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';
const directionLabel=heading=>'<span class="direction-label" style="--heading:var(--heading-'+heading+',0rad)">'+svg('heading')+sideNames[heading]+'</span>';
const escapeText=text=>String(text).replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const markup=`
  <header class="app-header">
    <div class="header-brand">
      <button id="mainMenu" class="button icon-button" type="button" data-icon="menu" aria-label="Main menu" aria-expanded="false" aria-controls="mainMenuPanel"></button>
      <button class="brand" id="about" title="Marble World cover art">
        <span class="brand-marble" aria-hidden="true"></span>
        <span class="brand-name">Marble <b>World</b></span>
      </button>
      <nav id="mainMenuPanel" class="main-menu-panel" aria-label="Main menu" hidden>
        <button id="files" class="button" data-icon="folder">World</button>
        <button id="marbles" class="button" data-icon="marble">Marbles</button>
        <button id="fullscreen" class="button" data-icon="fullscreen">Fullscreen</button>
        <button id="darkMode" class="button" data-icon="moon" aria-pressed="false">Dark interface</button>
      </nav>
    </div>
    <button id="courses" class="button course-title" type="button" data-icon="folder" title="Open courses">
      <span class="course-heading"><b id="courseName">Cloud Run</b><small id="runInfo" aria-live="polite"></small></span>
    </button>
    <div class="header-actions" role="group" aria-label="Editing history">
      <button id="undo" class="button tool icon-button" data-icon="undo" title="Undo (Ctrl+Z)" aria-label="Undo"></button>
      <button id="redo" class="button tool icon-button" data-icon="redo" title="Redo (Ctrl+Shift+Z)" aria-label="Redo"></button>
    </div>
  </header>
  <main class="workspace">
    <div class="editor">
      <aside class="library" id="library" aria-label="Part picker">
        <div class="library-heading">
          <h1>Parts</h1>
          <button id="paint" class="button icon-button" data-icon="brush" title="Paint brush" aria-label="Paint brush" aria-pressed="false"></button>
          <button id="closeParts" class="button icon-button mobile-only" data-icon="close" title="Close parts" aria-label="Close parts"></button>
        </div>
        <div id="catalogFilters" class="catalog-filters" role="group" aria-label="Filter parts"></div>
        <div id="filterTarget" class="filter-target" hidden>
          <div class="filter-readout"><strong></strong><small></small></div>
          <button type="button" class="button" data-icon="close" aria-label="Clear connection filter"></button>
        </div>
        <button type="button" id="unavailableParts" class="button unavailable-parts" aria-pressed="false" hidden>Show unavailable parts</button>
        <div id="catalog" class="catalog"></div>
        <button id="help" class="help" data-icon="help">Controls &amp; shortcuts</button>
      </aside>
      <section id="scene" class="scene" aria-label="Marble run editor">
        <canvas id="terrain" class="scene-layer" aria-hidden="true"></canvas>
        <canvas id="geometry" class="scene-layer" aria-hidden="true"></canvas>
        <canvas id="board" tabindex="0" aria-label="Marble run building area"></canvas>
        <div class="board-top">
          <div id="compass" class="compass" aria-label="World directions"><span data-direction="0">W</span><span data-direction="1">N</span><span data-direction="2">E</span><span data-direction="3">S</span></div>
          <div class="board-tools">
            <div class="panel-toggles">
              <button id="viewHub" class="button hub" type="button" data-icon="isometric" aria-expanded="false" aria-controls="viewPanel">View</button>
              <button id="layerNumber" title="Toggle Layers or drag to change the layer" class="button hub" type="button" data-icon="layers" aria-expanded="false" aria-controls="layersPanel">Layers <span id="level">0</span></button>
            </div>
            <div class="persistent-panels">
              <section id="viewPanel" class="persistent-panel" aria-label="View controls" hidden>
                <div class="panel-pair">
                  <button id="viewLeft" class="button" data-icon="turnLeft" aria-label="Turn view left" title="Turn view left (Q)"></button>
                  <button id="viewRight" class="button" data-icon="turnRight" aria-label="Turn view right" title="Turn view right (E)"></button>
                </div>
                <div class="panel-pair">
                  <button id="zoomIn" class="button" data-icon="plus" aria-label="Zoom in"></button>
                  <button id="zoomOut" class="button" data-icon="minus" aria-label="Zoom out"></button>
                </div>
                <label class="panel-select">Camera<select id="cameraMode">
                  <option value="free">Free orbit</option>
                  <option value="angled">Angled</option>
                  <option value="top">Top-down</option>
                  <optgroup label="Side views">
                    <option value="side-2">North side</option>
                    <option value="side-1">East side</option>
                    <option value="side-0">South side</option>
                    <option value="side-3">West side</option>
                  </optgroup>
                </select></label>
                <button id="cameraSettings" class="button" data-icon="tune">Camera settings</button>
                <button id="fitBuild" class="button" data-icon="frame">Fit build</button>
                <label class="panel-check"><input type="checkbox" id="showIgnored"> Show ignored ends</label>
                <label class="panel-select">Action layout<select id="actionLayout"></select></label>
                <small id="rendererName"></small>
              </section>
              <section id="layersPanel" class="persistent-panel" aria-label="Layer controls" hidden>
                <div class="panel-pair">
                  <button id="layerUp" class="button" data-icon="up" aria-label="Plane up" title="Plane up (Page Up)"></button>
                  <button id="layerDown" class="button" data-icon="down" aria-label="Plane down" title="Plane down (Page Down)"></button>
                </div>
                <button id="fadeAbove" class="button" data-icon="layers" aria-pressed="false">Fade above</button>
                <button id="layerGo" class="button" data-icon="frame">Go to layer</button>
                <small class="layer-guide-label">Vertical guides</small>
                <div class="panel-pair">
                  <button id="guideUp" class="button" data-icon="up" aria-pressed="false" aria-label="Guides above all parts" title="Show vertical guides above parts"></button>
                  <button id="guideDown" class="button" data-icon="down" aria-pressed="false" aria-label="Guides below all parts" title="Show vertical guides below parts"></button>
                </div>
                <button id="alignmentGuides" class="button" data-icon="top" aria-pressed="false" aria-label="Row / column guides" title="Extend the selected part’s rows and columns">Row / column</button>
                <button id="highlightLayer" class="button" data-icon="frame" aria-pressed="false">Highlight layer</button>
                <small id="alignmentLayer" hidden></small>
                <button id="layerDetails" class="button" data-icon="tune">Visibility</button>
              </section>
            </div>
          </div>
        </div>
        <div id="legend" class="legend" hidden>
          <span><i class="joined">•</i> Joined</span><span><i class="open">○</i> Open</span><span><i class="blocked">×</i> Blocked</span><span id="ignoredLegend" hidden><i class="ignored">−</i> Ignored</span>
        </div>
        <section id="snapPanel" class="snap-panel" aria-label="Connection options" hidden>
          <div class="snap-panel-heading"><strong id="snapEnd"></strong><button type="button" id="cancelSnap" class="button icon-button" data-icon="close" aria-label="Cancel connection"></button></div>
          <small id="snapSummary"></small>
          <div class="snap-panel-actions">
            <button type="button" id="snapParts" class="button mobile-only">Parts that fit</button>
            <button type="button" id="inspectSnaps" class="button" aria-pressed="false">Check unavailable ends</button>
          </div>
          <p id="snapNote" role="status" hidden></p>
        </section>
        <div id="batchBar" class="batch-bar" aria-label="Selection actions" hidden>
          <b id="selectionCount"></b>
          <button id="batchLeft" class="button icon-button" data-icon="turnLeft" aria-label="Rotate selection left" title="Rotate selection left"></button>
          <button id="batchRight" class="button icon-button" data-icon="turnRight" aria-label="Rotate selection right" title="Rotate selection right"></button>
          <button id="batchColor" class="button icon-button" data-icon="paint" aria-label="Colour selection" title="Colour selection"></button>
          <button id="batchCopy" class="button icon-button" data-icon="copy" aria-label="Copy selection" title="Copy selection"></button>
          <button id="batchDelete" class="button icon-button" data-icon="trash" aria-label="Delete selection" title="Delete selection"></button>
        </div>
        <button id="endBrush" class="button brush-stop" data-icon="brush" hidden>Finish painting</button>
        <div class="board-bottom">
          <div class="board-dock" role="group" aria-label="Camera and run controls">
            <button id="openParts" class="button primary mobile-only" data-icon="parts" aria-label="Parts"><span class="parts-label">Parts</span></button>
            <button id="hand" class="button tool icon-button" data-icon="pointer" aria-label="Multi-select" aria-pressed="false" title="Multi-select"></button>
            <button id="connections" class="button tool icon-button" data-icon="connections" aria-label="Connections" aria-pressed="false" title="Connections"></button>
            <button id="cameraLeft" class="button dock-arrow" data-icon="turnLeft" aria-label="Rotate camera left" title="Rotate camera left (Q)"></button>
            <button id="resetRun" class="button icon-button" data-icon="reset" title="Reset run" aria-label="Reset run"></button>
            <button id="play" class="button primary" data-icon="play">Run</button>
            <button id="cameraRight" class="button dock-arrow" data-icon="turnRight" aria-label="Rotate camera right" title="Rotate camera right (E)"></button>
          </div>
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
  let game, buildControls, catalogue, toastTimer;
  function toast(message){
    const popup=$('dialog').open?$('dialogNotice'):$('toast');
    $('toast').hidden=true;
    clearTimeout(toastTimer);
    popup.textContent=message;popup.hidden=false;
    toastTimer=setTimeout(()=>{popup.hidden=true;},3200);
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
  function showCameraSettings(){
    const {view}=game.state();
    const axes=[['invertOrbitX','Invert left/right drag'],['invertOrbitY','Invert up/down drag']];
    const fields=axes.map(([id,label])=>
      '<label class="field inline">'+label+'<input type="checkbox" id="'+id+'"'+(view[id]?' checked':'')+'></label>');
    showDialog('Camera settings','<div class="fields">'+fields.join('')+'</div>');
    for(const [id] of axes)$(id).onchange=event=>game.setViewOption(id,event.target.checked);
  }
  function showLayers(){
    const {view,world,playing}=game.state();
    const options=[['solid','Full colour'],['dim','Dimmed'],['transparent','Transparent'],['outline','Dashed outlines'],['hidden','Hidden']];
    const planeOptions=[['off','Off'],['grid','Grid'],['tint','Tinted grid'],['outline','Outline']];
    showDialog('Layers & scenery',
      '<div class="fields"><label class="field inline">Show placement plane<input type="checkbox" id="showPlane"'+(view.showPlane?' checked':'')+'></label>'+
      '<label class="field">Parts above active layer<select id="aboveStyle">'+optionList(options,view.above)+'</select></label>'+
      '<label class="field">Parts below active layer<select id="belowStyle">'+optionList(options,view.below)+'</select></label>'+
      '<label class="field">Vertical guide length in layers<input type="number" id="guideLength" min="1" max="12" value="'+view.guideLength+'"></label>'+
      '<label class="field">Unused support bricks<select id="supportStyle">'+optionList([['inherit','Follow layer style'],...options],view.support)+'</select></label>'+
      '<label class="field">Plane one layer above<select id="upperPlane">'+optionList(planeOptions,view.upperPlane)+'</select></label>'+
      '<label class="field">Plane one layer below<select id="lowerPlane">'+optionList(planeOptions,view.lowerPlane)+'</select></label>'+
      '<label class="field">Scenery<select id="theme"'+(playing?' disabled':'')+'>'+optionList([['clouds','Sun & clouds'],['construction','Construction yard'],['laser','Night laser tag']],world.theme)+'</select></label></div>');
    for(const [id,prop] of [['aboveStyle','above'],['belowStyle','below'],['supportStyle','support'],['upperPlane','upperPlane'],['lowerPlane','lowerPlane'],['showPlane','showPlane']]){
      $(id).onchange=event=>game.setViewOption(prop,id==='showPlane'?event.target.checked:event.target.value);
    }
    $('guideLength').onchange=event=>{
      const value=event.target.valueAsNumber;
      if(Number.isFinite(value))game.setViewOption('guideLength',Math.max(1,Math.min(12,Math.round(value))));
      event.target.value=game.state().view.guideLength;
    };
    $('theme').onchange=e=>game.setTheme(e.target.value);
  }
  function showLevel(){
    let center=game.state().view.layer;
    showDialog('Go to layer','<div class="fields"><label class="field">Current layer <output id="layerValue">'+center+'</output><input id="layerSlider" type="range" min="-5" max="5" step="1" value="0"></label><div class="range-labels"><span id="layerLow"></span><span id="layerHigh"></span></div><form id="layerForm" class="field"><label class="field">Jump to an exact layer<input id="layerInput" type="number" min="-10000" max="10000" value="'+center+'" required></label><button class="button">Go to layer</button></form></div>');
    const render=(reset=false)=>{
      const value=game.state().view.layer;
      if(reset){center=value;$('layerSlider').value=0;}
      $('layerValue').textContent=value;$('layerInput').value=value;
      $('layerLow').textContent=Math.max(-10000,center-5);
      $('layerHigh').textContent=Math.min(10000,center+5);
      $('layerSlider').setAttribute('aria-valuetext','Layer '+value);
    };
    $('layerSlider').oninput=event=>{game.setLayer(center+Number(event.target.value));render();};
    $('layerSlider').onchange=()=>render(true);
    $('layerForm').onsubmit=event=>{event.preventDefault();game.setLayer(Number($('layerInput').value));render(true);};
    render();
  }
  function palette(title,apply){
    if(game.state().playing){toast('Pause before painting.');return;}
    showDialog(title,'<div class="swatches">'+colors.map(color=>'<button type="button" class="swatch" data-palette-colour="'+color+'" style="background:'+color+'" aria-label="Colour '+color+'"></button>').join('')+'</div>');
    for(const option of dialog.querySelectorAll('[data-palette-colour]'))option.onclick=()=>{apply(option.dataset.paletteColour);dialog.close();};
  }
  function showBrush(){
    palette('Paint brush',color=>{
      game.setBrush(color);$('library').classList.remove('shown');
      toast('Tap or drag across pieces to paint.');
    });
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
    for(const button of dialog.querySelectorAll('.swatch'))button.onclick=()=>{
      game.paint(kind,id,button.dataset.color);
      showPaint(kind,id);
    };
    $('clearPaint').onclick=()=>{
      game.paint(kind,id,null);
      showPaint(kind,id);
    };
  }
  function directionOptions(piece){
    return '<option value="-1">Straight down</option>'+sideNames.map((_,i)=>{
      const heading=headingFor(piece,i);
      return '<option value="'+i+'">'+sideNames[heading]+'</option>';
    }).join('');
  }
  function showPartSettings(id){
    const {world,view,playing}=game.state();
    const piece=world.pieces.find(p=>p.id===id);
    if(!piece||playing)return;
    const data=parts[piece.kind];
    let markup='';
    if(isSource(piece.kind)){
      markup='<label class="field">Marbles loaded<input id="marbleCount" type="number" min="1" max="120" value="'+piece.count+'"></label>';
      if(data.type==='drop')markup+='<label class="field">Drop direction<select id="dropDirection">'+directionOptions(piece)+'</select></label>';
    }else if(data.settings){
      markup='<div class="fields">'+data.settings.map(({field,label,min,max,options})=>{
        const value=optionValue(piece,field);
        const control=options?'<select data-machine-setting="'+field+'">'+optionList(options.map(([id,text])=>[
          String(id),typeof text==='number'?sideNames[headingFor(piece,text)]:text
        ]),String(value))+'</select>':
          '<input type="number" min="'+min+'" max="'+max+'" data-machine-setting="'+field+'" value="'+value+'">';
        return '<label class="field">'+label+control+'</label>';
      }).join('')+'</div>';
    }else {
      const redirect=data.type==='redirect',field=redirect?'exits':'mask';
      markup='<p>'+(redirect?'Choose which sides marbles can exit.':'Open or close each side entry.')+'</p><div class="fields">'+data.ports.map(({heading},i)=>'<label class="field inline">'+directionLabel(headingFor(piece,heading),view)+'<input type="checkbox" data-side="'+i+'"'+(piece[field]&(1<<i)?' checked':'')+'></label>').join('')+'</div>';
      if(redirect)markup+='<label class="field">Exit sequence<select id="redirectOrder">'+optionList([['cw','Clockwise'],['ccw','Counterclockwise']],piece.ccw!==piece.mirrored?'ccw':'cw')+'</select></label>';
    }
    showDialog(data.label,markup);
    if($('marbleCount'))$('marbleCount').onchange=e=>{
      e.target.value=game.configure(id,'count',Number(e.target.value));
    };
    if($('dropDirection')){
      $('dropDirection').value=String(piece.dropDirection);
      $('dropDirection').onchange=e=>game.configure(id,'dropDirection',Number(e.target.value));
    }
    for(const choice of dialog.querySelectorAll('[data-side]')){
      choice.onchange=e=>{
        const field=data.type==='redirect'?'exits':'mask', bit=1<<Number(e.target.dataset.side);
        game.configure(id,field,e.target.checked?piece[field]|bit:piece[field]&~bit);
      };
    }
    if($('redirectOrder'))$('redirectOrder').onchange=e=>game.configure(id,'ccw',(e.target.value==='ccw')!==piece.mirrored);
    for(const input of dialog.querySelectorAll('[data-machine-setting]')){
      input.onchange=event=>{
        const element=event.target;
        element.value=game.configure(id,element.dataset.machineSetting,element.type==='number'?element.valueAsNumber:Number(element.value));
      };
    }
  }
  function showBelowPiece(id){
    const piece=game.state().world.pieces.find(item=>item.id===id);
    if(!piece||game.state().playing)return;
    const state=piece.guides??guideDefaults;
    showDialog('View below this piece','<div class="fields">'+
      '<label class="field">Pieces below this footprint<select data-piece-view="below">'+optionList(Object.entries(belowViews),state.below)+'</select></label>'+
      '<label class="field inline">Highlight or tint colour<input type="color" data-piece-view="color" value="'+state.color+'"></label>'+
      '</div>');
    for(const input of dialog.querySelectorAll('[data-piece-view]')){
      input.onchange=()=>game.updateGuides(id,{[input.dataset.pieceView]:input.value});
    }
  }
  function showPortalLinks(id){
    const {world,playing}=game.state();
    const piece=world.pieces.find(item=>item.id===id);
    if(!piece||playing)return;
    const entry=piece.kind==='portalIn',opposite=entry?'portalOut':'portalIn';
    const matches=world.pieces.filter(item=>item.kind===opposite);
    const point=item=>'#'+item.id+' · X '+item.x+', Y '+item.y+', layer '+item.z;
    if(!matches.length){
      showDialog('Portal link','<p>Place '+(entry?'an exit portal brick':'an entry portal brick')+' to make a portal link.</p>');return;
    }
    const options=entry?[['','Unlinked'],...matches.map(item=>[String(item.id),point(item)])]:
      [['','Choose an entry portal'],...matches.map(item=>[String(item.id),point(item)+(item.portalTo===piece.id?' (linked)':'')])];
    const linked=entry?(piece.portalTo?String(piece.portalTo):''):'';
    showDialog('Portal link','<form id="portalForm"><label class="field">'+(entry?'Exit portal':'Entry portal')+
      '<select id="portalPartner" '+(entry?'':'required')+'>'+optionList(options,linked)+'</select></label>'+
      '<div class="dialog-buttons">'+(!entry?'<button type="button" class="button" id="unlinkPortal">Unlink from this exit</button>':'')+
      '<button type="submit" class="button primary">Apply link</button></div></form>');
    $('portalForm').onsubmit=event=>{
      event.preventDefault();
      const partner=$('portalPartner').value;
      if(game.linkPortals(entry?id:Number(partner),entry?(partner?Number(partner):null):id))dialog.close();
    };
    if($('unlinkPortal'))$('unlinkPortal').onclick=()=>{
      const partner=matches.find(item=>item.id===Number($('portalPartner').value)&&item.portalTo===id);
      if(partner&&game.linkPortals(partner.id,null))showPortalLinks(id);
      else {const feedback=$('dialogNotice');feedback.hidden=false;feedback.textContent='Choose an entry linked to this exit.';}
    };
  }
  function showRepeat(id){
    const {world,playing}=game.state();
    const piece=world.pieces.find(p=>p.id===id);
    if(!piece||playing)return;
    const ends=parts[piece.kind].ports.map(({heading},i)=>[String(i),'End '+(i+1)+' · '+sideNames[headingFor(piece,heading)]]);
    showDialog('Replicate along','<form id="repeatForm"><div class="fields">'+
      '<label class="field">Towards<select id="repeatTowards">'+optionList(ends,'1')+'</select></label>'+
      '<label class="field">Additional copies<input id="repeatCount" type="number" min="1" max="31" value="1" required></label></div>'+
      '<div class="dialog-buttons"><button type="submit" class="button primary">Replicate</button></div></form>');
    $('repeatForm').onsubmit=event=>{
      event.preventDefault();
      if(game.repeatPiece(id,Number($('repeatTowards').value),Number($('repeatCount').value)))dialog.close();
    };
  }
  function showSets(){
    const {world,playing}=game.state();
    if(playing){toast('Pause to change marble sets.');return;}
    const set=world.sets[world.set];
    showDialog('Marble sets','<div class="fields"><label class="field">Active set<select id="marbleSet">'+optionList(world.sets.map((item,i)=>[String(i),item.name]),String(world.set))+'</select></label><label class="field">Set name<input id="setName" maxlength="35" value="'+escapeText(set.name)+'"></label></div>'+
      '<div class="set-list">'+set.marbles.map((entry,i)=>'<div class="set-row"><input type="color" value="'+entry.color+'" data-marble-color="'+i+'" aria-label="Marble '+(i+1)+' colour"><span>Marble '+(i+1)+'</span><button class="button icon-button" data-delete-marble="'+i+'" aria-label="Remove marble '+(i+1)+'"'+(set.marbles.length<2?' disabled':'')+'>'+svg('trash')+'</button></div>').join('')+'</div>'+
      '<div class="dialog-buttons"><button id="newMarble" class="button"'+(set.marbles.length>=32?' disabled':'')+'>Add marble</button><button id="newSet" class="button primary"'+(world.sets.length>=64?' disabled':'')+'>New set</button><button id="removeSet" class="button"'+(world.sets.length<2?' disabled':'')+'>Delete set</button></div>');
    $('marbleSet').onchange=e=>{game.changeSets('select',Number(e.target.value));showSets();};
    $('setName').onchange=e=>{
      const name=e.target.value.trim()||set.name;
      if(name!==set.name){game.changeSets('name',name);$('marbleSet').selectedOptions[0].textContent=name;}
      e.target.value=name;
    };
    for(const input of root.querySelectorAll('[data-marble-color]'))input.onchange=e=>game.changeSets('color',Number(e.target.dataset.marbleColor),e.target.value);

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
  function showCourses(){
    const {saves,playing,title}=game.state();
    const disabled=playing?' disabled':'';
    const saved=saves.length?saves.map((item,i)=>'<button class="button course-item" data-saved-course="'+i+'"'+disabled+'><b>'+escapeText(item.title??'Saved course')+'</b><small>'+(item.world?.pieces?.length??0).toLocaleString()+' pieces</small></button>').join(''):'<p>No saved courses yet.</p>';
    const samples=sampleCourses.map(course=>'<button class="button course-item" data-sample-course="'+course.id+'"'+disabled+'><b>'+course.name+'</b><small>'+course.description+'</small></button>').join('');
    showDialog('Courses','<div class="course-library"><h3>Saved courses</h3>'+saved+'<h3>Samples</h3>'+samples+'</div>'+
      '<form id="saveCourseForm"><label class="field course-save-name">Current course name<input id="saveCourseName" maxlength="60" required value="'+escapeText(title)+'"'+disabled+'></label>'+
      '<div class="dialog-buttons"><button class="button primary" id="saveCourse">Save current course</button><button type="button" class="button" id="newCourse"'+disabled+'>New blank course</button></div></form>');
    for(const option of dialog.querySelectorAll('[data-saved-course]'))option.onclick=()=>{if(game.openSaved(Number(option.dataset.savedCourse)))dialog.close();};
    for(const option of dialog.querySelectorAll('[data-sample-course]'))option.onclick=()=>{if(game.openBuiltin(option.dataset.sampleCourse))dialog.close();};
    $('saveCourseForm').onsubmit=event=>{
      event.preventDefault();
      if(!playing)game.rename($('saveCourseName').value);
      if(game.save()){showCourses();toast('Course saved.');}
    };
    $('newCourse').onclick=()=>{if(game.openSample(true))dialog.close();};
  }
  $('importFile').addEventListener('change',async event=>{
    const file=event.target.files[0];
    if(!file||game.state().playing)return;
    try{
      if(file.size>12e6)throw Error('The file is too large for a Marble World save.');
      const data=JSON.parse(await file.text());
      const name=typeof data.title==='string'&&data.title.trim()?data.title.trim().slice(0,60):file.name.replace(/(?:\.marbleworld)?\.json$/i,'');
      if(game.importWorld(data,name)){dialog.close();toast('World imported.');}
    }catch(error){toast(error instanceof SyntaxError?'That file contains invalid JSON.':error.message);}
  });
  function showHelp(){
    const controls=[
      ['Open piece actions','Tap a brick or path'],['Use the action menu','Hold, slide to an action, release'],['Move a piece','Drag it along its layer'],['Change piece height','Drag the Height handle'],['Connect from Parts','Choose a part and an end, then tap a green target'],['Snap a placed piece','Tap one of its ends, then choose a green target. The piece moves and rotates with the snap.'],['Inspect a connection','Use Check unavailable ends and tap a grey marker'],['Find parts that fit','Tap a board end to also filter Parts'],['Pan','Drag empty space · Middle-drag · Space + drag'],['Zoom','Scroll · Pinch · + / −'],['Orbit camera','Right-drag · Alt + drag · Drag with two fingers · Arrow keys on the board'],['Snap camera','Choose an angle or side in View → Camera. Q / E and the dock arrows turn 90°.'],['Multi-select','Select several pieces, then drag or use an action'],['Top-down','T'],['Raise / lower plane','Page Up / Down'],['Frame build','F'],['Rotate part','R'],['Delete selected pieces','Delete'],['Undo / redo','Ctrl or Cmd + Z / Shift + Z'],['Return to Hand','Esc']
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
  const panels=[
    {button:$('viewHub'),panel:$('viewPanel'),key:'view'},
    {button:$('layerNumber'),panel:$('layersPanel'),key:'layers'}
  ];
  const panelKey='marble-world.open-panels.1';
  let uiKey='',cameraKey='',layout='orbit',panelState={},dark=false,lastRotate=1;
  try{
    const preference=localStorage.getItem('marble-world.control-layout.1');
    if(Object.hasOwn(layouts,preference))layout=preference;
    lastRotate=localStorage.getItem('marble-world.part-rotation.1')==='-1'?-1:1;
    dark=localStorage.getItem('marble-world.dark.1')==='true';
    const saved=JSON.parse(localStorage.getItem(panelKey));
    if(saved&&typeof saved==='object')panelState=saved;
  }catch{}
  function applyDark(){
    root.classList.toggle('is-dark',dark);
    document.documentElement.classList.toggle('marble-dark',dark);
    $('darkMode').setAttribute('aria-pressed',String(dark));
  }
  applyDark();
  const mode=()=>layout;
  const rotateDirection=()=>lastRotate;
  function rememberRotate(direction){
    lastRotate=direction;
    try{localStorage.setItem('marble-world.part-rotation.1',String(direction));}catch{}
  }
  const showParts=()=>$('library').classList.add('shown');
  const hideParts=()=>$('library').classList.remove('shown');
  $('actionLayout').innerHTML=optionList(Object.entries(layouts),layout);
  function setPanel(entry,open){
    entry.button.setAttribute('aria-expanded',open);
    entry.panel.hidden=!open;
  }
  for(const entry of panels)setPanel(entry,panelState[entry.key]===true);
  function togglePanel(entry){
    const open=entry.panel.hidden;
    setPanel(entry,open);
    panelState[entry.key]=open;
    try{localStorage.setItem(panelKey,JSON.stringify(panelState));}catch{}
    game.resize();
  }
  function menu(open,restoreFocus=false){
    const wasOpen=!$('mainMenuPanel').hidden;
    $('mainMenuPanel').hidden=!open;
    $('mainMenu').setAttribute('aria-expanded',open);
    if(restoreFocus&&wasOpen)$('mainMenu').focus();
    return wasOpen;
  }
  function update(model){
    const {view,world,playing,complete,run,title,tool,selected,guideLayer,canUndo,canRedo,canPlace,anchored,dragging,snapSource,snapCount,filterEnd,inspectSnaps,snapNote,previewReason,multi,selectedCount,copying,brush,renderer,touchArmed}=model;
    catalogue?.update();
    const label=run?(playing?'Running':complete?'Complete':'Paused')+' · '+run.caught+' caught'+(run.lost?' · '+run.lost+' lost':''):'';
    const nextCameraKey=[view.cameraMode,view.rotation,view.yaw,view.pitch].join(':');
    if(cameraKey!==nextCameraKey){
      cameraKey=nextCameraKey;
      for(const direction of $('compass').querySelectorAll('[data-direction]')){
        const heading=Number(direction.dataset.direction);
        const {vector:[x,y]}=screenHeading(heading,view,true);
        direction.style.setProperty('--x',(x*44)+'px');
        direction.style.setProperty('--y',(y*44)+'px');
        root.style.setProperty('--heading-'+heading,screenHeading(heading,view).angle+'rad');
      }
      $('cameraMode').value=view.cameraMode==='side'?'side-'+view.rotation:view.cameraMode;
      $('compass').setAttribute('aria-label',view.cameraMode==='side'?'World directions · '+sideViewNames[view.rotation]+' side':'World directions');
    }
    const nextKey=JSON.stringify([guideLayer,view.guideUp,view.guideDown,view.alignmentGuides,view.highlightLayer,view.connections,view.showIgnored,view.layer,view.cameraMode,view.rotation,view.above,playing,complete,!!run,label,tool?.kind,tool?.armed,snapSource?.picker,filterEnd,inspectSnaps,snapNote,previewReason,selected?.id,canUndo,canRedo,canPlace,anchored,dragging,world.pieces.length,snapSource?.id,snapSource?.index,snapCount,world.set,title,multi,selectedCount,copying,brush,renderer,touchArmed]);
    if(uiKey===nextKey)return;
    uiKey=nextKey;
    $('undo').disabled=!canUndo;$('redo').disabled=!canRedo;$('resetRun').disabled=!run;
    $('hand').setAttribute('aria-pressed',String(multi));$('hand').disabled=playing;
    $('paint').setAttribute('aria-pressed',String(!!brush));
    $('batchBar').hidden=!multi||!selectedCount||playing;
    $('selectionCount').textContent=selectedCount;
    $('selectionCount').title=selectedCount+' selected';
    $('batchCopy').setAttribute('aria-pressed',String(copying));
    $('endBrush').hidden=!brush||playing;
    $('courseName').textContent=title;
    $('rendererName').textContent=renderer;
    $('connections').setAttribute('aria-pressed',view.connections);$('legend').hidden=!view.connections;
    canvas.classList.toggle('placing',!!tool?.armed&&!playing);canvas.classList.toggle('dragging',dragging);
    $('level').textContent=view.layer;
    for(const name of ['guideUp','guideDown','alignmentGuides','highlightLayer']){
      $(name).setAttribute('aria-pressed',String(view[name]));
    }
    $('alignmentLayer').hidden=!view.alignmentGuides&&!view.highlightLayer;
    $('alignmentLayer').textContent='Layer '+guideLayer;
    $('showIgnored').checked=view.showIgnored;
    $('ignoredLegend').hidden=!view.showIgnored;
    $('fadeAbove').setAttribute('aria-pressed',view.above==='transparent');
    const playLabel=playing?'Pause':complete?'Run again':run?'Resume':'Run marbles';
    $('play').innerHTML=svg(playing?'pause':'play')+'<span>'+(playLabel==='Run marbles'?'Run':playLabel)+'</span>';
    $('play').setAttribute('aria-label',playLabel);
    $('pieceCount').textContent=world.pieces.length+(world.pieces.length===1?' piece':' pieces');
    $('snapPanel').hidden=!snapSource;
    $('snapEnd').textContent=snapSource?.label??'';
    $('snapParts').hidden=!filterEnd;
    $('inspectSnaps').setAttribute('aria-pressed',String(inspectSnaps));
    $('snapNote').textContent=snapNote;
    $('snapNote').hidden=!snapNote;
    $('status').textContent=playing?'Pause to edit'
      :brush?'Brush active · Tap or drag across pieces'
      :copying?'Tap the board to place the copy'
      :multi?(selectedCount?'Drag a selected piece to move the group':'Tap pieces to add them to the selection')
      :snapSource?(snapCount?'Choose a green connection · '+snapCount+' available':'No compatible connections · Check unavailable ends for details')
      :previewReason?previewReason
      :tool?.armed?(touchArmed&&canPlace?'Tap again to place':anchored?'Connection aligned · Click to place':view.cameraMode==='side'?'Choose a height and cell in the side view, or snap to a connection':'Choose a cell, brick top or connection')
      :filterEnd?'Parts filtered to the selected connection'
      :selected?parts[selected.kind].label+' · Tap an end to connect · Drag to move'
      :'Tap a piece for actions · Drag empty space to pan';
    if($('runInfo').textContent!==label)$('runInfo').textContent=label;
  }
  function connect(controller){
    game=controller;
    const bind=(id,action)=>{$(id).addEventListener('click',action);};
    catalogue=createCatalogue($('catalog'),$('catalogFilters'),canvas,game,{hide:hideParts,icon:svg,directionLabel,rotateDirection,rememberRotate});
    const reserved=()=>{
      const box=canvas.getBoundingClientRect();
      const overlays=[...panels.map(entry=>entry.panel),$('snapPanel'),$('batchBar'),$('endBrush'),root.querySelector('.board-dock')];
      return overlays.filter(element=>!element.hidden).map(element=>{
        const panel=element.getBoundingClientRect();
        return {left:panel.left-box.left,right:panel.right-box.left,top:panel.top-box.top,bottom:panel.bottom-box.top};
      });
    };
    buildControls=createBuildControls($('scene'),canvas,game,{icon:svg,mode,paint:showPaint,details:showPartSettings,portal:showPortalLinks,repeat:showRepeat,belowPiece:showBelowPiece,showParts,hideParts,rotateDirection,rememberRotate,reserved});
    bind('mainMenu',event=>{
      const open=$('mainMenuPanel').hidden;
      menu(open);
      if(open&&event.detail===0)$('files').focus();
    });
    for(const [id,open] of [['files',showWorld],['marbles',showSets],['fullscreen',fullscreen]]){
      bind(id,()=>{menu(false);open();});
    }
    root.addEventListener('pointerdown',event=>{
      if(!$('mainMenuPanel').hidden&&!$('mainMenuPanel').contains(event.target)&&!$('mainMenu').contains(event.target))menu(false);
    });
    for(const entry of panels)entry.button.addEventListener('click',()=>togglePanel(entry));
    let layerStart=0;
    bindDragHandle($('layerNumber'),{
      start:()=>{layerStart=game.state().view.layer;},
      move:(_x,_y,_dx,dy)=>game.setLayer(layerStart-Math.round(dy/24))
    });
    for(const id of ['cameraLeft','viewLeft'])bind(id,()=>game.turnCamera(-1));
    for(const id of ['cameraRight','viewRight'])bind(id,()=>game.turnCamera(1));
    $('cameraMode').addEventListener('change',event=>{
      const [mode,side]=event.target.value.split('-');
      game.setCameraMode(mode,Number(side));
    });
    bind('cameraSettings',showCameraSettings);
    bind('fitBuild',game.fit);
    bind('zoomIn',()=>game.zoom(1.25));bind('zoomOut',()=>game.zoom(.8));
    bind('layerUp',()=>game.setLayer(game.state().view.layer+1));
    bind('layerDown',()=>game.setLayer(game.state().view.layer-1));
    bind('fadeAbove',game.fadeAbove);bind('layerGo',showLevel);bind('layerDetails',showLayers);
    for(const name of ['guideUp','guideDown','alignmentGuides','highlightLayer']){
      bind(name,()=>game.setViewOption(name,!game.state().view[name]));
    }
    $('showIgnored').addEventListener('change',event=>game.setViewOption('showIgnored',event.target.checked));
    $('actionLayout').addEventListener('change',event=>{
      layout=event.target.value;
      try{localStorage.setItem('marble-world.control-layout.1',layout);}catch{}
      buildControls.refresh();
    });
    bind('undo',game.undo);bind('redo',game.redo);bind('hand',game.toggleMulti);
    bind('courses',showCourses);
    bind('darkMode',()=>{dark=!dark;applyDark();try{localStorage.setItem('marble-world.dark.1',dark);}catch{}});
    bind('batchLeft',()=>game.rotateBatch(-1));bind('batchRight',()=>game.rotateBatch(1));
    bind('batchColor',()=>palette('Colour selection',game.colorBatch));
    bind('batchCopy',game.startCopy);
    const confirmBatch=()=>confirmPress($('batchDelete'),game.state().selectionKey,'Delete selection',game.deleteBatch);
    bind('batchDelete',confirmBatch);bind('endBrush',game.selectHand);
    bind('play',game.runAction);bind('resetRun',game.resetRun);
    bind('connections',()=>game.setViewOption('connections',!game.state().view.connections));
    bind('help',showHelp);bind('paint',showBrush);
    bind('about',()=>showDialog('Marble World','<img class="cover" src="marble-world-cover.png" alt="Marble World cover showing a colourful track among clouds">'));
    bind('openParts',()=>$('library').classList.toggle('shown'));
    bind('closeParts',hideParts);
    bind('snapParts',showParts);
    bind('cancelSnap',game.cancelConnection);
    bind('inspectSnaps',()=>game.inspectTargets(!game.state().inspectSnaps));
    canvas.addEventListener('pointerdown',event=>{if(event.pointerType!=='mouse')hideParts();},{capture:true});
    window.addEventListener('keydown',event=>{
      if(dialog.open||['INPUT','TEXTAREA','SELECT'].includes(event.target?.tagName))return;
      const name=event.key.toLowerCase();
      if((event.ctrlKey||event.metaKey)&&name==='z'){
        event.preventDefault();if(event.shiftKey)game.redo();else game.undo();return;
      }
      if((event.ctrlKey||event.metaKey)&&name==='y'){event.preventDefault();game.redo();return;}
      if(event.ctrlKey||event.metaKey||event.altKey)return;
      if(event.target===canvas&&name.startsWith('arrow')){
        const step={arrowleft:[-14,0],arrowright:[14,0],arrowup:[0,14],arrowdown:[0,-14]}[name];
        if(step){event.preventDefault();game.orbitCamera(...step);return;}
      }
      if(name===' '&&event.target?.tagName!=='BUTTON'){event.preventDefault();game.setSpaceHeld(true);}
      if(name==='escape'){if(!menu(false,true)&&!game.cancelConnection())game.selectHand();}
      if(name==='delete'||name==='backspace'){event.preventDefault();if(game.state().multi&&game.state().selectedCount)confirmBatch();else buildControls.deleteSelected();}
      if(name==='r'){const direction=event.shiftKey?-1:1;if(game.state().multi)game.rotateBatch(direction);else {rememberRotate(direction);game.rotatePart(direction);}}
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
    const resize=new ResizeObserver(game.resize);
    resize.observe($('scene'));
  }
  function sceneChanged(frame){
    buildControls?.render(frame);
    const {snapSource,snapCount,inspectSnaps}=game.state();
    if(!snapSource)return;
    let summary=frame.available?(snapSource.picker?'Place at a green end.':'Choose a green end to move and turn this piece.')+' '+frame.available+' in view.'
      :snapCount?'Compatible ends exist outside this view. Pan or reveal another layer.'
      :'No other compatible end. You can still check why individual ends are unavailable.';
    if(inspectSnaps&&frame.moreUnavailable)summary+=' Zoom in to inspect more grey ends.';
    if($('snapSummary').textContent!==summary)$('snapSummary').textContent=summary;
  }
  return {canvas,ready,connect,update,notice:toast,sceneChanged};
}
