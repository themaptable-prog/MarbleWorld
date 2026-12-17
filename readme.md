# Marble World

This project uses browser modules. Serve the folder over HTTP for a local preview.

## Publish on GitHub Pages

1. Extract the package into the repository root on its default branch. Include `.github/workflows/pages.yml`.
2. Under **Settings → Pages → Build and deployment → Source**, select **GitHub Actions**. If the repository already deploys Pages through a workflow, keep one Pages deployer by replacing it with the included workflow or incorporating the index step before its artifact upload.
3. For the first publish, push to the default branch or run **Publish Marble World** from the Actions tab.

After setup, commit a world JSON to `worlds/submissions/` to add it to the public list. You can use GitHub's web upload. The workflow builds `worlds/index.json` into the same artifact it deploys. A malformed world fails the build with the filename in the log, so the previously published site keeps serving until a corrected build succeeds.

The checked-in index supports local previews and plain static hosting. To regenerate it for those uses, run `node scripts/index-worlds.mjs`.

## Worlds and parts

- **Main menu → World** lists local saves, samples, part demos and published submissions. Search by name or part, filter by group, and sort by name or piece count.
- **Hide** removes a published world from your list. Open **Hidden** to restore one or all. Local saves have a two-press delete. The current board and the exported files are independent of the list.
- Put submitted exports in `worlds/submissions/`. The Pages workflow indexes added, renamed and removed files at publish time.
- **Terrace Relay**, **Switchback Park**, and **Junction Works** contain 144, 280, and 480 pieces with four, five, and six launch points. **Demo 01** combines the straight and simple curved parts. The subsequent numbered demos each focus on one part. Earlier samples remain in the list.
- Each world is a standalone JSON file. Each part definition lives under `parts/`. After editing a part, run `node scripts/build-parts.mjs` to regenerate the browser's catalogue bundle.
- The active release lives in a versioned folder under `app/`. To publish an interface update, copy the release folder under its new version name and set the matching version in `index.html` and `version.json`. The update notice offers a fresh page load and device-specific browser instructions.

## Swapping the interface

Change the `mountInterface` import in the active release’s `app.js` to point to a different interface module. Keep the same entry point:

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

Select a piece, then tap it again, hold it, or use the chevron on its Move handle to open its actions. You can also double-tap the piece. On desktop, right-click anywhere on the board with an active piece to open its actions at the pointer. On touch, tap with two fingers to open them between your fingers. The Move handle stays on the piece. The chevron on an action opens its additional choices.

Use **View → Display → Show part menu on selection** to open actions on the first tap. **Action layout** offers **Orbit** and **Reach fan**. Both let you hold the piece and slide to an action.

- `build-controls.js` maps board gestures to piece and connection commands.
- `marking-menu.js` renders and operates the shared action web, and `control-layouts.js` supplies its positioning layouts.
- An interface that draws on-world controls can optionally implement `sceneChanged(frame)` to receive projected anchors and ports after a board redraw.

## Board controls

**View** and **Layers** toggle their own panels, and each panel remembers whether it was open. Use the hamburger menu for world management and marble sets.

The play menu has **Run**, **Clean fullscreen**, undo and redo. Reset appears while marbles are on the board. Expand the menu for the camera arrows, selection modes, **Connections**, and **Fullscreen with controls**. Clean fullscreen hides the menus, placement plane, guides, and selection feedback. Use the exit icon or Escape to leave it. **Space** plays or pauses. Press Space or the play button twice quickly to clear the marbles. **Esc** opens the hamburger menu.

To hide an unused marker, tap the end and select **Ignore end**. Turn on **View → Show ignored ends** to see that marker again or use **Restore end**. The ignored flag is saved with the piece and controls its marker. A physically joined end is still displayed as a small dot.

Use **Main menu → World** to open, rename and save, import or export a world. The header displays the current world and run result.

