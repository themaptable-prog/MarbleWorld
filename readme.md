# Marble World

Serve this folder as a static site. For GitHub Pages, place the extracted files in the publishing branch at the repository root. This project uses browser modules, so preview it over HTTP instead of opening the HTML file directly from disk.

## Swapping the interface

Change the `mountInterface` import in `app.js` to point to a different interface module. Keep the same entry point:

```js
export function mountInterface(root) {
  // Render your interface into root and create its canvas.
  return { canvas, ready, connect, update, notice };
}
```

- `canvas` is the interactive canvas. The included interface places the optional `#terrain` and `#geometry` canvases under it for the cached scenery and WebGL renderer.
- `ready` is an optional promise for loading the interface or its styles.
- `connect(game)` binds controls to the controller methods returned by `createGame` in `game.js`. It can also wire the canvas pointer and wheel events, call `game.resize()` when the canvas changes size, and call `game.storeWorld()` on page exit.
- `update(model)` receives the game state, including the current selection, placement preview validity, active layer, and run results. Treat these values as read-only and use the controller methods to make changes.
- `notice(message)` displays user feedback from the controller.

The included interface lives in `interface.js` and `interface.css`. The controller, renderer and simulation live in `game.js`, `render.js` and `world.js`. Browser saves and exported world files use the existing format.

## Action webs

In the game, open **View** and select **Orbit** or **Reach fan** under **Action layout**. Both support tapping an action and holding the piece while sliding to an action. A dotted button opens another set of choices.

- `build-controls.js` maps board gestures to piece and connection commands.
- `marking-menu.js` renders and operates the shared action web, and `control-layouts.js` supplies its positioning layouts.
- An interface that draws on-world controls can optionally implement `sceneChanged(frame)` to receive projected anchors and ports after a board redraw.

## Board controls

**View** and **Layers** toggle their own panels, and each panel remembers whether it was open. The curved arrows in the bottom dock rotate the camera. Use the top hamburger menu for world management, marble sets or fullscreen.

To hide an unused marker, tap the end and select **Ignore end**. Turn on **View → Show ignored ends** to see that marker again or use **Restore end**. The ignored flag is saved with the piece and controls its marker. A physically joined end is still displayed as a small dot.

Use **Courses** in the header to open a local save or a sample. **Terrace Test** contains 5,053 pieces and two working runs. Export course files from **Main menu → World** to share them or back them up.

- Choose a part in **Parts** and use **Ends** to pick the end that will attach. Tap a green connection on the board. You can also start with a board connection to filter the list by parts that fit the surrounding pieces. Clear the filter with the × beside its label.
- Configure the part in **Parts** before placing it. On desktop, select a part, move the pointer out of the picker and click the board. Returning to the picker disarms placement until you click the part again. On touch, choose a part and tap the board twice to place it in a free cell, or tap a green connection to snap directly.
- Use **Mirror** in the picker or on a placed piece. The small arrow beside **Rotate** opens both directions, and the main button repeats the one you used last. Press **Delete** a second time before the colour drains to confirm.
- **Replicate along** is available in **Options** for straight pieces and straight drop ramps. For a placed piece, open **Height → Replicate along**. Copies continue along the path, including the slope on straight ramps.
- **Spawn / Catch** filters the list to the starter, drop point and catch bowl. Set the drop point’s marble count and choose a straight drop or a direction. Marbles use plain colours and collide when rolling or falling.
- Turn on **Multi-select** in the bottom dock and tap pieces to select them. Drag a selected piece to move the group. Use the group controls to rotate about the first selection, colour, delete, or copy. After pressing Copy, choose where to place the group.
- Use the **Paint brush** in Parts. Tap to paint one piece or drag across several. Undo reverts the entire stroke.
- Right-click the board to rotate right, drag with the right mouse button to turn in either direction, or swipe horizontally with two fingers. Rotation pivots around the last piece you interacted with.
- **Go to layer** shows five levels in either direction. It recentres after each adjustment. **Visibility** styles parts above and below, unused support bricks, and the optional guides one level up and down.
- **Main menu → Dark interface** changes the controls while keeping the course scenery visible.

## Rendering large courses

The editor uses WebGL 2 when available. Static pieces share meshes with recessed channels, and instanced draws reuse a mesh across many placements. The depth buffer handles overlapping surfaces and marbles. Distant pieces use simpler meshes, and the editor redraws when something changes.

The Canvas 2D fallback uses simpler distant shapes and reuses the static board raster when only marbles are moving through a large course. Overlaps in that fallback are resolved by draw order. **View** shows which renderer is active.

For substantially larger builds, the next useful optimization would be dividing the board into spatial chunks, culling whole chunks, and updating only chunks affected by a build edit. A worker can move simulation or mesh preparation off the interface thread. WebGPU is another rendering option if WebGL profiling shows that GPU submission is a bottleneck on supported devices.
