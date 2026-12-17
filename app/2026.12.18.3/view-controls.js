import {visibilityStyles,placementPlanes,nearbyPlanes,transparentStyle} from './view-settings.js';
import {syncDropdowns} from './dropdown.js';

export const optionsHtml=options=>Object.entries(options).map(([value,label])=>'<option value="'+value+'">'+label+'</option>').join('');
const pick=(id,label,options)=>'<label class="panel-select">'+label+'<select id="'+id+'">'+optionsHtml(options)+'</select></label>';
const toggle=(id,label,icon)=>'<button type="button" id="'+id+'" class="button" aria-pressed="false"'+(icon?' data-icon="'+icon+'"':'')+'>'+label+'</button>';
const opacity=zone=>'<label class="panel-range" id="'+zone+'OpacityField">'+({above:'Above',below:'Below',support:'Support'})[zone]+' opacity <output id="'+zone+'OpacityValue"></output><input id="'+zone+'Opacity" type="range" min="0" max="100" step="1"></label>';
const section=(title,body,open=false)=>'<details class="view-section"'+(open?' open':'')+'><summary>'+title+'</summary><div class="section-fields">'+body+'</div></details>';
const grip='<button type="button" class="panel-resize" data-resize-panel aria-label="Resize panel" title="Drag or use arrow keys to resize">◢</button>';
const cameraChoices={free:'Free orbit',angled:'Angled',top:'Top-down','side-2':'North side','side-1':'East side','side-0':'South side','side-3':'West side'};
const cameraButtons=`<div class="panel-pair">
  <button id="viewLeft" class="button" data-icon="turnLeft" aria-label="Turn view left"></button>
  <button id="viewRight" class="button" data-icon="turnRight" aria-label="Turn view right"></button>
  <button id="zoomIn" class="button" data-icon="plus" aria-label="Zoom in"></button>
  <button id="zoomOut" class="button" data-icon="minus" aria-label="Zoom out"></button>
</div>`;
export const viewPanels=`
<section id="viewPanel" class="persistent-panel" aria-label="View controls" hidden>
  ${section('Camera',pick('cameraMode','Angle',cameraChoices)+cameraButtons+
    '<button id="fitBuild" class="button" data-icon="frame">Fit build</button>',true)}
  ${section('Camera settings',toggle('invertOrbitX','Invert left/right drag')+toggle('invertOrbitY','Invert up/down drag'))}
  ${section('Display',pick('theme','Scenery',{clouds:'Sun & clouds',construction:'Construction yard',laser:'Night laser tag'})+
    toggle('showIgnored','Show ignored ends','eye')+toggle('autoPartMenu','Show part menu on selection')+
    pick('actionLayout','Action layout',{})+'<small id="rendererName"></small>')}
  ${grip}
</section>
<section id="layersPanel" class="persistent-panel" aria-label="Layer controls" hidden>
  ${section('Guides',toggle('guideUp','Vertical Guides Above','up')+toggle('guideDown','Vertical Guides Below','down')+
    '<label class="panel-range">Guide length in layers <output id="guideLengthValue"></output><input type="range" id="guideLength" min="1" max="12" step="1"></label>'+
    toggle('alignmentGuides','Row / column guides','top')+toggle('highlightLayer','Highlight layer top','frame')+
    toggle('highlightLayerBottom','Highlight layer bottom','frame')+'<small id="alignmentLayer" hidden></small>',true)}
  ${section('Visibility',pick('above','Parts above',visibilityStyles)+opacity('above')+pick('below','Parts below',visibilityStyles)+opacity('below')+
    pick('support','Unused support bricks',{inherit:'Follow layer style',...visibilityStyles})+opacity('support'))}
  ${section('Placement plane',pick('planeStyle','Active plane',placementPlanes)+pick('upperPlane','One layer above',nearbyPlanes)+pick('lowerPlane','One layer below',nearbyPlanes),true)}
  ${grip}
</section>`;

export const layerNavigator=`<aside id="layerRail" class="layer-rail" aria-label="Active layer navigation">
  <button type="button" id="layerRailToggle" class="button icon-button" data-icon="layers" aria-label="Toggle layer slider" aria-controls="layerRailBody" aria-expanded="true"></button>
  <div id="layerRailBody" class="layer-rail-body">
    <button type="button" id="layerUp" class="button icon-button" data-icon="up" aria-label="Layer up"></button>
    <input type="range" id="layerSlider" aria-label="Active layer">
    <button type="button" id="layerDown" class="button icon-button" data-icon="down" aria-label="Layer down"></button>
    <input type="number" id="layerValue" min="-10000" max="10000" step="1" aria-label="Exact active layer">
  </div>
</aside>`;

