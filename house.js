import { state } from './engine.js';
import { FLOORS, toggleRoomLight, buildShell } from './rooms/base.js';
import { buildLivingRoom } from './rooms/living.js';
import { buildKitchen } from './rooms/kitchen.js';
import { buildFloor2 } from './rooms/floor2.js';
import { buildSpecialAndYard } from './rooms/special_yard.js';

export { FLOORS, toggleRoomLight };

const yieldFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

export async function buildHouse(onProgress = () => {}) {
  state.refs = { blinds: [], jacuzziBubbles: [] };

  const steps = [
    { pct: 35, label: '🏗️ בונה שלד, קומות ומדרגות...', fn: buildShell },
    { pct: 50, label: '🛋️ מעצב את הסלון...', fn: buildLivingRoom },
    { pct: 65, label: '🍳 בונה את המטבח...', fn: buildKitchen },
    { pct: 78, label: '🛏️ מסדר את קומה 2...', fn: buildFloor2 },
    { pct: 92, label: '🌳 בונה מרתף, קומה 3 וחצר...', fn: buildSpecialAndYard }
  ];

  for (const step of steps) {
    onProgress(step.pct, step.label);
    await yieldFrame();
    step.fn();
  }
}
