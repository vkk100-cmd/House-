import {
  THREE, state, createTex, addCollider, registerInteractable,
  registerPickable, addUpdater, showToast, sitPlayer, consumeHeldItem
} from '../engine.js';
import {
  getMats, makeBox, makeRoundedBox, makeLathe, makeTube,
  buildPottedPlant, toggleRoomLight
} from './base.js';

// ==========================================
// סאונד Web Audio למרתף, דפדוף, ביליארד, אגרוף, חצים ועמדת ה-DJ
// ==========================================

let syAudioCtx = null;
function getSyAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!syAudioCtx) syAudioCtx = new AC();
    if (syAudioCtx.state === 'suspended') syAudioCtx.resume();
    return syAudioCtx;
  } catch (_) {
    return null;
  }
}

function playSimpleTone(f1, f2, dur, vol = 0.08, type = 'triangle', delay = 0) {
  const ctx = getSyAudio();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now);
    if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(now); osc.stop(now + dur + 0.03);
  } catch (_) {}
}

function playPageFlipSound() {
  const ctx = getSyAudio();
  if (!ctx) return;
  try {
    const len = Math.floor(ctx.sampleRate * 0.12);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI) * 0.18;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, ctx.currentTime);
    filter.Q.value = 1.2;
    src.connect(filter);
    filter.connect(ctx.destination);
    src.start();
  } catch (_) {}
}

function addStrut(parent, p1, p2, r1, r2, mat) {
  const v1 = new THREE.Vector3(p1[0], p1[1], p1[2]);
  const v2 = new THREE.Vector3(p2[0], p2[1], p2[2]);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, len, 8), mat);
  mesh.position.copy(v1).add(v2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

// ==========================================
// ספריית המרתף: 7 ספרים מגוונים וארוכים לקריאה + ממשק קריאה
// ==========================================

const BASEMENT_BOOKS = [
  {
    title: 'המדריך לנימוסי דרקונים',
    author: 'מאת פרופ׳ אלדרין חרוך-זקן',
    color: 0x166534,
    accent: '#166534',
    row: 1,
    side: 'N',
    slot: 2,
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
    color: 0x1e3a8a,
    accent: '#1e3a8a',
    row: 1,
    side: 'S',
    slot: 4,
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
    color: 0x581c87,
    accent: '#6b21a8',
    row: 2,
    side: 'N',
    slot: 5,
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
    color: 0x115e59,
    accent: '#0f766e',
    row: 2,
    side: 'S',
    slot: 2,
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
    color: 0xa16207,
    accent: '#a16207',
    row: 3,
    side: 'N',
    slot: 3,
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
    color: 0x7c2d12,
    accent: '#9a3412',
    row: 4,
    side: 'N',
    slot: 1,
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
    color: 0x334155,
    accent: '#334155',
    row: 4,
    side: 'S',
    slot: 4,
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
  modal.id = 'basement-book-modal';
  modal.className = 'hidden';
  modal.style.cssText = 'position:fixed;inset:0;z-index:65;background:rgba(10,14,24,0.78);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px;touch-action:auto;';

  const card = document.createElement('div');
  card.style.cssText = 'width:min(440px,94vw);max-height:84dvh;background:#fdf8ef;color:#292524;border-radius:16px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.65),inset 8px 0 18px rgba(120,90,50,0.14);border:2px solid #d6c7b2;display:flex;flex-direction:column;touch-action:auto;';

  const header = document.createElement('div');
  header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:14px 16px;color:#fff;touch-action:auto;';
  const titleWrap = document.createElement('div');
  const titleEl = document.createElement('div'); titleEl.style.cssText = 'font-size:17px;font-weight:800;line-height:1.25;';
  const authorEl = document.createElement('div'); authorEl.style.cssText = 'font-size:12px;opacity:0.88;margin-top:2px;';
  titleWrap.appendChild(titleEl); titleWrap.appendChild(authorEl);

  const closeBtn = document.createElement('button');
  closeBtn.textContent = '✖';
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
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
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
      if (!master || !syAudioCtx) return;
      const p = state.player.pos;
      const target = (playing && state.powerOn && p.y < -1.6) ? (p.x > 6.6 ? 0.32 : 0.09) : 0;
      master.gain.setTargetAtTime(target, syAudioCtx.currentTime, 0.12);
    }
  };
}

// ==========================================
// טקסטורות פרוצדורליות למרתף
// ==========================================

function createArcadeMarqueeTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 80;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 80);
  g.addColorStop(0, '#312e81'); g.addColorStop(0.5, '#7e22ce'); g.addColorStop(1, '#be185d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 80);
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 4; ctx.strokeRect(4, 4, 248, 72);
  ctx.fillStyle = '#fef08a'; ctx.shadowColor = '#f97316'; ctx.shadowBlur = 10;
  ctx.font = 'bold 23px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★ GALAXY BLASTER ★', 128, 41);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCoinDoorTex() {
  const cv = document.createElement('canvas');
  cv.width = 160; cv.height = 160;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#18181b'; ctx.fillRect(0, 0, 160, 160);
  ctx.strokeStyle = '#52525b'; ctx.lineWidth = 5; ctx.strokeRect(6, 6, 148, 148);
  [36, 92].forEach(x => {
    ctx.fillStyle = '#dc2626'; ctx.fillRect(x, 26, 32, 42);
    ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 2; ctx.strokeRect(x, 26, 32, 42);
    ctx.fillStyle = '#fef08a'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
    ctx.fillText('TOKEN', x + 16, 46);
    ctx.fillStyle = '#09090b'; ctx.fillRect(x + 13, 52, 6, 12);
    ctx.fillStyle = '#09090b'; ctx.fillRect(x + 4, 96, 24, 28);
    ctx.strokeStyle = '#3f3f46'; ctx.strokeRect(x + 4, 96, 24, 28);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMiniFridgeTempTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 48;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#090d16'; ctx.fillRect(0, 0, 128, 48);
  ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 26px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('4°C ❄', 64, 25);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCardboardBoxTex(label) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 192;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#b98b5a'; ctx.fillRect(0, 0, 256, 192);
  for (let i = 0; i < 450; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(90,55,20,0.08)' : 'rgba(255,235,200,0.08)';
    ctx.fillRect(Math.random() * 256, Math.random() * 192, 6, 2);
  }
  ctx.strokeStyle = '#8c6239'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, 250, 186);
  ctx.fillStyle = '#d7ba8c'; ctx.fillRect(0, 18, 256, 22);
  ctx.fillStyle = '#f8f5ef'; ctx.fillRect(36, 68, 184, 72);
  ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3; ctx.strokeRect(36, 68, 184, 72);
  ctx.fillStyle = '#1e293b'; ctx.font = 'bold 24px sans-serif';
  ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 104);
  ctx.fillStyle = '#451a03'; ctx.font = 'bold 18px sans-serif';
  ctx.direction = 'ltr'; ctx.fillText('▲▲', 226, 168);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWasherPanelTex(isDryer = false) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#eef2f6'; ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#cbd5e1'; ctx.fillRect(0, 58, 256, 6);
  ctx.fillStyle = '#e2e8f0'; ctx.fillRect(10, 8, 66, 44);
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.strokeRect(10, 8, 66, 44);
  ctx.fillStyle = '#94a3b8'; ctx.fillRect(26, 26, 34, 6);
  ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.arc(128, 30, 18, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(126, 15, 4, 12);
  ctx.fillStyle = '#090d16'; ctx.fillRect(164, 12, 78, 36);
  ctx.fillStyle = isDryer ? '#fb923c' : '#38bdf8';
  ctx.font = 'bold 20px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(isDryer ? 'DRY 45' : '40° 0:55', 203, 30);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWickerTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#c59b6d'; ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 12) {
    ctx.fillStyle = y % 24 === 0 ? '#b38654' : '#d6b084';
    ctx.fillRect(0, y, 128, 9);
    ctx.fillStyle = '#7c5832'; ctx.fillRect(0, y + 9, 128, 3);
  }
  for (let x = 0; x < 128; x += 16) {
    ctx.fillStyle = 'rgba(92,58,33,0.32)'; ctx.fillRect(x, 0, 3, 128);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPegboardTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#242b35'; ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#0b0f16';
  for (let y = 10; y < 124; y += 14) {
    for (let x = 10; x < 252; x += 14) {
      ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.strokeStyle = '#475569'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, 252, 124);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPosterTex(variant) {
  const cv = document.createElement('canvas');
  cv.width = 180; cv.height = 240;
  const ctx = cv.getContext('2d');
  if (variant === 0) {
    const g = ctx.createLinearGradient(0, 0, 0, 240);
    g.addColorStop(0, '#0f172a'); g.addColorStop(0.6, '#1e3a8a'); g.addColorStop(1, '#312e81');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 180, 240);
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(90, 96, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.moveTo(0, 200); ctx.lineTo(64, 128); ctx.lineTo(116, 170); ctx.lineTo(180, 118); ctx.lineTo(180, 240); ctx.lineTo(0, 240); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('BASEMENT CLUB', 90, 224);
  } else {
    ctx.fillStyle = '#14532d'; ctx.fillRect(0, 0, 180, 240);
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 5; ctx.strokeRect(10, 10, 160, 220);
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(90, 98, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(90, 98, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('8', 90, 100);
    ctx.fillStyle = '#fef08a'; ctx.font = 'bold 18px sans-serif';
    ctx.fillText('POOL & DARTS', 90, 188);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const DART_NUMS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

function createDartboardTex() {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 512;
  const ctx = cv.getContext('2d');
  const cx = 256, cy = 256, R = 256;

  ctx.fillStyle = '#0b0f17'; ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#475569'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, R - 3, 0, Math.PI * 2); ctx.stroke();

  const rDoubleOut = R * 0.80, rDoubleIn = R * 0.72;
  const rTripleOut = R * 0.49, rTripleIn = R * 0.41;
  const rOuterBull = R * 0.13, rBull = R * 0.065;

  for (let i = 0; i < 20; i++) {
    const centerAng = -Math.PI / 2 + i * (Math.PI / 10);
    const a1 = centerAng - Math.PI / 20, a2 = centerAng + Math.PI / 20;

    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, rDoubleOut, a1, a2); ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#111827' : '#f5efe2'; ctx.fill();

    ctx.beginPath(); ctx.arc(cx, cy, rDoubleOut, a1, a2); ctx.arc(cx, cy, rDoubleIn, a2, a1, true); ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#16a34a'; ctx.fill();

    ctx.beginPath(); ctx.arc(cx, cy, rTripleOut, a1, a2); ctx.arc(cx, cy, rTripleIn, a2, a1, true); ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#16a34a'; ctx.fill();

    ctx.strokeStyle = 'rgba(203,213,225,0.65)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a1) * rOuterBull, cy + Math.sin(a1) * rOuterBull);
    ctx.lineTo(cx + Math.cos(a1) * rDoubleOut, cy + Math.sin(a1) * rDoubleOut); ctx.stroke();

    const nr = R * 0.90;
    ctx.fillStyle = i === 0 ? '#facc15' : '#f8fafc';
    ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(DART_NUMS[i]), cx + Math.cos(centerAng) * nr, cy + Math.sin(centerAng) * nr);
  }

  ctx.strokeStyle = 'rgba(226,232,240,0.7)'; ctx.lineWidth = 1.8;
  [rDoubleOut, rDoubleIn, rTripleOut, rTripleIn].forEach(rad => {
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
  });

  ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.arc(cx, cy, rOuterBull, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(cx, cy, rBull, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ==========================================
// 1. אופניים מפורטים עם שלדת יהלום, שפיצים, בלמי דיסק, פדלים ומתקן רצפה
// ==========================================

function buildDetailedBike(x, y, z, matteBlack, chrome, goldMat) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  state.scene.add(grp);

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0e7490, metalness: 0.55, roughness: 0.28 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.9 });

  const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.025, 0.44), matteBlack);
  standBase.position.set(0, 0.012, -0.58); grp.add(standBase);
  for (const sx of [-0.075, 0.075]) {
    const upright = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), matteBlack);
    upright.position.set(sx, 0.22, -0.58); grp.add(upright);
  }

  for (const wz of [-0.58, 0.58]) {
    const wheel = new THREE.Group();
    wheel.position.set(0, 0.36, wz);
    grp.add(wheel);

    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.036, 10, 24), tireMat);
    tire.rotation.y = Math.PI / 2; tire.castShadow = true; wheel.add(tire);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.013, 6, 24), rimMat);
    rim.rotation.y = Math.PI / 2; wheel.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.085, 10), chrome);
    hub.rotation.z = Math.PI / 2; wheel.add(hub);
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.005, 14), chrome);
    rotor.rotation.z = Math.PI / 2; rotor.position.x = -0.035; wheel.add(rotor);

    for (let s = 0; s < 6; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.56, 0.003), chrome);
      spoke.rotation.x = (s * Math.PI) / 6;
      wheel.add(spoke);
    }
  }

  const bb = [0, 0.33, -0.08];
  const seatCl = [0, 0.77, -0.22];
  const headBot = [0, 0.67, 0.42];
  const headTop = [0, 0.85, 0.36];

  addStrut(grp, bb, seatCl, 0.020, 0.020, frameMat);
  addStrut(grp, bb, headBot, 0.024, 0.022, frameMat);
  addStrut(grp, seatCl, [0, 0.81, 0.37], 0.019, 0.019, frameMat);
  addStrut(grp, headBot, headTop, 0.023, 0.023, frameMat);

  for (const sx of [-1, 1]) {
    addStrut(grp, [sx * 0.028, 0.33, -0.08], [sx * 0.044, 0.36, -0.58], 0.012, 0.010, frameMat);
    addStrut(grp, [sx * 0.022, 0.76, -0.22], [sx * 0.044, 0.36, -0.58], 0.011, 0.009, frameMat);
    addStrut(grp, [sx * 0.038, 0.67, 0.42], [sx * 0.046, 0.36, 0.58], 0.015, 0.013, matteBlack);
  }
  const forkCrown = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.025, 0.04), matteBlack);
  forkCrown.position.set(0, 0.67, 0.42); grp.add(forkCrown);

  addStrut(grp, seatCl, [0, 0.93, -0.27], 0.014, 0.014, matteBlack);
  makeRoundedBox(0.13, 0.045, 0.14, 0.02, gripMat, 0, 0.95, -0.32, { parent: grp });
  makeRoundedBox(0.065, 0.038, 0.16, 0.018, gripMat, 0, 0.95, -0.21, { parent: grp });

  addStrut(grp, headTop, [0, 0.95, 0.38], 0.015, 0.015, matteBlack);
  makeTube([
    [-0.29, 0.95, 0.33], [-0.14, 0.96, 0.38], [0, 0.96, 0.39], [0.14, 0.96, 0.38], [0.29, 0.95, 0.33]
  ], 0.013, matteBlack, { parent: grp, tubularSegments: 12, radialSegments: 7 });
  for (const sx of [-0.26, 0.26]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.11, 8), gripMat);
    grip.rotation.z = Math.PI / 2; grip.rotation.y = sx < 0 ? 0.3 : -0.3;
    grip.position.set(sx, 0.952, 0.34); grp.add(grip);
  }
  const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.045, 10), new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
  headlight.rotation.x = Math.PI / 2; headlight.position.set(0, 0.95, 0.42); grp.add(headlight);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), goldMat);
  bell.position.set(0.14, 0.985, 0.38); grp.add(bell);

  const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.008, 16), matteBlack);
  chainring.rotation.z = Math.PI / 2; chainring.position.set(0.045, 0.33, -0.08); grp.add(chainring);
  addStrut(grp, [0.055, 0.33, -0.08], [0.055, 0.45, 0.02], 0.009, 0.008, chrome);
  addStrut(grp, [-0.055, 0.33, -0.08], [-0.055, 0.21, -0.18], 0.009, 0.008, chrome);
  makeRoundedBox(0.085, 0.018, 0.068, 0.006, gripMat, 0.10, 0.45, 0.02, { parent: grp });
  makeRoundedBox(0.085, 0.018, 0.068, 0.006, gripMat, -0.10, 0.21, -0.18, { parent: grp });
  addStrut(grp, [0.045, 0.41, -0.08], [0.045, 0.39, -0.58], 0.004, 0.004, matteBlack);
  addStrut(grp, [0.045, 0.25, -0.08], [0.045, 0.33, -0.58], 0.004, 0.004, matteBlack);

  const btl = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.16, 12), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 }));
  btl.position.set(0, 0.56, 0.14); btl.rotation.x = 0.78; grp.add(btl);

  addCollider(x, y + 0.52, z, 0.58, 1.05, 1.85);
  registerInteractable(grp, '🚲 צלצל בפעמון האופניים', () => {
    playSimpleTone(1980, 1980, 0.28, 0.08, 'sine', 0);
    playSimpleTone(2320, 2320, 0.32, 0.07, 'sine', 0.14);
    showToast('🚲 דינג-דינג! האופניים משומנים ומוכנים לשטח');
  }, 4.2);
}