export function connectViewControls(root,game){
  const find=id=>root.querySelector('#'+id);
  const scene=find('scene');
  function load(key,fallback){
    try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}
  }
  function store(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch{}}
  const sizeKey='marble-world.panel-sizes.1',railKey='marble-world.layer-rail.1';
  const storedSizes=load(sizeKey,{});
  const sizes=storedSizes&&typeof storedSizes==='object'?storedSizes:{};
  const rail=find('layerRail'),railBody=find('layerRailBody');
  const slider=find('layerSlider'),exact=find('layerValue');
  let draggingSlider=false;
  function layout(){
    const room=Math.max(120,scene.clientWidth-rail.offsetWidth-34);
    scene.style.setProperty('--panel-room',room+'px');
    scene.style.setProperty('--panel-height-limit',Math.max(110,scene.clientHeight-102)+'px');
  }
  function setRail(open){
    railBody.hidden=!open;
    find('layerRailToggle').setAttribute('aria-expanded',String(open));
    store(railKey,open);layout();
  }
  setRail(load(railKey,true)!==false);
  find('layerRailToggle').onclick=()=>setRail(railBody.hidden);
  find('layerUp').onclick=()=>game.setLayer(game.state().view.layer+1);
  find('layerDown').onclick=()=>game.setLayer(game.state().view.layer-1);
  slider.addEventListener('pointerdown',()=>{draggingSlider=true;});
  const release=()=>{if(draggingSlider){draggingSlider=false;signature='';update(game.state());}};
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',release);
  slider.oninput=()=>game.setLayer(slider.valueAsNumber);
  exact.onchange=()=>{game.setLayer(exact.valueAsNumber);exact.value=game.state().view.layer;};

  for(const panel of [find('viewPanel'),find('layersPanel')]){
    const handle=panel.querySelector('[data-resize-panel]');
    handle.setAttribute('aria-label','Resize '+(panel.id==='viewPanel'?'View':'Layers')+' panel');
    const resize=(width,height)=>{
      const available=Number.parseInt(scene.style.getPropertyValue('--panel-room'),10)||scene.clientWidth;
      const maxHeight=Number.parseInt(scene.style.getPropertyValue('--panel-height-limit'),10)||scene.clientHeight;
      const size=[Math.max(120,Math.min(available,Math.round(width))),Math.max(108,Math.min(maxHeight,Math.round(height)))];
      panel.style.setProperty('--panel-width',size[0]+'px');
      panel.style.setProperty('--panel-height',size[1]+'px');
      sizes[panel.id]=size;
    };
    if(Array.isArray(sizes[panel.id])&&sizes[panel.id].every(Number.isFinite)){
      panel.style.setProperty('--panel-width',sizes[panel.id][0]+'px');
      panel.style.setProperty('--panel-height',sizes[panel.id][1]+'px');
    }
    let drag;
    handle.onpointerdown=event=>{
      if(event.button!==0)return;
      drag={x:event.clientX,y:event.clientY,w:panel.offsetWidth,h:panel.offsetHeight};
      handle.setPointerCapture(event.pointerId);
    };
    handle.onpointermove=event=>{if(drag)resize(drag.w+drag.x-event.clientX,drag.h+event.clientY-drag.y);};
    handle.onlostpointercapture=()=>{if(drag){drag=null;store(sizeKey,sizes);}};
    handle.onkeydown=event=>{
      const delta={ArrowLeft:[20,0],ArrowRight:[-20,0],ArrowUp:[0,-20],ArrowDown:[0,20]}[event.key];
      if(!delta)return;
      event.preventDefault();event.stopPropagation();
      resize(panel.offsetWidth+delta[0],panel.offsetHeight+delta[1]);store(sizeKey,sizes);
    };
  }
  new ResizeObserver(layout).observe(scene);

  const toggles=['invertOrbitX','invertOrbitY','showIgnored','autoPartMenu','guideUp','guideDown','alignmentGuides','highlightLayer','highlightLayerBottom'];
  const selects=['above','below','support','planeStyle','upperPlane','lowerPlane'];
  const ranges=['aboveOpacity','belowOpacity','supportOpacity','guideLength'];
  for(const name of toggles)find(name).onclick=()=>game.setViewOption(name,!game.state().view[name]);
  for(const name of selects)find(name).onchange=event=>game.setViewOption(name,event.target.value);
  for(const name of ranges)find(name).oninput=event=>game.setViewOption(name,event.target.valueAsNumber);
  find('theme').onchange=event=>game.setTheme(event.target.value);

  let signature='';
  function update({view,world,layerBounds,guideLayer,playing}){
    const stamp=JSON.stringify([view.layer,view.cameraMode,view.rotation,world.theme,layerBounds,guideLayer,playing,
      ...[...toggles,...selects,...ranges].map(name=>view[name])]);
    if(stamp===signature&&!draggingSlider)return;
    signature=stamp;
    if(!draggingSlider){
      slider.min=String(Math.min(layerBounds[0],view.layer));
      slider.max=String(Math.max(layerBounds[1],view.layer));
    }
    slider.value=String(view.layer);
    slider.setAttribute('aria-valuetext','Layer '+view.layer);
    if(document.activeElement!==exact)exact.value=String(view.layer);
    for(const name of toggles)find(name).setAttribute('aria-pressed',String(view[name]));
    for(const name of selects)find(name).value=view[name];
    for(const name of ranges){
      find(name).value=String(view[name]);
      find(name+'Value').value=view[name]+(name.endsWith('Opacity')?'%':'');
    }
    for(const zone of ['above','below','support'])find(zone+'OpacityField').hidden=!transparentStyle(view[zone]);
    const guide=find('alignmentLayer');
    guide.hidden=!view.alignmentGuides&&!view.highlightLayer&&!view.highlightLayerBottom;
    guide.textContent='Layer '+guideLayer;
    find('theme').value=world.theme;
    find('theme').disabled=playing;
    syncDropdowns(find('viewPanel'));syncDropdowns(find('layersPanel'));
  }
  return {update};
}
