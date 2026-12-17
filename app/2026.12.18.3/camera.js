export const quarterTurn = Math.PI / 2;
const fullTurn = 4 * quarterTurn;
const angledElevation = Math.atan2(.465 * Math.SQRT2, .94);
export const sideViewNames = ['South', 'East', 'North', 'West'];

export const wrapYaw = angle => ((angle % fullTurn) + fullTurn) % fullTurn;
export const clampPitch = angle => Math.max(-quarterTurn, Math.min(quarterTurn, angle));

export function cameraAngles({ cameraMode, rotation = 0, top = false, yaw, pitch }) {
  if (cameraMode === 'free') return [yaw, pitch];
  if (cameraMode === 'top' || (!cameraMode && top)) return [rotation * quarterTurn, quarterTurn];
  if (cameraMode === 'side') return [rotation * quarterTurn, 0];
  return [(rotation + .5) * quarterTurn, angledElevation];
}

export function cameraBasis(view) {
  const [yaw, pitch] = cameraAngles(view);
  const clean = n => Math.abs(n) < 1e-12 ? 0 : n;
  const c = clean(Math.cos(yaw)), s = clean(Math.sin(yaw));
  const rise = clean(Math.sin(pitch)), run = clean(Math.cos(pitch));
  return {
    right: [c, -s, 0],
    forward: [s, c, 0],
    down: [s * rise, c * rise, -run],
    toward: [s * run, c * run, rise],
    rise, run
  };
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function camera(width, height, view) {
  const { right, forward, down, toward, rise, run } = cameraBasis(view);
  const { scale } = view;
  const cx = width * .5 + view.panX, cy = height * .565 + view.panY;
  // Near an elevation view the horizontal build plane is edge-on. Use a
  // vertical slice through the focus instead of projecting miles into depth.
  const edgeOn = Math.abs(rise) < .1;
  const project = point => [
    cx + dot(point, right) * scale,
    cy + dot(point, down) * scale,
    dot(point, toward)
  ];

  function unproject(sx, sy, z, anchor = [0, 0, z]) {
    const u = (sx - cx) / scale;
    const v = edgeOn ? dot(anchor, forward) : ((sy - cy) / scale + z * run) / rise;
    return [right[0] * u + forward[0] * v, right[1] * u + forward[1] * v];
  }

  function placement(sx, sy, layer, anchor) {
    const [x, y] = unproject(sx, sy, layer, anchor);
    const z = edgeOn ? ((x * forward[0] + y * forward[1]) * rise - (sy - cy) / scale) / run : layer;
    return [x, y, z];
  }

  return {
    project, unproject, placement, right, forward, down, toward, scale, cx, cy,
    top: run === 0, below: rise < 0, edgeOn,
    key: [cx, cy, scale, ...right, rise, run].join(':')
  };
}