// ==========================================
// 2. מיני-מקרר משקאות חלול אמיתי עם דלת זכוכית נפתחת ופחיות לשתייה
// ==========================================

function buildMiniFridge(x, y, z, rotY, matteBlack, chrome, glass) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = rotY;
  state.scene.add(grp);

  const extMat = new THREE.MeshStandardMaterial({ color: 0x181c24, metalness: 0.45, roughness: 0.38 });
  const intMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 });
  const w = 0.58, h = 0.88, d = 0.54, t = 0.038, by = 0.06;

  const addPart = (pw, ph, pd, px, py, pz, mat = extMat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), mat);
    m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; grp.add(m);
    return m;
  };

  addPart(w - 0.04, 0.06, d - 0.04, 0, 0.03, -0.01, matteBlack);
  addPart(w, h - by, t, 0, by + (h - by) / 2, -d / 2 + t / 2);
  addPart(w, t, d, 0, by + t / 2, 0);
  addPart(w, t, d, 0, h - t / 2, 0);
  addPart(t, h - by, d, -w / 2 + t / 2, by + (h - by) / 2, 0);
  addPart(t, h - by, d, w / 2 - t / 2, by + (h - by) / 2, 0);

  const innerBack = new THREE.Mesh(new THREE.PlaneGeometry(w - t * 2, h - by - t * 2), intMat);
  innerBack.position.set(0, by + (h - by) / 2, -d / 2 + t + 0.004); grp.add(innerBack);

  const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.016, 0.04), new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
  ledStrip.position.set(0, h - t - 0.01, 0.10); grp.add(ledStrip);
  const tempDisp = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.045), new THREE.MeshBasicMaterial({ map: createMiniFridgeTempTex() }));
  tempDisp.position.set(0, h - 0.02, d / 2 + 0.004); grp.add(tempDisp);

  [0.34, 0.58].forEach(sy => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(w - t * 2 - 0.01, 0.014, d - 0.10), glass);
    shelf.position.set(0, sy, -0.01); shelf.userData.blocksRaycast = true; grp.add(shelf);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w - t * 2 - 0.01, 0.018, 0.018), chrome);
    trim.position.set(0, sy, d / 2 - 0.06); grp.add(trim);
  });

  const canColors = [0xdc2626, 0x16a34a, 0x0284c7, 0xf59e0b];
  for (let c = 0; c < 4; c++) {
    const cx = -0.165 + c * 0.11;
    const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.12, 12), new THREE.MeshStandardMaterial({ color: canColors[c], metalness: 0.4, roughness: 0.28 }));
    c1.position.set(cx, 0.16, -0.06); grp.add(c1);
    const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.032, 0.007, 12), chrome);
    t1.position.set(cx, 0.222, -0.06); grp.add(t1);
    const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.12, 12), new THREE.MeshStandardMaterial({ color: canColors[(c + 2) % 4], metalness: 0.4, roughness: 0.28 }));
    c2.position.set(cx, 0.41, -0.08); grp.add(c2);
    const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.032, 0.007, 12), chrome);
    t2.position.set(cx, 0.472, -0.08); grp.add(t2);
  }
  const btlMat = new THREE.MeshStandardMaterial({ color: 0x15803d, transparent: true, opacity: 0.85, roughness: 0.12 });
  [-0.12, 0.12].forEach(bx => {
    makeLathe([[0, 0], [0.03, 0], [0.03, 0.11], [0.013, 0.16], [0.013, 0.20]], btlMat, bx, 0.59, -0.06, { parent: grp, segments: 12 });
  });

  const makeColdDrinkCan = (colHex) => {
    const cg = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.125, 14), new THREE.MeshStandardMaterial({ color: colHex, metalness: 0.42, roughness: 0.26 }));
    b.position.y = 0.062; cg.add(b);
    const tp = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.033, 0.008, 14), chrome);
    tp.position.y = 0.126; cg.add(tp);
    return cg;
  };
  const drink1 = makeColdDrinkCan(0x22c55e);
  drink1.position.set(x - 0.08, y + 0.35, z - 0.11); state.scene.add(drink1);
  registerPickable(drink1, 'פחית ג׳ינג׳ר-אייל', {
    radius: 0.06, useLabel: '🥤 שתה ג׳ינג׳ר-אייל קר',
    onUse: () => { consumeHeldItem(); playSimpleTone(640, 920, 0.14, 0.07); showToast('🥤 פסססט! ג׳ינג׳ר-אייל קפוא ומרענן'); }
  });

  const drink2 = makeColdDrinkCan(0x0ea5e9);
  drink2.position.set(x - 0.08, y + 0.35, z + 0.11); state.scene.add(drink2);
  registerPickable(drink2, 'משקה אנרגיה קפוא', {
    radius: 0.06, useLabel: '⚡ שתה משקה אנרגיה',
    onUse: () => { consumeHeldItem(); state.player.speedBoost = 15; playSimpleTone(520, 1040, 0.18, 0.08); showToast('⚡ משקה אנרגיה קר! בוסט מהירות קצר'); }
  });

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-w / 2 + 0.015, by + (h - by) / 2, d / 2 + 0.012);
  grp.add(doorPivot);

  const dw = w - 0.03, dh = h - by - 0.02, ft = 0.042;
  const addFrameBar = (bw, bh, bx, byOff) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.032), matteBlack);
    m.position.set(dw / 2 + bx, byOff, 0); m.castShadow = true; doorPivot.add(m);
    return m;
  };
  const fTop = addFrameBar(dw, ft, 0, dh / 2 - ft / 2);
  const fBot = addFrameBar(dw, ft, 0, -dh / 2 + ft / 2);
  const fLeft = addFrameBar(ft, dh, -dw / 2 + ft / 2, 0);
  const fRight = addFrameBar(ft, dh, dw / 2 - ft / 2, 0);

  const doorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(dw - ft * 2, dh - ft * 2),
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.22, roughness: 0.08, metalness: 0.15, side: THREE.DoubleSide })
  );
  doorGlass.position.set(dw / 2, 0, 0); doorGlass.userData.blocksRaycast = true; doorPivot.add(doorGlass);

  makeTube([
    [dw - 0.02, 0.22, 0.016], [dw - 0.02, 0.20, 0.056], [dw - 0.02, -0.20, 0.056], [dw - 0.02, -0.22, 0.016]
  ], 0.009, chrome, { parent: doorPivot, tubularSegments: 10, radialSegments: 6 });

  let open = false, ang = 0;
  const toggleDoor = () => { open = !open; playSimpleTone(open ? 320 : 240, open ? 440 : 180, 0.09, 0.05); };
  [fTop, fBot, fLeft, fRight, doorGlass].forEach(part => {
    registerInteractable(part, () => (open ? '🧊 סגור מיני-מקרר' : '🧊 פתח מיני-מקרר'), toggleDoor, 4.2);
  });
  addUpdater((dt) => {
    ang += ((open ? -Math.PI * 0.56 : 0) - ang) * Math.min(1, dt * 7.5);
    doorPivot.rotation.y = ang;
  });

  addCollider(x, y + h / 2, z, d, h, w);
}

// ==========================================
// 3. מכונת ארקייד רטרו (דורשת אסימון — הכנה לעדכון הבא!)
// ==========================================

function buildArcadeCabinet(x, y, z, rotY, matteBlack, chrome) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = rotY;
  state.scene.add(grp);

  const cabW = 0.68;
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x17153b, roughness: 0.42 });
  const trimNeon = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const profile = new THREE.Shape();
  profile.moveTo(-0.34, 0.0);
  profile.lineTo(0.24, 0.0);
  profile.lineTo(0.24, 0.80);
  profile.lineTo(0.38, 0.88);
  profile.lineTo(0.38, 0.96);
  profile.lineTo(0.20, 1.00);
  profile.lineTo(0.08, 1.48);
  profile.lineTo(0.32, 1.54);
  profile.lineTo(0.34, 1.74);
  profile.lineTo(0.18, 1.78);
  profile.lineTo(-0.34, 1.72);
  profile.closePath();

  const sideGeo = new THREE.ExtrudeGeometry(profile, { depth: 0.038, bevelEnabled: false });
  sideGeo.rotateY(-Math.PI / 2);

  for (const sx of [-cabW / 2 + 0.038, cabW / 2]) {
    const side = new THREE.Mesh(sideGeo, sideMat);
    side.position.x = sx; side.castShadow = true; side.receiveShadow = true; grp.add(side);
  }

  const trimPts = [[0.24, 0.02], [0.24, 0.80], [0.38, 0.88], [0.38, 0.96], [0.20, 1.00], [0.08, 1.48], [0.32, 1.54], [0.34, 1.74]];
  for (const sx of [-cabW / 2 + 0.018, cabW / 2 - 0.018]) {
    const pts3 = trimPts.map(([pz, py]) => [sx, py, pz + 0.004]);
    makeTube(pts3, 0.008, trimNeon, { parent: grp, tubularSegments: 24, radialSegments: 5, shadow: false });
  }

  const innerW = cabW - 0.076;
  const addPanel = (pw, ph, pd, px, py, pz, mat = matteBlack, rotX = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), mat);
    m.position.set(px, py, pz); m.rotation.x = rotX; m.castShadow = true; m.receiveShadow = true; grp.add(m);
    return m;
  };

  addPanel(innerW, 1.72, 0.04, 0, 0.86, -0.32, sideMat);
  addPanel(innerW, 0.04, 0.56, 0, 1.74, -0.06, sideMat, 0.11);
  const kickPanel = addPanel(innerW, 0.82, 0.04, 0, 0.41, 0.22, matteBlack);

  const coinDoor = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.34), new THREE.MeshBasicMaterial({ map: createCoinDoorTex() }));
  coinDoor.position.set(0, 0.46, 0.244); grp.add(coinDoor);

  const deck = addPanel(innerW, 0.06, 0.26, 0, 0.94, 0.26, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }), 0.18);
  addPanel(innerW, 0.10, 0.03, 0, 0.90, 0.37, new THREE.MeshStandardMaterial({ color: 0xbe185d, roughness: 0.45 }));

  [[-0.17, 0xef4444], [0.06, 0x38bdf8]].forEach(([jx, col]) => {
    const washer = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 12), matteBlack);
    washer.position.set(jx, 0.975, 0.27); washer.rotation.x = 0.18; grp.add(washer);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.065, 8), chrome);
    shaft.position.set(jx, 1.005, 0.275); shaft.rotation.x = 0.18; grp.add(shaft);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), new THREE.MeshStandardMaterial({ color: col, roughness: 0.2 }));
    ball.position.set(jx, 1.04, 0.282); grp.add(ball);
  });
  [0xfacc15, 0x22c55e, 0xef4444, 0x38bdf8, 0xf472b6, 0xf97316].forEach((col, i) => {
    const bx = i < 3 ? (-0.09 + i * 0.042) : (0.14 + (i - 3) * 0.042);
    const bz = i % 2 === 0 ? 0.26 : 0.30;
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.016, 10), new THREE.MeshStandardMaterial({ color: col, roughness: 0.25 }));
    btn.position.set(bx, 0.976, bz); btn.rotation.x = 0.18; grp.add(btn);
  });

  addPanel(innerW, 0.54, 0.04, 0, 1.24, 0.12, matteBlack, -0.24);
  const arcCv = document.createElement('canvas'); arcCv.width = 256; arcCv.height = 192;
  const arcCtx = arcCv.getContext('2d');
  const arcTex = new THREE.CanvasTexture(arcCv); arcTex.colorSpace = THREE.SRGBColorSpace;
  const arcScr = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.38), new THREE.MeshBasicMaterial({ map: arcTex }));
  arcScr.position.set(0, 1.24, 0.148); arcScr.rotation.x = -0.24; grp.add(arcScr);

  addPanel(innerW, 0.06, 0.24, 0, 1.51, 0.20, matteBlack, 0.22);
  const marquee = new THREE.Mesh(new THREE.PlaneGeometry(innerW, 0.19), new THREE.MeshBasicMaterial({ map: createArcadeMarqueeTex() }));
  marquee.position.set(0, 1.64, 0.332); marquee.rotation.x = -0.10; grp.add(marquee);

  addCollider(x, y + 0.88, z, 0.72, 1.76, 0.72);

  let arcAccum = 0;
  const onArcadeInteract = () => {
    if (!state.powerOn) { showToast('🔌 אין חשמל למכונת הארקייד'); return; }
    playSimpleTone(220, 160, 0.09, 0.06, 'square');
    showToast('🪙 המכונה דורשת אסימון כדי להתחיל לשחק');
  };
  [deck, kickPanel, arcScr].forEach(p => registerInteractable(p, '🕹️ מכונת ארקייד', onArcadeInteract, 4.2));

  addUpdater((dt, t) => {
    arcAccum += dt;
    if (arcAccum < 0.09) return;
    arcAccum = 0;
    arcCtx.fillStyle = '#030712'; arcCtx.fillRect(0, 0, 256, 192);
    if (!state.powerOn) { arcTex.needsUpdate = true; return; }

    arcCtx.fillStyle = '#64748b';
    for (let i = 0; i < 18; i++) arcCtx.fillRect((i * 37) % 256, (t * 40 + i * 23) % 192, 2, 2);

    const ox = Math.sin(t * 2.2) * 26;
    const rowCols = ['#ec4899', '#38bdf8', '#22c55e'];
    for (let r = 0; r < 3; r++) {
      arcCtx.fillStyle = rowCols[r];
      for (let c = 0; c < 6; c++) {
        const ax = 46 + c * 30 + ox, ay = 36 + r * 24;
        arcCtx.fillRect(ax - 7, ay - 5, 14, 10);
        arcCtx.fillRect(ax - 10, ay, 4, 5); arcCtx.fillRect(ax + 6, ay, 4, 5);
      }
    }
    const sx = 128 + Math.cos(t * 2.6) * 68;
    arcCtx.fillStyle = '#facc15';
    arcCtx.beginPath(); arcCtx.moveTo(sx, 150); arcCtx.lineTo(sx - 12, 166); arcCtx.lineTo(sx + 12, 166); arcCtx.closePath(); arcCtx.fill();
    arcCtx.fillStyle = '#4ade80';
    arcCtx.fillRect(sx - 2, 150 - ((t * 160) % 110), 4, 12);

    arcCtx.fillStyle = '#facc15'; arcCtx.font = 'bold 14px monospace'; arcCtx.textAlign = 'left';
    arcCtx.fillText('HI-SCORE 99900', 12, 18);
    if (Math.floor(t * 2.5) % 2 === 0) {
      arcCtx.fillStyle = '#38bdf8'; arcCtx.font = 'bold 16px monospace'; arcCtx.textAlign = 'center';
      arcCtx.fillText('INSERT TOKEN', 128, 126);
    }
    arcCtx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let py = 0; py < 192; py += 4) arcCtx.fillRect(0, py, 256, 1);
    arcTex.needsUpdate = true;
  });
}