- Choose a part in **Parts** and use **Ends** to pick the end that will attach. Tap a green connection on the board. Tapping a placed end shows green destinations for that piece and also filters Parts. Choose a green destination to move and rotate the placed piece. To add a part instead, pick a card from the filtered list.
- Configure the part in **Parts** before placing it. On desktop, select a part, move the pointer out of the picker and click the board. Returning to the picker disarms placement until you click the part again. On touch, choose a part and tap the board twice to place it in a free cell, or tap a green connection to snap directly.
- Use **Check unavailable ends** during a snap and tap a grey marker for its reason. In Parts, **Show unavailable parts** gives the same kind of feedback, including the name and grid cell of an overlapping piece. End labels show the direction, connection type and layer.
- Select a portal, then choose its portal link marker and tap a green partner on the board. The chevron beside the marker opens the list of all partners, including those off-screen. You can start with either portal. A link leaves both pieces in place.
- Use **Mirror** in the picker or on a placed piece. The small arrow beside **Rotate** opens both directions, and the main button repeats the one you used last. Press **Delete** a second time before the colour drains to confirm.
- **Replicate along** is available in **Options** for straight pieces and straight drop ramps. For a placed piece, open **Height → Replicate along**. Copies continue along the path, including the slope on straight ramps.
- **Spawn / Catch** filters the list to the starter, drop point and catch bowl. Set the drop point’s marble count and choose a straight drop or a direction. Marbles use plain colours and collide when rolling or falling.
- Expand the play menu and cycle the selection button through **Single select**, **Selection off**, and **Multi-select**. Tap pieces to toggle them in the group. Drag a selected piece to move the group. Use the group controls to rotate about the first selection, colour, delete, or copy. After pressing Copy, choose where to place the group.
- Use the **Paint brush** in Parts. Tap to paint one piece or drag across several. Undo reverts the entire stroke.
- Right-drag, Alt-drag, or drag with two fingers to orbit freely. The arrow keys orbit when the board has keyboard focus. Drag empty space or middle-drag to pan. Scroll or pinch to zoom.
- Open **View → Camera** for the angled, top-down, and four straight-on side views. The camera arrows and Q/E turn the current view by 90°. A right-click or two-finger tap opens the action menu when a piece is active. The camera pivots around the selected piece, or the visible piece closest to the screen centre when no piece is selected.
- **View → Camera settings** saves separate inversion controls for left/right and up/down orbit dragging. Left/right inversion starts on and up/down inversion starts off.
- In a side view, the grid shows height. Free placement on that grid uses the depth of the last piece you interacted with, or the centre of the build at first. Dragging a placed piece stays on its layer. Connection snapping works from any view.
- The rightmost slider controls the active build layer. Use its number field for an exact height or tap the layer icon to collapse the slider. Snap connections and mounting seats determine their own placement heights.
- **Main menu → Dark interface** changes the controls while keeping the course scenery visible.

The **Double Overpass** sample has 123 joined track connections. The lower track runs through two arches under its earlier route. Both split branches meet at the gathering ramp before a drop through the catch plate into the redirect. **Demo 14** shows a straight track snapped directly to the lower outlet of the 2×2 Ramp Spiral.

### Share a part model for review

Select a part, open its actions and choose **OBJ**. Open that file in **Marble Path Sketch 3**. The export uses the part's local axes, with Z up and one unit per grid cell. It includes the render mesh, any available centreline and the active port tags. In the sketch editor, use **Edit mesh** in Top, Side or Front to move a vertex or remove a face. Use the point controls to add or edit port tags. **Export JSON** retains editable curves and the mesh. **Export OBJ model** shares the mesh and sampled paths, while **Export OBJ line** shares just the tagged paths. Share the edited file for review before bringing the geometry into the game.

## Special parts

| Part | Placement and behavior |
| --- | --- |
| U-turns | The level turns span 1 × 2, 1 × 3, or 1 × 4 cells. The 1 × 2 and 1 × 3 U-turn ramps each drop one layer. |
| Curves and long ramps | Curve 1×2 turns a corner within two cells. The long ramps descend by two or three layers. Steep ramp 3×3 has level ends and reserves six cells along its slope. |
| Bumper | Set strength from 1 to 15. A grid of horizontal travel and a grid of climb each use one unit of the added energy. The bumper sends the marble along the track, and ramps convert that motion into height. |
| Portals | Place an **Entry portal brick** and an **Exit portal brick**. Use the placed piece’s **Portal link** action to pair them. The entry accepts one side or a fall from above. The exit supports local arrivals from above or the side, and releases out the side or through the bottom. |
| Catch plates | The 2 × 2 plate drains to one side. The 3 × 3 plate drains through its centre. Stack the drain’s mounting seat above a brick or another compatible section of the run. |
| Elevator | Set **Travel height (layers)** from 1 to 32 in **Options**. On a placed elevator, select its upper outlet and choose an inlet on an adjacent column above the elevator base. That sets the travel height and upper exit direction. The base and its inlet stay in place. The lift takes one marble at a time and needs clearance along the shaft. Demo 20 shows one- and four-layer lifts. |
| Loop | Uses a 2 × 2 footprint and rises two units above the entry. The marble exits at the entry height, one row over, travelling in the same direction. A slow marble can roll back or fall. |
| Ramp Spiral 2×2 | Connect a track to either marked end. The outlet is one layer below the inlet. |
| Split and gathering ramps | The split drops one layer before choosing either of two exits a second layer down. The gathering ramp takes two higher entries and queues them into one lower exit. Its centre has a mounting seat. |
| Conveyors | The brick and flat path give marbles forward motion. The uphill versions climb one level, with a straight and a quarter-turn option. Mirror the turn to change its handedness. |

