import {createGame} from './game.js';
import {mountInterface} from './interface.js';

const root=document.querySelector('#app');
const ui=mountInterface(root);
await ui.ready;
const game=createGame(ui.canvas,ui);
ui.connect(game);
game.start();
// Keep the editor measured but hidden until its first frame is drawn.
await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
