# Marble World
[![pages-build-deployment](https://github.com/themaptable-prog/MarbleWorld/actions/workflows/pages/pages-build-deployment/badge.svg?branch=main)](https://github.com/themaptable-prog/MarbleWorld/actions/workflows/pages/pages-build-deployment)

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

- Choose a part in **Parts** and use **Ends** to pick the end that will attach. Tap a green connection on the board. Tapping a placed end shows green destinations for that piece and also filters Parts. Choose a green destination to move and rotate the placed piece. To add a part instead, pick a card from the filtered list.
- Configure the part in **Parts** before placing it. On desktop, select a part, move the pointer out of the picker and click the board. Returning to the picker disarms placement until you click the part again. On touch, choose a part and tap the board twice to place it in a free cell, or tap a green connection to snap directly.
- Use **Check unavailable ends** during a snap and tap a grey marker for its reason. In Parts, **Show unavailable parts** gives the same kind of feedback, including the name and grid cell of an overlapping piece. End labels show the direction, connection type and layer.
- Use **Mirror** in the picker or on a placed piece. The small arrow beside **Rotate** opens both directions, and the main button repeats the one you used last. Press **Delete** a second time before the colour drains to confirm.
- **Replicate along** is available in **Options** for straight pieces and straight drop ramps. For a placed piece, open **Height → Replicate along**. Copies continue along the path, including the slope on straight ramps.
- **Spawn / Catch** filters the list to the starter, drop point and catch bowl. Set the drop point’s marble count and choose a straight drop or a direction. Marbles use plain colours and collide when rolling or falling.
- Turn on **Multi-select** in the bottom dock and tap pieces to select them. Drag a selected piece to move the group. Use the group controls to rotate about the first selection, colour, delete, or copy. After pressing Copy, choose where to place the group.
- Use the **Paint brush** in Parts. Tap to paint one piece or drag across several. Undo reverts the entire stroke.
- Right-drag, Alt-drag, or drag with two fingers to orbit freely. The arrow keys orbit when the board has keyboard focus. Drag empty space, middle-drag, or hold Space and drag to pan. Scroll or pinch to zoom.
- Open **View → Camera** for the angled, top-down, and four straight-on side views. The dock arrows, Q/E and a right-click turn the current view by 90°. The camera pivots around the selected piece, or the visible piece closest to the screen centre when no piece is selected.
- **View → Camera settings** saves separate inversion controls for left/right and up/down orbit dragging. Left/right inversion starts on and up/down inversion starts off.
- In a side view, the grid shows height. Free placement on that grid uses the depth of the last piece you interacted with, or the centre of the build at first. Dragging a placed piece stays on its layer. Connection snapping works from any view.
- **Go to layer** shows five levels in either direction. It recentres after each adjustment. **Visibility** styles parts above and below, unused support bricks, and the optional guides one level up and down.
- **Main menu → Dark interface** changes the controls while keeping the course scenery visible.

## Special parts

| Part | Placement and behavior |
| --- | --- |
| U-turns | The level turns span 1 × 2, 1 × 3, or 1 × 4 cells. The 1 × 2 and 1 × 3 U-turn ramps each drop one layer. |
| Curves and long ramps | Curve 1×2 turns a corner within two cells. The long ramps descend by two or three layers. Steep ramp 3×3 has level ends and reserves six cells along its slope. |
| Bumper | Set strength from 1 to 15. A grid of horizontal travel and a grid of climb each use one unit of the added energy. The bumper sends the marble along the track, and ramps convert that motion into height. |
| Portals | Place an **Entry portal brick** and an **Exit portal brick**. Use the placed piece’s **Portal link** action to pair them. The entry accepts one side or a fall from above. The exit supports local arrivals from above or the side, and releases out the side or through the bottom. |
| Catch plates | The 2 × 2 plate drains to one side. The 3 × 3 plate drains through its centre. Stack the drain’s mounting seat above a brick or another compatible section of the run. |
| Elevator | Raises one marble one layer, releases it towards the selected side, and returns for the queue. Use a downhill approach or a conveyor where marbles would otherwise come to rest before reaching it. |
| Loop | Uses a 2 × 2 footprint and rises two units above the entry. The marble exits at the entry height, one row over, travelling in the same direction. A slow marble can roll back or fall. |
| Ramp Spiral 2×2 | The marked inlet connects to another path. The lower end drops the marble into open air. |
| Split and gathering ramps | The split drops one layer before choosing either of two exits a second layer down. The gathering ramp takes two higher entries and queues them into one lower exit. Its centre has a mounting seat. |
| Conveyors | The brick and flat path give marbles forward motion. The uphill versions climb one level, with a straight and a quarter-turn option. Mirror the turn to change its handedness. |

A **connection** joins marble paths. A **mounting seat** is the contact point where one part sits on a supporting brick. When you preview or select a part with a seat, a solid outline shows contact with a brick and a dashed outline shows a gap.

The picker uses the reviewed shapes. Earlier part IDs still load their original shapes in saved courses.

Click the selected card in **Parts** again to close it and disengage placement. On desktop, if moving back into the picker disarmed placement, clicking the card re-arms it.

## Layer guides and alignment

Open **Layers** to turn the vertical guides above and below all visible bricks and paths on or off independently. Set their length under **Layers → Visibility**. The switches are view preferences and work with an empty selection.

Turn on **Row / column guides** to extend the selected or previewed part’s grid rows and columns across the board. **Highlight layer** marks other parts that occupy its layer. With an empty selection, **Highlight layer** uses the active build layer. The panel shows the layer used for alignment.

For a local view beneath a piece, select it and open **Height → View below this piece**. This keeps the selected footprint’s tint, outline or visibility settings separate from the global guides.

## Rendering large courses

The editor uses WebGL 2 when available. Static pieces share meshes with recessed channels, and instanced draws reuse a mesh across many placements. The depth buffer handles overlapping surfaces and marbles. Distant pieces use simpler meshes, and the editor redraws when something changes.

The Canvas 2D fallback uses simpler distant shapes and reuses the static board raster when only marbles are moving through a large course. Overlaps in that fallback are resolved by draw order. **View** shows which renderer is active.

For substantially larger builds, the next useful optimization would be dividing the board into spatial chunks, culling whole chunks, and updating only chunks affected by a build edit. A worker can move simulation or mesh preparation off the interface thread. WebGPU is another rendering option if WebGL profiling shows that GPU submission is a bottleneck on supported devices.
