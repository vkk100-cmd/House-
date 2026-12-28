import { getMats } from './base.js';
import { buildPoolTable, buildArcadeCabinet, buildDartsMiniGame } from './basement_games.js';
import { buildBasementProps } from './basement_props.js';
import { buildBasementBooksAndDisco } from './basement_books.js';
import { buildScenery } from './scenery.js';
import { buildFloor3 } from './floor3.js';
import { buildUpperAndYard } from './upper_yard.js';

export function buildSpecialAndYard() {
  const { oak, darkWood, matteBlack, chrome } = getMats();

  // מרתף
  buildBasementProps();
  buildPoolTable(2.45, 0.25, darkWood, oak, matteBlack, chrome);
  buildArcadeCabinet(6.42, -3.5, 3.72, -Math.PI / 2, matteBlack, chrome);
  buildDartsMiniGame(2.4, -1.76, 5.84, chrome, matteBlack);
  buildBasementBooksAndDisco();

  // נוף 360° מחוץ לחצר (נבנה לפני קומה 3 כדי לחבר את מטרות הטלסקופ)
  buildScenery();

  // קומה 3 (מצפה כוכבים וסטודיו)
  buildFloor3();

  // גג וחצר
  buildUpperAndYard();
}