// ==========================================
// 4. מיני-גיים ביליארד מלא (כיוון מדויק + קו Ghost Ball + מד עוצמה + אנימציית מקל!)
// ==========================================

function buildPoolTable(cx, cz, darkWood, oak, matteBlack, chrome) {
  const yBase = -3.5;
  const tableW = 2.36, tableD = 1.32, topY = yBase + 0.84;
  const playW = 2.02, playD = 1.00;
  const halfW = playW / 2, halfD = playD / 2;

  const poolRug = makeBox(3.5, 0.015, 2.5, new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.96 }), cx, yBase + 0.008, cz, false, true);
  poolRug.castShadow = false;

  addCollider(cx, yBase + 0.44, cz, tableW, 0.88, tableD);
  for (const [lx, lz] of [[-0.98, -0.48], [0.98, -0.48], [-0.98, 0.48], [0.98, 0.48]]) {
    makeRoundedBox(0.14, 0.72, 0.14, 0.02, darkWood, cx + lx, yBase + 0.36, cz + lz);
  }
  makeBox(tableW - 0.14, 0.22, tableD - 0.14, darkWood, cx, yBase + 0.72, cz);

  const felt = makeBox(playW, 0.03, playD, new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.92 }), cx, topY - 0.015, cz, false, true);

  const railH = 0.075, railW = 0.17;
  makeRoundedBox(tableW, railH, railW, 0.02, darkWood, cx, topY + 0.02, cz - halfD - railW / 2);
  makeRoundedBox(tableW, railH, railW, 0.02, darkWood, cx, topY + 0.02, cz + halfD + railW / 2);
  makeRoundedBox(railW, railH, playD, 0.02, darkWood, cx - halfW - railW / 2, topY + 0.02, cz);
  makeRoundedBox(railW, railH, playD, 0.02, darkWood, cx + halfW + railW / 2, topY + 0.02, cz);

  const pockets = [
    [-halfW + 0.02, -halfD + 0.02], [0, -halfD + 0.01], [halfW - 0.02, -halfD + 0.02],
    [-halfW + 0.02, halfD - 0.02],  [0, halfD - 0.01],  [halfW - 0.02, halfD - 0.02]
  ];
  const pocketMat = new THREE.MeshBasicMaterial({ color: 0x05070a });
  pockets.forEach(([px, pz]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.036, 14), pocketMat);
    p.position.set(cx + px, topY - 0.008, cz + pz); state.scene.add(p);
  });

  // מנורת ביליארד תלויה מעל השולחן
  makeBox(1.56, 0.035, 0.035, matteBlack, cx, yBase + 2.48, cz, false, false);
  for (const sx of [-0.55, 0.55]) makeBox(0.02, 0.78, 0.02, chrome, cx + sx, yBase + 2.86, cz, false, false);
  const shadeGreen = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.35, side: THREE.DoubleSide });
  const bulbEmissive = new THREE.MeshBasicMaterial({ color: 0xfff4cc });
  [-0.56, 0, 0.56].forEach(ox => {
    makeLathe([[0.04, 0.16], [0.16, 0]], shadeGreen, cx + ox, yBase + 2.32, cz, { segments: 16, shadow: false });
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), bulbEmissive);
    b.position.set(cx + ox, yBase + 2.38, cz); state.scene.add(b);
  });

  // מקל מונח על דופן השולחן כשלא במצב משחק
  const restingCue = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.015, 1.28, 10), oak);
  restingCue.rotation.z = Math.PI / 2; restingCue.rotation.y = 0.05;
  restingCue.position.set(cx - 0.30, topY + 0.070, cz + halfD + 0.075);
  state.scene.add(restingCue);

  // מקל ביליארד מונפש למשחק (גיר כחול בקצה + עץ אלון + ידית עור שחורה)
  const ballR = 0.032, ballY = topY + ballR;
  const cuePivot = new THREE.Group();
  cuePivot.visible = false;
  state.scene.add(cuePivot);

  const cueTiltGrp = new THREE.Group();
  cueTiltGrp.rotation.z = -0.10; // הטיה טבעית קלה כלפי מעלה בצד האחורי של המקל
  cuePivot.add(cueTiltGrp);

  const cueSlideGrp = new THREE.Group();
  cueTiltGrp.add(cueSlideGrp);

  const cueLen = 1.22;
  const cueShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.015, cueLen, 12), oak);
  cueShaft.rotation.z = -Math.PI / 2;
  cueShaft.position.x = -ballR - 0.022 - cueLen / 2;
  cueShaft.castShadow = true;
  cueSlideGrp.add(cueShaft);

  const cueWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0155, 0.38, 12), matteBlack);
  cueWrap.rotation.z = -Math.PI / 2;
  cueWrap.position.x = -ballR - 0.022 - cueLen + 0.21;
  cueSlideGrp.add(cueWrap);

  const cueTip = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.016, 10), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.7 }));
  cueTip.rotation.z = -Math.PI / 2;
  cueTip.position.x = -ballR - 0.014;
  cueSlideGrp.add(cueTip);

  // קו כיוון (Aim Line), עיגול פגיעה (Ghost Ball) וקו יעד לכדור המטרה
  const aimLine = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 0.008),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72, depthWrite: false })
  );
  aimLine.rotation.x = -Math.PI / 2;
  aimLine.visible = false;
  aimLine.userData.ignoreRaycast = true;
  state.scene.add(aimLine);

  const ghostRing = new THREE.Mesh(
    new THREE.RingGeometry(ballR * 0.85, ballR * 1.12, 20),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
  );
  ghostRing.rotation.x = -Math.PI / 2;
  ghostRing.visible = false;
  ghostRing.userData.ignoreRaycast = true;
  state.scene.add(ghostRing);

  const targetLine = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 0.008),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.82, depthWrite: false })
  );
  targetLine.rotation.x = -Math.PI / 2;
  targetLine.visible = false;
  targetLine.userData.ignoreRaycast = true;
  state.scene.add(targetLine);

  // כדורי הביליארד (לבן + 6 כדורים צבעוניים במשולש)
  const balls = [
    { col: 0xf8fafc, isCue: true,  hx: -0.56, hz: 0 },
    { col: 0xfacc15, isCue: false, hx: 0.36,  hz: 0 },
    { col: 0x2563eb, isCue: false, hx: 0.425, hz: -0.038 },
    { col: 0xdc2626, isCue: false, hx: 0.425, hz: 0.038 },
    { col: 0x7c3aed, isCue: false, hx: 0.49,  hz: -0.076 },
    { col: 0x111827, isCue: false, hx: 0.49,  hz: 0 },
    { col: 0xf97316, isCue: false, hx: 0.49,  hz: 0.076 }
  ].map(def => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(ballR, 14, 12), new THREE.MeshStandardMaterial({ color: def.col, roughness: 0.16, metalness: 0.12 }));
    mesh.castShadow = true; state.scene.add(mesh);
    return { ...def, mesh, x: def.hx, z: def.hz, vx: 0, vz: 0, potted: false };
  });

  const rackBalls = () => {
    balls.forEach(b => {
      b.x = b.hx; b.z = b.hz; b.vx = 0; b.vz = 0; b.potted = false;
      b.mesh.visible = true; b.mesh.position.set(cx + b.x, ballY, cz + b.z);
    });
  };
  rackBalls();

  // --- ממשק מגע נקי למצב ביליארד ---
  const ui = document.createElement('div');
  ui.id = 'pool-ui'; ui.className = 'hidden';
  ui.style.cssText = 'position:fixed;inset:0;z-index:56;pointer-events:auto;touch-action:none;display:flex;flex-direction:column;justify-content:space-between;padding:max(12px, env(safe-area-inset-top)) 14px max(18px, env(safe-area-inset-bottom)) 14px;';

  const topRow = document.createElement('div');
  topRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;';
  const hudBadge = document.createElement('div');
  hudBadge.style.cssText = 'background:rgba(15,23,42,0.88);border:1.5px solid rgba(34,197,94,0.55);border-radius:14px;padding:8px 13px;font-size:13.5px;font-weight:700;color:#fff;backdrop-filter:blur(6px);';
  const topRight = document.createElement('div');
  topRight.style.cssText = 'display:flex;gap:6px;';
  const btnRack = document.createElement('button'); btnRack.className = 'pill-btn'; btnRack.textContent = '🔄 סדר מחדש';
  const btnExit = document.createElement('button'); btnExit.className = 'pill-btn danger'; btnExit.textContent = '✖ יציאה';
  topRight.appendChild(btnRack); topRight.appendChild(btnExit);
  topRow.appendChild(hudBadge); topRow.appendChild(topRight);

  const botArea = document.createElement('div');
  botArea.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:10px;';

  // מד עוצמה (מופיע בזמן משיכת המקל)
  const pwrWrap = document.createElement('div');
  pwrWrap.style.cssText = 'width:190px;height:14px;background:rgba(15,23,42,0.85);border:1.5px solid rgba(255,255,255,0.45);border-radius:999px;overflow:hidden;opacity:0;transition:opacity 0.15s;';
  const pwrFill = document.createElement('div');
  pwrFill.style.cssText = 'height:100%;width:0%;background:linear-gradient(90deg, #22c55e, #facc15, #ef4444);';
  pwrWrap.appendChild(pwrFill);

  const ctrlRow = document.createElement('div');
  ctrlRow.style.cssText = 'width:100%;display:flex;justify-content:space-between;align-items:center;direction:ltr;';

  const aimBtns = document.createElement('div');
  aimBtns.style.cssText = 'display:flex;gap:8px;';
  const makeAimBtn = (txt) => {
    const b = document.createElement('button');
    b.textContent = txt;
    b.style.cssText = 'width:58px;height:58px;border-radius:16px;background:rgba(15,23,42,0.86);color:#fff;border:2px solid rgba(255,255,255,0.35);font-size:22px;font-weight:800;backdrop-filter:blur(6px);touch-action:none;';
    return b;
  };
  const bAimL = makeAimBtn('⬅️');
  const bAimR = makeAimBtn('➡️');
  aimBtns.appendChild(bAimL); aimBtns.appendChild(bAimR);

  const bShoot = document.createElement('button');
  bShoot.textContent = '🎱 משוך והכה';
  bShoot.style.cssText = 'min-width:162px;padding:16px 20px;border-radius:999px;background:linear-gradient(135deg, #16a34a, #059669);color:#fff;border:2.5px solid rgba(255,255,255,0.65);font-size:16px;font-weight:800;box-shadow:0 8px 22px rgba(22,163,74,0.48);touch-action:none;';

  ctrlRow.appendChild(aimBtns);
  ctrlRow.appendChild(bShoot);
  botArea.appendChild(pwrWrap);
  botArea.appendChild(ctrlRow);
  ui.appendChild(topRow);
  ui.appendChild(botArea);
  document.body.appendChild(ui);

  // מצב המיני-גיים
  let active = false;
  let phase = 'aim'; // 'aim' | 'strike' | 'rolling'
  let aimAngle = 0;
  let holdL = false, holdR = false;
  let charging = false, power = 0.25, powerDir = 1;
  let strikeT = 0, strikeStartPull = 0, strikePower = 0;
  let shots = 0;
  let savedHiddenItem = null;
  let dragId = null, lastDragX = 0;

  const updateHud = () => {
    const rem = balls.filter(b => !b.isCue && !b.potted).length;
    hudBadge.textContent = rem === 0
      ? `🏆 ניקית את השולחן ב-${shots} מכות!`
      : `🎱 נותרו ${rem} כדורים  •  מכות: ${shots}`;
  };

  const respawnCueBall = () => {
    const cue = balls[0];
    cue.potted = false; cue.vx = 0; cue.vz = 0;
    let sx = -0.56, sz = 0;
    // מוודאים שלא מניחים על כדור אחר
    for (let tries = 0; tries < 6; tries++) {
      const clash = balls.some(b => !b.isCue && !b.potted && Math.hypot(b.x - sx, b.z - sz) < ballR * 2.4);
      if (!clash) break;
      sz = (tries % 2 ? 1 : -1) * (0.09 * Math.ceil((tries + 1) / 2));
    }
    cue.x = sx; cue.z = sz;
    cue.mesh.visible = true;
    cue.mesh.position.set(cx + cue.x, ballY, cz + cue.z);
  };

  const pointAtNearestBall = () => {
    const cue = balls[0];
    const rem = balls.filter(b => !b.isCue && !b.potted);
    if (rem.length === 0) return;
    let nearest = rem[0], bestD = 99;
    rem.forEach(b => {
      const d = Math.hypot(b.x - cue.x, b.z - cue.z);
      if (d < bestD) { bestD = d; nearest = b; }
    });
    aimAngle = Math.atan2(nearest.z - cue.z, nearest.x - cue.x);
  };

  const openPool = () => {
    active = true; state.inComputer = true;
    if (state.heldItem) { savedHiddenItem = state.heldItem; savedHiddenItem.mesh.visible = false; }
    restingCue.visible = false;
    document.getElementById('joy-zone')?.classList.add('hidden');
    document.getElementById('right-controls')?.classList.add('hidden');
    document.getElementById('top-bar')?.classList.add('hidden');
    ui.classList.remove('hidden');
    if (balls[0].potted) respawnCueBall();
    if (balls.filter(b => !b.isCue && !b.potted).length === 0) { rackBalls(); shots = 0; }
    pointAtNearestBall();
    phase = 'aim'; charging = false;
    updateHud();
    showToast('🎱 גרור על המסך לכיוון • לחץ והחזק להכאת המקל');
  };

  const closePool = () => {
    if (!active) return;
    active = false; state.inComputer = false;
    charging = false; holdL = false; holdR = false; dragId = null;
    cuePivot.visible = false; aimLine.visible = false; ghostRing.visible = false; targetLine.visible = false;
    restingCue.visible = true;
    pwrWrap.style.opacity = '0';
    ui.classList.add('hidden');
    document.getElementById('joy-zone')?.classList.remove('hidden');
    document.getElementById('right-controls')?.classList.remove('hidden');
    document.getElementById('top-bar')?.classList.remove('hidden');
    if (savedHiddenItem) { savedHiddenItem.mesh.visible = true; savedHiddenItem = null; }
    state.camera.rotation.order = 'YXZ';
  };

  const startCharge = () => {
    if (!active || phase !== 'aim') return;
    charging = true; power = 0.18; powerDir = 1;
    pwrWrap.style.opacity = '1';
    bShoot.textContent = '🚀 שחרר להכות!';
    bShoot.style.background = 'linear-gradient(135deg, #ea580c, #dc2626)';
  };

  const releaseShot = () => {
    if (!charging) return;
    charging = false;
    pwrWrap.style.opacity = '0';
    bShoot.textContent = '🎱 משוך והכה';
    bShoot.style.background = 'linear-gradient(135deg, #16a34a, #059669)';
    if (!active || phase !== 'aim') return;
    // מעבר לאנימציית חבטת המקל בכדור הלבן!
    phase = 'strike';
    strikeT = 0;
    strikeStartPull = power * 0.44;
    strikePower = power;
    aimLine.visible = false; ghostRing.visible = false; targetLine.visible = false;
  };

  // גרירת אצבע ישירות על המסך לכיוון אינטואיטיבי במובייל
  ui.addEventListener('pointerdown', (e) => {
    if (e.target !== ui) return;
    dragId = e.pointerId; lastDragX = e.clientX;
  });
  ui.addEventListener('pointermove', (e) => {
    if (!active || e.pointerId !== dragId || phase !== 'aim') return;
    const dx = e.clientX - lastDragX; lastDragX = e.clientX;
    aimAngle += dx * 0.0055;
  });
  const endDrag = (e) => { if (e.pointerId === dragId) dragId = null; };
  ui.addEventListener('pointerup', endDrag);
  ui.addEventListener('pointercancel', endDrag);

  const bindBtn = (el, onDown, onUp) => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); onDown(); });
    el.addEventListener('pointerup', (e) => { e.preventDefault(); e.stopPropagation(); onUp(); });
    el.addEventListener('pointerleave', () => onUp());
    el.addEventListener('pointercancel', () => onUp());
  };
  bindBtn(bAimL, () => { holdL = true; }, () => { holdL = false; });
  bindBtn(bAimR, () => { holdR = true; }, () => { holdR = false; });
  bindBtn(bShoot, startCharge, releaseShot);

  btnRack.addEventListener('click', (e) => {
    e.stopPropagation();
    rackBalls(); shots = 0; phase = 'aim'; charging = false;
    pointAtNearestBall(); updateHud();
    playSimpleTone(440, 660, 0.14, 0.07);
    showToast('🎱 המשולש סודר מחדש');
  });
  btnExit.addEventListener('click', (e) => { e.stopPropagation(); closePool(); });

  window.addEventListener('keydown', (e) => {
    if (!active) return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') holdL = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') holdR = true;
    if (e.code === 'Space' && !e.repeat) { e.preventDefault(); startCharge(); }
    if (e.code === 'Escape') closePool();
  });
  window.addEventListener('keyup', (e) => {
    if (!active) return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') holdL = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') holdR = false;
    if (e.code === 'Space') { e.preventDefault(); releaseShot(); }
  });

  registerInteractable(felt, '🎱 שחק ביליארד', openPool, 4.5);

  const updateAimGuides = () => {
    const cue = balls[0];
    const dx = Math.cos(aimAngle), dz = Math.sin(aimAngle);
    const limX = halfW - ballR - 0.01, limZ = halfD - ballR - 0.01;
    const tx = dx > 0.0001 ? (limX - cue.x) / dx : (dx < -0.0001 ? (-limX - cue.x) / dx : 99);
    const tz = dz > 0.0001 ? (limZ - cue.z) / dz : (dz < -0.0001 ? (-limZ - cue.z) / dz : 99);
    let minT = Math.max(0.02, Math.min(tx, tz));
    let hitBall = null;

    const r2 = (ballR * 2) * (ballR * 2);
    for (const b of balls) {
      if (b.isCue || b.potted) continue;
      const ocx = b.x - cue.x, ocz = b.z - cue.z;
      const proj = ocx * dx + ocz * dz;
      if (proj <= 0) continue;
      const perpSq = (ocx * ocx + ocz * ocz) - proj * proj;
      if (perpSq < r2) {
        const tHit = proj - Math.sqrt(r2 - perpSq);
        if (tHit > 0 && tHit < minT) { minT = tHit; hitBall = b; }
      }
    }

    const gx = cue.x + dx * minT, gz = cue.z + dz * minT;
    aimLine.visible = true;
    aimLine.scale.set(minT, 1, 1);
    aimLine.position.set(cx + (cue.x + gx) / 2, topY + 0.006, cz + (cue.z + gz) / 2);
    aimLine.rotation.z = -aimAngle;

    ghostRing.visible = true;
    ghostRing.position.set(cx + gx, topY + 0.007, cz + gz);

    if (hitBall) {
      const tdx = hitBall.x - gx, tdz = hitBall.z - gz;
      const tAng = Math.atan2(tdz, tdx);
      const tLen = 0.34;
      targetLine.visible = true;
      targetLine.scale.set(tLen, 1, 1);
      targetLine.position.set(cx + hitBall.x + Math.cos(tAng) * (tLen / 2), topY + 0.006, cz + hitBall.z + Math.sin(tAng) * (tLen / 2));
      targetLine.rotation.z = -tAng;
    } else {
      targetLine.visible = false;
    }
  };

  addUpdater((dt) => {
    // 1. מצלמה ובקרות בזמן משחק ביליארד
    if (active) {
      const aspect = state.camera.aspect || 1;
      const camTarget = aspect < 1
        ? new THREE.Vector3(cx - 1.12, topY + 2.38, cz)
        : new THREE.Vector3(cx, topY + 2.02, cz + 1.15);
      state.camera.position.lerp(camTarget, Math.min(1, dt * 8));
      state.camera.lookAt(cx + (aspect < 1 ? 0.06 : 0), topY - 0.05, cz);

      if (phase === 'aim') {
        const rotSpd = 1.15;
        if (holdL) aimAngle -= rotSpd * dt;
        if (holdR) aimAngle += rotSpd * dt;

        if (charging) {
          power += powerDir * dt * 1.05;
          if (power >= 1.0) { power = 1.0; powerDir = -1; }
          if (power <= 0.14) { power = 0.14; powerDir = 1; }
          pwrFill.style.width = `${Math.round(power * 100)}%`;
        }

        const cue = balls[0];
        cuePivot.visible = true;
        cuePivot.position.set(cx + cue.x, ballY, cz + cue.z);
        cuePivot.rotation.y = -aimAngle;
        const targetPull = charging ? power * 0.44 : 0.02;
        cueSlideGrp.position.x += (-targetPull - cueSlideGrp.position.x) * Math.min(1, dt * 16);
        updateAimGuides();
      } else if (phase === 'strike') {
        // אנימציית החבטה המהירה של המקל לתוך הכדור הלבן!
        strikeT += dt / 0.10;
        const u = Math.min(1, strikeT);
        const pullNow = THREE.MathUtils.lerp(-strikeStartPull, 0.035, u * u);
        cueSlideGrp.position.x = pullNow;

        if (u >= 1) {
          // רגע הפגיעה: מעבירים תנע לכדור הלבן!
          const cue = balls[0];
          const spd = 0.75 + strikePower * 2.85;
          cue.vx = Math.cos(aimAngle) * spd;
          cue.vz = Math.sin(aimAngle) * spd;
          shots++;
          updateHud();
          playSimpleTone(640 + strikePower * 220, 220, 0.075, 0.13, 'triangle');
          phase = 'rolling';
          setTimeout(() => { if (phase === 'rolling') cuePivot.visible = false; }, 160);
        }
      }
    }

    // 2. פיזיקת 2D של כדורי הביליארד (פועלת תמיד כשיש תנועה)
    if (phase !== 'rolling') return;
    const steps = 4, sdt = dt / steps;
    let anyMoving = false;

    for (let s = 0; s < steps; s++) {
      for (const b of balls) {
        if (b.potted) continue;
        b.x += b.vx * sdt; b.z += b.vz * sdt;
        const drag = Math.pow(0.32, sdt);
        b.vx *= drag; b.vz *= drag;
        if (Math.hypot(b.vx, b.vz) < 0.024) { b.vx = 0; b.vz = 0; }
        else anyMoving = true;

        const limX = halfW - ballR - 0.01, limZ = halfD - ballR - 0.01;
        if (b.x > limX) { b.x = limX; b.vx = -Math.abs(b.vx) * 0.84; playSimpleTone(280, 160, 0.04, 0.04); }
        if (b.x < -limX) { b.x = -limX; b.vx = Math.abs(b.vx) * 0.84; playSimpleTone(280, 160, 0.04, 0.04); }
        if (b.z > limZ) { b.z = limZ; b.vz = -Math.abs(b.vz) * 0.84; playSimpleTone(280, 160, 0.04, 0.04); }
        if (b.z < -limZ) { b.z = -limZ; b.vz = Math.abs(b.vz) * 0.84; playSimpleTone(280, 160, 0.04, 0.04); }

        for (const [px, pz] of pockets) {
          if (Math.hypot(b.x - px, b.z - pz) < 0.082) {
            b.potted = true; b.vx = 0; b.vz = 0; b.mesh.visible = false;
            playSimpleTone(240, 110, 0.14, 0.1, 'sine');
            if (b.isCue) showToast('😅 הכדור הלבן נפל לכיס! (פאול)');
            else {
              const rem = balls.filter(x => !x.isCue && !x.potted).length;
              showToast(rem === 0 ? `🏆 ניקית את כל השולחן ב-${shots} מכות!` : `🎱 כדור נכנס לכיס! נותרו ${rem}`);
            }
            updateHud();
            break;
          }
        }
      }

      for (let i = 0; i < balls.length; i++) {
        const a = balls[i]; if (a.potted) continue;
        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j]; if (b.potted) continue;
          const dx = b.x - a.x, dz = b.z - a.z, dist = Math.hypot(dx, dz), minD = ballR * 2;
          if (dist > 0.0001 && dist < minD) {
            const nx = dx / dist, nz = dz / dist, ov = (minD - dist) * 0.5;
            a.x -= nx * ov; a.z -= nz * ov; b.x += nx * ov; b.z += nz * ov;
            const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
            if (vn > 0) {
              const imp = vn * 0.94;
              a.vx -= imp * nx; a.vz -= imp * nz; b.vx += imp * nx; b.vz += imp * nz;
              if (vn > 0.30) playSimpleTone(980, 740, 0.04, Math.min(0.09, vn * 0.04), 'triangle');
            }
          }
        }
      }
    }

    balls.forEach(b => { if (!b.potted) b.mesh.position.set(cx + b.x, ballY, cz + b.z); });

    if (!anyMoving) {
      if (balls[0].potted) respawnCueBall();
      const rem = balls.filter(b => !b.isCue && !b.potted).length;
      if (rem === 0) {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playSimpleTone(f, f, 0.22, 0.08, 'triangle', i * 0.08));
      } else if (active) {
        pointAtNearestBall();
      }
      phase = 'aim';
      updateHud();
    }
  });
}

