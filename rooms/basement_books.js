import {
  THREE, state, createTex, addCollider, registerInteractable,
  registerPickable, addUpdater, showToast, sitPlayer
} from '../engine.js';
import {
  getMats, makeBox, makeRoundedBox, makeLathe
} from './base.js';
import { getSyAudio, playSimpleTone } from './basement_games.js';

function playPageFlipSound() {
  const ctx = getSyAudio();
  if (!ctx) return;
  try {
    const len = Math.floor(ctx.sampleRate * 0.12);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI) * 0.18;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.setValueAtTime(1600, ctx.currentTime); filter.Q.value = 1.2;
    src.connect(filter); filter.connect(ctx.destination); src.start();
  } catch (_) {}
}

const BASEMENT_BOOKS = [
  {
    title: 'המדריך לנימוסי דרקונים',
    author: 'מאת פרופ׳ אלדרין חרוך-זקן',
    color: 0x166534, accent: '#166534', row: 1, side: 'N', slot: 2,
    pages: [
      'פרק א׳: הפגישה הראשונה\n\nאם נכנסתם למערה ומצאתם בה הר של מטבעות זהב ונוחרת ממנו נשימה בריח גופרית — אל תתעטשו. דרקונים מפרשים עיטוש כהזמנה לדו-קרב או כהעלבה על כמות האבק במערה.\n\nקודו קידה קלה, שמרו על מרחק של שבעה צעדים, ואל תגעו בגביע שנמצא ממש מתחת לאף שלו.',
      'פרק ב׳: נושאי שיחה בטוחים\n\nדרקונים אוהבים מאוד לדבר על שני נושאים: האוסף שלהם, וכמה שהאבירים של היום כבר לא מה שהיו פעם.\n\nמשפט פתיחה מומלץ: "וואו, זהב מהמאה השישית? הברק שלו פשוט מדהים." לעומת זאת, לעולם אל תשאלו אם הם עשו דיאטה לאחרונה.',
      'פרק ג׳: אירוח ותה חם\n\nאם דרקון מציע לכם כוס תה, סרבו בנימוס רק אם הכוס עשויה מעץ. דרקונים נוטים להרתיח מים בנשיפה קצרה, וזה בדרך כלל משאיר טעם לוואי קל של אפר ופחם.\n\nעוגיות, לעומת זאת, תמיד יוצאות אצלם פריכות במיוחד.',
      'פרק ד׳: איך לסיים ביקור בשלום\n\nברגע שהדרקון מתחיל לפהק ולעשן מהנחיריים, זה הסימן הברור שהביקור הסתיים. נסוגו לאט לאחור בלי להפנות את הגב, והחמיאו לו על האקוסטיקה במערה.\n\nטיפ זהב: אם הוא מתעקש ללוות אתכם ליציאה, רוצו — אבל בנימוס.',
      'נספח: מילון קצר לדרקונית\n\n"גררר" — בוקר טוב, עדיין לא שתיתי קפה.\n"גררררר!" — דרכת לי על מטבע אהוב.\n"פפפף..." — טוב, הפעם אני מוותר לך.\n\nזכרו: נימוס בסיסי מציל יותר אבירים מכל שריון פלדה.'
    ]
  },
  {
    title: 'תעלומת המטרייה שנעלמה בגשם',
    author: 'מאת הבלש ארתור גשום',
    color: 0x1e3a8a, accent: '#1e3a8a', row: 1, side: 'S', slot: 4,
    pages: [
      'יומן חקירה, יום שלישי בערב.\n\nהגשם הכה בחלון משרדי כמו מתופף חסר סבלנות. הדלת נפתחה, וגברת ברנשטיין נכנסה עם מעיל רטוב ומבט של מי שאיבדה משהו יקר מפז.\n\n"בלש גשום," היא אמרה בקול רועד, "המטרייה המשובצת שלי נעלמה מתוך בית הקפה. ואפילו לא ירד גשם כשנכנסתי!"',
      'זירת הפשע הייתה בית הקפה "קרואסון וחצי". חקרתי שלושה חשודים עיקריים:\n\n1. המלצר, שטען שהוא עסוק מדי בלהכין קצף בצורת ברבור.\n2. מר לוי מהשולחן הפינתי, ששתה אספרסו כפול ונראה חשוד באופן כללי.\n3. חתול רחוב אפור שנמנם ליד המעמד.',
      'הרמז הראשון נמצא ממש מתחת למעמד המטריות: שלולית קטנה, למרות שהרצפה סביבה הייתה יבשה לגמרי.\n\nמישהו לקח מטרייה רטובה והשאיר אחרת? לא — השלולית הייתה בצבע אפור בהיר. אבקת קקאו? לא. זה היה צבע גואש של ילד.',
      'עקבתי אחרי עקבות כחולים זעירים שהובילו עד לקצה הרחוב, אל חנות הפרחים. שם, ליד הדלת, עמדה המטרייה המשובצת של גברת ברנשטיין — ומתחתיה ישב ילד בן שש שצייר עליה כוכבים כדי "שיהיה לה שמח גם בחורף".\n\nאביו, בעל החנות, החוויר כולו כשהבין שלקח בטעות את המטרייה הלא נכונה.',
      'סיכום התיק:\n\nהמטרייה הוחזרה לגברת ברנשטיין, שהודתה שהכוכבים הכחולים דווקא משדרגים אותה. אביו של הילד פיצה את כולנו בעוגת תפוחים.\n\nעוד תעלומה נפתרה. וכשיצאתי הביתה? גיליתי ששכחתי את המטרייה שלי במשרד.'
    ]
  },
  {
    title: 'קפטן זורג נגד פקק התנועה בגלקסיה',
    author: 'מאת ז. אסטרונומי',
    color: 0x581c87, accent: '#6b21a8', row: 2, side: 'N', slot: 5,
    pages: [
      'שנת 3084, כביש העל-חלל 6.\n\nקפטן זורג הפעיל את מנועי הפלזמה, כיוון את המצפן לכוכב נגה — ובלם בחריקה. לפניו השתרך טור של ארבעת אלפים חלליות, כולן מאותתות ימינה לכיוון מחלף שבתאי.\n\n"המחשב," נהם זורג, "מה קורה פה? פלישה חייזרית?"\n"גרוע מזה, קפטן," ענה המחשב. "עבודות בכביש. מחליפים מנורה בטבעת השלישית."',
      'זורג סירב לחכות. הוא עבר לנתיב החירום האסטרואידי — בדיוק כמו עוד מאתיים נהגי חלליות חכמולוגים.\n\nמימינו צפר לו יצור ירוק עם ארבע ידיים על ההגה ושתי כוסות קפה בין-גלקטי.\n"תלמד לטוס!" צעק היצור דרך הרמקול החיצוני.\n"אני קפטן זורג!" השיב זורג. "הצלתי את שביל החלב שלוש פעמים!"\n"אז תציל אותנו עכשיו מהפקק הזה!"',
      'כעבור שעה של זחילה במהירות של אסטרואיד עייף, החליט זורג להפעיל את מצב הקפיצה הממדי.\n\n"קפטן, זה מסוכן!" הזהיר המחשב. "אנחנו עלולים לדלג רק שלוש מכוניות קדימה ולהיכנס למריבה עם נהג משאית ממאדים."\n"שווה את הסיכון," אמר זורג ולחץ על הכפתור האדום.',
      'הבזק כחול האיר את תא הטייס. כשהאור התפזר, זורג הביט בחלון בחיוך מנצח — עד שהבין שהוא עומד בחניון של סופרמרקט בירח, ליד עגלת קניות מרחפת.\n\n"טוב," נאנח זורג. "אם אנחנו כבר פה, תבדוק אם חסר לנו חלב."',
      'מסקנת הקפטן בסוף המסע:\n\nאפשר לבנות מנועים מהירים ממהירות האור, אפשר לטלפורט בין גלקסיות, ואפשר לביית חורים שחורים — אבל ברגע שיש שיפוצים במחלף שבתאי ביום חמישי אחר הצהריים, אפילו חוקי הפיזיקה מרימים ידיים.'
    ]
  },
  {
    title: 'שירים קצרים על דברים קטנים',
    author: 'מאת י. חרוזון',
    color: 0x115e59, accent: '#0f766e', row: 2, side: 'S', slot: 2,
    pages: [
      'שיר הגרב הבודדת\n\nנכנסו למכונה הן בזוג מאושר,\nיצאה רק אחת — והשנייה? לא נשאר.\nאולי היא בדרך לארץ רחוקה,\nאו סתם מתחבאת מאחורי המגירה.\nומאז בארון מחכה הגרב בצד,\nלאהבת חייה שנעלמה לעד.',
      'בלדה למטען הטלפון\n\nכשיש לי מאה אחוז — הוא זרוק על הרצפה,\nכשאני בשני אחוז — הוא נעלם בטיסה.\nוברגע שמצאתי וחיברתי לחשמל,\nהכבל קצר מדי ואני שוכב על הספסל.\nהחיים תלויים על חוט של מטר עשרים,\nוגיבורי הדור הם כבלים ארוכים.',
      'חמשיר על אצבע קטנה ברגל\n\nהולך לו אדם בחשכה בשלווה,\nבטוח שהדרך פנויה וטובה.\nופתאום — פינה של שולחן מחכה,\nוהזרת פוגשת אותה במכה.\nבשנייה אחת נעלמת כל השפה,\nומומצאות מילים חדשות לתדהמה.',
      'שיר הלל למזגן בקיץ\n\nבחוץ השמש ממיסה אפילו את הכביש,\nבפנים עשרים ושתיים — אוויר קריר ואדיש.\nאבל תמיד בחדר יש ויכוח מובטח:\nלאחד קופאות האצבעות, לשני חם כל כך.\nהשלט עובר מיד ליד בקרב בלי מנצחים,\nעד שכולם נרדמים מתחת לשמיכת פוך וצעיפים.',
      'סיום קטן\n\nאלה לא שירים על מלכים או קרבות,\nאלא על רגעים קטנים של יומיום ושגרות.\nכי בסוף מה שהופך יום רגיל לסיפור,\nזה למצוא את הצחוק גם בדבר הכי שבור.'
    ]
  },
  {
    title: 'איך להיות בטלן מקצועי ב-10 צעדים',
    author: 'מאת ד״ר נוח ספא',
    color: 0xa16207, accent: '#a16207', row: 3, side: 'N', slot: 3,
    pages: [
      'הקדמה\n\nרבים חושבים שלהתבטל זה קל. טעות! בטלנות חובבנית מלווה ברגשות אשם. בטלנות מקצועית היא אמנות עדינה של תכנון מדויק לא לעשות כלום — ולהיראות עסוק מאוד תוך כדי.\n\nהספר הזה נכתב במשך שבע שנים, כי בכל פעם שהמחבר התיישב לכתוב, הוא החליט שיותר דחוף לנמנם.',
      'צעדים 1 עד 3:\n\n1. הכינו רשימת משימות מרשימה — ואז הוסיפו בראשה "להכין רשימת משימות" וסמנו עליה וי.\n2. אם מישהו שואל מה אתם עושים, אמרו "אני בשלב האסטרטגיה". זה נשמע חשוב ומאפשר לשבת עם קפה.\n3. החזיקו תמיד עט ביד. אדם עם עט לא נחשד במנוחה.',
      'צעדים 4 עד 6:\n\n4. דחיית מטלות חכמה: אל תדחו למחר את מה שאפשר לדחות ליום ראשון הבא.\n5. אמנות ה"עוד חמש דקות": כוונו ארבעה שעונים מעוררים בהפרש של דקה, כדי להרגיש שאתם מנהלים משא ומתן קשוח עם הבוקר.\n6. מצאו כרית שמבינה אתכם ברמה הרגשית.',
      'צעדים 7 עד 9:\n\n7. כשאתם צועדים מהר בבית בלי מטרה, כולם בטוחים שאתם באמצע פרויקט קריטי.\n8. לעולם אל תרוצו לאוטובוס — תמיד יבוא עוד אחד, ובזמן הזה אפשר לחשוב על משמעות החיים.\n9. זכרו: גם אריה ישן עשרים שעות ביום, ועדיין קוראים לו מלך החיות.',
      'צעד 10 (החשוב מכולם):\n\nהייתי אמור לכתוב כאן פרק סיכום מעורר השראה עם גרפים וטבלאות, אבל האמת? כבר מאוחר והספה קוראת לי.\n\nתשלימו את צעד 10 בעצמכם. או מחר. אין לחץ.'
    ]
  },
  {
    title: 'מסעותיי עם גמל שלא האמין במפות',
    author: 'מאת הנוסע חובב המדבר',
    color: 0x7c2d12, accent: '#9a3412', row: 4, side: 'N', slot: 1,
    pages: [
      'יום 1 במדבר:\n\nרכשתי גמל בשם שמשון כדי לחצות את הדיונות. המוכר הבטיח לי שהוא "בעל אופי עצמאי". רק אחר כך הבנתי שזה שם קוד לגמל שמתווכח על כל פנייה שמאלה.\n\nפתחתי את המפה העתיקה והצבעתי צפונה. שמשון הביט בי בבוז ופנה בנחישות מזרחה.',
      'יום 4:\n\nניסיתי להסביר לשמשון שהנווה מדבר נמצא בדיוק לפי המצפן. הוא בתגובה התיישב על החול וסירב לזוז עד שקיבל תמר.\n\nכשהמשכנו בדרך שלו, גיליתי מעיין קטן ומוצל שלא הופיע בשום מפה. שמשון נתן בי מבט של "אמרתי לך" ולעס עלה ברוגע.',
      'יום 9:\n\nפגשנו שיירת סוחרים ששאלה מאיפה אנחנו מגיעים. שלפתי את המפה והראיתי להם מסלול יפה וישר.\n\nשמשון התקרב מאחוריי, תפס את קצה המפה בשיניים, ואכל חצי מהמדבר הדרומי. ראש השיירה הנהן ואמר: "כן, גם אצלנו ה-GPS לא תמיד קולט כאן."',
      'יום 14:\n\nהגענו לעיר היעד יומיים לפני הזמן המתוכנן — למרות שלא הלכנו בשום שביל רשמי. שמשון הלך ישר אל דוכן התמרים בשוק כאילו הוא בעל הבית.\n\nהשומרים בשער ביקשו תעודות. שמשון רק פיהק והם פתחו לנו את השער.',
      'אפילוג:\n\nמאז אותו מסע הפסקתי לקנות מפות יקרות. אם אי פעם תלכו לאיבוד במדבר, אל תסמכו רק על קווים על נייר — לפעמים עדיף פשוט להקשיב לגמל עקשן שיודע איפה יש תמרים טובים.'
    ]
  },
  {
    title: 'למה התור לידך תמיד זז מהר יותר',
    author: 'מאת ד״ר למדא מיואש',
    color: 0x334155, accent: '#334155', row: 4, side: 'S', slot: 4,
    pages: [
      'פרק א׳: חוק הטבע האכזרי\n\nאתם נכנסים לסופרמרקט עם שלושה מוצרים בלבד. לפניכם שתי קופות: קופה א׳ עם אדם אחד, וקופה ב׳ עם ארבעה.\n\nאתם בוחרים בגאווה בקופה א׳ — ומיד מגלים שהאדם שלפניכם שכח לשקול את העגבניות, משלם במטבעות של עשר אגורות ויש לו שאלה על מבצע משנת 2019.',
      'פרק ב׳: מלכודת המעבר\n\nברגע שאתם נשברים ועוברים לקופה ב׳, קורה נס מדעי: הקופאית בקופה א׳ פותרת את הבעיה תוך שנייה וחצי, וכל התור שם נעלם.\n\nבינתיים בקופה ב׳, הגליל של הנייר בקופה נגמר בדיוק כשהגיע תורכם. המתמטיקאים קוראים לזה "תורת התורים". אנשים רגילים קוראים לזה "נו באמת".',
      'פרק ג׳: אשליית הזיכרון\n\nהאמת המדעית מפתיעה: אם יש שלוש קופות, יש סיכוי של שני שליש שהקופה שבחרתם לא תהיה הכי מהירה.\n\nועדיין, המוח שלנו שוכח מיד את הפעמים שעברנו מהר, וזוכר לפרטי פרטים את הפעם ההיא שנתקענו מאחורי עגלה עם שישים קופסאות טונה.',
      'פרק ד׳: הפתרון הגאוני\n\nמחקרים הוכיחו ששיטת "תור אחד מרכזי שמתפצל לכל הקופות" היא הכי הוגנת ומונעת תסכול.\n\nאלא שאז מגיע הדוד שתמיד בטוח שהתור הזה הוא "סתם התקהלות" ומנסה לעקוף את כולם עם חיוך תמים ומשפט הפתיחה "אני רק שאלה".',
      'סיכום מעשי:\n\nהדרך היחידה לנצח את התור היא להביא ספר טוב או אוזניות. ברגע שתשקעו בפרק מעניין — הקופאית מיד תקרא לכם לגשת. זה החוק השני של מרפי.'
    ]
  }
];

