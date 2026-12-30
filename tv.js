import {
  THREE, state, registerInteractable, addUpdater, showToast
} from './engine.js';

function rRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

function createTvAudioEngine() {
  let ctx = null, masterGain = null, noiseBuf = null, ambFilter = null, ambGain = null, ambStarted = false, crowdBoost = 0;

  const ensure = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      if (!ctx) {
        ctx = new AudioCtx();
        masterGain = ctx.createGain(); masterGain.gain.value = 0; masterGain.connect(ctx.destination);
        const len = Math.floor(ctx.sampleRate * 1.6);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        ambFilter = ctx.createBiquadFilter(); ambFilter.type = 'lowpass'; ambFilter.frequency.value = 400;
        ambGain = ctx.createGain(); ambGain.gain.value = 0;
        ambFilter.connect(ambGain); ambGain.connect(masterGain);
      }
      if (ctx.state === 'suspended') ctx.resume();
      if (!ambStarted) {
        const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
        src.connect(ambFilter); src.start(); ambStarted = true;
      }
      return true;
    } catch (_) { return false; }
  };

  const tone = (f1, f2, dur, vol, type = 'sine', delay = 0, direct = false) => {
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = type; osc.frequency.setValueAtTime(f1, now);
      if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + Math.min(0.015, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain); gain.connect(direct ? ctx.destination : masterGain);
      osc.start(now); osc.stop(now + dur + 0.03);
    } catch (_) {}
  };

  const noiseBurst = (dur, freq, q, vol, type = 'bandpass', direct = false) => {
    if (!ctx || !noiseBuf) return;
    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = noiseBuf;
      const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.setValueAtTime(freq, now); flt.Q.setValueAtTime(q, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now); gain.gain.linearRampToValueAtTime(vol, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(flt); flt.connect(gain); gain.connect(direct ? ctx.destination : masterGain);
      src.start(now, Math.random() * 0.8, dur + 0.02);
    } catch (_) {}
  };

  return {
    unlock: ensure,
    setChannel: (ch) => {
      if (!ensure()) return;
      if (ch === 0) {
        tone(680, 120, 0.22, 0.06, 'sine', 0, true);
        noiseBurst(0.06, 1800, 1.5, 0.04, 'bandpass', true);
        ambGain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
        return;
      }
      if (ch === 6) {
        ambGain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
        [261.63, 329.63, 392.0, 523.25].forEach((f, i) => tone(f, f, 0.42, 0.08, 'triangle', i * 0.075, true));
        return;
      }
      noiseBurst(0.11, 2100, 0.9, 0.26, 'bandpass');
      if (ch === 1) {
        ambGain.gain.setTargetAtTime(0.0, ctx.currentTime, 0.08);
        [523.25, 659.25, 783.99, 659.25, 1046.5].forEach((f, i) => {
          tone(f, f, i === 4 ? 0.36 : 0.14, 0.22, 'triangle', 0.08 + i * 0.095);
          if (i === 4) tone(f / 2, f / 2, 0.4, 0.14, 'sawtooth', 0.08 + i * 0.095);
        });
      } else if (ch === 2) {
        ambFilter.type = 'bandpass'; ambFilter.frequency.setTargetAtTime(860, ctx.currentTime, 0.15);
        ambFilter.Q.setTargetAtTime(0.65, ctx.currentTime, 0.1); ambGain.gain.setTargetAtTime(0.16, ctx.currentTime, 0.2);
        tone(2450, 2680, 0.14, 0.12, 'sine', 0.12); tone(2680, 2400, 0.12, 0.12, 'sine', 0.27);
      } else if (ch === 3) {
        ambFilter.type = 'lowpass'; ambFilter.frequency.setTargetAtTime(320, ctx.currentTime, 0.2);
        ambFilter.Q.setTargetAtTime(0.7, ctx.currentTime, 0.1); ambGain.gain.setTargetAtTime(0.28, ctx.currentTime, 0.35);
      } else if (ch === 4) {
        ambFilter.type = 'highpass'; ambFilter.frequency.setTargetAtTime(3400, ctx.currentTime, 0.15);
        ambFilter.Q.setTargetAtTime(0.8, ctx.currentTime, 0.1); ambGain.gain.setTargetAtTime(0.11, ctx.currentTime, 0.2);
        [392, 493.88, 587.33, 783.99].forEach((f, i) => tone(f, f, 0.16, 0.16, 'triangle', 0.06 + i * 0.08));
      } else if (ch === 5) {
        ambFilter.type = 'lowpass'; ambFilter.frequency.setTargetAtTime(190, ctx.currentTime, 0.2);
        ambFilter.Q.setTargetAtTime(1.5, ctx.currentTime, 0.1); ambGain.gain.setTargetAtTime(0.24, ctx.currentTime, 0.25);
        tone(110, 220, 0.45, 0.18, 'sawtooth', 0.08); tone(330, 440, 0.4, 0.12, 'triangle', 0.18);
      }
    },
    updateVolume: (ch, active, dt) => {
      if (!ctx || !masterGain) return;
      const p = state.player.pos;
      const dist = Math.hypot(p.x - 6.74, p.z - 3.1), dy = Math.abs(p.y);
      const floorAtten = dy < 1.8 ? 1.0 : Math.max(0, 1 - (dy - 1.8) * 0.5);
      const distAtten = dist <= 4.0 ? 1.0 : Math.max(0, 1 - (dist - 4.0) / 8.5);
      masterGain.gain.setTargetAtTime(active && ch > 0 && ch < 6 ? 0.30 * floorAtten * distAtten : 0, ctx.currentTime, 0.08);
      if (crowdBoost > 0) {
        crowdBoost = Math.max(0, crowdBoost - dt);
        if (ch === 2) ambGain.gain.setTargetAtTime(0.16 + Math.min(1, crowdBoost) * 0.42, ctx.currentTime, 0.12);
      }
    },
    playAnchorSyllable: () => { const f = 185 + Math.random() * 145; tone(f, f * (0.88 + Math.random() * 0.28), 0.075, 0.16, 'triangle'); tone(f * 2, f * 1.9, 0.05, 0.05, 'sine'); },
    playStudioTick: () => noiseBurst(0.02, 4200, 3.0, 0.06, 'bandpass'),
    playKick: () => tone(155, 52, 0.11, 0.24, 'sine'),
    playWhistle: () => { tone(2550, 2720, 0.11, 0.14, 'sine', 0); tone(2700, 2480, 0.18, 0.14, 'sine', 0.12); },
    playGoal: () => {
      crowdBoost = 2.6;
      tone(220, 220, 0.65, 0.24, 'sawtooth', 0); tone(277.18, 277.18, 0.65, 0.2, 'sawtooth', 0);
      tone(329.63, 329.63, 0.65, 0.2, 'sawtooth', 0); tone(440, 440, 0.72, 0.16, 'triangle', 0.12);
      tone(2600, 2400, 0.28, 0.1, 'sine', 0.02);
    },
    playBubble: () => { const f = 260 + Math.random() * 180; tone(f, f * 2.15, 0.09, 0.12, 'sine'); },
    playAquaNote: (freq) => { tone(freq, freq, 0.75, 0.11, 'sine'); tone(freq * 2, freq * 2, 0.3, 0.035, 'triangle'); },
    playSonar: () => { tone(1320, 1320, 0.48, 0.13, 'sine'); tone(1320, 1320, 0.25, 0.04, 'sine', 0.22); },
    playWhaleSong: () => { tone(230, 142, 1.35, 0.15, 'sine', 0); tone(142, 196, 1.15, 0.12, 'sine', 1.3); tone(196, 130, 1.0, 0.10, 'sine', 2.4); },
    playChop: () => { tone(260, 110, 0.045, 0.18, 'triangle'); noiseBurst(0.035, 1900, 1.8, 0.14, 'bandpass'); },
    playPanFlip: () => { tone(240, 560, 0.18, 0.14, 'sine'); noiseBurst(0.14, 3800, 1.2, 0.16, 'highpass'); },
    playChefNote: (freq, bassFreq) => { tone(freq, freq, 0.26, 0.10, 'triangle'); if (bassFreq) tone(bassFreq, bassFreq, 0.24, 0.09, 'sine'); },
    playLaser: () => { tone(1150, 240, 0.16, 0.16, 'sawtooth'); tone(1600, 420, 0.12, 0.08, 'square'); },
    playExplosion: () => { tone(120, 32, 0.36, 0.26, 'sawtooth'); noiseBurst(0.32, 320, 0.9, 0.28, 'lowpass'); },
    playSciFiPulse: (bassFreq, arpFreq) => { tone(bassFreq, bassFreq, 0.20, 0.13, 'sawtooth'); if (arpFreq) tone(arpFreq, arpFreq, 0.16, 0.07, 'triangle'); }
  };
}

