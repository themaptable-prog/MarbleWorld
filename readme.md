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

- `canvas` is the canvas that displays the world.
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