let basementReaderApi = null;
function getBasementBookReader() {
  if (basementReaderApi) return basementReaderApi;

  const modal = document.createElement('div');
  modal.id = 'basement-book-modal'; modal.className = 'hidden';
  modal.style.cssText = 'position:fixed;inset:0;z-index:65;background:rgba(10,14,24,0.78);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px;touch-action:auto;';

  const card = document.createElement('div');
  card.style.cssText = 'width:min(440px,94vw);max-height:84dvh;background:#fdf8ef;color:#292524;border-radius:16px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.65),inset 8px 0 18px rgba(120,90,50,0.14);border:2px solid #d6c7b2;display:flex;flex-direction:column;touch-action:auto;';

  const header = document.createElement('div');
  header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:14px 16px;color:#fff;touch-action:auto;';
  const titleWrap = document.createElement('div');
  const titleEl = document.createElement('div'); titleEl.style.cssText = 'font-size:17px;font-weight:800;line-height:1.25;';
  const authorEl = document.createElement('div'); authorEl.style.cssText = 'font-size:12px;opacity:0.88;margin-top:2px;';
  titleWrap.appendChild(titleEl); titleWrap.appendChild(authorEl);

  const closeBtn = document.createElement('button'); closeBtn.textContent = '✖';
  closeBtn.style.cssText = 'background:rgba(0,0,0,0.28);color:#fff;border:none;border-radius:10px;width:34px;height:34px;font-size:16px;font-weight:700;cursor:pointer;touch-action:auto;';
  header.appendChild(titleWrap); header.appendChild(closeBtn);

  const bodyEl = document.createElement('div');
  bodyEl.style.cssText = 'padding:20px 22px;flex:1;overflow-y:auto;font-size:15.5px;line-height:1.75;white-space:pre-line;min-height:220px;font-family:Georgia,"Times New Roman",serif;touch-action:auto;';

  const footer = document.createElement('div');
  footer.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:12px 16px;background:#f3eadb;border-top:1px solid #dfd3c0;touch-action:auto;';
  const prevBtn = document.createElement('button'); prevBtn.textContent = '➡️ הקודם';
  prevBtn.style.cssText = 'background:#44403c;color:#fff;border:none;border-radius:10px;padding:9px 14px;font-size:14px;font-weight:700;cursor:pointer;touch-action:auto;';
  const pageNumEl = document.createElement('div'); pageNumEl.style.cssText = 'font-size:13px;font-weight:700;color:#57534e;';
  const nextBtn = document.createElement('button'); nextBtn.textContent = 'הבא ⬅️';
  nextBtn.style.cssText = 'background:#44403c;color:#fff;border:none;border-radius:10px;padding:9px 14px;font-size:14px;font-weight:700;cursor:pointer;touch-action:auto;';
  footer.appendChild(prevBtn); footer.appendChild(pageNumEl); footer.appendChild(nextBtn);

  card.appendChild(header); card.appendChild(bodyEl); card.appendChild(footer);
  modal.appendChild(card); document.body.appendChild(modal);

  let curBook = null, pageIdx = 0;
  const renderPage = () => {
    if (!curBook) return;
    header.style.background = curBook.accent;
    titleEl.textContent = '📖 ' + curBook.title;
    authorEl.textContent = curBook.author;
    bodyEl.textContent = curBook.pages[pageIdx];
    bodyEl.scrollTop = 0;
    pageNumEl.textContent = `עמוד ${pageIdx + 1} מתוך ${curBook.pages.length}`;
    prevBtn.style.opacity = pageIdx === 0 ? '0.4' : '1';
    prevBtn.disabled = pageIdx === 0;
    nextBtn.textContent = pageIdx === curBook.pages.length - 1 ? 'סגור ספר ✓' : 'הבא ⬅️';
  };
  const close = () => { modal.classList.add('hidden'); state.inComputer = false; curBook = null; };
  closeBtn.addEventListener('click', (e) => { e.stopPropagation(); close(); });
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  prevBtn.addEventListener('click', (e) => { e.stopPropagation(); if (pageIdx > 0) { pageIdx--; playPageFlipSound(); renderPage(); } });
  nextBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!curBook) return;
    if (pageIdx < curBook.pages.length - 1) { pageIdx++; playPageFlipSound(); renderPage(); }
    else close();
  });

  basementReaderApi = {
    open: (book) => { curBook = book; pageIdx = 0; state.inComputer = true; playPageFlipSound(); renderPage(); modal.classList.remove('hidden'); }
  };
  return basementReaderApi;
}

function createNeonSignTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 96;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#0b0820'; ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 5; ctx.strokeRect(8, 8, 240, 80);
  ctx.shadowColor = '#ec4899'; ctx.shadowBlur = 14;
  ctx.fillStyle = '#f472b6'; ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SECRET CLUB', 128, 48);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDjAudioEngine() {
  let master = null, timer = null, step = 0, trackIdx = 0, playing = false;
  const TRACKS = [
    { name: 'Classic Disco 79', bpmMs: 245, col: 0xec4899 },
    { name: 'Deep House VIP', bpmMs: 235, col: 0x38bdf8 },
    { name: 'Cyber Techno', bpmMs: 195, col: 0x22c55e }
  ];

  const ensureMaster = () => {
    const ctx = getSyAudio();
    if (!ctx) return null;
    if (!master) { master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination); }
    return ctx;
  };

  const note = (ctx, f1, f2, dur, vol, type = 'triangle') => {
    if (!master) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = type; osc.frequency.setValueAtTime(f1, now);
      if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(25, f2), now + dur);
      g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(vol, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
      osc.connect(g); g.connect(master); osc.start(now); osc.stop(now + dur + 0.02);
    } catch (_) {}
  };

  const tick = () => {
    const ctx = ensureMaster();
    if (!ctx || !playing) return;
    const s = step++;
    if (s % 2 === 0) note(ctx, 135, 42, 0.14, 0.35, 'sine');
    if (s % 2 === 1) note(ctx, 3200, 1400, 0.035, 0.06, 'square');
    if (trackIdx === 0) {
      const bass = [146.83, 293.66, 146.83, 293.66, 130.81, 261.63, 164.81, 329.63];
      const lead = [587.33, 0, 659.25, 587.33, 523.25, 587.33, 440, 0];
      note(ctx, bass[s % 8], bass[s % 8], 0.19, 0.18, 'triangle');
      if (lead[s % 8]) note(ctx, lead[s % 8], lead[s % 8], 0.18, 0.11, 'sawtooth');
    } else if (trackIdx === 1) {
      const bass = [110, 0, 110, 130.81, 98, 0, 98, 123.47];
      const chords = [[220, 261.63, 329.63], [196, 246.94, 293.66]];
      if (bass[s % 8]) note(ctx, bass[s % 8], bass[s % 8], 0.22, 0.22, 'sine');
      if (s % 4 === 0) chords[Math.floor(s / 8) % 2].forEach(f => note(ctx, f, f, 0.36, 0.08, 'triangle'));
    } else {
      const arp = [110, 164.81, 220, 261.63, 220, 164.81, 146.83, 196];
      note(ctx, arp[s % 8], arp[s % 8], 0.14, 0.16, 'sawtooth');
      if (s % 4 === 2) note(ctx, arp[s % 8] * 2, arp[s % 8] * 2, 0.12, 0.09, 'square');
    }
  };

  const startLoop = () => { if (timer) clearInterval(timer); tick(); timer = setInterval(tick, TRACKS[trackIdx].bpmMs); };

  return {
    TRACKS,
    toggle: () => { playing = !playing; if (playing) { ensureMaster(); startLoop(); } else if (timer) { clearInterval(timer); timer = null; } return playing; },
    nextTrack: () => { trackIdx = (trackIdx + 1) % TRACKS.length; if (!playing) playing = true; ensureMaster(); startLoop(); return TRACKS[trackIdx]; },
    stop: () => { playing = false; if (timer) { clearInterval(timer); timer = null; } },
    isPlaying: () => playing,
    getTrack: () => TRACKS[trackIdx],
    updateVolume: () => {
      const ctx = getSyAudio();
      if (!master || !ctx) return;
      const p = state.player.pos;
      const target = (playing && state.powerOn && p.y < -1.6) ? (p.x > 6.6 ? 0.32 : 0.09) : 0;
      master.gain.setTargetAtTime(target, ctx.currentTime, 0.12);
    }
  };
}

