import { state } from './engine.js';
import { FLOORS, toggleRoomLight, buildShell } from './rooms/base.js';
import { buildLivingRoom } from './rooms/living.js';
import { buildKitchen } from './rooms/kitchen.js';
import { buildFloor2 } from './rooms/floor2.js';
import { buildSpecialAndYard } from './rooms/special_yard.js';

export { FLOORS, toggleRoomLight };

export function buildHouse() {
  state.refs = { blinds: [], jacuzziBubbles: [] };
  buildShell();
  buildLivingRoom();
  buildKitchen();
  buildFloor2();
  buildSpecialAndYard();
}
