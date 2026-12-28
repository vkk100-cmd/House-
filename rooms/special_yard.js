import { getMats } from './base.js';
import { buildPoolTable, buildArcadeCabinet, buildDartsMiniGame } from './basement_games.js';
import { buildBasementProps } from './basement_props.js';
import { buildBasementBooksAndDisco } from './basement_books.js';
import { buildUpperAndYard } from './upper_yard.js';

export function buildSpecialAndYard() {
  const { oak, darkWood, matteBlack, chrome } = getMats();

  // מרתף: ריהוט, כביסה, סדנה וכספת, אופניים, מיני-מקרר ושק אגרוף
  buildBasementProps();

  // מרתף: משחקים (ביליארד עם הסתרת מנורה, ארקייד וקליעה למטרה)
  buildPoolTable(2.45, 0.25, darkWood, oak, matteBlack, chrome);
  buildArcadeCabinet(6.42, -3.5, 3.72, -Math.PI / 2, matteBlack, chrome);
  buildDartsMiniGame(2.4, -1.76, 5.84, chrome, matteBlack);

  // מרתף: כוננית הספרים הסודית וחדר הדיסקו
  buildBasementBooksAndDisco();

  // קומה 3 (תצפית), הגג והחצר
  buildUpperAndYard();
}
