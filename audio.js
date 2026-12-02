// =========================================================================
// audio.js : Web Audio API 縄文太鼓BGM・外部MP3確実ループ再生・ノイズレイヤー石器SE
// =========================================================================
window.JomonAudio = (() => {
  let ctx = null;
  let masterGain = null;
  let noiseBuffer = null;
  let muted = localStorage.getItem('jomon_muted') !== '0';
  let bgmPlaying = false;
  let bgmTimer = null;
  let step = 0;
  let bgmMode = 'title';
  let lastHitSoundTime = 0;
  let lastKillSoundTime = 0;
  let lastSlashSoundTime = 0;
  let lastShootSoundTime = 0;
  let pickupCombo = 0;
  let lastPickupTime = 0;

  const EXT_BGM_VOL = 0.36;
  const MASTER_SE_VOL = 0.60;

  const extBgmTracks = {};
  const extBgmReady = {};
  const extBgmFailed = {};
  const extBgmProbing = {};
  let activeExtAudio = null;
  let activeExtMode = null;

  const BGM_CANDIDATES = {
    title: ['assets/bgm_title.mp3', 'assets/bgm_theme.mp3', 'assets/bgm_title.ogg'],
    pioneer: ['assets/bgm_pioneer.mp3', 'assets/bgm_pioneer.ogg'],
    normal: ['assets/bgm_normal.mp3', 'assets/bgm_normal.ogg'],
    crisis: ['assets/bgm_crisis.mp3', 'assets/bgm_crisis.ogg'],
    boss: ['assets/bgm_boss.mp3', 'assets/bgm_boss.ogg'],
    late: ['assets/bgm_late.mp3', 'assets/bgm_late.ogg'],
    ending: ['assets/bgm_ending.mp3', 'assets/bgm_ending.ogg']
  };

  const BGM_START_OFFSET = {
    title: 7.5,
    pioneer: 0.0,
    normal: 0.0,
    crisis: 0.0,
    boss: 0.0,
    late: 15.0,
    ending: 0.0
  };

  function bindReliableLoop(el) {
    el.loop = true;
    const restartFromTop = () => {
      if (!bgmPlaying || muted || activeExtAudio !== el) return;
      try { el.currentTime = 0; } catch (_) {}
      const p = el.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    };
    el.addEventListener('ended', restartFromTop);
    el.addEventListener('timeupdate', () => {
      if (!bgmPlaying || muted || activeExtAudio !== el) return;
      if (el.duration && isFinite(el.duration) && el.duration > 1.0 && el.currentTime >= el.duration - 0.10) {
        restartFromTop();
      }
    });
  }

  function releaseExtTrack(mode) {
    const el = extBgmTracks[mode];
    if (el) {
      try { el.pause(); el.removeAttribute('src'); el.load(); } catch (_) {}
      delete extBgmTracks[mode];
    }
    delete extBgmReady[mode];
    delete extBgmProbing[mode];
  }

  function probeExternalBgm(mode, idx = 0) {
    const list = BGM_CANDIDATES[mode] || [];
    if (idx >= list.length) {
      extBgmFailed[mode] = true;
      delete extBgmProbing[mode];
      if (bgmPlaying && bgmMode === mode) syncExternalBgm();
      return;
    }
    extBgmProbing[mode] = true;
    const el = new Audio();
    el.preload = 'auto';
    el.volume = muted ? 0 : EXT_BGM_VOL;
    bindReliableLoop(el);

    const onLoaded = () => {
      if (extBgmReady[mode]) return;
      delete extBgmProbing[mode];
      extBgmTracks[mode] = el;
      extBgmReady[mode] = true;
      if (bgmPlaying) syncExternalBgm();
    };

    el.addEventListener('canplay', onLoaded, { once: true });
    el.addEventListener('loadeddata', onLoaded, { once: true });
    el.addEventListener('error', () => {
      probeExternalBgm(mode, idx + 1);
    }, { once: true });

    el.src = list[idx];
    el.load();
  }

  function getResolvedExtTrack(mode) {
    if (extBgmReady[mode] && extBgmTracks[mode]) return extBgmTracks[mode];
    if (mode === 'pioneer' && extBgmReady.normal && extBgmTracks.normal) return extBgmTracks.normal;
    if (mode === 'boss') {
      if (extBgmReady.crisis && extBgmTracks.crisis) return extBgmTracks.crisis;
      if (extBgmReady.normal && extBgmTracks.normal) return extBgmTracks.normal;
    }
    if (mode === 'title' && extBgmReady.normal && extBgmTracks.normal) return extBgmTracks.normal;
    if (mode === 'ending' && extBgmReady.title && extBgmTracks.title) return extBgmTracks.title;
    return null;
  }

  function isStillProbing(mode) {
    return !extBgmReady[mode] && !extBgmFailed[mode];
  }

  function applyStartOffset(el, mode) {
    const offset = BGM_START_OFFSET[mode] || 0;
    try {
      if (el.duration && isFinite(el.duration) && el.duration > offset + 3) {
        el.currentTime = offset;
      } else {
        el.currentTime = 0;
      }
    } catch (_) {}
  }

  function stopExternalBgm(exceptEl = null) {
    Object.values(extBgmTracks).forEach(el => {
      if (el && el !== exceptEl) {
        try { el.pause(); } catch (_) {}
      }
    });
    if (activeExtAudio && activeExtAudio !== exceptEl) {
      try { activeExtAudio.pause(); } catch (_) {}
    }
    if (!exceptEl) {
      activeExtAudio = null;
      activeExtMode = null;
    }
  }

  function syncExternalBgm() {
    if (!bgmPlaying) {
      stopExternalBgm();
      return;
    }
    if (!extBgmReady[bgmMode] && !extBgmFailed[bgmMode] && !extBgmProbing[bgmMode]) {
      probeExternalBgm(bgmMode, 0);
    }
    const target = getResolvedExtTrack(bgmMode);
    if (!target) {
      stopExternalBgm();
      if (!isStillProbing(bgmMode) && !bgmTimer && bgmMode !== 'ending') {
        tickBgm();
      }
      return;
    }

    clearTimeout(bgmTimer);
    bgmTimer = null;

    stopExternalBgm(target);
    if (activeExtAudio && activeExtAudio !== target) {
      const prevMode = activeExtMode;
      activeExtAudio.pause();
      if (prevMode && prevMode !== bgmMode) releaseExtTrack(prevMode);
      applyStartOffset(target, bgmMode);
    } else if (!activeExtAudio) {
      applyStartOffset(target, bgmMode);
    }

    activeExtAudio = target;
    activeExtMode = bgmMode;
    activeExtAudio.loop = true;
    activeExtAudio.volume = muted ? 0 : EXT_BGM_VOL;
    if (!muted) {
      const p = activeExtAudio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          activeExtAudio = null;
        });
      }
    } else if (!activeExtAudio.paused) {
      activeExtAudio.pause();
    }
  }

  function ensureNoiseBuffer() {
    if (!ctx || noiseBuffer) return;
    const len = ctx.sampleRate * 1.2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buf;
  }

  function playNoiseBurst(dur = 0.12, filterType = 'bandpass', freqStart = 1200, freqEnd = 400, vol = 0.25, q = 2.0) {
    if (!ctx || muted) return;
    ensureNoiseBuffer();
    if (!noiseBuffer) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + dur);
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start(t);
    src.stop(t + dur);
  }

  function init() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = muted ? 0 : MASTER_SE_VOL;
        masterGain.connect(ctx.destination);
        ensureNoiseBuffer();
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    bgmPlaying = true;
    syncExternalBgm();
  }

  function updateMuteBtn() {
    const btn = document.getElementById('muteBtn');
    if (btn) btn.textContent = muted ? '🔇 縄文サウンド: OFF' : '🔊 縄文サウンド: ON';
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : MASTER_SE_VOL, ctx.currentTime, 0.03);
    }
    if (activeExtAudio) {
      activeExtAudio.volume = muted ? 0 : EXT_BGM_VOL;
      if (muted) activeExtAudio.pause();
      else if (bgmPlaying) activeExtAudio.play().catch(() => {});
    }
  }

  function toggleMute() {
    muted = !muted;
    localStorage.setItem('jomon_muted', muted ? '1' : '0');
    init();
    updateMuteBtn();
  }

  function playTaiko(freq = 82, dur = 0.28, vol = 0.45) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.55, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.52, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain); gain.connect(masterGain);
    osc.start(t); osc.stop(t + dur);
  }

  function playRim(vol = 0.16) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.07);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(gain); gain.connect(masterGain);
    osc.start(t); osc.stop(t + 0.07);
  }

  function playFlute(freq, dur = 0.35, vol = 0.14) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.linearRampToValueAtTime(freq * 1.012, t + dur * 0.5);
    osc.frequency.linearRampToValueAtTime(freq * 0.995, t + dur);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain); gain.connect(masterGain);
    osc.start(t); osc.stop(t + dur);
  }

  const PENTA_NORMAL = [293.66, 329.63, 369.99, 440.00, 493.88, 587.33];
  const PENTA_LATE   = [220.00, 246.94, 261.63, 329.63, 349.23, 440.00];

  function tickBgm() {
    if (!bgmPlaying || getResolvedExtTrack(bgmMode) || bgmMode === 'ending') {
      bgmTimer = null;
      return;
    }
    const isUrgent = bgmMode === 'crisis' || bgmMode === 'boss';
    const pat = step % 8;
    if (pat === 0 || pat === 4) playTaiko(bgmMode === 'late' ? 68 : 84, 0.32, 0.35);
    else if (pat === 1 || pat === 5) playTaiko(bgmMode === 'late' ? 76 : 96, 0.20, 0.22);
    else if (pat === 2 || pat === 6) playRim(0.12);
    else if (pat === 7 && isUrgent) playTaiko(110, 0.16, 0.26);

    if (pat === 0 || pat === 3 || pat === 6) {
      const scale = bgmMode === 'late' ? PENTA_LATE : PENTA_NORMAL;
      const note = scale[(step * 3 + (pat === 3 ? 2 : 0)) % scale.length];
      playFlute(note, bgmMode === 'late' ? 0.55 : 0.36, bgmMode === 'late' ? 0.11 : 0.08);
    }

    step++;
    const interval = isUrgent ? 210 : (bgmMode === 'late' ? 340 : 265);
    bgmTimer = setTimeout(tickBgm, interval);
  }

  function startBgm() {
    bgmPlaying = true;
    init();
  }

  function stopBgm() {
    bgmPlaying = false;
    clearTimeout(bgmTimer);
    bgmTimer = null;
    stopExternalBgm();
  }

  function setMode(mode) {
    if (bgmMode === mode) return;
    bgmMode = mode;
    if (bgmPlaying) syncExternalBgm();
  }

  function seSlash(isEvo = false, isHeavy = false) {
    if (!ctx || muted) return;
    const now = performance.now();
    if (now - lastSlashSoundTime < 75) return;
    lastSlashSoundTime = now;
    const t = ctx.currentTime;

    playNoiseBurst(isHeavy ? 0.16 : 0.11, 'bandpass', isEvo ? 2600 : 1700, 320, isEvo ? 0.26 : 0.18, 1.8);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isEvo ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isEvo ? 1150 : 720, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.11);
    gain.gain.setValueAtTime(isEvo ? 0.20 : 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain); gain.connect(masterGain);
    osc.start(t); osc.stop(t + 0.11);
  }

  function seShoot(kind = 'stone') {
    if (!ctx || muted) return;
    const now = performance.now();
    if (now - lastShootSoundTime < 65) return;
    lastShootSoundTime = now;
    const t = ctx.currentTime;

    if (kind === 'bow') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(540, t);
      osc.frequency.exponentialRampToValueAtTime(190, t + 0.09);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain); gain.connect(masterGain);
      osc.start(t); osc.stop(t + 0.09);
    } else if (kind === 'axe') {
      playNoiseBurst(0.14, 'bandpass', 900, 260, 0.20, 1.5);
    } else {
      playNoiseBurst(0.07, 'highpass', 1800, 900, 0.12, 1.2);
    }
  }

  function seHit(isCrit = false, isSpirit = false) {
    if (!ctx || muted) return;
    const now = performance.now();
    if (now - lastHitSoundTime < 38) return;
    lastHitSoundTime = now;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isSpirit ? 'sine' : 'triangle';
    const pitchJitter = 0.94 + Math.random() * 0.12;
    osc.frequency.setValueAtTime((isSpirit ? 780 : (isCrit ? 1120 : 640)) * pitchJitter, t);
    osc.frequency.exponentialRampToValueAtTime(125, t + 0.09);
    gain.gain.setValueAtTime(isCrit ? 0.30 : 0.19, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain); gain.connect(masterGain);
    osc.start(t); osc.stop(t + 0.09);

    if (isCrit) {
      playTaiko(115, 0.12, 0.24);
      playNoiseBurst(0.06, 'highpass', 2400, 1200, 0.14, 2.0);
    } else if (isSpirit) {
      playFlute(1174.66, 0.14, 0.10);
    }
  }

  function seKill(isBig = false) {
    if (!ctx || muted) return;
    const now = performance.now();
    if (!isBig && now - lastKillSoundTime < 32) return;
    lastKillSoundTime = now;
    const t = ctx.currentTime;

    if (isBig) {
      playTaiko(64, 0.45, 0.62);
      playNoiseBurst(0.28, 'lowpass', 950, 140, 0.34, 1.2);
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const baseF = 240 + Math.random() * 70;
    osc.frequency.setValueAtTime(baseF, t);
    osc.frequency.exponentialRampToValueAtTime(baseF * 1.85, t + 0.065);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    osc.connect(gain); gain.connect(masterGain);
    osc.start(t); osc.stop(t + 0.065);
  }

  function sePlayerHurt() {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    playTaiko(58, 0.24, 0.55);
    playNoiseBurst(0.14, 'lowpass', 700, 150, 0.30, 1.5);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.18);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(gain); gain.connect(masterGain);
    osc.start(t); osc.stop(t + 0.18);
  }

  function sePickup(isShell = false) {
    if (!ctx || muted) return;
    const now = performance.now();
    if (now - lastPickupTime < 260) pickupCombo = Math.min(10, pickupCombo + 1);
    else pickupCombo = 0;
    lastPickupTime = now;

    const mult = Math.pow(1.045, pickupCombo);
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime((isShell ? 880 : 587.33) * mult, t);
    osc.frequency.setValueAtTime((isShell ? 1174.66 : 783.99) * mult, t + 0.045);
    gain.gain.setValueAtTime(0.20, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain); gain.connect(masterGain);
    osc.start(t); osc.stop(t + 0.14);
  }

  function seGimmick(type) {
    if (!ctx || muted) return;
    const notes = type === 'chestnut' ? [440, 554.37, 659.25]
                : type === 'obsidian' ? [783.99, 1046.5, 1318.5]
                : [329.63, 392.00, 523.25];
    notes.forEach((f, idx) => setTimeout(() => playFlute(f, 0.25, 0.24), idx * 65));
  }

  function seMuraFound() {
    if (!ctx || muted) return;
    playTaiko(90, 0.35, 0.58);
    [440, 493.88, 587.33, 659.25, 880].forEach((f, i) => setTimeout(() => playFlute(f, 0.35, 0.26), i * 85));
  }

  function seBossSpawn() {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    playTaiko(54, 0.65, 0.72);
    setTimeout(() => playTaiko(60, 0.65, 0.72), 230);
    playNoiseBurst(0.65, 'lowpass', 620, 95, 0.38, 1.4);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.linearRampToValueAtTime(165, t + 0.18);
    osc.frequency.exponentialRampToValueAtTime(68, t + 0.75);
    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(0.24, t + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
    osc.connect(gain); gain.connect(masterGain);
    osc.start(t); osc.stop(t + 0.75);
  }

  function seDoguMagic(id) {
    if (!ctx || muted) return;
    if (id === 'boar') {
      playTaiko(68, 0.45, 0.65);
      playNoiseBurst(0.25, 'lowpass', 900, 180, 0.28, 1.5);
    } else if (id === 'heart') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => playFlute(f, 0.32, 0.24), i * 50));
    } else if (id === 'shell' || id === 'flame') {
      playTaiko(62, 0.48, 0.60);
      playNoiseBurst(0.32, 'bandpass', id === 'flame' ? 1400 : 850, 220, 0.28, 1.6);
      playFlute(369.99, 0.4, 0.22);
    } else if (id === 'shakoki') {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1280, t);
      osc.frequency.exponentialRampToValueAtTime(240, t + 0.36);
      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(gain); gain.connect(masterGain);
      osc.start(t); osc.stop(t + 0.36);
    }
  }

  function seLevelUp() {
    if (!ctx || muted) return;
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => setTimeout(() => playFlute(f, 0.26, 0.25), i * 65));
  }

  function seEndingClear() {
    if (getResolvedExtTrack('ending')) {
      bgmMode = 'ending';
      bgmPlaying = true;
      syncExternalBgm();
      return;
    }
    if (!ctx || muted) return;
    playTaiko(88, 0.5, 0.55);
    [440, 587.33, 659.25, 739.99, 880, 1174.66].forEach((f, i) => setTimeout(() => playFlute(f, 0.65, 0.26), i * 150));
  }

  return {
    init, updateMuteBtn, toggleMute, startBgm, stopBgm, setMode,
    seSlash, seShoot, seHit, seKill, sePlayerHurt,
    sePickup, seGimmick, seMuraFound, seBossSpawn, seDoguMagic, seLevelUp, seEndingClear
  };
})();