export function initTV() {
  if (!state.refs?.tvScreen || !state.refs?.tvMat) return;

  const W = 480, H = 270;
  const tvCv = document.createElement('canvas'); tvCv.width = W; tvCv.height = H;
  const tctx = tvCv.getContext('2d');
  const tvTex = new THREE.CanvasTexture(tvCv); tvTex.colorSpace = THREE.SRGBColorSpace;
  state.refs.tvMat.map = tvTex; state.refs.tvMat.color.setHex(0xffffff);

  const tvAudio = createTvAudioEngine();

  // קונסולת HouseStation 5 פיזית על המזנון (מוכנה למשחק הגדול הבא)
  const consoleGrp = new THREE.Group(); consoleGrp.position.set(6.55, 0.58, 3.86); state.scene.add(consoleGrp);
  const cWhite = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
  const cBlack = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
  const cLedMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
  const cCore = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.068, 0.30), cBlack); cCore.position.y = 0.036; cCore.castShadow = true; consoleGrp.add(cCore);
  const cTop = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.014, 0.32), cWhite); cTop.position.y = 0.072; consoleGrp.add(cTop);
  const cBot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.012, 0.32), cWhite); cBot.position.y = 0.006; consoleGrp.add(cBot);
  const cLed = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.01, 0.24), cLedMat); cLed.position.set(-0.125, 0.056, 0); consoleGrp.add(cLed);

  const CH_NAMES = ['כבוי', '1 · חדשות הערב', '2 · גמר הגביע', '3 · עולם המצולות', '4 · שף על האש', '5 · המרדף הגלקטי', 'HDMI · HouseStation 5'];

  let ch = 0, osdTimer = 0, powerOnAnim = 0, powerOffAnim = 0, noRemoteIdx = 0;
  let tvDirty = true;
  let lastOffKey = '';

  const noRemoteQuips = [
    '📺 הכפתורים בצד תקועים — צריך שלט',
    '📺 ניסית ללחוץ על המסך. הוא לא טאץ׳',
    '📺 מבט נחוש בטלוויזיה לא באמת מדליק אותה',
    '📺 בלי שלט אי אפשר לזפזפ... כדאי לחפש אותו בבית'
  ];

  let voiceTimer = 0, tickTimer = 0, bubbleTimer = 0, noteTimer = 0, lastSubCycle = -1, lastWhaleCycle = -1, noteIdx = 0;
  const aquaScale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 392.0, 329.63];

  let chefMusicTimer = 0, chefNoteIdx = 0, chopTimer = 0, lastFlipCycle = -1;
  const chefWaltz = [[523.25, 130.81], [659.25, 0], [783.99, 0], [587.33, 146.83], [698.46, 0], [880.0, 0], [659.25, 164.81], [783.99, 0], [659.25, 0], [587.33, 196.0], [493.88, 0], [392.0, 0]];
  const chefCaptions = [
    'שלב 1: מקפיצים בביטחון כאילו יודעים מה עושים',
    'שלב 2: אם זה נשרף — קוראים לזה "מקורמל"',
    'שלב 3: מוסיפים פפריקה, ועוד קצת פפריקה',
    'שלב 4: בתיאבון! (את הכלים מישהו אחר ישטוף)'
  ];

  const scifi = {
    pulseTimer: 0, pulseIdx: 0, laserTimer: 1.2, lasers: [], booms: [],
    enemies: [{ x: 360, y: 100, vx: -58, r: 16, type: 'ufo' }, { x: 460, y: 168, vx: -72, r: 14, type: 'rock' }, { x: 540, y: 132, vx: -64, r: 15, type: 'ufo' }]
  };
  const scifiBass = [110, 110, 130.81, 110, 98, 98, 110, 146.83];
  const scifiArp = [440, 523.25, 659.25, 523.25, 392, 493.88, 587.33, 659.25];
  const scifiSubs = ['"קפטן! שדה אסטרואידים ישר לפנינו!"', '"תחזיקו חזק — מפעילים מנועי על-חלל!"', '"לייזר ירוק? לא, זה בטוח סתם בלון מזג אוויר..."', '"פגיעה ישירה! הם חוזרים לשבתאי!"'];

  const updateSciFi = (dt, t, soundOn) => {
    const shipY = 135 + Math.sin(t * 2.1) * 44;
    scifi.pulseTimer -= dt;
    if (scifi.pulseTimer <= 0) {
      scifi.pulseTimer = 0.24;
      if (soundOn) tvAudio.playSciFiPulse(scifiBass[scifi.pulseIdx % scifiBass.length], scifiArp[scifi.pulseIdx % scifiArp.length]);
      scifi.pulseIdx++;
    }
    scifi.laserTimer -= dt;
    if (scifi.laserTimer <= 0) {
      scifi.laserTimer = 0.95 + Math.random() * 0.65;
      scifi.lasers.push({ x: 104, y: shipY, vx: 320 });
      if (soundOn) tvAudio.playLaser();
    }
    for (let i = scifi.lasers.length - 1; i >= 0; i--) {
      const l = scifi.lasers[i]; l.x += l.vx * dt; let hit = false;
      for (const en of scifi.enemies) {
        if (Math.hypot(l.x - en.x, l.y - en.y) < en.r + 12) {
          scifi.booms.push({ x: en.x, y: en.y, age: 0 });
          en.x = W + 40 + Math.random() * 140; en.y = 74 + Math.random() * 118; en.type = Math.random() < 0.55 ? 'ufo' : 'rock';
          hit = true; if (soundOn) tvAudio.playExplosion(); break;
        }
      }
      if (hit || l.x > W + 20) scifi.lasers.splice(i, 1);
    }
    for (const en of scifi.enemies) {
      en.x += en.vx * dt;
      if (en.type === 'ufo') en.y += Math.sin(t * 4 + en.x * 0.04) * 28 * dt;
      if (en.x < -30) { en.x = W + 30 + Math.random() * 100; en.y = 74 + Math.random() * 118; }
    }
    for (let i = scifi.booms.length - 1; i >= 0; i--) { scifi.booms[i].age += dt; if (scifi.booms[i].age > 0.55) scifi.booms.splice(i, 1); }
  };

  const match = {
    redScore: 0, blueScore: 0, clockSec: 0, phase: 'play', phaseTimer: 0, playDuration: 8.5, scorer: 'red',
    ballX: 240, ballY: 162, startX: 240, startY: 162, targetX: 240, targetY: 162, stepIdx: 0, passTimer: 0, passDur: 1.35, trail: [], confetti: [],
    players: [
      { team: 'red', bx: 88, by: 160, x: 88, y: 160 }, { team: 'red', bx: 175, by: 112, x: 175, y: 112 }, { team: 'red', bx: 195, by: 210, x: 195, y: 210 },
      { team: 'blue', bx: 392, by: 160, x: 392, y: 160 }, { team: 'blue', bx: 305, by: 114, x: 305, y: 114 }, { team: 'blue', bx: 285, by: 208, x: 285, y: 208 }
    ]
  };
  const resetKickoff = () => {
    match.phase = 'play'; match.phaseTimer = 0; match.stepIdx = 0; match.playDuration = 7.5 + Math.random() * 3.5;
    match.scorer = Math.random() < 0.5 ? 'red' : 'blue'; match.ballX = match.startX = 240; match.ballY = match.startY = 160;
    match.passTimer = 0; match.passDur = 1.1; match.targetX = match.scorer === 'red' ? 280 : 200; match.targetY = 100 + Math.random() * 120;
    match.trail = []; match.confetti = [];
  };
  resetKickoff();

  const updateMatch = (dt, soundOn) => {
    match.clockSec += dt * 4; if (match.clockSec >= 5400) match.clockSec = 0;
    if (match.phase === 'goal') {
      match.phaseTimer -= dt; match.confetti.forEach(c => { c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; });
      if (match.phaseTimer <= 0) { resetKickoff(); if (soundOn) tvAudio.playWhistle(); }
      return;
    }
    match.phaseTimer += dt; match.passTimer += dt;
    const u = Math.min(1, match.passTimer / match.passDur), ease = 1 - Math.pow(1 - u, 2);
    match.ballX = match.startX + (match.targetX - match.startX) * ease;
    match.ballY = match.startY + (match.targetY - match.startY) * ease;
    match.trail.push({ x: match.ballX, y: match.ballY }); if (match.trail.length > 7) match.trail.shift();
    if (u >= 1) {
      match.stepIdx++; match.startX = match.ballX; match.startY = match.ballY; match.passTimer = 0;
      if (match.phaseTimer >= match.playDuration) {
        match.targetX = match.scorer === 'red' ? 446 : 34; match.targetY = 142 + Math.random() * 36; match.passDur = 0.62; match.playDuration = 999;
        if (soundOn) tvAudio.playKick();
      } else if (match.playDuration === 999) {
        match.phase = 'goal'; match.phaseTimer = 3.2; if (match.scorer === 'red') match.redScore++; else match.blueScore++;
        match.confetti = [];
        const cols = ['#facc15', '#ef4444', '#38bdf8', '#22c55e', '#f472b6', '#ffffff'];
        for (let i = 0; i < 36; i++) match.confetti.push({ x: 60 + Math.random() * (W - 120), y: -10 - Math.random() * 60, vx: (Math.random() - 0.5) * 65, vy: 65 + Math.random() * 95, col: cols[i % cols.length], rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 8 });
        if (soundOn) tvAudio.playGoal();
      } else {
        const dir = match.scorer === 'red' ? 1 : -1, prog = Math.min(1, match.phaseTimer / match.playDuration);
        match.targetX = Math.max(76, Math.min(404, 240 + dir * (40 + prog * 135) + (Math.random() - 0.5) * 80));
        match.targetY = 86 + Math.random() * 145; match.passDur = 0.78 + Math.random() * 0.45;
        if (soundOn) tvAudio.playKick();
      }
    }
    match.players.forEach((pl, i) => {
      const pull = (i === 0 || i === 3) ? 0.16 : 0.42;
      let tx = pl.bx * (1 - pull) + match.ballX * pull, ty = pl.by * (1 - pull) + match.ballY * pull;
      if (i === 0) tx = Math.min(110, Math.max(46, tx)); if (i === 3) tx = Math.max(370, Math.min(434, tx));
      pl.x += (tx - pl.x) * Math.min(1, dt * 3.8); pl.y += (ty - pl.y) * Math.min(1, dt * 3.8);
    });
  };

  const launchConsole = () => {
    if (!state.powerOn) { showToast('🔌 אין חשמל לקונסולה!'); return; }
    if (ch === 0) powerOnAnim = 1.0;
    ch = 6; osdTimer = 2.4; tvDirty = true; lastOffKey = '';
    cLedMat.color.setHex(0x38bdf8);
    tvAudio.setChannel(6);
    showToast('🎮 HouseStation 5 נדלקה — אין דיסק משחק בכונן כרגע (הארקייד במרתף מחכה!)');
  };

  const tvCtrl = {
    nextChannel: () => {
      if (!state.powerOn) { showToast('🔌 אין חשמל לטלוויזיה'); return; }
      const prev = ch;
      ch = ch === 6 ? 1 : (ch + 1) % 6;
      osdTimer = 2.6; tvDirty = true; lastOffKey = '';
      if (prev === 0 && ch > 0) powerOnAnim = 1.0;
      if (prev > 0 && ch === 0) powerOffAnim = 1.0;
      cLedMat.color.setHex(0x334155);
      tvAudio.setChannel(ch);
      showToast(ch === 0 ? '📺 הטלוויזיה כובתה' : `📺 ערוץ ${CH_NAMES[ch]}`);
    },
    gameAction: () => launchConsole(),
    getChannel: () => ch
  };
  state.refs.tvCtrl = tvCtrl;

  registerInteractable(
    consoleGrp,
    () => (state.heldItem?.tag === 'gamepad' ? '🎮 הדלק HouseStation 5' : '🎮 HouseStation 5'),
    () => {
      if (state.heldItem?.tag === 'gamepad') launchConsole();
      else showToast('🎮 צריך שלט גיימינג כדי להדליק את הקונסולה');
    },
    4.5
  );

  registerInteractable(
    state.refs.tvScreen,
    () => {
      if (state.heldItem?.tag === 'tv_remote') return ch === 0 ? '📺 הדלק טלוויזיה' : `📺 החלף ערוץ (${CH_NAMES[ch]})`;
      if (state.heldItem?.tag === 'gamepad') return '🎮 עבור ל-HouseStation 5';
      return '📺 טלוויזיה';
    },
    () => {
      if (state.heldItem?.tag === 'tv_remote') tvCtrl.nextChannel();
      else if (state.heldItem?.tag === 'gamepad') launchConsole();
      else { showToast(noRemoteQuips[noRemoteIdx % noRemoteQuips.length]); noRemoteIdx++; }
    },
    6.5
  );

  const drawChannel1News = (t) => {
    const isSpeaking = (t % 3.8) < 2.65, storyIdx = Math.floor(t / 7) % 4;
    const bg = tctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0b1933'); bg.addColorStop(0.55, '#1e3a8a'); bg.addColorStop(1, '#0f172a');
    tctx.fillStyle = bg; tctx.fillRect(0, 0, W, H);
    tctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    for (let i = 0; i < 6; i++) tctx.fillRect(((i * 88 + t * 14) % (W + 60)) - 30, 0, 14, H - 36);

    const px = 22, py = 46, pw = 212, ph = 148;
    tctx.fillStyle = '#020617'; rRect(tctx, px - 4, py - 4, pw + 8, ph + 8, 8); tctx.fill();
    tctx.strokeStyle = '#38bdf8'; tctx.lineWidth = 2.5; rRect(tctx, px - 4, py - 4, pw + 8, ph + 8, 8); tctx.stroke();

    tctx.save(); tctx.beginPath(); tctx.rect(px, py, pw, ph); tctx.clip();
    if (storyIdx === 0) {
      tctx.fillStyle = '#d6b084'; tctx.fillRect(px, py, pw, ph);
      tctx.fillStyle = '#475569'; for (let i = 0; i < 5; i++) tctx.fillRect(px, py + i * 32, pw, 2);
      tctx.fillStyle = '#1e293b'; tctx.fillRect(px + 158, py + 44, 24, 62);
      const cyc = (t * 0.9) % 2, rx = cyc < 1 ? px + 40 + cyc * 94 : px + 134 - (cyc - 1) * 94, bump = Math.abs(cyc - 1) < 0.1;
      tctx.fillStyle = bump ? '#ef4444' : '#0f172a'; tctx.beginPath(); tctx.arc(rx, py + 76, 24, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = '#38bdf8'; tctx.fillRect(rx - 6, py + 62, 12, 5);
      if (bump) { tctx.fillStyle = '#facc15'; tctx.font = 'bold 28px sans-serif'; tctx.textAlign = 'center'; tctx.direction = 'ltr'; tctx.fillText('!', px + 148, py + 40); }
      tctx.fillStyle = 'rgba(15,23,42,0.86)'; tctx.fillRect(px, py + ph - 30, pw, 30);
      tctx.fillStyle = '#fef08a'; tctx.font = 'bold 14px sans-serif'; tctx.direction = 'rtl'; tctx.textAlign = 'center';
      tctx.fillText('רומבה נתקע שוב בסלון', px + pw / 2, py + ph - 10);
    } else if (storyIdx === 1) {
      const ig = tctx.createLinearGradient(px, py, px, py + ph); ig.addColorStop(0, '#0284c7'); ig.addColorStop(1, '#e0f2fe');
      tctx.fillStyle = ig; tctx.fillRect(px, py, pw, ph);
      tctx.fillStyle = '#ffffff';
      for (let i = 0; i < 16; i++) {
        tctx.beginPath(); tctx.arc(px + ((i * 31 + Math.sin(t * 2 + i) * 12) % pw), py + ((t * (28 + (i % 4) * 8) + i * 19) % (ph - 30)), 3 + (i % 2) * 1.5, 0, Math.PI * 2); tctx.fill();
      }
      const fx = px + pw / 2 + Math.sin(t * 36) * 3, fy = py + 62;
      tctx.fillStyle = '#7dd3fc'; tctx.beginPath(); tctx.arc(fx, fy, 30, 0, Math.PI * 2); tctx.fill();
      tctx.strokeStyle = '#0c4a6e'; tctx.lineWidth = 3; tctx.stroke();
      tctx.fillStyle = '#0f172a';
      tctx.beginPath(); tctx.arc(fx - 10, fy - 6, 4, 0, Math.PI * 2); tctx.fill();
      tctx.beginPath(); tctx.arc(fx + 10, fy - 6, 4, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = '#ffffff'; tctx.fillRect(fx - 12, fy + 8, 24, 9);
      tctx.fillStyle = 'rgba(15,23,42,0.86)'; tctx.fillRect(px, py + ph - 30, pw, 30);
      tctx.fillStyle = '#7dd3fc'; tctx.font = 'bold 14px sans-serif'; tctx.direction = 'rtl'; tctx.textAlign = 'center';
      tctx.fillText('אזהרת קור מאזור המקפיא', px + pw / 2, py + ph - 10);
    } else if (storyIdx === 2) {
      tctx.fillStyle = '#0f172a'; tctx.fillRect(px, py, pw, ph);
      tctx.fillStyle = '#fef9c3'; for (let i = 0; i < 12; i++) tctx.fillRect(px + (i * 43) % pw, py + (i * 23) % 75, 2, 2);
      const ux = px + pw / 2 + Math.sin(t * 2.1) * 44, uy = py + 42 + Math.cos(t * 3.4) * 6;
      tctx.fillStyle = 'rgba(34, 197, 94, 0.28)';
      tctx.beginPath(); tctx.moveTo(ux - 14, uy + 8); tctx.lineTo(ux + 14, uy + 8); tctx.lineTo(ux + 38, py + ph - 30); tctx.lineTo(ux - 38, py + ph - 30); tctx.fill();
      tctx.fillStyle = '#94a3b8'; tctx.beginPath(); tctx.ellipse(ux, uy, 28, 9, 0, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = '#38bdf8'; tctx.beginPath(); tctx.arc(ux, uy - 4, 12, Math.PI, 0); tctx.fill();
      tctx.fillStyle = '#1e293b'; tctx.fillRect(px + 20, py + 95, 36, 30); tctx.fillRect(px + 135, py + 86, 48, 40);
      tctx.fillStyle = 'rgba(15,23,42,0.86)'; tctx.fillRect(px, py + ph - 30, pw, 30);
      tctx.fillStyle = '#4ade80'; tctx.font = 'bold 14px sans-serif'; tctx.direction = 'rtl'; tctx.textAlign = 'center';
      tctx.fillText('אור ירוק נצפה מעל הבית', px + pw / 2, py + ph - 10);
    } else {
      const isNight = state.timeMode === 'night', isSunset = state.timeMode === 'sunset';
      const wg = tctx.createLinearGradient(px, py, px, py + ph);
      if (isNight) { wg.addColorStop(0, '#0f172a'); wg.addColorStop(1, '#1e293b'); }
      else if (isSunset) { wg.addColorStop(0, '#9a3412'); wg.addColorStop(1, '#f59e0b'); }
      else { wg.addColorStop(0, '#0284c7'); wg.addColorStop(1, '#7dd3fc'); }
      tctx.fillStyle = wg; tctx.fillRect(px, py, pw, ph);
      tctx.fillStyle = isNight ? '#e2e8f0' : '#facc15'; tctx.beginPath(); tctx.arc(px + 54, py + 58, 26 + Math.sin(t * 2) * 2, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = '#ffffff'; tctx.font = 'bold 34px sans-serif'; tctx.direction = 'ltr'; tctx.textAlign = 'center';
      tctx.fillText(isNight ? '18°C' : (isSunset ? '22°C' : '26°C'), px + 142, py + 70);
      tctx.fillStyle = 'rgba(15,23,42,0.86)'; tctx.fillRect(px, py + ph - 30, pw, 30);
      tctx.fillStyle = '#fef08a'; tctx.font = 'bold 14px sans-serif'; tctx.direction = 'rtl'; tctx.textAlign = 'center';
      tctx.fillText(isNight ? 'תחזית: לילה בהיר לתצפית' : (isSunset ? 'תחזית: שקיעה חמה לקמין' : 'תחזית: יום מושלם לבריכה'), px + pw / 2, py + ph - 10);
    }
    tctx.restore();

    const ax = 352, ay = 94, headBob = isSpeaking ? Math.sin(t * 14) * 2.5 : 0;
    tctx.fillStyle = '#0f172a'; rRect(tctx, ax - 38, ay + 16, 76, 80, 12); tctx.fill();
    tctx.fillStyle = '#1e293b'; rRect(tctx, ax - 54, ay + 42 + headBob * 0.4, 108, 86, 20); tctx.fill();
    tctx.fillStyle = '#f8fafc'; tctx.beginPath(); tctx.moveTo(ax - 18, ay + 42); tctx.lineTo(ax + 18, ay + 42); tctx.lineTo(ax, ay + 84); tctx.fill();
    tctx.fillStyle = '#dc2626'; tctx.beginPath(); tctx.moveTo(ax - 6, ay + 44); tctx.lineTo(ax + 6, ay + 44); tctx.lineTo(ax + 9, ay + 84); tctx.lineTo(ax, ay + 96); tctx.lineTo(ax - 9, ay + 84); tctx.fill();
    tctx.fillStyle = '#f1c27d'; tctx.beginPath(); tctx.arc(ax, ay + headBob, 34, 0, Math.PI * 2); tctx.fill();
    tctx.fillStyle = '#292524'; tctx.beginPath(); tctx.arc(ax, ay - 6 + headBob, 35, Math.PI, Math.PI * 2); tctx.fill();
    const blinking = (t % 4.1) > 3.96;
    tctx.fillStyle = '#0f172a';
    if (blinking) { tctx.fillRect(ax - 17, ay - 4 + headBob, 11, 2.5); tctx.fillRect(ax + 6, ay - 4 + headBob, 11, 2.5); }
    else { tctx.beginPath(); tctx.arc(ax - 12, ay - 4 + headBob, 4, 0, Math.PI * 2); tctx.fill(); tctx.beginPath(); tctx.arc(ax + 12, ay - 4 + headBob, 4, 0, Math.PI * 2); tctx.fill(); }
    const browY = isSpeaking ? -14 - Math.abs(Math.sin(t * 7)) * 4 : -13;
    tctx.fillStyle = '#292524'; tctx.fillRect(ax - 19, ay + browY + headBob, 13, 3.5); tctx.fillRect(ax + 6, ay + browY + headBob, 13, 3.5);
    if (isSpeaking) {
      tctx.fillStyle = '#7f1d1d'; tctx.beginPath(); tctx.ellipse(ax, ay + 15 + headBob, 10, (3 + Math.abs(Math.sin(t * 17)) * 10) * 0.65, 0, 0, Math.PI * 2); tctx.fill();
    } else {
      tctx.strokeStyle = '#7f1d1d'; tctx.lineWidth = 2.5; tctx.beginPath(); tctx.moveTo(ax - 8, ay + 16 + headBob); tctx.lineTo(ax + 8, ay + 16 + headBob); tctx.stroke();
    }
    const dg = tctx.createLinearGradient(0, 178, 0, 234); dg.addColorStop(0, '#334155'); dg.addColorStop(1, '#0f172a');
    tctx.fillStyle = dg; tctx.fillRect(256, 178, 224, 56);
    tctx.fillStyle = '#38bdf8'; tctx.fillRect(256, 178, 224, 4);
    tctx.fillStyle = '#f8fafc'; tctx.fillRect(306, 184, 56, 10); tctx.fillStyle = '#d4a03e'; tctx.fillRect(422, 168, 16, 14);
    tctx.fillStyle = '#e2e8f0'; tctx.font = 'bold 18px sans-serif'; tctx.direction = 'rtl'; tctx.textAlign = 'center'; tctx.fillText('חדשות הבית', 368, 212);

    tctx.fillStyle = '#dc2626'; rRect(tctx, W - 114, 12, 100, 26, 6); tctx.fill();
    if (Math.floor(t * 2.5) % 2 === 0) { tctx.fillStyle = '#ffffff'; tctx.beginPath(); tctx.arc(W - 99, 25, 5, 0, Math.PI * 2); tctx.fill(); }
    tctx.fillStyle = '#ffffff'; tctx.font = 'bold 14px sans-serif'; tctx.direction = 'rtl'; tctx.textAlign = 'center'; tctx.fillText('שידור חי', W - 54, 30);

    tctx.fillStyle = '#b91c1c'; tctx.fillRect(0, H - 36, W, 36);
    tctx.fillStyle = '#fef08a'; tctx.fillRect(0, H - 36, W, 3);
    tctx.font = 'bold 16px sans-serif'; tctx.direction = 'rtl'; tctx.textAlign = 'right';
    const ticker = 'מבזק: שואב האבק הרובוטי דווח שנתקע שוב ברגל השולחן   •   אזהרת קיפאון מסתורית ליד המקפיא במטבח   •   תצפיתנים דיווחו על אור ירוק בשמיים מעל הבית   •   שיא סלים חדש נרשם בחצר האחורית   •   תחזית: ערב מושלם לפופקורן מול המסך';
    tctx.fillStyle = '#fef9c3'; tctx.fillText(ticker, ((t * 64) % (W + tctx.measureText(ticker).width + 60)) - 20, H - 12);
  };

  const drawChannel2Sports = (t) => {
    tctx.fillStyle = '#0f172a'; tctx.fillRect(0, 0, W, 56);
    const cheerMult = match.phase === 'goal' ? 5.5 : 1.5, fanCols = ['#ef4444', '#3b82f6', '#f8fafc', '#facc15', '#94a3b8'];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 34; c++) {
        tctx.fillStyle = fanCols[(c * 3 + r) % fanCols.length];
        tctx.beginPath(); tctx.arc(10 + c * 14, 18 + r * 12 + Math.sin(t * (match.phase === 'goal' ? 18 : 6) + c * 1.3 + r) * cheerMult, 4, 0, Math.PI * 2); tctx.fill();
      }
    }
    for (let i = 0; i < 12; i++) { tctx.fillStyle = i % 2 === 0 ? '#15803d' : '#166534'; tctx.fillRect(i * 40, 56, 40, H - 56); }
    tctx.fillStyle = match.phase === 'goal' && Math.floor(t * 10) % 2 === 0 ? 'rgba(250,204,21,0.22)' : 'rgba(255,255,255,0.06)';
    tctx.beginPath(); tctx.moveTo(0, 56); tctx.lineTo(140, 56); tctx.lineTo(220, H); tctx.lineTo(0, H); tctx.fill();
    tctx.beginPath(); tctx.moveTo(W, 56); tctx.lineTo(W - 140, 56); tctx.lineTo(W - 220, H); tctx.lineTo(W, H); tctx.fill();

    tctx.strokeStyle = 'rgba(255,255,255,0.78)'; tctx.lineWidth = 2.5;
    tctx.strokeRect(32, 68, 416, 184); tctx.beginPath(); tctx.moveTo(240, 68); tctx.lineTo(240, 252); tctx.stroke();
    tctx.beginPath(); tctx.arc(240, 160, 32, 0, Math.PI * 2); tctx.stroke();
    tctx.strokeRect(32, 110, 58, 100); tctx.strokeRect(390, 110, 58, 100);

    const wobbleL = (match.phase === 'goal' && match.scorer === 'blue') ? Math.sin(t * 28) * 5 : 0;
    const wobbleR = (match.phase === 'goal' && match.scorer === 'red') ? Math.sin(t * 28) * 5 : 0;
    tctx.fillStyle = 'rgba(255,255,255,0.22)'; tctx.fillRect(16 + wobbleL, 128, 16, 64); tctx.fillRect(448 + wobbleR, 128, 16, 64);
    tctx.strokeStyle = '#ffffff'; tctx.lineWidth = 2.5; tctx.strokeRect(16 + wobbleL, 128, 16, 64); tctx.strokeRect(448 + wobbleR, 128, 16, 64);

    match.trail.forEach((pt, idx) => { tctx.fillStyle = `rgba(255,255,255,${(idx / match.trail.length) * 0.45})`; tctx.beginPath(); tctx.arc(pt.x, pt.y, 4 + idx * 0.4, 0, Math.PI * 2); tctx.fill(); });
    match.players.forEach(pl => {
      tctx.fillStyle = 'rgba(0,0,0,0.3)'; tctx.beginPath(); tctx.ellipse(pl.x, pl.y + 8, 9, 4, 0, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = pl.team === 'red' ? '#ef4444' : '#3b82f6'; tctx.beginPath(); tctx.arc(pl.x, pl.y, 9, 0, Math.PI * 2); tctx.fill();
      tctx.strokeStyle = '#ffffff'; tctx.lineWidth = 2; tctx.stroke();
    });
    tctx.fillStyle = '#ffffff'; tctx.beginPath(); tctx.arc(match.ballX, match.ballY, 6.5, 0, Math.PI * 2); tctx.fill();
    tctx.strokeStyle = '#0f172a'; tctx.lineWidth = 1.5; tctx.stroke();

    const clockStr = `${String(Math.floor(match.clockSec / 60)).padStart(2, '0')}:${String(Math.floor(match.clockSec % 60)).padStart(2, '0')}`;
    tctx.fillStyle = 'rgba(15,23,42,0.92)'; rRect(tctx, 114, 6, 252, 34, 8); tctx.fill();
    tctx.fillStyle = '#ef4444'; tctx.fillRect(114, 6, 6, 34); tctx.fillStyle = '#3b82f6'; tctx.fillRect(360, 6, 6, 34);
    tctx.direction = 'rtl'; tctx.font = 'bold 15px sans-serif'; tctx.textAlign = 'center';
    tctx.fillStyle = '#fca5a5'; tctx.fillText('אדומים', 154, 28); tctx.fillStyle = '#93c5fd'; tctx.fillText('כחולים', 326, 28);
    tctx.direction = 'ltr'; tctx.font = 'bold 18px monospace'; tctx.fillStyle = '#ffffff'; tctx.fillText(`${match.redScore} - ${match.blueScore}`, 240, 22);
    tctx.fillStyle = '#facc15'; tctx.font = 'bold 11px monospace'; tctx.fillText(clockStr, 240, 36);

    if (match.phase === 'goal') {
      match.confetti.forEach(c => { tctx.save(); tctx.translate(c.x, c.y); tctx.rotate(c.rot); tctx.fillStyle = c.col; tctx.fillRect(-5, -3, 10, 6); tctx.restore(); });
      const pulse = 1 + Math.sin(t * 16) * 0.08;
      tctx.save(); tctx.translate(W / 2, H / 2 + 12); tctx.scale(pulse, pulse);
      tctx.fillStyle = match.scorer === 'red' ? 'rgba(220,38,38,0.92)' : 'rgba(37,99,235,0.92)'; rRect(tctx, -110, -34, 220, 68, 14); tctx.fill();
      tctx.strokeStyle = '#fef08a'; tctx.lineWidth = 4; rRect(tctx, -110, -34, 220, 68, 14); tctx.stroke();
      tctx.fillStyle = '#fef08a'; tctx.font = 'bold 42px sans-serif'; tctx.direction = 'rtl'; tctx.textAlign = 'center'; tctx.fillText('גוללל!', 0, 14);
      tctx.restore();
    }
  };

  const drawChannel3Ocean = (t, soundOn) => {
    const og = tctx.createLinearGradient(0, 0, 0, H);
    og.addColorStop(0, '#0284c7'); og.addColorStop(0.45, '#075985'); og.addColorStop(1, '#082f49');
    tctx.fillStyle = og; tctx.fillRect(0, 0, W, H);
    tctx.fillStyle = 'rgba(186,230,253,0.11)';
    for (let i = 0; i < 4; i++) {
      const rx = 50 + i * 115 + Math.sin(t * 0.5 + i) * 20;
      tctx.beginPath(); tctx.moveTo(rx, 0); tctx.lineTo(rx + 46, 0); tctx.lineTo(rx + 96, H); tctx.lineTo(rx - 10, H); tctx.fill();
    }
    const whaleCycle = Math.floor(t / 18), whalePhase = (t % 18) / 18;
    if (whalePhase < 0.7) {
      const wx = W + 110 - (whalePhase / 0.7) * (W + 240), wy = 92 + Math.sin(t * 0.7) * 8;
      if (whalePhase > 0.12 && whaleCycle !== lastWhaleCycle && soundOn) { lastWhaleCycle = whaleCycle; tvAudio.playWhaleSong(); }
      tctx.fillStyle = 'rgba(12,46,74,0.72)'; tctx.beginPath(); tctx.ellipse(wx, wy, 72, 24, 0, 0, Math.PI * 2); tctx.fill();
      const tailWag = Math.sin(t * 2.5) * 8;
      tctx.beginPath(); tctx.moveTo(wx + 60, wy); tctx.lineTo(wx + 100, wy - 20 + tailWag); tctx.lineTo(wx + 90, wy + tailWag * 0.4); tctx.lineTo(wx + 100, wy + 18 + tailWag); tctx.fill();
      tctx.beginPath(); tctx.moveTo(wx - 10, wy + 14); tctx.lineTo(wx + 18, wy + 34); tctx.lineTo(wx + 10, wy + 12); tctx.fill();
    }
    tctx.fillStyle = '#0f3d56'; tctx.beginPath(); tctx.moveTo(0, H); tctx.lineTo(0, 232); tctx.quadraticCurveTo(130, 212, 260, 238); tctx.quadraticCurveTo(380, 254, W, 224); tctx.lineTo(W, H); tctx.fill();
    tctx.strokeStyle = '#f472b6'; tctx.lineWidth = 7; tctx.lineCap = 'round';
    [[64, 232], [408, 228]].forEach(([cx, cy]) => { tctx.beginPath(); tctx.moveTo(cx, cy); tctx.lineTo(cx, cy - 36); tctx.moveTo(cx, cy - 18); tctx.lineTo(cx - 14, cy - 32); tctx.moveTo(cx, cy - 22); tctx.lineTo(cx + 15, cy - 38); tctx.stroke(); });
    tctx.strokeStyle = '#10b981'; tctx.lineWidth = 6;
    [28, 112, 344, 444].forEach((kx, i) => { tctx.beginPath(); tctx.moveTo(kx, 240); tctx.quadraticCurveTo(kx + Math.sin(t * 2 + i) * 16, 198, kx + Math.cos(t * 1.4 + i) * 14, 152); tctx.stroke(); });
    tctx.fillStyle = '#78350f'; rRect(tctx, 222, 216, 44, 28, 4); tctx.fill();
    tctx.fillStyle = '#facc15'; tctx.fillRect(222, 224, 44, 4); tctx.fillRect(241, 221, 6, 10);
    if (Math.sin(t * 4) > 0.2) { tctx.fillStyle = `rgba(254,240,138,${0.45 + Math.sin(t * 6) * 0.35})`; tctx.beginPath(); tctx.arc(244, 214, 12, 0, Math.PI * 2); tctx.fill(); }

    const subCycle = Math.floor(t / 13), subP = (t % 13) / 13, sx = -80 + subP * (W + 160), sy = 152 + Math.sin(t * 1.4) * 14;
    if (subP > 0.44 && subP < 0.5 && subCycle !== lastSubCycle && soundOn) { lastSubCycle = subCycle; tvAudio.playSonar(); }
    const fg = tctx.createLinearGradient(sx + 34, sy, sx + 150, sy); fg.addColorStop(0, 'rgba(254,240,138,0.42)'); fg.addColorStop(1, 'rgba(254,240,138,0)');
    tctx.fillStyle = fg; tctx.beginPath(); tctx.moveTo(sx + 34, sy - 6); tctx.lineTo(sx + 150, sy - 34); tctx.lineTo(sx + 150, sy + 34); tctx.lineTo(sx + 34, sy + 6); tctx.fill();
    tctx.fillStyle = '#facc15'; tctx.beginPath(); tctx.ellipse(sx, sy, 36, 17, 0, 0, Math.PI * 2); tctx.fill(); tctx.fillRect(sx - 10, sy - 27, 16, 12);
    [-12, 8].forEach(wx => { tctx.fillStyle = '#38bdf8'; tctx.beginPath(); tctx.arc(sx + wx, sy - 2, 6, 0, Math.PI * 2); tctx.fill(); tctx.strokeStyle = '#854d0e'; tctx.lineWidth = 2; tctx.stroke(); });

    ['#fb923c', '#38bdf8', '#fde047', '#f43f5e', '#4ade80', '#fb923c'].forEach((col, i) => {
      const fx = ((t * (42 + (i % 3) * 8) + i * 86) % (W + 70)) - 35, fy = 46 + i * 26 + Math.sin(t * 3 + i * 1.4) * 9;
      tctx.fillStyle = col; tctx.beginPath(); tctx.ellipse(fx, fy, 15, 7.5, 0, 0, Math.PI * 2); tctx.fill();
      tctx.beginPath(); tctx.moveTo(fx - 13, fy); tctx.lineTo(fx - 24, fy - 7); tctx.lineTo(fx - 24, fy + 7); tctx.fill();
    });
    tctx.strokeStyle = 'rgba(224,242,254,0.72)'; tctx.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) { tctx.beginPath(); tctx.arc(30 + i * 38 + Math.sin(t * 2 + i) * 7, H - ((t * (30 + (i % 4) * 8) + i * 26) % H), 2.5 + (i % 3) * 1.5, 0, Math.PI * 2); tctx.stroke(); }
    tctx.fillStyle = 'rgba(15,23,42,0.55)'; rRect(tctx, W - 122, 12, 108, 24, 6); tctx.fill();
    tctx.fillStyle = '#38bdf8'; tctx.font = 'bold 13px sans-serif'; tctx.direction = 'rtl'; tctx.textAlign = 'center'; tctx.fillText('נשיונל האוס', W - 68, 29);
  };

  const drawChannel4Cooking = (t, soundOn) => {
    tctx.fillStyle = '#fef3c7'; tctx.fillRect(0, 0, W, H);
    tctx.strokeStyle = '#fde68a'; tctx.lineWidth = 2;
    for (let x = 0; x < W; x += 40) { tctx.beginPath(); tctx.moveTo(x, 0); tctx.lineTo(x, 182); tctx.stroke(); }
    for (let y = 0; y < 182; y += 36) { tctx.beginPath(); tctx.moveTo(0, y); tctx.lineTo(W, y); tctx.stroke(); }
    tctx.fillStyle = '#92400e'; tctx.fillRect(28, 66, 128, 10);
    ['#dc2626', '#16a34a', '#eab308', '#ea580c'].forEach((col, i) => { tctx.fillStyle = col; rRect(tctx, 38 + i * 28, 38, 20, 28, 4); tctx.fill(); tctx.fillStyle = '#d6b084'; tctx.fillRect(41 + i * 28, 33, 14, 6); });

    const cx = 315, cy = 104, bounce = Math.sin(t * 7) * 3;
    tctx.fillStyle = '#ffffff'; rRect(tctx, cx - 48, cy + 28 + bounce * 0.4, 96, 84, 22); tctx.fill();
    tctx.fillStyle = '#dc2626'; tctx.beginPath(); tctx.moveTo(cx - 18, cy + 32); tctx.lineTo(cx + 18, cy + 32); tctx.lineTo(cx, cy + 52); tctx.fill();
    tctx.fillStyle = '#f6c79c'; tctx.beginPath(); tctx.arc(cx, cy + bounce, 30, 0, Math.PI * 2); tctx.fill();
    tctx.fillStyle = '#ffffff'; tctx.fillRect(cx - 24, cy - 42 + bounce, 48, 22);
    tctx.beginPath(); tctx.arc(cx - 16, cy - 46 + bounce, 16, 0, Math.PI * 2); tctx.fill();
    tctx.beginPath(); tctx.arc(cx, cy - 54 + bounce, 19, 0, Math.PI * 2); tctx.fill();
    tctx.beginPath(); tctx.arc(cx + 16, cy - 46 + bounce, 16, 0, Math.PI * 2); tctx.fill();
    tctx.fillStyle = '#0f172a'; tctx.beginPath(); tctx.arc(cx - 10, cy - 4 + bounce, 3.5, 0, Math.PI * 2); tctx.fill(); tctx.beginPath(); tctx.arc(cx + 10, cy - 4 + bounce, 3.5, 0, Math.PI * 2); tctx.fill();
    tctx.fillStyle = '#451a03';
    tctx.beginPath(); tctx.ellipse(cx - 11, cy + 10 + bounce, 13, 5, -0.25, 0, Math.PI * 2); tctx.fill();
    tctx.beginPath(); tctx.ellipse(cx + 11, cy + 10 + bounce, 13, 5, 0.25, 0, Math.PI * 2); tctx.fill();

    tctx.fillStyle = '#d97706'; tctx.fillRect(0, 174, W, 60); tctx.fillStyle = '#f8fafc'; tctx.fillRect(0, 174, W, 14);
    tctx.fillStyle = '#b45309'; rRect(tctx, 36, 178, 92, 16, 4); tctx.fill();
    const chopY = Math.abs(Math.sin(t * 16)) * 22;
    tctx.fillStyle = '#cbd5e1'; tctx.fillRect(68, 146 - chopY, 38, 14); tctx.fillStyle = '#1e293b'; tctx.fillRect(106, 148 - chopY, 18, 7);

    const panX = 196, panY = 172, flipCycle = Math.floor(t / 2.6), flipP = (t % 2.6) / 2.6, isFlipping = flipP < 0.45;
    if (isFlipping && flipCycle !== lastFlipCycle && soundOn) { lastFlipCycle = flipCycle; tvAudio.playPanFlip(); }
    const panLift = isFlipping ? Math.sin((flipP / 0.45) * Math.PI) * 14 : 0, panTilt = isFlipping ? -Math.sin((flipP / 0.45) * Math.PI) * 0.25 : 0;
    tctx.save(); tctx.translate(panX, panY - panLift); tctx.rotate(panTilt);
    tctx.fillStyle = '#1e293b'; tctx.beginPath(); tctx.moveTo(-42, -8); tctx.lineTo(42, -8); tctx.lineTo(32, 6); tctx.lineTo(-32, 6); tctx.closePath(); tctx.fill(); tctx.fillRect(36, -6, 48, 7); tctx.restore();
    const arcY = isFlipping ? Math.sin((flipP / 0.45) * Math.PI) * 92 : 0;
    tctx.save(); tctx.translate(panX, panY - 12 - arcY); tctx.rotate(isFlipping ? (flipP / 0.45) * Math.PI * 2 : 0);
    tctx.fillStyle = '#d97706'; tctx.beginPath(); tctx.ellipse(0, 0, 26, 7, 0, 0, Math.PI * 2); tctx.fill(); tctx.restore();

    tctx.fillStyle = '#ea580c'; rRect(tctx, W - 126, 12, 112, 26, 6); tctx.fill();
    tctx.fillStyle = '#ffffff'; tctx.font = 'bold 14px sans-serif'; tctx.direction = 'rtl'; tctx.textAlign = 'center'; tctx.fillText('שף על האש 🔥', W - 70, 30);
    tctx.fillStyle = '#7c2d12'; tctx.fillRect(0, H - 36, W, 36); tctx.fillStyle = '#facc15'; tctx.fillRect(0, H - 36, W, 3);
    tctx.fillStyle = '#fef9c3'; tctx.font = 'bold 15px sans-serif'; tctx.fillText(chefCaptions[Math.floor(t / 5.5) % chefCaptions.length], W / 2, H - 12);
  };

  const drawChannel5SciFi = (t) => {
    const sg = tctx.createLinearGradient(0, 0, W, H); sg.addColorStop(0, '#020617'); sg.addColorStop(0.5, '#0f172a'); sg.addColorStop(1, '#1e1b4b');
    tctx.fillStyle = sg; tctx.fillRect(0, 0, W, H);
    tctx.fillStyle = '#38bdf8'; tctx.beginPath(); tctx.arc(365, 92, 26, 0, Math.PI * 2); tctx.fill();
    tctx.strokeStyle = 'rgba(250,204,21,0.72)'; tctx.lineWidth = 4; tctx.beginPath(); tctx.ellipse(365, 92, 46, 11, -0.25, 0, Math.PI * 2); tctx.stroke();
    for (let i = 0; i < 34; i++) { tctx.fillStyle = i % 3 === 0 ? '#bae6fd' : '#ffffff'; tctx.fillRect(W - ((t * (65 + (i % 4) * 55) + i * 67) % (W + 30)), 36 + ((i * 29) % (H - 72)), 2 + (i % 3) * 4, 2); }
    const shipX = 76, shipY = 135 + Math.sin(t * 2.1) * 44, flameLen = 18 + Math.sin(t * 36) * 8;
    tctx.fillStyle = '#f97316'; tctx.beginPath(); tctx.moveTo(shipX - 24, shipY - 7); tctx.lineTo(shipX - 24 - flameLen, shipY); tctx.lineTo(shipX - 24, shipY + 7); tctx.fill();
    tctx.fillStyle = '#e2e8f0'; tctx.beginPath(); tctx.moveTo(shipX + 32, shipY); tctx.lineTo(shipX - 14, shipY - 18); tctx.lineTo(shipX - 24, shipY - 10); tctx.lineTo(shipX - 24, shipY + 10); tctx.lineTo(shipX - 14, shipY + 18); tctx.closePath(); tctx.fill();
    tctx.fillStyle = '#38bdf8'; tctx.beginPath(); tctx.ellipse(shipX + 6, shipY, 10, 5, 0, 0, Math.PI * 2); tctx.fill();
    tctx.fillStyle = '#4ade80'; scifi.lasers.forEach(l => { rRect(tctx, l.x - 14, l.y - 2.5, 28, 5, 2); tctx.fill(); });
    scifi.enemies.forEach(en => {
      if (en.type === 'ufo') { tctx.fillStyle = '#94a3b8'; tctx.beginPath(); tctx.ellipse(en.x, en.y, 20, 8, 0, 0, Math.PI * 2); tctx.fill(); tctx.fillStyle = '#ec4899'; tctx.beginPath(); tctx.arc(en.x, en.y - 3, 9, Math.PI, 0); tctx.fill(); }
      else { tctx.fillStyle = '#78716c'; tctx.beginPath(); tctx.arc(en.x, en.y, en.r, 0, Math.PI * 2); tctx.fill(); }
    });
    scifi.booms.forEach(b => { const p = b.age / 0.55; tctx.fillStyle = `rgba(251,146,60,${1 - p})`; tctx.beginPath(); tctx.arc(b.x, b.y, 10 + p * 28, 0, Math.PI * 2); tctx.fill(); });
    tctx.fillStyle = '#000000'; tctx.fillRect(0, 0, W, 30); tctx.fillRect(0, H - 38, W, 38);
    tctx.fillStyle = '#fef08a'; tctx.font = 'bold 15px sans-serif'; tctx.direction = 'rtl'; tctx.textAlign = 'center';
    tctx.fillText(scifiSubs[Math.floor(t / 5.2) % scifiSubs.length], W / 2, H - 13);
    tctx.fillStyle = '#94a3b8'; tctx.font = 'bold 12px sans-serif'; tctx.fillText('סינמה חלל HD', W - 56, 20);
  };

  const drawChannel6ConsoleIdle = (t) => {
    const g = tctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#071024'); g.addColorStop(0.5, '#0f254a'); g.addColorStop(1, '#091124');
    tctx.fillStyle = g; tctx.fillRect(0, 0, W, H);

    tctx.strokeStyle = 'rgba(56,189,248,0.14)'; tctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      tctx.beginPath();
      for (let x = 0; x <= W; x += 24) {
        const y = 135 + Math.sin(x * 0.015 + t * (1.2 + i * 0.35) + i * 2) * (22 + i * 8);
        if (x === 0) tctx.moveTo(x, y); else tctx.lineTo(x, y);
      }
      tctx.stroke();
    }

    tctx.fillStyle = '#38bdf8'; tctx.font = 'bold 30px sans-serif'; tctx.direction = 'ltr'; tctx.textAlign = 'center';
    tctx.fillText('HOUSESTATION 5', W / 2, 114);
    tctx.fillStyle = '#e2e8f0'; tctx.font = 'bold 16px sans-serif'; tctx.direction = 'rtl';
    tctx.fillText('אין דיסק משחק בכונן כרגע', W / 2, 152);
    tctx.fillStyle = '#94a3b8'; tctx.font = '13px sans-serif';
    tctx.fillText('משחקי הארקייד הקלאסיים עברו למכונה במרתף 🕹️', W / 2, 184);
  };

  const drawTV = (t, soundOn) => {
    if (!state.powerOn || ch === 0) {
      tctx.fillStyle = '#06090e'; tctx.fillRect(0, 0, W, H);
      if (powerOffAnim > 0 && state.powerOn) {
        const lh = Math.max(2, powerOffAnim * H * 0.4), lw = powerOffAnim > 0.3 ? W : (powerOffAnim / 0.3) * W;
        tctx.fillStyle = `rgba(224,242,254,${Math.min(1, powerOffAnim * 1.4)})`;
        tctx.fillRect((W - lw) / 2, (H - lh) / 2, lw, lh);
        lastOffKey = 'anim';
      } else if (state.powerOn) {
        const ledOn = Math.sin(t * 2.5) > -0.2 ? 1 : 0;
        tctx.fillStyle = `rgba(239,68,68,${ledOn ? 1 : 0.35})`;
        tctx.beginPath(); tctx.arc(W - 16, H - 14, 3.5, 0, Math.PI * 2); tctx.fill();
        lastOffKey = 'standby_' + ledOn;
      } else {
        lastOffKey = 'nopower';
      }
      tvTex.needsUpdate = true;
      return;
    }

    lastOffKey = '';
    if (ch === 1) drawChannel1News(t);
    else if (ch === 2) drawChannel2Sports(t);
    else if (ch === 3) drawChannel3Ocean(t, soundOn);
    else if (ch === 4) drawChannel4Cooking(t, soundOn);
    else if (ch === 5) drawChannel5SciFi(t);
    else if (ch === 6) drawChannel6ConsoleIdle(t);

    if (powerOnAnim > 0) {
      const barH = Math.max(4, (1 - powerOnAnim) * H);
      tctx.fillStyle = '#06090e'; tctx.fillRect(0, 0, W, (H - barH) / 2); tctx.fillRect(0, (H + barH) / 2, W, (H - barH) / 2);
      tctx.fillStyle = `rgba(255,255,255,${powerOnAnim * 0.7})`; tctx.fillRect(0, (H - barH) / 2, W, barH);
    }

    if (osdTimer > 0) {
      tctx.fillStyle = 'rgba(15,23,42,0.88)'; rRect(tctx, 14, 12, 184, 30, 8); tctx.fill();
      tctx.strokeStyle = '#38bdf8'; tctx.lineWidth = 2; rRect(tctx, 14, 12, 184, 30, 8); tctx.stroke();
      tctx.fillStyle = '#e0f2fe'; tctx.font = 'bold 14px sans-serif'; tctx.direction = 'rtl'; tctx.textAlign = 'center';
      tctx.fillText(CH_NAMES[ch], 106, 32);
    }
    tvTex.needsUpdate = true;
  };
  drawTV(0, false);

  let tvAccum = 0;
  addUpdater((dt, t) => {
    if (osdTimer > 0) osdTimer = Math.max(0, osdTimer - dt);
    if (powerOnAnim > 0) powerOnAnim = Math.max(0, powerOnAnim - dt * 3.8);
    if (powerOffAnim > 0) powerOffAnim = Math.max(0, powerOffAnim - dt * 4.2);

    const p = state.player.pos;
    const tvVisible = !state.inTelescope && !state.inComputer
      && p.y > -1.0 && p.y < 3.2
      && Math.hypot(p.x - 6.74, p.z - 3.1) < 14.5;

    const tvActive = state.powerOn && ch > 0 && ch < 6 && tvVisible;
    tvAudio.updateVolume(ch, tvActive, dt);

    if (state.powerOn && ch === 1 && tvActive) {
      if ((t % 3.8) < 2.65) {
        voiceTimer -= dt;
        if (voiceTimer <= 0) { tvAudio.playAnchorSyllable(); voiceTimer = 0.095 + Math.random() * 0.075; }
      }
      tickTimer -= dt;
      if (tickTimer <= 0) { tvAudio.playStudioTick(); tickTimer = 0.34; }
    } else if (state.powerOn && ch === 2 && tvVisible) {
      updateMatch(dt, tvActive);
    } else if (state.powerOn && ch === 3 && tvActive) {
      bubbleTimer -= dt;
      if (bubbleTimer <= 0) { tvAudio.playBubble(); bubbleTimer = 0.65 + Math.random() * 1.4; }
      noteTimer -= dt;
      if (noteTimer <= 0) { tvAudio.playAquaNote(aquaScale[noteIdx % aquaScale.length]); noteIdx++; noteTimer = 0.95 + Math.random() * 0.6; }
    } else if (state.powerOn && ch === 4 && tvActive) {
      chefMusicTimer -= dt;
      if (chefMusicTimer <= 0) { const [mel, bas] = chefWaltz[chefNoteIdx % chefWaltz.length]; tvAudio.playChefNote(mel, bas); chefNoteIdx++; chefMusicTimer = 0.32; }
      chopTimer -= dt;
      if (chopTimer <= 0) { tvAudio.playChop(); chopTimer = 0.24 + Math.random() * 0.14; }
    } else if (state.powerOn && ch === 5 && tvVisible) {
      updateSciFi(dt, t, tvActive);
    }

    // עצירת העלאות טקסטורה ל-GPU כשהטלוויזיה כבויה, בלי חשמל או מחוץ לטווח צפייה
    if (!state.powerOn) {
      if (lastOffKey !== 'nopower' || tvDirty) {
        tvDirty = false;
        drawTV(t, false);
      }
      return;
    }

    if (ch === 0) {
      if (powerOffAnim > 0) {
        tvAccum += dt;
        if (tvAccum >= 0.042 || tvDirty) { tvAccum = 0; tvDirty = false; drawTV(t, false); }
      } else {
        const ledOn = Math.sin(t * 2.5) > -0.2 ? 1 : 0;
        const key = 'standby_' + ledOn;
        if (lastOffKey !== key || tvDirty) { tvDirty = false; drawTV(t, false); }
      }
      return;
    }

    if (!tvVisible && !tvDirty) return;
    tvAccum += dt;
    if (tvAccum >= 0.042 || tvDirty) {
      tvAccum = 0;
      tvDirty = false;
      drawTV(t, tvActive);
    }
  });
}