export function buildBasementBooksAndDisco() {
  const { darkWood, metal, matteBlack } = getMats();
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.18 });

  // שלד חדר הדיסקו הסודי (קבור מתחת לדשא ב-y <= -0.14 כדי שלא יבצבץ בחצר)
  const neonWall = new THREE.MeshStandardMaterial({ color: 0x16123a, roughness: 0.68 });
  makeBox(4.2, 0.24, 5.2, neonWall, 9.1, -3.62, 0, true);
  makeBox(4.2, 0.20, 5.2, neonWall, 9.1, -0.24, 0, true);
  makeBox(4.2, 3.36, 0.24, neonWall, 9.1, -1.82, -2.6, true);
  makeBox(4.2, 3.36, 0.24, neonWall, 9.1, -1.82, 2.6, true);
  makeBox(0.24, 3.36, 5.2, neonWall, 11.2, -1.82, 0, true);

  // כוננית הספרים הסודית
  const bookPivot = new THREE.Group(); bookPivot.position.set(6.85, -3.5, -1.0); state.scene.add(bookPivot);
  const bcMat = new THREE.MeshStandardMaterial({ map: createTex('darkWood', 2, 2), roughness: 0.56 });
  const bcTrim = new THREE.MeshStandardMaterial({ color: 0x4a311e, roughness: 0.6 });
  const addBc = (pw, ph, pd, px, py, pz, mat = bcMat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), mat);
    m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; bookPivot.add(m);
  };
  addBc(0.05, 2.48, 2.02, 0.14, 1.24, 1.0);
  addBc(0.40, 0.12, 2.02, -0.04, 0.06, 1.0, bcTrim);
  addBc(0.46, 0.10, 2.10, -0.06, 2.44, 1.0, bcTrim);
  addBc(0.40, 2.46, 0.07, -0.04, 1.23, 0.035);
  addBc(0.40, 2.46, 0.07, -0.04, 1.23, 1.965);
  addBc(0.36, 2.26, 0.04, -0.02, 1.24, 1.0, bcTrim);
  [0.54, 0.98, 1.42, 1.86].forEach(sy => addBc(0.38, 0.035, 1.90, -0.03, sy, 1.0));

  const bookColors = [0x1e3a5f, 0x3b4d3b, 0x7c2d12, 0x4c1d95, 0x92400e, 0x334155, 0x155e75, 0x5c4033];
  const shelfStarts = [0.12, 0.56, 1.00, 1.44, 1.88];
  const pageMat = new THREE.MeshStandardMaterial({ color: 0xf1e8d8, roughness: 0.9 });
  const reader = getBasementBookReader();

  const makeFeatureBook = (colorHex, by, zCenter) => {
    const piv = new THREE.Group(); piv.position.set(-0.07, by, zCenter); bookPivot.add(piv);
    const cover = makeRoundedBox(0.28, 0.30, 0.064, 0.008, new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.48 }), 0, 0.15, 0, { parent: piv });
    const pagesBlock = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.048), pageMat);
    pagesBlock.position.set(0.008, 0.15, 0); piv.add(pagesBlock);
    for (const gy of [0.07, 0.23]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.015, 0.067), goldMat);
      band.position.set(-0.14, gy, 0); piv.add(band);
    }
    return { piv, cover };
  };

  let redBookPivot = null, redBookCover = null;
  shelfStarts.forEach((by, rIdx) => {
    for (const [side, zMin, zMax] of [['N', 0.11, 0.94], ['S', 1.06, 1.89]]) {
      let curZ = zMin, idx = 0;
      while (curZ < zMax - 0.08) {
        const isSecretSlot = (rIdx === 3 && side === 'S' && idx === 5);
        const readable = BASEMENT_BOOKS.find(b => b.row === rIdx && b.side === side && b.slot === idx);
        if (isSecretSlot || readable) {
          const bw = 0.068; if (curZ + bw > zMax) break;
          const zCenter = curZ + bw / 2;
          if (isSecretSlot) { const fb = makeFeatureBook(0x991b1b, by, zCenter); redBookPivot = fb.piv; redBookCover = fb.cover; }
          else { const fb = makeFeatureBook(readable.color, by, zCenter); registerInteractable(fb.cover, `📖 קרא: ${readable.title}`, () => reader.open(readable), 4.2); }
          curZ += bw + 0.008; idx++; continue;
        }
        const bw = 0.044 + ((idx * 7 + rIdx * 3) % 4) * 0.011;
        if (curZ + bw > zMax) break;
        if ((idx + rIdx) % 7 === 5) { curZ += 0.055; idx++; continue; }
        const bh = 0.24 + ((idx * 5 + rIdx * 2) % 5) * 0.026, bd = 0.24 + (idx % 3) * 0.022;
        const bk = new THREE.Mesh(new THREE.BoxGeometry(bd, bh, bw), new THREE.MeshStandardMaterial({ color: bookColors[(idx * 3 + rIdx * 2) % bookColors.length], roughness: 0.72 }));
        bk.position.set(-0.03 + (0.28 - bd) / 2, by + bh / 2, curZ + bw / 2); bk.castShadow = true; bookPivot.add(bk);
        const topP = new THREE.Mesh(new THREE.BoxGeometry(bd - 0.02, 0.008, bw - 0.01), pageMat);
        topP.position.set(bk.position.x, by + bh + 0.002, bk.position.z); bookPivot.add(topP);
        curZ += bw + 0.006; idx++;
      }
    }
  });
  makeLathe([[0, 0], [0.045, 0], [0.075, 0.07], [0.045, 0.20], [0.052, 0.24]], ceramic, -0.02, 2.49, 0.48, { parent: bookPivot, segments: 12 });

  const secretCol = addCollider(6.85, -2.25, 0, 0.45, 2.5, 2.0);
  let secretOpen = false, secretAng = 0, redBookTilt = 0;
  if (redBookCover) {
    registerInteractable(
      redBookCover,
      () => (secretOpen ? '📕 סגור כוננית סודית' : '📖 קרא: כרוניקות הארגמן'),
      () => {
        secretOpen = !secretOpen; secretCol.active = !secretOpen;
        playSimpleTone(secretOpen ? 220 : 380, secretOpen ? 440 : 180, 0.35, 0.08, 'triangle');
        showToast(secretOpen ? '✨ הספר הזה תקוע — רגע, כל הכוננית זזה!' : '📕 הכוננית נסגרה');
      },
      4.2
    );
  }
  addUpdater((dt) => {
    redBookTilt += ((secretOpen ? 0.32 : 0) - redBookTilt) * Math.min(1, dt * 10);
    if (redBookPivot) redBookPivot.rotation.z = redBookTilt;
    secretAng += ((secretOpen ? -Math.PI * 0.48 : 0) - secretAng) * Math.min(1, dt * 4.8);
    bookPivot.rotation.y = secretAng;
  });

  // פנים חדר הדיסקו
  const neonSign = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.64), new THREE.MeshBasicMaterial({ map: createNeonSignTex() }));
  neonSign.position.set(11.06, -1.25, 0); neonSign.rotation.y = -Math.PI / 2; state.scene.add(neonSign);

  const danceTiles = [];
  const neonColors = [0xec4899, 0x38bdf8, 0xa855f7, 0x22c55e, 0xfacc15];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const mat = new THREE.MeshBasicMaterial({ color: neonColors[(r + c) % neonColors.length] });
      const tileM = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.62), mat);
      tileM.position.set(7.88 + c * 0.66, -3.49, -0.99 + r * 0.66); state.scene.add(tileM);
      danceTiles.push({ mat, idx: r * 4 + c });
    }
  }

  const laserGrp = new THREE.Group(); laserGrp.position.set(9.1, -0.45, 0); laserGrp.visible = false; state.scene.add(laserGrp);
  const lasers = [0xec4899, 0x38bdf8, 0x22c55e, 0xa855f7].map((col, i) => {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.0, 10, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    beam.position.y = -1.5; beam.userData.ignoreRaycast = true;
    const pivot = new THREE.Group(); pivot.rotation.y = (i * Math.PI) / 2; pivot.rotation.z = 0.42; pivot.add(beam); laserGrp.add(pivot);
    return pivot;
  });

  const djGrp = new THREE.Group(); djGrp.position.set(8.95, -3.5, 2.02); state.scene.add(djGrp);
  const djDesk = makeRoundedBox(1.56, 0.96, 0.62, 0.03, matteBlack, 0, 0.48, 0, { parent: djGrp });
  addCollider(8.95, -3.02, 2.02, 1.56, 0.96, 0.62);
  const djFrontLed = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.02), new THREE.MeshBasicMaterial({ color: 0xec4899 }));
  djFrontLed.position.set(0, 0.82, -0.315); djGrp.add(djFrontLed);
  const djDecks = [];
  for (const sx of [-0.42, 0.42]) {
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.025, 18), new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5 }));
    deck.position.set(sx, 0.975, 0); djGrp.add(deck);
    deck.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.015), new THREE.MeshBasicMaterial({ color: 0x38bdf8 })));
    djDecks.push(deck);
  }
  makeBox(0.32, 0.04, 0.32, metal, 8.95, -2.52, 2.02, false, false);
  const eqBars = [];
  for (let i = 0; i < 7; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.65, 0.04), new THREE.MeshBasicMaterial({ color: neonColors[i % neonColors.length] }));
    bar.position.set(8.23 + i * 0.24, -1.85, 2.45); state.scene.add(bar); eqBars.push(bar);
  }

  const djAudio = createDjAudioEngine();
  registerInteractable(
    djDesk,
    () => (djAudio.isPlaying() ? `🎧 החלף טראק (${djAudio.getTrack().name})` : '🎧 הפעל עמדת DJ ולייזרים'),
    () => {
      if (!state.powerOn) { showToast('🔌 אין חשמל למועדון!'); return; }
      if (!djAudio.isPlaying()) { djAudio.toggle(); laserGrp.visible = true; djFrontLed.material.color.setHex(djAudio.getTrack().col); showToast(`🎧 המסיבה התחילה! מנגן: ${djAudio.getTrack().name}`); }
      else { const tr = djAudio.nextTrack(); djFrontLed.material.color.setHex(tr.col); showToast(`🎧 מיקס חדש: ${tr.name}`); }
    },
    4.5
  );

  const djStopBtn = makeBox(0.14, 0.06, 0.14, new THREE.MeshBasicMaterial({ color: 0xef4444 }), 8.95, -2.49, 1.88, false, false);
  registerInteractable(djStopBtn, '⏹️ כבה מוזיקת דיסקו', () => { djAudio.stop(); laserGrp.visible = false; showToast('🔇 עמדת ה-DJ כובתה'); }, 4.2);

  addUpdater((dt, t) => {
    djAudio.updateVolume();
    if (!state.powerOn && djAudio.isPlaying()) { djAudio.stop(); laserGrp.visible = false; }
    const fast = djAudio.isPlaying();
    if (state.powerOn) {
      const step = Math.floor(t * (fast ? 4.2 : 1.6));
      danceTiles.forEach(dtl => { dtl.mat.color.setHex(neonColors[(dtl.idx + step) % neonColors.length]); });
    }
    if (fast && state.powerOn) {
      laserGrp.rotation.y += dt * 1.4;
      lasers.forEach((lv, i) => { lv.rotation.z = 0.35 + Math.sin(t * 2.5 + i) * 0.25; });
      djDecks.forEach((dk, i) => { dk.rotation.y += dt * (i === 0 ? 4.5 : -4.5); });
      eqBars.forEach((b, i) => { b.scale.y = 0.25 + Math.abs(Math.sin(t * 8 + i * 1.1)) * 1.1; });
    } else eqBars.forEach(b => { b.scale.y = 0.15; });
  });

  makeRoundedBox(0.54, 0.96, 1.12, 0.025, matteBlack, 10.72, -3.02, 1.65, { col: true });
  const cocktail = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 14), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.7, transparent: true, opacity: 0.85 }));
  cocktail.rotation.x = Math.PI; cocktail.position.set(10.66, -2.42, 1.55); state.scene.add(cocktail);
  registerInteractable(cocktail, '🍹 שתה מוקטייל VIP', () => { playSimpleTone(520, 780, 0.16, 0.07); showToast('🍹 מוקטייל ניאון מרענן! טעם של מסיבת VIP'); }, 4.0);

  const vipMat = new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.75 });
  const vipSeat = makeRoundedBox(1.85, 0.38, 0.76, 0.06, vipMat, 9.1, -3.31, -2.02, { col: true });
  makeRoundedBox(1.85, 0.48, 0.18, 0.06, vipMat, 9.1, -2.96, -2.32);
  registerInteractable(vipSeat, '🪩 שב בספת ה-VIP', () => {
    sitPlayer({ seatPos: new THREE.Vector3(9.1, -2.42, -1.92), yaw: Math.PI, pitch: 0.05, toast: '🪩 אזור ה-VIP הסודי של הבית!' });
  }, 4.2);

  const disco = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 1), new THREE.MeshStandardMaterial({ color: 0xf472b6, metalness: 0.9, roughness: 0.1, emissive: 0xec4899, emissiveIntensity: 0.75 }));
  disco.position.set(9.1, -0.75, 0); state.scene.add(disco); state.refs.disco = disco;

  const trophy = makeLathe([[0, 0], [0.09, 0], [0.05, 0.06], [0.04, 0.14], [0.14, 0.28], [0.15, 0.36], [0.13, 0.36], [0.08, 0.22], [0, 0.18]], goldMat, 10.45, -2.60, 0, { segments: 16 });
  makeRoundedBox(0.6, 0.9, 0.6, 0.02, darkWood, 10.45, -3.05, 0, { col: true });
  registerPickable(trophy, '🏆 גביע הזהב הסודי', { radius: 0.16 });
}