// ==========================================
// 5. מיני-גיים קליעה למטרה (2-Step Timing)
// ==========================================

function buildDartsMiniGame(dbX, dbY, dbZ, chromeMat, matteBlackMat) {
  const R = 0.36;
  const backing = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.015, R + 0.015, 0.04, 32), matteBlackMat);
  backing.rotation.x = Math.PI / 2; backing.position.set(dbX, dbY, dbZ); state.scene.add(backing);

  const boardFace = new THREE.Mesh(new THREE.CircleGeometry(R, 32), new THREE.MeshStandardMaterial({ map: createDartboardTex(), roughness: 0.65 }));
  boardFace.position.set(dbX, dbY, dbZ - 0.022); boardFace.rotation.y = Math.PI; state.scene.add(boardFace);

  const dsbCv = document.createElement('canvas'); dsbCv.width = 256; dsbCv.height = 176;
  const dsbCtx = dsbCv.getContext('2d');
  const dsbTex = new THREE.CanvasTexture(dsbCv); dsbTex.colorSpace = THREE.SRGBColorSpace;
  const dsbMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.50), new THREE.MeshBasicMaterial({ map: dsbTex }));
  dsbMesh.position.set(dbX + 0.88, dbY + 0.03, dbZ - 0.02); dsbMesh.rotation.y = Math.PI; state.scene.add(dsbMesh);

  let dartBest = Number(localStorage.getItem('hs_dart_best') || 0);
  let roundScores = [], roundLabels = [];

  const drawDartScore = () => {
    dsbCtx.fillStyle = '#090d16'; dsbCtx.fillRect(0, 0, 256, 176);
    dsbCtx.strokeStyle = '#38bdf8'; dsbCtx.lineWidth = 5; dsbCtx.strokeRect(4, 4, 248, 168);
    dsbCtx.fillStyle = '#38bdf8'; dsbCtx.font = 'bold 20px monospace'; dsbCtx.textAlign = 'center';
    dsbCtx.fillText('DARTS CLUB', 128, 30);
    const total = roundScores.reduce((a, b) => a + b, 0);
    dsbCtx.fillStyle = '#facc15'; dsbCtx.font = 'bold 38px monospace'; dsbCtx.fillText(`TOTAL: ${total}`, 128, 78);
    dsbCtx.fillStyle = '#e2e8f0'; dsbCtx.font = 'bold 17px monospace';
    dsbCtx.fillText([0, 1, 2].map(i => (roundLabels[i] !== undefined ? roundLabels[i] : '---')).join(' | '), 128, 118);
    dsbCtx.fillStyle = '#4ade80'; dsbCtx.font = 'bold 17px monospace'; dsbCtx.fillText(`BEST ROUND: ${dartBest}`, 128, 152);
    dsbTex.needsUpdate = true;
  };
  drawDartScore();

  const dartPins = [0xef4444, 0x38bdf8, 0xfacc15].map(col => {
    const g = new THREE.Group();
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.005, 0.035, 6), chromeMat);
    tip.rotation.x = Math.PI / 2; tip.position.z = 0.068; g.add(tip);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.005, 0.08, 8), chromeMat);
    barrel.rotation.x = Math.PI / 2; barrel.position.z = 0.015; g.add(barrel);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.06, 6), new THREE.MeshStandardMaterial({ color: col }));
    shaft.rotation.x = Math.PI / 2; shaft.position.z = -0.05; g.add(shaft);
    const fin1 = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.003, 0.042), new THREE.MeshStandardMaterial({ color: col }));
    fin1.position.z = -0.075; g.add(fin1);
    const fin2 = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.038, 0.042), new THREE.MeshStandardMaterial({ color: col }));
    fin2.position.z = -0.075; g.add(fin2);
    g.visible = false; state.scene.add(g); return g;
  });

  const aimGroup = new THREE.Group();
  aimGroup.position.set(dbX, dbY, dbZ - 0.028); aimGroup.visible = false; state.scene.add(aimGroup);
  const lineX = new THREE.Mesh(new THREE.PlaneGeometry(0.012, R * 1.92), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 }));
  lineX.rotation.y = Math.PI; aimGroup.add(lineX);
  const lineY = new THREE.Mesh(new THREE.PlaneGeometry(R * 1.92, 0.012), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 }));
  lineY.rotation.y = Math.PI; lineY.visible = false; aimGroup.add(lineY);
  const aimRing = new THREE.Mesh(new THREE.RingGeometry(0.022, 0.032, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  aimRing.rotation.y = Math.PI; aimRing.visible = false; aimGroup.add(aimRing);

  const calcDartHit = (dx, dy) => {
    const rNorm = Math.hypot(dx, dy) / R;
    if (rNorm > 0.80) return { pts: 0, label: 'MISS', msg: '😅 פספסת את הלוח! (0 נק׳)', special: false };
    if (rNorm <= 0.065) return { pts: 50, label: 'BULL', msg: '🎯 בולסאיי!! 50 נקודות מושלמות!', special: true };
    if (rNorm <= 0.13) return { pts: 25, label: '25', msg: '🎯 קרוב מאוד למרכז! 25 נקודות', special: true };
    const ang = (Math.atan2(dx, dy) + Math.PI * 2) % (Math.PI * 2);
    const sectorIdx = Math.floor(((ang + Math.PI / 20) % (Math.PI * 2)) / (Math.PI / 10));
    const base = DART_NUMS[sectorIdx];
    if (rNorm >= 0.72) return { pts: base * 2, label: `D${base}`, msg: `🎯 דאבל ${base}! +${base * 2} נקודות`, special: base >= 15 };
    if (rNorm >= 0.41 && rNorm <= 0.49) return { pts: base * 3, label: `T${base}`, msg: `🔥 טריפל ${base}!! +${base * 3} נקודות!`, special: true };
    return { pts: base, label: String(base), msg: `🎯 פגעת ב-${base}! (+${base} נק׳)`, special: false };
  };

  const ui = document.createElement('div');
  ui.id = 'darts-ui'; ui.className = 'hidden';
  ui.style.cssText = 'position:fixed;inset:0;z-index:56;pointer-events:none;display:flex;flex-direction:column;justify-content:space-between;align-items:center;padding:max(14px, env(safe-area-inset-top)) 14px max(22px, env(safe-area-inset-bottom)) 14px;';
  const topBar = document.createElement('div'); topBar.style.cssText = 'width:100%;display:flex;justify-content:space-between;align-items:center;pointer-events:auto;';
  const hudInfo = document.createElement('div'); hudInfo.style.cssText = 'background:rgba(15,23,42,0.88);border:1.5px solid rgba(56,189,248,0.5);border-radius:14px;padding:8px 14px;font-size:14px;font-weight:700;color:#fff;backdrop-filter:blur(6px);';
  const btnExit = document.createElement('button'); btnExit.className = 'pill-btn danger'; btnExit.textContent = '✖ יציאה';
  topBar.appendChild(hudInfo); topBar.appendChild(btnExit);

  const botWrap = document.createElement('div'); botWrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:auto;';
  const hintEl = document.createElement('div'); hintEl.style.cssText = 'background:rgba(15,23,42,0.82);padding:5px 14px;border-radius:999px;font-size:13px;font-weight:700;color:#e0f2fe;';
  const btnAction = document.createElement('button'); btnAction.style.cssText = 'min-width:190px;padding:16px 26px;border-radius:999px;background:linear-gradient(135deg, #0284c7, #2563eb);color:#fff;border:2.5px solid rgba(255,255,255,0.65);font-size:18px;font-weight:800;box-shadow:0 8px 24px rgba(37,99,235,0.5);cursor:pointer;touch-action:none;';
  botWrap.appendChild(hintEl); botWrap.appendChild(btnAction);
  ui.appendChild(topBar); ui.appendChild(botWrap); document.body.appendChild(ui);

  let active = false, phase = 'aimX', dartIdx = 0, sweepT = 0, curAimX = 0, curAimY = 0, flight = null, savedHiddenItem = null;

  const updateHud = () => {
    const sum = roundScores.reduce((a, b) => a + b, 0);
    hudInfo.textContent = `🎯 חץ ${Math.min(3, dartIdx + 1)}/3  •  ניקוד: ${sum}  •  שיא: ${dartBest}`;
    if (phase === 'aimX') { hintEl.textContent = 'שלב 1: תזמן את הקו האנכי'; btnAction.textContent = '🎯 נעל רוחב'; btnAction.style.background = 'linear-gradient(135deg, #0284c7, #2563eb)'; }
    else if (phase === 'aimY') { hintEl.textContent = 'שלב 2: תזמן את הגובה ושחרר!'; btnAction.textContent = '🚀 זרוק חץ!'; btnAction.style.background = 'linear-gradient(135deg, #ea580c, #dc2626)'; }
    else if (phase === 'flight') { hintEl.textContent = 'החץ באוויר...'; btnAction.textContent = '🎯 ...'; }
    else { hintEl.textContent = `סיבוב הסתיים! סה״כ ${sum} נקודות`; btnAction.textContent = '🔄 סיבוב חדש'; btnAction.style.background = 'linear-gradient(135deg, #16a34a, #059669)'; }
  };

  const startRound = () => {
    roundScores = []; roundLabels = []; dartIdx = 0; dartPins.forEach(p => { p.visible = false; });
    phase = 'aimX'; sweepT = 0; aimGroup.visible = true; lineX.visible = true; lineY.visible = false; aimRing.visible = false;
    drawDartScore(); updateHud();
  };

  const openGame = () => {
    active = true; state.inComputer = true;
    if (state.heldItem) { savedHiddenItem = state.heldItem; savedHiddenItem.mesh.visible = false; }
    document.getElementById('joy-zone')?.classList.add('hidden');
    document.getElementById('right-controls')?.classList.add('hidden');
    document.getElementById('top-bar')?.classList.add('hidden');
    ui.classList.remove('hidden'); startRound();
  };

  const closeGame = () => {
    if (!active) return;
    active = false; state.inComputer = false; flight = null; aimGroup.visible = false;
    ui.classList.add('hidden');
    document.getElementById('joy-zone')?.classList.remove('hidden');
    document.getElementById('right-controls')?.classList.remove('hidden');
    document.getElementById('top-bar')?.classList.remove('hidden');
    if (savedHiddenItem) { savedHiddenItem.mesh.visible = true; savedHiddenItem = null; }
    state.camera.rotation.order = 'YXZ';
  };

  const handleAction = () => {
    if (!active) return;
    if (phase === 'aimX') { phase = 'aimY'; sweepT = 0; lineY.visible = true; aimRing.visible = true; playSimpleTone(740, 880, 0.06, 0.07, 'square'); updateHud(); }
    else if (phase === 'aimY') {
      phase = 'flight'; aimGroup.visible = false;
      const pin = dartPins[dartIdx];
      const startPos = state.camera.position.clone().add(new THREE.Vector3(0.06, -0.14, 0.28));
      const targetPos = new THREE.Vector3(dbX - curAimX, dbY + curAimY, dbZ - 0.07);
      pin.position.copy(startPos); pin.rotation.set(0, 0, 0); pin.visible = true;
      flight = { pin, startPos, targetPos, dx: curAimX, dy: curAimY, t: 0, dur: 0.26 };
      playSimpleTone(520, 260, 0.12, 0.06, 'sine'); updateHud();
    } else if (phase === 'done') { playSimpleTone(440, 660, 0.12, 0.07); startRound(); }
  };

  btnAction.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); handleAction(); });
  btnExit.addEventListener('click', (e) => { e.stopPropagation(); closeGame(); });
  window.addEventListener('keydown', (e) => {
    if (!active) return;
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); handleAction(); }
    if (e.code === 'Escape') closeGame();
  });

  registerInteractable(boardFace, '🎯 שחק קליעה למטרה', openGame, 5.5);

  addUpdater((dt) => {
    if (!active) return;
    const aspect = state.camera.aspect || 1;
    const tanV = Math.tan((state.camera.fov * Math.PI) / 360);
    const dist = Math.max(1.12, Math.min(1.95, Math.max(0.48 / (tanV * aspect), 1.15)));
    state.camera.position.lerp(new THREE.Vector3(dbX, dbY + 0.02, dbZ - dist), Math.min(1, dt * 10));
    state.camera.lookAt(dbX, aspect < 1 ? dbY - 0.07 : dbY, dbZ);

    const spd = 2.05 + dartIdx * 0.34;
    if (phase === 'aimX') { sweepT += dt * spd; curAimX = Math.sin(sweepT) * (R * 0.84); lineX.position.set(-curAimX, 0, 0); }
    else if (phase === 'aimY') { sweepT += dt * spd; curAimY = Math.sin(sweepT) * (R * 0.84); lineY.position.set(0, curAimY, 0); aimRing.position.set(-curAimX, curAimY, -0.002); }
    else if (phase === 'flight' && flight) {
      flight.t += dt / flight.dur;
      const u = Math.min(1, flight.t);
      flight.pin.position.lerpVectors(flight.startPos, flight.targetPos, u);
      flight.pin.position.y += Math.sin(u * Math.PI) * 0.14;
      flight.pin.rotation.x = (0.5 - u) * 0.35;
      if (u >= 1) {
        flight.pin.position.copy(flight.targetPos); flight.pin.rotation.x = 0;
        const res = calcDartHit(flight.dx, flight.dy);
        roundScores.push(res.pts); roundLabels.push(res.label);
        const total = roundScores.reduce((a, b) => a + b, 0);
        const isNewBest = total > dartBest;
        if (isNewBest) { dartBest = total; localStorage.setItem('hs_dart_best', String(dartBest)); }
        drawDartScore();
        if (res.special) { playSimpleTone(784, 1046.5, 0.18, 0.09); playSimpleTone(1046.5, 1318.5, 0.22, 0.08, 'triangle', 0.09); }
        else playSimpleTone(190, 95, 0.1, 0.1);
        showToast(res.msg);
        flight = null; dartIdx++;
        if (dartIdx >= 3) { phase = 'done'; if (isNewBest) showToast(`🏆 שיא חדש בקליעה למטרה: ${total} נקודות!`); }
        else { phase = 'aimX'; sweepT = 0; aimGroup.visible = true; lineX.visible = true; lineY.visible = false; aimRing.visible = false; }
        updateHud();
      }
    }
  });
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

