export const visibilityStyles={
  solid:'Full colour',dim:'Dimmed',transparent:'Transparent',dithered:'Dithered',
  outline:'Dashed outlines',hidden:'Hidden'
};
export const placementPlanes={
  solid:'Solid grid',grid:'Grid only',off:'Off',blockBelow:'Block below',blockAbove:'Block above',isolate:'Active layer only'
};
export const nearbyPlanes={off:'Off',grid:'Grid only',tint:'Tinted grid',outline:'Outline'};
export const transparentStyle=style=>style==='transparent'||style==='dithered';
export const opacityDefaults={aboveOpacity:25,belowOpacity:25,supportOpacity:25};
export function planeLimits(view){
  return [
    ['blockBelow','isolate'].includes(view.planeStyle)?view.layer:-30002,
    ['blockAbove','isolate'].includes(view.planeStyle)?view.layer+1:30002
  ];
}