A **connection** joins marble paths. A **mounting seat** is the contact point where one part sits on a supporting brick. When you preview or select a part with a seat, a solid outline shows contact with a brick and a dashed outline shows a gap.

The picker uses the reviewed shapes. Earlier part IDs still load their original shapes in saved courses.

Click the selected card in **Parts** again to close it and disengage placement. On desktop, if moving back into the picker disarmed placement, clicking the card re-arms it.

## Layers and visibility

- Resize **View** or **Layers** with the corner grip. The grip also accepts arrow keys. Each section opens and closes independently.
- **Layers → Guides** controls vertical guides above and below the active piece, guide length, row and column alignment, and top and bottom highlighting. Highlighting follows the selected piece's layer or the active build layer.
- **Layers → Visibility** sets the style and opacity separately for pieces above, below, and unused support bricks. **Transparent** uses alpha blending. **Dithered** uses the original stippled rendering in WebGL and uses opacity in Canvas 2D.
- **Layers → Placement plane** offers a solid grid, a grid only, or no plane. **Block below** clips at the active layer floor, **Block above** clips at its ceiling, and **Active layer only** applies both cuts. The adjacent-layer guides have separate styles.
- In an exact side view, free placement uses the height you click. In angled and top-down views, the slider sets the height for free placement.

## Track interaction rules

Both renderers and OBJ export use the same junction surface. Physics runs on centreline routes, explicit receiving surfaces, and marble-to-marble contacts. Decorative polygons and side walls do not act as rigid-body colliders.

| Interaction | Requirements |
| --- | --- |
| Track to track | Two enabled ports meet at the same X, Y and height, face opposite directions and allow travel between their roles. The centreline must reach the port in its facing direction. The app checks the occupied cells separately when snapping. |
| Split or merge | Each branch joins the shared route at one point. Render one trough across the junction with outside walls only. Give each reachable split exit a continuation or catch bowl. |
| Falling onto a track | The marble must cross an exposed receiving surface. The engine checks along the fall segment, and a gentle straight-down arrival takes the downhill direction where the track slopes. An exposed conveyor can take a landing. Loops, stacked turns and lifts use their intended entrances. |
| Catch plate or fall-through | The drain must clear the marble and line up over a receiving groove, bowl, or another transfer. A catch plate funnels the marble through. It does not count as a finish. Drain releases are spaced, and the opening guides the marble vertically as it clears the part. |
| Finish | Use a catch bowl on the last connected port or below an intended vertical drop. A marble that has entered the bowl can settle without obstructing the next arrival. A dead-end brick slows or stops a marble and does not count it as caught. |
| Decorative or structural geometry | Keep walls outside the groove and trim any face that covers a route, mouth, shaft, or brick arch. For a crossing, leave clearance for the full marble plus the track profile underneath the upper brick. |

Run `node scripts/check-track-routes.mjs` after editing a part definition. It checks swept-track port alignment, shared branch points, and plate opening clearance. Run the demo with both a single marble and a stream to check flow through all reachable exits.

## Rendering large courses

The editor uses WebGL 2 when available. Static pieces share meshes with recessed channels, and instanced draws reuse a mesh across many placements. The depth buffer handles overlapping surfaces and marbles. Distant pieces use simpler meshes, and the editor redraws when something changes.

The Canvas 2D fallback uses simpler distant shapes and reuses the static board raster when only marbles are moving through a large course. Overlaps in that fallback are resolved by draw order. **View** shows which renderer is active.

For substantially larger builds, the next useful optimization would be dividing the board into spatial chunks, culling whole chunks, and updating only chunks affected by a build edit. A worker can move simulation or mesh preparation off the interface thread. WebGPU is another rendering option if WebGL profiling shows that GPU submission is a bottleneck on supported devices.
