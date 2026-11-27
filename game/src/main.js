// Boot and main loop. ?shot=<name> renders one frozen frame for screenshots.

import { WORLD } from './config.js';
import { newGame, update, render, handleKey, loadBest } from './game.js';
import { bindInput } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const g = newGame();
loadBest(g);

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  applyShot(g, shotName);
  const hint = document.getElementById('hint');
  if (hint) hint.style.display = 'none';
}

bindInput(canvas, (code, down) => handleKey(g, code, down));

let last = performance.now();
let frames = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(g, dt);
  render(ctx, g);
  frames++;
  if (g.shot) {
    // Frozen pose: one frame is the screenshot; stop the loop.
    document.title = `shot:${g.shot}:${frames}`;
    return;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
