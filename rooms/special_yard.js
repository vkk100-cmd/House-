import { getMats } from './base.js';
import { buildPoolTable, buildDartsMiniGame } from './basement_games.js';
import { buildArcadeCabinet } from './arcade.js';
import { buildBasementProps } from './basement_props.js';
import { buildBasementBooksAndDisco } from './basement_books.js';
import { buildScenery } from './scenery.js';
import { buildFloor3 } from './floor3.js';
import { buildFloor3Studio } from './floor3_studio.js';
import { buildUpperAndYard } from './upper_yard.js';

export function buildSpecialAndYard() {
  const { oak, darkWood, matteBlack, chrome } = getMats();

  // מרתף
  buildBasementProps();
  buildPoolTable(2.45, 0.25, darkWood, oak, matteBlack, chrome);
  buildArcadeCabinet(6.42, -3.5, 3.72, -Math.PI / 2, matteBlack, chrome);
  buildDartsMiniGame(2.4, -1.76, 5.84, chrome, matteBlack);
  buildBasementBooksAndDisco();

  // נוף 360° מחוץ לחצר
  buildScenery();

  // קומה 3 (מצפה כוכבים, לאונג׳, סטודיו ציור ופסנתר)
  buildFloor3();
  buildFloor3Studio();

  // גג וחצר
  buildUpperAndYard();
}