function createDetergentLabelTex(bg, title) {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(14, 28, 100, 72);
  ctx.fillStyle = '#0f172a'; ctx.font = 'bold 20px sans-serif';
  ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(title, 64, 64);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildTree(x, z, scale = 1) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  grp.scale.setScalar(scale);
  state.scene.add(grp);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.20, 0.30, 2.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.95 })
  );
  trunk.position.y = 1.2; trunk.castShadow = true; grp.add(trunk);

  const foliage1 = new THREE.MeshStandardMaterial({ color: 0x2d6a31, roughness: 0.9 });
  const foliage2 = new THREE.MeshStandardMaterial({ color: 0x3b8240, roughness: 0.88 });
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), foliage1);
  c1.position.set(0, 3.1, 0); c1.castShadow = true; grp.add(c1);
  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 1), foliage2);
  c2.position.set(0.65, 2.75, 0.45); grp.add(c2);
  const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), foliage2);
  c3.position.set(-0.6, 2.65, -0.35); grp.add(c3);
  addCollider(x, 1.2, z, 0.6 * scale, 2.4 * scale, 0.6 * scale);
}

export function buildSpecialAndYard() {
  const { oak, darkWood, concrete, tile, metal, matteBlack, chrome, glass } = getMats();
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x6b7b59, roughness: 0.88 });
  const linenMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd4, roughness: 0.92 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.18 });
  const velvetRed = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.95 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x8c4a27, roughness: 0.52 });

  // ==========================================
  // 1. מרתף (B, y = -3.5) — חדר משחקים, סדנה, כביסה ואחסון
  // ==========================================

  const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 13.4, 12), chrome);
  duct.rotation.z = Math.PI / 2; duct.position.set(0, -0.38, -4.6); state.scene.add(duct);
  for (const bz of [-2.2, 2.4]) makeBox(13.6, 0.16, 0.22, concrete, 0, -0.26, bz, false, false);

  makeBox(0.035, 0.96, 0.72, matteBlack, -6.86, -1.75, 0.0, false, true);
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.88), new THREE.MeshStandardMaterial({ map: createPosterTex(0), roughness: 0.65 }));
  p1.position.set(-6.835, -1.75, 0.0); p1.rotation.y = Math.PI / 2; state.scene.add(p1);

  makeBox(0.72, 0.96, 0.035, matteBlack, 5.45, -1.75, 5.86, false, true);
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.88), new THREE.MeshStandardMaterial({ map: createPosterTex(1), roughness: 0.65 }));
  p2.position.set(5.45, -1.75, 5.835); p2.rotation.y = Math.PI; state.scene.add(p2);

  // שולחן ביליארד משודרג עם מצב משחק, קו כיוון, מד עוצמה ואנימציית מקל!
  buildPoolTable(2.45, 0.25, darkWood, oak, matteBlack, chrome);

  // פינת לאונג׳: שטיח + ספת עור קוגניאק
  const lRug = makeBox(2.4, 0.015, 1.7, new THREE.MeshStandardMaterial({ color: 0x3b2f2a, roughness: 0.96 }), 5.45, -3.492, 4.95, false, true);
  lRug.castShadow = false;
  const bSofa = new THREE.Group(); bSofa.position.set(5.45, -3.5, 5.38); state.scene.add(bSofa);
  const bSeat = makeRoundedBox(1.86, 0.36, 0.84, 0.06, leatherMat, 0, 0.28, 0, { parent: bSofa });
  makeRoundedBox(1.86, 0.50, 0.20, 0.07, leatherMat, 0, 0.64, 0.34, { parent: bSofa });
  for (const ax of [-0.84, 0.84]) makeRoundedBox(0.18, 0.42, 0.82, 0.05, leatherMat, ax, 0.48, 0, { parent: bSofa });
  for (const [lx, lz] of [[-0.82, -0.32], [0.82, -0.32], [-0.82, 0.32], [0.82, 0.32]]) {
    const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.015, 0.14, 8), matteBlack);
    lg.position.set(lx, 0.07, lz); bSofa.add(lg);
  }
  addCollider(5.45, -3.05, 5.38, 1.88, 0.9, 0.86);
  registerInteractable(bSeat, '🛋️ שב בספת העור', () => {
    sitPlayer({ seatPos: new THREE.Vector3(5.45, -2.36, 5.24), yaw: 0, pitch: 0.04, toast: '🛋️ אחלה זולה במרתף מול הביליארד' });
  }, 4.5);

  // מכונת ארקייד (דורשת אסימון)
  buildArcadeCabinet(6.42, -3.5, 3.72, -Math.PI / 2, matteBlack, chrome);

  // מיני-מקרר משקאות
  buildMiniFridge(6.52, -3.5, 2.52, -Math.PI / 2, matteBlack, chrome, glass);

  // אופניים מפורטים
  buildDetailedBike(-6.34, -3.5, -0.1, matteBlack, chrome, goldMat);

  // תרמיל טיולים ומזרן שטח
  const packMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.85 });
  makeRoundedBox(0.32, 0.64, 0.42, 0.06, packMat, -6.42, -3.18, 1.85, { col: true });
  makeRoundedBox(0.28, 0.14, 0.38, 0.04, matteBlack, -6.42, -2.84, 1.85);
  const campMat = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.54, 14), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.85 }));
  campMat.rotation.x = Math.PI / 2; campMat.position.set(-6.44, -2.72, 1.85); state.scene.add(campMat);

  // ארון חשמל ראשי
  const breaker = makeRoundedBox(0.60, 0.82, 0.14, 0.015, metal, -1.8, -1.95, -5.85);
  const brLed = makeBox(0.12, 0.12, 0.04, new THREE.MeshBasicMaterial({ color: 0x22c55e }), -1.8, -1.72, -5.77);
  for (let i = 0; i < 4; i++) makeBox(0.06, 0.09, 0.03, matteBlack, -1.98 + i * 0.12, -2.02, -5.77, false, false);
  registerInteractable(breaker, () => (state.powerOn ? '⚡ הורד פקק חשמל ראשי' : '⚡ הרם פקק חשמל ראשי'), () => {
    state.powerOn = !state.powerOn;
    brLed.material.color.setHex(state.powerOn ? 0x22c55e : 0xef4444);
    Object.keys(state.lights.rooms).forEach(k => toggleRoomLight(k, state.lights.rooms[k].on));
    playSimpleTone(state.powerOn ? 320 : 180, state.powerOn ? 580 : 90, 0.18, 0.1, 'square');
    showToast(state.powerOn ? '⚡ החשמל חזר בכל הבית!' : '🔌 הפקק קפץ! הבית והמעלית כבו.');
  });

  // פינת כביסה
  const washGrp = new THREE.Group(); washGrp.position.set(0.75, -3.5, -5.42); state.scene.add(washGrp);
  const wmBody = makeRoundedBox(0.70, 0.88, 0.64, 0.02, ceramic, 0, 0.44, 0, { parent: washGrp });
  addCollider(0.75, -3.06, -5.42, 0.70, 0.88, 0.64);
  const wmPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.16), new THREE.MeshBasicMaterial({ map: createWasherPanelTex(false) }));
  wmPanel.position.set(0, 0.77, 0.324); washGrp.add(wmPanel);
  const wmGasket = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.024, 10, 22), matteBlack);
  wmGasket.position.set(0, 0.38, 0.318); washGrp.add(wmGasket);
  const wmRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.024, 10, 22), chrome);
  wmRing.position.set(0, 0.38, 0.33); washGrp.add(wmRing);
  const wmDrum = new THREE.Group(); wmDrum.position.set(0, 0.38, 0.305); washGrp.add(wmDrum);
  wmDrum.add(new THREE.Mesh(new THREE.CircleGeometry(0.19, 18), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.4 })));
  [0xef4444, 0x38bdf8, 0xfacc15, 0xf8fafc, 0x22c55e].forEach((col, i) => {
    const cloth = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 }));
    const a = (i * Math.PI * 2) / 5; cloth.position.set(Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0.01); wmDrum.add(cloth);
  });
  const wmGlass = new THREE.Mesh(new THREE.CircleGeometry(0.20, 18), glass);
  wmGlass.position.set(0, 0.38, 0.34); washGrp.add(wmGlass);
  const wmLed = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), new THREE.MeshBasicMaterial({ color: 0x475569 }));
  wmLed.position.set(0.27, 0.77, 0.328); washGrp.add(wmLed);

  const dryGrp = new THREE.Group(); dryGrp.position.set(1.52, -3.5, -5.42); state.scene.add(dryGrp);
  const drBody = makeRoundedBox(0.70, 0.88, 0.64, 0.02, ceramic, 0, 0.44, 0, { parent: dryGrp });
  addCollider(1.52, -3.06, -5.42, 0.70, 0.88, 0.64);
  const drPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.16), new THREE.MeshBasicMaterial({ map: createWasherPanelTex(true) }));
  drPanel.position.set(0, 0.77, 0.324); dryGrp.add(drPanel);
  const drRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.026, 10, 22), matteBlack);
  drRing.position.set(0, 0.38, 0.33); dryGrp.add(drRing);
  const drDrum = new THREE.Group(); drDrum.position.set(0, 0.38, 0.308); dryGrp.add(drDrum);
  drDrum.add(new THREE.Mesh(new THREE.CircleGeometry(0.19, 18), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })));
  [0xe6dfd4, 0x6b7b59, 0xd4a03e].forEach((col, i) => {
    const towel = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: col, roughness: 0.92 }));
    const a = (i * Math.PI * 2) / 3; towel.position.set(Math.cos(a) * 0.085, Math.sin(a) * 0.085, 0.01); drDrum.add(towel);
  });
  const drGlass = new THREE.Mesh(new THREE.CircleGeometry(0.20, 18), new THREE.MeshStandardMaterial({ color: 0x0f172a, transparent: true, opacity: 0.55, roughness: 0.15 }));
  drGlass.position.set(0, 0.38, 0.34); dryGrp.add(drGlass);
  const drLed = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), new THREE.MeshBasicMaterial({ color: 0x475569 }));
  drLed.position.set(0.27, 0.77, 0.328); dryGrp.add(drLed);

  makeRoundedBox(1.56, 0.045, 0.68, 0.015, oak, 1.135, -2.595, -5.42);
  [linenMat, oliveMat, ceramic].forEach((mat, i) => makeRoundedBox(0.36, 0.065, 0.28, 0.02, mat, 1.56, -2.54 + i * 0.068, -5.42));

  makeBox(1.54, 0.04, 0.28, oak, 1.135, -1.86, -5.72);
  for (const bx of [0.55, 1.72]) makeBox(0.03, 0.18, 0.22, matteBlack, bx, -1.96, -5.74, false, false);

  const detGel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.10), new THREE.MeshStandardMaterial({ map: createDetergentLabelTex('#0284c7', 'ג׳ל כביסה'), roughness: 0.35 }));
  detGel.position.set(0.76, -1.72, -5.70); state.scene.add(detGel);
  makeBox(0.05, 0.04, 0.05, ceramic, 0.76, -1.58, -5.70, false, false);
  const softener = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.09), new THREE.MeshStandardMaterial({ map: createDetergentLabelTex('#ec4899', 'מרכך'), roughness: 0.35 }));
  softener.position.set(1.02, -1.73, -5.70); state.scene.add(softener);
  makeBox(0.045, 0.04, 0.045, ceramic, 1.02, -1.60, -5.70, false, false);

  const wickerMat = new THREE.MeshStandardMaterial({ map: createWickerTex(), roughness: 0.88, side: THREE.DoubleSide });
  makeLathe([[0, 0], [0.18, 0], [0.24, 0.48], [0.22, 0.48], [0.17, 0.02], [0, 0.02]], wickerMat, 2.28, -3.5, -5.42, { segments: 16 });
  [[0, 0.04, 0x3b82f6], [-0.08, -0.05, 0xef4444], [0.09, -0.04, 0xfef08a]].forEach(([ox, oz, col]) => {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.92 }));
    mound.scale.set(1.1, 0.65, 1.0); mound.position.set(2.28 + ox, -3.02, -5.42 + oz); state.scene.add(mound);
  });

  let washOn = false, dryOn = false;
  registerInteractable(wmBody, () => (washOn ? '🧺 עצור מכונת כביסה' : '🧺 הפעל מכונת כביסה'), () => {
    if (!state.powerOn) { showToast('🔌 אין חשמל למכונת הכביסה'); return; }
    washOn = !washOn; wmLed.material.color.setHex(washOn ? 0x22c55e : 0x475569);
    playSimpleTone(washOn ? 440 : 280, washOn ? 660 : 180, 0.15, 0.07);
    showToast(washOn ? '🧺 תוכנית 40° הופעלה! הבגדים מתכבסים' : '🧺 מכונת הכביסה נעצרה');
  }, 4.2);

  registerInteractable(drBody, () => (dryOn ? '🌬️ עצור מייבש' : '🌬️ הפעל מייבש כביסה'), () => {
    if (!state.powerOn) { showToast('🔌 אין חשמל למייבש'); return; }
    dryOn = !dryOn; drLed.material.color.setHex(dryOn ? 0xf97316 : 0x475569);
    playSimpleTone(dryOn ? 360 : 240, dryOn ? 520 : 160, 0.15, 0.07);
    showToast(dryOn ? '🌬️ המייבש פועל! בקרוב מגבות חמות ונעימות' : '🌬️ המייבש כובה');
  }, 4.2);

  addUpdater((dt, t) => {
    if (washOn && state.powerOn) { wmDrum.rotation.z -= dt * 9.5; washGrp.position.x = 0.75 + Math.sin(t * 45) * 0.004; }
    else washGrp.position.x = 0.75;
    if (dryOn && state.powerOn) drDrum.rotation.z += dt * 4.2;
  });

  // שולחן עבודה וכספת
  const wbX = 4.55, wbZ = -5.42;
  makeRoundedBox(2.18, 0.07, 0.84, 0.015, oak, wbX, -2.62, wbZ, { col: true });
  makeBox(2.06, 0.035, 0.72, darkWood, wbX, -3.26, wbZ);
  for (const [lx, lz] of [[-1.0, -0.35], [1.0, -0.35], [-1.0, 0.35], [1.0, 0.35]]) makeBox(0.065, 0.86, 0.065, matteBlack, wbX + lx, -3.07, wbZ + lz);
  const pegMesh = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.84, 0.035), new THREE.MeshStandardMaterial({ map: createPegboardTex(), roughness: 0.7 }));
  pegMesh.position.set(wbX, -1.96, -5.85); state.scene.add(pegMesh);
  makeBox(1.55, 0.06, 0.14, matteBlack, wbX, -1.46, -5.68);
  makeBox(1.44, 0.018, 0.08, new THREE.MeshBasicMaterial({ color: 0xfff3c4 }), wbX, -1.495, -5.68, false, false);

  makeBox(0.03, 0.24, 0.015, chrome, 3.82, -1.95, -5.82, false, false);
  const wrHead = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.012, 6, 12, Math.PI * 1.4), chrome);
  wrHead.position.set(3.82, -1.81, -5.82); state.scene.add(wrHead);
  makeBox(0.025, 0.09, 0.025, new THREE.MeshStandardMaterial({ color: 0xdc2626 }), 4.02, -1.86, -5.82, false, false);
  makeBox(0.008, 0.15, 0.008, chrome, 4.02, -1.98, -5.82, false, false);
  makeBox(0.04, 0.11, 0.022, new THREE.MeshStandardMaterial({ color: 0xd97706 }), 5.28, -1.85, -5.82, false, false);
  makeBox(0.075, 0.34, 0.006, chrome, 5.28, -2.06, -5.82, false, false);

  const hammerGrp = new THREE.Group();
  const hHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.28, 8), oak);
  hHandle.rotation.z = Math.PI / 2; hHandle.position.set(0, 0.022, 0); hammerGrp.add(hHandle);
  const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.11), metal);
  hHead.position.set(0.12, 0.024, 0); hammerGrp.add(hHead);
  hammerGrp.position.set(3.82, -2.58, -5.28); state.scene.add(hammerGrp);
  registerPickable(hammerGrp, 'פטיש עבודה', {
    radius: 0.08, useLabel: '🔨 דפוק בפטיש',
    onUse: () => { playSimpleTone(220, 90, 0.1, 0.1, 'square'); showToast('🔨 בום! כל בעיה נראית כמו מסמר כשיש פטיש ביד'); }
  });

  const safeX = 4.66, safeZ = -5.42;
  const safeGrp = new THREE.Group(); safeGrp.position.set(safeX, -2.585, safeZ); state.scene.add(safeGrp);
  const safeSteel = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.30 });
  const safeTrim = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.82, roughness: 0.28 });
  const sW = 0.64, sH = 0.52, sD = 0.50, st = 0.045, baseOff = 0.025;
  const addSafePart = (pw, ph, pd, px, py, pz, mat = safeSteel) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), mat);
    m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; safeGrp.add(m);
  };
  for (const [fx, fz] of [[-0.25, -0.18], [0.25, -0.18], [-0.25, 0.18], [0.25, 0.18]]) addSafePart(0.07, 0.025, 0.07, fx, 0.012, fz, matteBlack);
  addSafePart(sW, sH, st, 0, baseOff + sH / 2, -sD / 2 + st / 2);
  addSafePart(sW, st, sD, 0, baseOff + st / 2, 0);
  addSafePart(sW, st, sD, 0, baseOff + sH - st / 2, 0);
  addSafePart(st, sH, sD, -sW / 2 + st / 2, baseOff + sH / 2, 0);
  addSafePart(st, sH, sD, sW / 2 - st / 2, baseOff + sH / 2, 0);
  addSafePart(sW - st * 2, 0.018, sD - st * 2, 0, baseOff + st + 0.008, -0.01, velvetRed);

  for (const hy of [0.16, 0.40]) {
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.08, 10), chrome);
    hinge.position.set(-sW / 2 - 0.005, hy, sD / 2 - 0.01); safeGrp.add(hinge);
  }
  const safeDoorPivot = new THREE.Group(); safeDoorPivot.position.set(-sW / 2 + 0.02, baseOff + sH / 2, sD / 2); safeGrp.add(safeDoorPivot);
  const safeDoor = makeRoundedBox(sW - 0.04, sH - 0.04, 0.045, 0.015, safeSteel, (sW - 0.04) / 2, 0, 0, { parent: safeDoorPivot });
  const doorBezel = new THREE.Mesh(new THREE.BoxGeometry(sW - 0.14, sH - 0.14, 0.012), safeTrim);
  doorBezel.position.set((sW - 0.04) / 2, 0, 0.024); safeDoorPivot.add(doorBezel);

  const wheelGrp = new THREE.Group(); wheelGrp.position.set(sW * 0.34, 0, 0.045); safeDoorPivot.add(wheelGrp);
  wheelGrp.add(new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.012, 8, 18), chrome));
  const wHub = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.024, 12), chrome);
  wHub.rotation.x = Math.PI / 2; wheelGrp.add(wHub);
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.16, 6), chrome);
    sp.rotation.z = (i * Math.PI) / 4; wheelGrp.add(sp);
  }
  const lockPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.018, 16), goldMat);
  lockPlate.rotation.x = Math.PI / 2; lockPlate.position.set(sW * 0.72, 0, 0.032); safeDoorPivot.add(lockPlate);
  const keyhole = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.032, 0.024), matteBlack);
  keyhole.position.set(sW * 0.72, -0.004, 0.034); safeDoorPivot.add(keyhole);

  const crownGrp = new THREE.Group();
  const cBand = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.06, 16, 1, true), goldMat);
  cBand.position.y = 0.03; crownGrp.add(cBand);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.065, 5), goldMat);
    spike.position.set(Math.cos(a) * 0.088, 0.085, Math.sin(a) * 0.088); crownGrp.add(spike);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.016, 0), new THREE.MeshStandardMaterial({ color: i % 2 ? 0x38bdf8 : 0xf43f5e, emissive: i % 2 ? 0x0284c7 : 0xbe123c, emissiveIntensity: 0.6 }));
    gem.position.set(Math.cos(a) * 0.098, 0.035, Math.sin(a) * 0.098); crownGrp.add(gem);
  }
  crownGrp.position.set(safeX, -2.50, safeZ - 0.01); state.scene.add(crownGrp);
  registerPickable(crownGrp, '👑 כתר המלך הסודי', {
    radius: 0.1, useLabel: '👑 הנף את הכתר',
    onUse: () => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playSimpleTone(f, f, 0.25, 0.08, 'triangle', i * 0.08));
      showToast('👑 כולם להשתחוות! מלך הבית נכנס לחדר!');
    }
  });

  let safeUnlocked = false, safeAng = 0, safeWheelRot = 0, safeQuipIdx = 0;
  const safeLockedQuips = ['🔒 הכספת נעולה הרמטית! יש כאן מנעול מוזהב...', '🔒 בלי המפתח הנכון הגלגל לא מסתובב', '🔒 המנעול הזהוב נראה יוקרתי מדי למפתחות הרגילים'];
  registerInteractable(
    safeDoor,
    () => {
      if (safeUnlocked) return '🔓 כספת פתוחה';
      const hasGoldKey = state.heldItem?.name === 'מפתח זהב' || state.heldItem?.tag === 'gold_key';
      return hasGoldKey ? '🔑 פתח כספת עם מפתח הזהב!' : '🔒 כספת נעולה';
    },
    () => {
      if (safeUnlocked) return;
      const hasGoldKey = state.heldItem?.name === 'מפתח זהב' || state.heldItem?.tag === 'gold_key';
      if (hasGoldKey) {
        safeUnlocked = true;
        [440, 554.37, 659.25, 880].forEach((f, i) => playSimpleTone(f, f, 0.22, 0.09, 'triangle', i * 0.08));
        showToast('🔓 קליק! מפתח הזהב פתח את הכספת — מצאת את כתר המלך! 👑');
      } else {
        playSimpleTone(160, 120, 0.12, 0.08, 'sawtooth');
        showToast(safeLockedQuips[safeQuipIdx % safeLockedQuips.length]); safeQuipIdx++;
      }
    },
    4.2
  );
  addUpdater((dt) => {
    safeWheelRot += ((safeUnlocked ? Math.PI * 1.5 : 0) - safeWheelRot) * Math.min(1, dt * 6);
    wheelGrp.rotation.z = safeWheelRot;
    safeAng += ((safeUnlocked ? -Math.PI * 0.62 : 0) - safeAng) * Math.min(1, dt * 5);
    safeDoorPivot.rotation.y = safeAng;
  });

  // מדף מחסן ברור ליד המדרגות
  const rackX = -6.42, rackZ = 4.15;
  addCollider(rackX, -2.5, rackZ, 0.64, 2.0, 1.85);
  for (const [rx, rz] of [[-0.27, -0.86], [0.27, -0.86], [-0.27, 0.86], [0.27, 0.86]]) makeBox(0.045, 2.02, 0.045, metal, rackX + rx, -2.49, rackZ + rz);
  [-3.30, -2.62, -1.94, -1.50].forEach(sy => makeBox(0.58, 0.035, 1.78, oak, rackX, sy, rackZ));

  const addLabeledBox = (label, w, h, d, yBase, zPos, rotY = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: createCardboardBoxTex(label), roughness: 0.88 }));
    m.position.set(rackX + 0.02, yBase + h / 2 + 0.018, zPos); m.rotation.y = rotY; m.castShadow = true; m.receiveShadow = true; state.scene.add(m);
  };
  addLabeledBox('ציוד טיולים', 0.44, 0.36, 0.56, -3.30, rackZ - 0.44, 0.04);
  addLabeledBox('קישוטי חג', 0.44, 0.34, 0.54, -3.30, rackZ + 0.36, -0.05);
  addLabeledBox('ספרים ישנים', 0.42, 0.32, 0.50, -2.62, rackZ - 0.42, -0.03);
  const tbRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.35, roughness: 0.4 });
  makeRoundedBox(0.28, 0.22, 0.48, 0.02, tbRed, rackX + 0.04, -2.49, rackZ + 0.34);
  makeBox(0.03, 0.06, 0.16, matteBlack, rackX + 0.04, -2.36, rackZ + 0.34, false, false);
  addLabeledBox('שביר!', 0.38, 0.28, 0.44, -1.94, rackZ + 0.38, 0.06);
  [[rackZ - 0.28, 0x38bdf8], [rackZ - 0.58, 0xfef08a]].forEach(([pz, col]) => {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.26, 14), chrome);
    can.position.set(rackX + 0.03, -1.79, pz); can.castShadow = true; state.scene.add(can);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.10, 14), new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }));
    band.position.set(rackX + 0.03, -1.79, pz); state.scene.add(band);
  });

  // שק אגרוף תלוי
  const bagPivot = new THREE.Group(); bagPivot.position.set(-0.6, -0.24, 4.15); state.scene.add(bagPivot);
  const ceilMount = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.04, 12), matteBlack);
  ceilMount.position.y = -0.02; bagPivot.add(ceilMount);
  const bagChain = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.78, 8), chrome);
  bagChain.position.y = -0.42; bagPivot.add(bagChain);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.36, 0.012), matteBlack);
    strap.position.set(Math.cos(a) * 0.11, -0.96, Math.sin(a) * 0.11);
    strap.rotation.z = Math.cos(a) * 0.45; strap.rotation.x = -Math.sin(a) * 0.45; bagPivot.add(strap);
  }
  const bagMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.90, 10, 18), new THREE.MeshStandardMaterial({ color: 0x8b1d1d, roughness: 0.48 }));
  bagMesh.position.y = -1.66; bagMesh.castShadow = true; bagPivot.add(bagMesh);
  for (const sy of [-1.22, -1.52, -2.06]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.224, 0.224, 0.08, 18), matteBlack);
    band.position.y = sy; bagPivot.add(band);
  }

  let bagAngX = 0, bagAngZ = 0, bagVelX = 0, bagVelZ = 0, punchIdx = 0;
  const punchQuips = ['🥊 בום! אגרוף נקי למרכז השק', '🥊 איזו חבטה! השק מתנדנד חזק', '🥊 שמאל-ימין! פורקים אנרגיה במרתף', '🥊 וואו, מכה של אלופים!'];
  registerInteractable(bagMesh, '🥊 חבוט בשק האגרוף', () => {
    const p = state.player.pos, dx = -0.6 - p.x, dz = 4.15 - p.z, len = Math.hypot(dx, dz) || 1;
    bagVelZ += (dx / len) * 5.4; bagVelX -= (dz / len) * 5.4;
    playSimpleTone(115, 42, 0.14, 0.15, 'sine');
    showToast(punchQuips[punchIdx % punchQuips.length]); punchIdx++;
  }, 4.2);
  addUpdater((dt) => {
    const k = 18.0, damp = 2.6;
    bagVelX += (-k * bagAngX - damp * bagVelX) * dt; bagVelZ += (-k * bagAngZ - damp * bagVelZ) * dt;
    bagAngX += bagVelX * dt; bagAngZ += bagVelZ * dt;
    bagPivot.rotation.x = bagAngX; bagPivot.rotation.z = bagAngZ;
  });

  // מיני-גיים קליעה למטרה
  buildDartsMiniGame(2.4, -1.76, 5.84, chrome, matteBlack);

  // ==========================================
  // 2. כוננית הספרים הסודית + חדר הדיסקו
  // ==========================================
  const neonWall = new THREE.MeshStandardMaterial({ color: 0x16123a, roughness: 0.68 });
  makeBox(4.2, 0.24, 5.2, neonWall, 9.1, -3.62, 0, true);
  makeBox(4.2, 0.24, 5.2, neonWall, 9.1, -0.12, 0, true);
  makeBox(4.2, 3.5, 0.24, neonWall, 9.1, -1.75, -2.6, true);
  makeBox(4.2, 3.5, 0.24, neonWall, 9.1, -1.75, 2.6, true);
  makeBox(0.24, 3.5, 5.2, neonWall, 11.2, -1.75, 0, true);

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

  // פנים חדר הדיסקו הסודי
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

  const laserGrp = new THREE.Group(); laserGrp.position.set(9.1, -0.35, 0); laserGrp.visible = false; state.scene.add(laserGrp);
  const lasers = [0xec4899, 0x38bdf8, 0x22c55e, 0xa855f7].map((col, i) => {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.2, 10, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    beam.position.y = -1.6; beam.userData.ignoreRaycast = true;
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

  // ==========================================
  // 3. קומה 3 (y = 7.0): מרפסת תצפית + טלסקופ
  // ==========================================
  const scopeGrp = new THREE.Group(); scopeGrp.position.set(4.5, 7.0, 3.8); state.scene.add(scopeGrp);
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 1.38, 8), matteBlack);
    leg.position.set(Math.cos(ang) * 0.25, 0.65, Math.sin(ang) * 0.25);
    leg.rotation.z = Math.cos(ang) * 0.34; leg.rotation.x = -Math.sin(ang) * 0.34; scopeGrp.add(leg);
  }
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.058, 1.15, 18), new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.45, roughness: 0.2 }));
  tube.position.set(0, 1.44, 0); tube.rotation.x = Math.PI / 2 - 0.28; scopeGrp.add(tube);
  const scopeRim = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.01, 8, 18), goldMat);
  scopeRim.position.set(0, 1.60, 0.54); scopeRim.rotation.x = -0.28; scopeGrp.add(scopeRim);
  state.refs.telescope = scopeGrp;

  const obsSofa = makeRoundedBox(2.2, 0.34, 0.84, 0.06, linenMat, 3.8, 7.26, -4.65, { col: true });
  makeRoundedBox(2.2, 0.46, 0.18, 0.06, linenMat, 3.8, 7.58, -5.00);
  makeRoundedBox(1.1, 0.05, 0.62, 0.04, oak, 3.8, 7.42, -3.55, { col: true });
  for (const [lx, lz] of [[-0.45, -0.22], [0.45, -0.22], [-0.45, 0.22], [0.45, 0.22]]) makeBox(0.035, 0.40, 0.035, matteBlack, 3.8 + lx, 7.20, -3.55 + lz);
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 12), new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.85 }));
  lantern.position.set(3.8, 7.53, -3.55); state.scene.add(lantern);

  registerInteractable(obsSofa, '🔭 שב במרפסת התצפית', () => {
    sitPlayer({ seatPos: new THREE.Vector3(3.8, 8.15, -4.55), yaw: Math.PI, pitch: 0.12, toast: '🌌 נוף פנורמי מדהים מקומה 3' });
  }, 4.5);

  const bulbGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe8a3 });
  for (let i = 0; i < 9; i++) {
    const bx = 0.2 + i * 0.78, by = 9.75 - Math.sin((i / 8) * Math.PI) * 0.28;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), bulbGlowMat);
    b.position.set(bx, by, -5.82); state.scene.add(b);
  }
  buildPottedPlant(6.1, 7.0, -4.8, 1.15);
  buildPottedPlant(1.2, 7.0, -4.8, 1.05);

  // ==========================================
  // 4. גג (y = 10.5): ג׳קוזי ספא + פרגולה + מיטות שיזוף
  // ==========================================
  makeRoundedBox(2.96, 0.88, 2.96, 0.04, darkWood, 3.6, 10.94, -1.8, { col: true });
  makeRoundedBox(1.24, 0.34, 0.50, 0.02, oak, 1.98, 10.67, -1.8, { col: true });
  for (const [px, pz, rot] of [[3.6, -3.14, 0], [3.6, -0.46, 0], [4.94, -1.8, Math.PI / 2]]) {
    const headP = makeRoundedBox(0.46, 0.09, 0.16, 0.04, matteBlack, px, 11.41, pz); headP.rotation.y = rot;
  }
  for (const [px, pz] of [[1.95, -3.45], [5.25, -3.45], [1.95, -0.15], [5.25, -0.15]]) makeBox(0.14, 2.55, 0.14, darkWood, px, 11.77, pz, true);
  for (let i = 0; i < 8; i++) makeBox(3.5, 0.08, 0.12, oak, 3.6, 13.06, -3.35 + i * 0.44);

  const jWater = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.1, 2.44), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, transparent: true, opacity: 0.84 }));
  jWater.position.set(3.6, 11.32, -1.8); state.scene.add(jWater);

  const bubMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  for (let i = 0; i < 16; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), bubMat);
    b.position.set(3.6 + (Math.random() - 0.5) * 1.95, 11.36, -1.8 + (Math.random() - 0.5) * 1.95);
    state.scene.add(b); state.refs.jacuzziBubbles.push(b);
  }
  state.refs.jacuzziOn = true;
  registerInteractable(jWater, () => (state.refs.jacuzziOn ? '♨️ כבה בועות ג׳קוזי' : '♨️ הפעל ג׳קוזי'), () => { state.refs.jacuzziOn = !state.refs.jacuzziOn; });

  for (const lz of [2.1, 3.7]) {
    makeRoundedBox(1.88, 0.24, 0.74, 0.03, oak, 3.6, 10.64, lz, { col: true });
    const pad = makeRoundedBox(1.78, 0.09, 0.66, 0.04, linenMat, 3.6, 10.80, lz);
    makeRoundedBox(0.46, 0.09, 0.64, 0.04, oliveMat, 2.9, 10.94, lz, { rotZ: -0.42 });
    registerInteractable(pad, '☀️ שכב במיטת השיזוף', () => {
      sitPlayer({ seatPos: new THREE.Vector3(3.15, 11.24, lz), yaw: -Math.PI / 2, pitch: 0.45, isBed: true, toast: '☀️ תופס צבע על הגג!' });
    }, 4.5);
  }

  makeRoundedBox(0.46, 0.04, 0.46, 0.08, oak, 3.6, 10.92, 2.9);
  makeBox(0.06, 0.40, 0.06, matteBlack, 3.6, 10.70, 2.9);
  const drinkGrp = new THREE.Group(); drinkGrp.position.set(3.6, 10.94, 2.9); state.scene.add(drinkGrp);
  const dCup = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.034, 0.14, 14), new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.25 }));
  dCup.position.y = 0.07; drinkGrp.add(dCup);
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.20, 6), new THREE.MeshStandardMaterial({ color: 0xec4899 }));
  straw.position.set(0.015, 0.13, 0); straw.rotation.z = -0.22; drinkGrp.add(straw);
  registerInteractable(drinkGrp, '🍹 לגום שייק טרופי', () => { playSimpleTone(420, 620, 0.16, 0.07); showToast('🍹 מנגו-פסיפלורה קר על הגג! החיים הטובים'); }, 4.2);

  // ==========================================
  // 5. חצר מגודרת, בריכה, מנגל וטרמפולינה
  // ==========================================
  const grassMat = new THREE.MeshStandardMaterial({ map: createTex('grass', 1, 1), roughness: 0.95 });
  const addGrassRect = (x1, x2, z1, z2) => {
    const w = x2 - x1, d = z2 - z1, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    const geo = new THREE.PlaneGeometry(w, d);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (cx + pos.getX(i)) / 3.4, (cz - pos.getY(i)) / 3.4);
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, grassMat);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(cx, -0.02, cz); mesh.receiveShadow = true; state.scene.add(mesh);
  };
  addGrassRect(-17, 17, 6.0, 17);
  addGrassRect(-17, 17, -17, -6.0);
  addGrassRect(-17, -7.0, -6.0, 6.0);
  addGrassRect(7.0, 17, -6.0, 6.0);

  for (const [fx, fz, fw, fd] of [[0, 16, 32, 0.35], [0, -16, 32, 0.35], [16, 0, 0.35, 32], [-16, 0, 0.35, 32]]) {
    makeBox(fw, 0.55, fd, concrete, fx, 0.275, fz, true, true);
    makeBox(fw, 1.48, fd * 0.65, darkWood, fx, 1.29, fz, true, true);
  }

  const bushMat = new THREE.MeshStandardMaterial({ color: 0x26592a, roughness: 0.9 });
  for (let p = -14; p <= 14; p += 4) {
    makeBox(0.16, 2.1, 0.4, metal, p, 1.05, 16, false, false);
    makeBox(0.16, 2.1, 0.4, metal, p, 1.05, -16, false, false);
    makeBox(0.4, 2.1, 0.16, metal, 16, 1.05, p, false, false);
    makeBox(0.4, 2.1, 0.16, metal, -16, 1.05, p, false, false);
    if (Math.abs(p) > 3) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), bushMat);
      b.position.set(p, 0.4, -15.2); state.scene.add(b);
    }
  }
  buildTree(-13.2, -12.8, 1.15);
  buildTree(-13.2, 3.5, 1.0);
  buildTree(13.2, -12.5, 1.1);
  buildTree(-13.5, 14.0, 0.9);

  for (let i = 0; i < 6; i++) makeRoundedBox(2.2, 0.06, 1.15, 0.04, concrete, 2.0, 0.02, 7.1 + i * 1.45);

  const trampX = -10.5, trampZ = 10.5;
  const tramp = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.12, 24), new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 }));
  tramp.position.set(trampX, 0.56, trampZ); state.scene.add(tramp);
  const trampRing = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.13, 10, 28), new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5 }));
  trampRing.rotation.x = Math.PI / 2; trampRing.position.set(trampX, 0.59, trampZ); state.scene.add(trampRing);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.56, 8), chrome);
    leg.position.set(trampX + Math.cos(a) * 1.82, 0.28, trampZ + Math.sin(a) * 1.82); state.scene.add(leg);
  }
  state.refs.trampoline = { x: trampX, z: trampZ, r: 1.95 };

  makeBox(8.0, 0.26, 5.2, tile, 1.75, 0.13, -10.85, false);
  const poolW = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.4), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.8, roughness: 0.14 }));
  poolW.rotation.x = -Math.PI / 2; poolW.position.set(1.75, 0.27, -10.85); state.scene.add(poolW);
  for (const lx of [4.8, 5.25]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 8), chrome);
    rail.position.set(lx, 0.6, -8.55); state.scene.add(rail);
  }
  makeBox(0.45, 0.025, 0.06, chrome, 5.025, 0.42, -8.55);

  const floatie = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.14, 12, 24), new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.3 }));
  floatie.rotation.x = Math.PI / 2; floatie.position.set(0.6, 0.32, -11.1); state.scene.add(floatie);
  addUpdater((dt, t) => {
    floatie.position.y = 0.32 + Math.sin(t * 2.2) * 0.03;
    floatie.position.x = 0.6 + Math.sin(t * 0.5) * 0.45;
    floatie.rotation.z = Math.sin(t * 1.4) * 0.12;
  });
  state.refs.pool = { mesh: poolW, minX: -1.8, maxX: 5.3, minZ: -13.0, maxZ: -8.7 };

  const gx = -5.5, gz = -10.5;
  makeRoundedBox(1.18, 0.88, 0.68, 0.02, matteBlack, gx, 0.44, gz, { col: true });
  makeBox(1.18, 0.36, 0.06, matteBlack, gx, 1.06, gz - 0.31);
  const coals = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.07, 0.52), new THREE.MeshStandardMaterial({ color: 0x451a03, emissive: 0xea580c, emissiveIntensity: 0.9 }));
  coals.position.set(gx, 0.90, gz); state.scene.add(coals);
  for (let i = 0; i < 8; i++) makeBox(0.014, 0.012, 0.50, chrome, gx - 0.42 + i * 0.12, 0.945, gz, false, false);

  const burgerMat = new THREE.MeshStandardMaterial({ color: 0x5c2c0e, roughness: 0.85 });
  const burgersGrp = new THREE.Group(); state.scene.add(burgersGrp);
  [-0.24, 0.02, 0.28].forEach(ox => {
    const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.082, 0.032, 12), burgerMat);
    patty.position.set(gx + ox, 0.968, gz + 0.04); burgersGrp.add(patty);
  });

  const bbqSmoke = [];
  const bbqSmokeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.32, depthWrite: false });
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), bbqSmokeMat);
    s.userData.ignoreRaycast = true; state.scene.add(s); bbqSmoke.push(s);
  }

  let grillOn = true;
  registerInteractable(coals, () => (grillOn ? '🥩 כבה מנגל' : '🔥 הדלק מנגל'), () => {
    grillOn = !grillOn;
    coals.material.emissiveIntensity = grillOn ? 0.9 : 0.0;
    bbqSmoke.forEach(s => { s.visible = grillOn; });
    showToast(grillOn ? '🔥 המנגל דולק! ריח של על האש בכל החצר' : '🥩 המנגל כובה');
  });

  registerInteractable(burgersGrp, '🍔 טעם המבורגר מהאש', () => {
    if (!grillOn) { showToast('🥶 ההמבורגר עוד קר — הדלק קודם את המנגל!'); return; }
    playSimpleTone(320, 480, 0.14, 0.08); showToast('🍔 מממ... עשוי מדיום-וול על הגחלים! תענוג');
  }, 4.2);

  addUpdater((dt, t) => {
    if (!grillOn) return;
    bbqSmoke.forEach((s, i) => {
      const p = (t * 0.4 + i * 0.2) % 1;
      s.position.set(gx + Math.sin(t * 2 + i * 1.4) * 0.18, 1.05 + p * 0.95, gz + Math.cos(t * 1.5 + i) * 0.12);
      s.scale.setScalar(0.5 + p * 1.2);
    });
  });

  const gBench = makeRoundedBox(1.55, 0.08, 0.48, 0.02, oak, -2.8, 0.46, -10.8, { col: true });
  makeRoundedBox(1.55, 0.42, 0.07, 0.02, oak, -2.8, 0.72, -11.02);
  for (const lx of [-0.66, 0.66]) makeBox(0.06, 0.44, 0.42, matteBlack, -2.8 + lx, 0.22, -10.8);
  registerInteractable(gBench, '🪑 שב על ספסל הגינה', () => {
    sitPlayer({ seatPos: new THREE.Vector3(-2.8, 1.18, -10.75), yaw: -Math.PI / 2, pitch: 0, toast: '🌳 נחים בגינה מול הבריכה' });
  }, 4.5);
}
