// =========================================================================
// game.js : 縄文サバイバー メインループ・進行管理・UIイベント・仮想スティック入力
// =========================================================================
(() => {
  const {
    WORLD_SIZE, MURAS, DOGU_DEFS, MAX_DOGU_LV, REGION_BOSS_DEFS, ONOGORO_DEF, ENDING_DEFS, FRONTIER_ZONES, CHARMS, UPGRADE_POOL, EVOLUTIONS,
    saveData, save, getElevation, getSeaLevel, isMuraActive, getEquipmentMaxLevel, getActiveDifficultyConfig, isEquipUnlocked, isRegionConquered
  } = window.JomonData;

  const Audio = window.JomonAudio;
  Audio.updateMuteBtn();
  document.getElementById('muteBtn').onclick = () => Audio.toggleMute();
  const unlockAndStartOpeningBgm = () => {
    Audio.init();
    const onOpening = !document.getElementById('openingScreen').classList.contains('hidden');
    const onTitle = !document.getElementById('titleScreen').classList.contains('hidden');
    if (onOpening || onTitle) {
      Audio.setMode('title');
      Audio.startBgm();
    }
  };
  window.addEventListener('pointerdown', unlockAndStartOpeningBgm, { once: true });
  window.addEventListener('keydown', unlockAndStartOpeningBgm, { once: true });

  const {
    ASSETS, initAssets, getMuraLandmarkAssetUrl, renderStoryIllustration
  } = window.JomonAssets;

  const UI = window.JomonUI;
  const {
    getNearestEnemy, spawnPickup, spawnEnemy, spawnSpiritBoss, spawnRegionBoss, spawnOnogoroBoss, damageEnemy,
    updateBossBehavior, updateFutureEntities, updatePartnerHero, updateWeapons, updateJomonDogs, updateEquippedDogu
  } = window.JomonEntities;

  const World = window.JomonWorld;
  const Render = window.JomonRender;

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  let W = window.innerWidth;
  let H = window.innerHeight;
  let dpr = 1;

  function resizeCanvas() {
    W = window.innerWidth;
    H = window.innerHeight;
    dpr = Math.min(1.2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  let state = null;
  let lastTime = 0;
  let rafId = null;
  let isUserPaused = false;
  let hudTickAccum = 0;

  let assetUiTimer = null;
  initAssets((loadedKey) => {
    if (loadedKey && loadedKey.startsWith('tile_')) World.clearTerrainCache();
    if (assetUiTimer) return;
    assetUiTimer = setTimeout(() => {
      assetUiTimer = null;
      UI.refreshPreviewIcons();
      if (!document.getElementById('openingScreen').classList.contains('hidden')) UI.renderOpening();
      if (!document.getElementById('titleScreen').classList.contains('hidden')) UI.renderTitle();
    }, 60);
  });

  function getPortableCanoeMaxFuel(lv) {
    if (!lv || lv <= 0) return 0;
    return 8 + (lv - 1) * 6;
  }

  function getUpgradeIconUrl(upgradeId) {
    const keyMap = {
      spear: 'icon_spear',
      evo_spear: 'icon_spear',
      sword: 'icon_sword',
      evo_sword: 'icon_sword',
      axe: 'proj_stone_axe',
      evo_axe: 'proj_stone_axe',
      sling: 'icon_sling',
      evo_sling: 'icon_sling',
      doki: 'doki',
      evo_doki: 'dogu_flame',
      bow: 'icon_bow',
      evo_bow: 'icon_bow',
      dog: 'jomon_dog',
      evo_dog: 'jomon_dog',
      canoe_gear: 'icon_canoe_gear',
      boots: 'icon_boots',
      mask: 'icon_mask',
      armor: 'icon_armor',
      acorn: 'icon_acorn_dango',
      lava: 'icon_lava',
      evo_lava: 'icon_lava',
      omiwatari: 'icon_omiwatari',
      evo_omiwatari: 'icon_omiwatari',
      trunk: 'icon_trunk',
      evo_trunk: 'icon_trunk',
      jade_barrier: 'icon_jade_barrier',
      daita_armlet: 'icon_daita_armlet',
      purify_bell: 'icon_purify_bell',
      spirit_feast: 'icon_acorn_dango'
    };
    const key = keyMap[upgradeId];
    if (key && ASSETS[key]) return ASSETS[key].url;
    return '';
  }

  function isAnyModalOpen() {
    const ids = ['openingScreen', 'levelUpScreen', 'discoveryScreen', 'regionConquestScreen', 'bigMapScreen', 'resultScreen', 'onogoroDialogScreen', 'rankingScreen', 'dataMgrScreen'];
    return ids.some(id => {
      const el = document.getElementById(id);
      return el && !el.classList.contains('hidden');
    });
  }

  function openBigMapModal() {
    if (!state || state.paused || isAnyModalOpen()) return;
    state.paused = true;
    UI.clearMoveKeys();
    resetPointerStick();
    UI.renderBigMinimap(state);
    const modal = document.getElementById('bigMapScreen');
    const closeBtn = document.getElementById('closeBigMapBtn');
    const closeMap = () => {
      modal.classList.add('hidden');
      UI.clearKbChoices();
      if (state && !isUserPaused) {
        state.paused = false;
        lastTime = performance.now();
      }
    };
    closeBtn.onclick = closeMap;
    modal.onclick = (e) => { if (e.target === modal) closeMap(); };
    modal.classList.remove('hidden');
    UI.registerKbChoices([closeBtn]);
  }

  function syncPauseBtnIcon() {
    const pauseBtn = document.getElementById('hudPauseBtn');
    if (pauseBtn) pauseBtn.textContent = isUserPaused ? '▶' : '⏸';
  }

  function closePauseModal() {
    const modal = document.getElementById('pauseScreen');
    if (modal) modal.classList.add('hidden');
    UI.clearKbChoices();
    isUserPaused = false;
    syncPauseBtnIcon();
    if (state) {
      state.paused = false;
      lastTime = performance.now();
    }
  }

  function togglePause() {
    if (!state) return;
    if (isUserPaused) {
      closePauseModal();
      return;
    }
    if (state.paused || isAnyModalOpen()) return;

    isUserPaused = true;
    syncPauseBtnIcon();
    state.paused = true;
    UI.clearMoveKeys();
    resetPointerStick();

    const p = state.player;
    const sec = Math.floor(state.elapsed);
    const bc = Math.max(1000, Math.round(11000 - sec * 10));
    const doguText = p.dogu ? `${p.dogu.name} Lv.${p.dogu.lv}` : '未装備';
    document.getElementById('pauseStatusText').textContent =
      `現在年代：BC ${bc.toLocaleString()}年（経過 ${sec} / 1,000秒）\n` +
      `体力：${Math.ceil(p.hp)} / ${p.maxHp} ｜ Lv.${p.lv} ｜ 所持貝殻：${p.shells}枚\n` +
      `守護土偶：${doguText} ｜ 今回発見ムラ：${state.newMurasThisRun}ヶ所`;

    const resumeBtn = document.getElementById('resumeGameBtn');
    const abortBtn = document.getElementById('abortToTitleBtn');
    resumeBtn.onclick = () => closePauseModal();
    abortBtn.onclick = () => {
      closePauseModal();
      endGame(false);
    };

    document.getElementById('pauseScreen').classList.remove('hidden');
    UI.registerKbChoices([resumeBtn, abortBtn]);
  }

  function openDoguSwitchModal() {
    if (!state) return;
    const unlocked = DOGU_DEFS.filter(d => (saveData.doguLevels[d.id] || 0) > 0);

    state.doguMenuShownOnce = true;
    const doguBtn = document.getElementById('hudDoguSwitchBtn');
    if (doguBtn) doguBtn.classList.remove('hidden');

    state.paused = true;
    UI.clearMoveKeys();
    resetPointerStick();
    const modal = document.getElementById('levelUpScreen');
    document.getElementById('levelUpTools').innerHTML = '';
    modal.querySelector('h2').textContent = '守護土偶の切り替え';

    const list = document.getElementById('choiceList');
    list.innerHTML = '';
    const items = [];

    if (unlocked.length === 0) {
      const info = document.createElement('div');
      info.className = 'choice-item';
      info.style.cursor = 'default';
      info.innerHTML = `<div style="font-size:14px;font-weight:bold;color:#fde68a;">守護土偶がまだ解放されていません</div><div style="font-size:12px;color:#e7e5e4;margin-top:4px;font-family:sans-serif;">精霊ボス（140秒〜）を倒すと守護土偶の加護を授かり、ここで切り替えられるようになります。</div>`;
      list.appendChild(info);
    }

    unlocked.forEach(d => {
      const lv = saveData.doguLevels[d.id] || 1;
      const isCurrent = state.player.dogu && state.player.dogu.id === d.id;
      const div = document.createElement('div');
      div.className = 'choice-item';
      if (isCurrent) div.style.borderColor = '#38bdf8';
      div.innerHTML = `<div style="font-size:15px;font-weight:bold;color:${isCurrent ? '#7dd3fc' : '#fde68a'};">${d.name} Lv.${lv}${lv >= MAX_DOGU_LV ? ' (MAX)' : ''} ${isCurrent ? '（装備中）' : ''}</div><div style="font-size:12px;color:#e7e5e4;margin-top:3px;font-family:sans-serif;">${d.desc}</div>`;
      div.onclick = () => {
        saveData.equippedDogu = d.id;
        save();
        state.player.dogu = { ...d, lv, timer: 1.2 };
        Audio.seDoguMagic(d.id);
        modal.querySelector('h2').textContent = '縄文の知恵を授かる';
        modal.classList.add('hidden');
        UI.clearKbChoices();
        state.paused = false; lastTime = performance.now();
        UI.showBanner(`守護土偶を【${d.name} Lv.${lv}】に切り替えた！`, 3200);
      };
      list.appendChild(div);
      items.push(div);
    });

    const keepBtn = document.createElement('div');
    keepBtn.className = 'choice-item';
    keepBtn.innerHTML = `<div style="font-size:14px;color:#a8a29e;text-align:center;">今のまま旅を続ける</div>`;
    keepBtn.onclick = () => {
      modal.querySelector('h2').textContent = '縄文の知恵を授かる';
      modal.classList.add('hidden');
      UI.clearKbChoices();
      state.paused = false; lastTime = performance.now();
    };
    list.appendChild(keepBtn);
    items.push(keepBtn);

    modal.classList.remove('hidden');
    UI.registerKbChoices(items);
  }

  UI.onBossDefeatedDoguMenu = () => {
    if (state) state.pendingDoguMenuTimer = 1.25;
  };

  function startGame() {
    document.getElementById('titleScreen').classList.add('hidden');
    document.getElementById('openingScreen').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    const totalMuraHudEl = document.getElementById('totalMuraHud');
    if (totalMuraHudEl) totalMuraHudEl.textContent = MURAS.length;
    UI.syncSpeedButtons();
    World.resetWorldState();
    UI.clearMoveKeys();
    resetPointerStick();
    isUserPaused = false;
    syncPauseBtnIcon();
    hudTickAccum = 0;

    Audio.setMode('pioneer');
    Audio.startBgm();

    const startMuraId = document.getElementById('spawnMuraSelect').value || 'odai';
    const startMura = MURAS.find(m => m.id === startMuraId) || MURAS[0];
    const isBoy = UI.getSelectedChar() === 'boy';

    const unlockedDogus = DOGU_DEFS.filter(d => (saveData.doguLevels[d.id] || 0) > 0);
    const titleSelDogu = document.getElementById('titleDoguSelect');
    const chosenId = (titleSelDogu && titleSelDogu.value) ? titleSelDogu.value : saveData.equippedDogu;
    const eqId = chosenId && (saveData.doguLevels[chosenId] || 0) > 0
      ? chosenId
      : (unlockedDogus.length > 0 ? unlockedDogus[0].id : null);
    if (eqId && saveData.equippedDogu !== eqId) {
      saveData.equippedDogu = eqId;
      save();
    }
    const eqDef = eqId ? DOGU_DEFS.find(d => d.id === eqId) : null;
    const eqLv = eqDef ? (saveData.doguLevels[eqDef.id] || 1) : 0;
    const diffConfig = getActiveDifficultyConfig();

    const weatherParticles = Array.from({ length: 34 }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      spdY: 25 + Math.random() * 45, drift: (Math.random() - 0.5) * 35, size: 2 + Math.random() * 2.5
    }));

    state = {
      paused: false,
      doguMenuShownOnce: false,
      pendingDoguMenuTimer: 0,
      diffConfig,
      xpFrac: 0,
      elapsed: 0,
      shake: 0,
      hitstop: 0,
      muraHealTick: 0,
      newMurasThisRun: 0,
      visitedMurasThisRun: new Set([startMura.id]),
      visitBonusStep: 0,
      earlyWarned: false, midWarned: false, postMidWarned: false,
      akahoyaWarned: false, kaishinWarned: false, lateWarned: false,
      rush180Done: false, rush420Done: false,
      rush600Done: false, rush780Done: false, rush920Done: false,
      akahoyaRedBearSpawned: false,
      spawnedRegionBosses: new Set(),
      defeatedRegionBosses: new Set(),
      akahoyaCleared: false,
      plagueKingCleared: false,
      frontierWarned: new Set(),
      frontierDeclinedCooldown: {},
      miniRushTimer: 30,
      rerollsLeft: saveData.rerollLv || 0,
      banishesLeft: saveData.banishLv || 0,
      banishedIds: new Set(),
      revivesLeft: Math.min(1, saveData.reviveLv || 0),
      runCharms: new Set(),
      evolutions: new Set(),
      dogs: [],
      weatherParticles,
      player: {
        x: startMura.nx * WORLD_SIZE,
        y: startMura.ny * WORLD_SIZE,
        facingLeft: false, lastMoveAng: 0, walkTimer: 0,
        invuln: 0,
        poisonTimer: 0, poisonDps: 0, poisonTick: 0,
        hp: (isBoy ? 110 : 130) + (saveData.upgrades.hp || 0) * 20,
        maxHp: (isBoy ? 110 : 130) + (saveData.upgrades.hp || 0) * 20,
        spd: (isBoy ? 280 : 250) * (1 + (saveData.upgrades.spd || 0) * 0.025),
        atkMult: 1 + (saveData.upgrades.atk || 0) * 0.15,
        magnet: 300 * (1 + (saveData.upgrades.mag || 0) * 0.12),
        crit: isBoy ? 0.22 : 0.08,
        lv: 1, xp: 0, nextXp: 5, shells: 0,
        obsidianBuff: 0, canoeBuff: 0,
        portableCanoeFuel: 0, portableCanoeDepleted: false,
        jadeBarrierReady: false, jadeBarrierCd: 0, purifyHealTick: 0,
        weapons: {
          spear: isBoy ? 1 : 0,
          sword: 0,
          axe: 0,
          sling: isBoy ? 0 : 1,
          doki: isBoy ? 0 : 1,
          bow: isBoy ? 1 : 0,
          dog: 0,
          lava: 0,
          omiwatari: 0,
          trunk: 0,
          canoe_gear: 0,
          boots: 0,
          mask: 0,
          armor: 0,
          acorn: 0,
          jade_barrier: 0,
          daita_armlet: 0,
          purify_bell: 0
        },
        timers: { spear: 0, sword: 0, axe: 0, sling: 0, bow: 0, dokiAngle: 0, lava: 0.4, omiwatari: 0.5, trunk: 0.3 },
        dogu: eqDef ? { ...eqDef, lv: eqLv, timer: 1.5 } : null
      },
      enemies: [], dyingEnemies: [], projectiles: [], enemyProjectiles: [], pickups: [], effects: [], lavaZones: [],
      spawnTimer: 0.8, bossIndex: 0, activeBoss: null
    };

    const hudDoguBtn = document.getElementById('hudDoguSwitchBtn');
    if (hudDoguBtn) {
      hudDoguBtn.classList.remove('hidden');
      hudDoguBtn.onclick = () => openDoguSwitchModal();
    }
    const minimapEl = document.getElementById('minimap');
    if (minimapEl) {
      minimapEl.onclick = () => openBigMapModal();
    }

    if (diffConfig && diffConfig.isOnogoroTest) {
      const tp = state.player;
      tp.maxHp = 320;
      tp.hp = 320;
      tp.atkMult = 1.65;
      tp.weapons.spear = 5;
      tp.weapons.bow = 5;
      tp.weapons.doki = 5;
      tp.weapons.lava = 5;
      tp.weapons.trunk = 5;
      tp.weapons.armor = 5;
      tp.weapons.boots = 5;
      tp.weapons.jade_barrier = 5;
      tp.weapons.daita_armlet = 5;
      tp.jadeBarrierReady = true;
      tp.jadeBarrierCd = 0;
      state.akahoyaCleared = true;
      state.plagueKingCleared = true;
      state.elapsed = 1000;
      lastTime = performance.now();
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
      endGame(true, 'end_true_jomon');
      return;
    }

    UI.showMajorCutin('ERA SHIFT', '縄文草創期', '氷河期の終わり・列島を巡る1万年の旅が始まる', false, 3200);
    const diffPrefix = diffConfig.id > 0 ? `【${diffConfig.name}】` : '';
    UI.showBanner(`${diffPrefix}${startMura.name} から旅が始まった！${UI.getGameSpeed() === 2 ? '（速度×2）' : ''}`, 3500);

    lastTime = performance.now();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  UI.initUI(startGame, togglePause);

  const pointer = {
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
    maxR: 54,
    dx: 0,
    dy: 0
  };

  function resetPointerStick() {
    pointer.active = false;
    pointer.pointerId = null;
    pointer.dx = 0;
    pointer.dy = 0;
  }

  canvas.addEventListener('pointerdown', e => {
    if (pointer.active) return;
    pointer.active = true;
    pointer.pointerId = e.pointerId;
    pointer.startX = e.clientX;
    pointer.startY = e.clientY;
    pointer.curX = e.clientX;
    pointer.curY = e.clientY;
    pointer.dx = 0;
    pointer.dy = 0;
  });

  window.addEventListener('pointermove', e => {
    if (!pointer.active || e.pointerId !== pointer.pointerId) return;
    const vx = e.clientX - pointer.startX;
    const vy = e.clientY - pointer.startY;
    const d = Math.hypot(vx, vy);
    const maxR = pointer.maxR;

    if (d > maxR * 1.45) {
      const ang = Math.atan2(vy, vx);
      pointer.startX = e.clientX - Math.cos(ang) * maxR;
      pointer.startY = e.clientY - Math.sin(ang) * maxR;
      pointer.curX = e.clientX;
      pointer.curY = e.clientY;
      pointer.dx = Math.cos(ang);
      pointer.dy = Math.sin(ang);
    } else if (d > maxR) {
      const ang = Math.atan2(vy, vx);
      pointer.curX = pointer.startX + Math.cos(ang) * maxR;
      pointer.curY = pointer.startY + Math.sin(ang) * maxR;
      pointer.dx = Math.cos(ang);
      pointer.dy = Math.sin(ang);
    } else if (d > 6) {
      pointer.curX = e.clientX;
      pointer.curY = e.clientY;
      const ratio = d / maxR;
      pointer.dx = (vx / d) * ratio;
      pointer.dy = (vy / d) * ratio;
    } else {
      pointer.curX = e.clientX;
      pointer.curY = e.clientY;
      pointer.dx = 0;
      pointer.dy = 0;
    }
  });

  const endPointerIfMatch = e => {
    if (pointer.active && e.pointerId === pointer.pointerId) {
      resetPointerStick();
    }
  };
  window.addEventListener('pointerup', endPointerIfMatch);
  window.addEventListener('pointercancel', endPointerIfMatch);

  function loop(now) {
    const rawDt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (state) {
      if (!state.paused) {
        update(rawDt * UI.getGameSpeed(), rawDt);
      }
      if (state) {
        Render.renderFrame(ctx, state, W, H, getPortableCanoeMaxFuel, pointer);
      }
    }
    if (state) rafId = requestAnimationFrame(loop);
  }

  function tryRevivePlayer() {
    if (!state || state.revivesLeft <= 0) return false;
    state.revivesLeft--;
    const p = state.player;
    p.hp = Math.max(1, Math.round(p.maxHp * 0.6));
    p.invuln = 2.0;
    p.poisonTimer = 0;
    p.poisonDps = 0;
    state.shake = 10;
    Audio.seMuraFound();
    state.effects.push({
      type: 'jomon_sigil', x: p.x, y: p.y,
      r: 185, theme: 'heart', color: '#fde047',
      rot: 0, rotSpd: 2.4, life: 0.9, maxLife: 0.9
    });
    UI.showMajorCutin('REVIVAL', '祖霊の蘇生！', `残りの復活回数：${state.revivesLeft}回`, false, 3200);
    UI.showBanner(`祖霊の力で復活した！（残り復活 ${state.revivesLeft}回）`, 3800);
    return true;
  }

  function damagePlayer(rawDmg, poisonSec = 0, poisonDps = 0) {
    const p = state.player;
    if (state.diffConfig && state.diffConfig.isTourMode) return;
    if (p.invuln > 0) return;

    const jadeLv = p.weapons.jade_barrier || 0;
    if (jadeLv > 0 && p.jadeBarrierReady) {
      p.jadeBarrierReady = false;
      p.jadeBarrierCd = Math.max(4.5, 11.5 - jadeLv * 1.2);
      p.invuln = 0.65;
      state.shake = Math.max(state.shake, 5);
      Audio.seHit(true, true);
      state.effects.push({ type: 'ring', x: p.x, y: p.y, r: 165, color: '#34d399', life: 0.45 });
      state.effects.push({ type: 'dmg', x: p.x, y: p.y - 28, text: '翡翠結界!', color: '#34d399', life: 0.85 });
      for (let sp = 0; sp < 12; sp++) {
        const sa = (Math.PI * 2 / 12) * sp + Math.random() * 0.25;
        const spd = 130 + Math.random() * 110;
        state.effects.push({
          type: 'spark', x: p.x, y: p.y,
          vx: Math.cos(sa) * spd, vy: Math.sin(sa) * spd,
          color: sp % 2 === 0 ? '#34d399' : '#a7f3d0', size: 5.5, life: 0.42, maxLife: 0.42
        });
      }
      const counterDmg = 25 + jadeLv * 12;
      for (let i = state.enemies.length - 1; i >= 0; i--) {
        const e = state.enemies[i];
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < 165 + e.r) {
          const ka = Math.atan2(e.y - p.y, e.x - p.x);
          damageEnemy(state, e, counterDmg, true, Math.cos(ka) * 420, Math.sin(ka) * 420);
        }
      }
      return;
    }

    const armorCut = Math.min(0.60, (p.weapons.armor || 0) * 0.12);
    const charmCut = state.runCharms.has('dogu_fragment') ? 0.80 : 1.0;
    const enemyAtkMult = (state && state.diffConfig) ? state.diffConfig.enemyAtkMult : 1.0;
    const finalDmg = Math.max(1, rawDmg * enemyAtkMult * (1 - armorCut) * charmCut);
    p.hp -= finalDmg;
    p.invuln = 0.35;
    state.shake = Math.max(state.shake, 6);
    Audio.sePlayerHurt();

    if (poisonSec > 0) {
      const bellPoisonCut = Math.max(0.35, 1 - (p.weapons.purify_bell || 0) * 0.12);
      p.poisonTimer = Math.max(p.poisonTimer, poisonSec * bellPoisonCut);
      p.poisonDps = Math.max(p.poisonDps, poisonDps * (1 - armorCut * 0.7));
      state.effects.push({ type: 'dmg', x: p.x, y: p.y - 26, text: '毒を受けた！', color: '#c084fc', life: 0.9 });
    }

    if (p.hp <= 0) {
      if (!tryRevivePlayer()) endGame(false);
    }
  }

  function gainXp(val) {
    const p = state.player;
    const xpMult = (state && state.diffConfig) ? state.diffConfig.xpMult : 1.0;
    const total = val * xpMult + (state.xpFrac || 0);
    const addXp = Math.floor(total);
    state.xpFrac = total - addXp;
    p.xp += addXp;
    while (p.xp >= p.nextXp) {
      p.xp -= p.nextXp;
      p.lv++;
      p.nextXp = p.lv < 12
        ? Math.floor(p.nextXp * 1.15 + 4)
        : Math.floor(p.nextXp * 1.06 + 12);
      openLevelUp();
    }
  }

  function handleEraShift(eraLabel, subText) {
    UI.showMajorCutin('ERA SHIFT', eraLabel, subText, false, 3800);
  }

  function update(dt, rawDt = dt) {
    if (state.hitstop > 0) {
      state.hitstop = Math.max(0, state.hitstop - dt);
      return;
    }

    const p = state.player;
    const isTourMode = !!(state.diffConfig && state.diffConfig.isTourMode);
    state.elapsed += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);

    if (p.poisonTimer > 0) {
      p.poisonTimer = Math.max(0, p.poisonTimer - dt);
      p.hp -= p.poisonDps * dt;
      p.poisonTick += dt;
      if (p.poisonTick >= 0.85) {
        p.poisonTick = 0;
        state.effects.push({ type: 'dmg', x: p.x, y: p.y - 22, text: `-${Math.max(1, Math.round(p.poisonDps))}`, color: '#c084fc', life: 0.45 });
      }
      if (p.poisonTimer <= 0) p.poisonDps = 0;
      if (p.hp <= 0) {
        if (!tryRevivePlayer()) { endGame(false); return; }
      }
    }

    if (!state.isOnogoroBattle && state.elapsed >= 1000) { state.elapsed = 1000; endGame(true); return; }

    if ((p.weapons.jade_barrier || 0) > 0 && !p.jadeBarrierReady) {
      p.jadeBarrierCd -= dt;
      if (p.jadeBarrierCd <= 0) {
        p.jadeBarrierReady = true;
        state.effects.push({ type: 'ring', x: p.x, y: p.y, r: 48, color: '#34d399', life: 0.3 });
      }
    }
    if ((p.weapons.purify_bell || 0) > 0 && p.hp < p.maxHp) {
      p.purifyHealTick = (p.purifyHealTick || 0) + dt;
      if (p.purifyHealTick >= 1.0) {
        p.purifyHealTick -= 1.0;
        p.hp = Math.min(p.maxHp, p.hp + 0.6 + p.weapons.purify_bell * 0.45);
      }
    }

    if (state.pendingDoguMenuTimer > 0) {
      state.pendingDoguMenuTimer -= dt;
      if (state.pendingDoguMenuTimer <= 0) {
        state.pendingDoguMenuTimer = 0;
        openDoguSwitchModal();
        return;
      }
    }

    const sec = state.elapsed;
    const isAkahoya = sec >= 440 && sec < 520;
    const isLate = sec >= 840;

    if (state.activeBoss) Audio.setMode('boss');
    else if (isLate) Audio.setMode('late');
    else if (isAkahoya) Audio.setMode('crisis');
    else if (sec < 440) Audio.setMode('pioneer');
    else Audio.setMode('normal');

    if (p.obsidianBuff > 0) p.obsidianBuff = Math.max(0, p.obsidianBuff - dt);
    if (p.canoeBuff > 0) p.canoeBuff = Math.max(0, p.canoeBuff - dt);

    if (sec >= 100 && !state.earlyWarned) {
      state.earlyWarned = true;
      handleEraShift('縄文早期', '温暖化が進み、定住と貝塚の時代が始まった！');
    }
    if (sec >= 200 && !state.kaishinWarned) {
      state.kaishinWarned = true;
      handleEraShift('縄文前期・縄文海進', '海面が上昇！沿岸や携帯の丸木舟を活用せよ！');
    }
    if (sec >= 440 && !state.akahoyaWarned) {
      state.akahoyaWarned = true; state.shake = 14;
      handleEraShift('鬼界アカホヤ大噴火', '火山灰が列島を襲う！近くのムラへ避難せよ！');
    }
    if (sec >= 520 && !state.midWarned) {
      state.midWarned = true;
      handleEraShift('縄文中期', '火山灰が晴れ、火焔土器とクリ林が栄える最盛期へ！');
    }
    if (sec >= 680 && !state.postMidWarned) {
      state.postMidWarned = true;
      handleEraShift('縄文後期', '気候が冷涼化し、環状列石と石剣・土面の祭祀文化が広まった！');
    }
    if (sec >= 840 && !state.lateWarned) {
      state.lateWarned = true;
      handleEraShift('縄文晩期', '厳冬と『病霊』が蔓延…土偶の祈りで生き抜け！');
    }

    if (!isTourMode && sec >= 180 && !state.rush180Done) {
      state.rush180Done = true; state.shake = 10;
      UI.showBanner('【大群襲来！】前方にイノシシ・シカの群れ！', 4200);
      const rushBase = p.lastMoveAng || 0;
      const rushArc = (Math.PI * 4) / 3; // 進行方向中心に約240度
      for (let i = 0; i < 36; i++) {
        const a = rushBase - rushArc / 2 + (rushArc / 35) * i;
        spawnEnemy(state, W, H, 1.3, false, a, 'boar');
      }
      for (let i = 0; i < 18; i++) {
        const a = rushBase - rushArc / 2 + (rushArc / 17) * i + 0.08;
        spawnEnemy(state, W, H, 1.3, false, a, 'deer');
      }
      for (const e of state.enemies) { if (e.isDeer) e.isStampeding = true; }
    }
    if (!isTourMode && sec >= 420 && !state.rush420Done) {
      state.rush420Done = true; state.shake = 12;
      UI.showBanner('【噴火前兆！】獣とシカの群れが殺到！', 4200);
      for (let i = 0; i < 42; i++) spawnEnemy(state, W, H, 2.1, false, (Math.PI * 2 / 42) * i);
      for (let i = 0; i < 20; i++) spawnEnemy(state, W, H, 2.1, false, (Math.PI * 2 / 20) * i + 0.14, 'deer');
      for (const e of state.enemies) { if (e.isDeer) e.isStampeding = true; }
    }
    if (!isTourMode && sec >= 600 && !state.rush600Done) {
      state.rush600Done = true; state.shake = 12;
      UI.showBanner('【百獣の狂乱！】四方から獣の大群が迫る！', 4200);
      for (let i = 0; i < 54; i++) spawnEnemy(state, W, H, 3.4, false, (Math.PI * 2 / 54) * i);
    }
    if (!isTourMode && sec >= 780 && !state.rush780Done) {
      state.rush780Done = true; state.shake = 14;
      UI.showBanner('【大包囲網！】猛獣と精霊の大群が迫る！', 4200);
      for (let i = 0; i < 64; i++) spawnEnemy(state, W, H, 4.6, false, (Math.PI * 2 / 64) * i);
    }
    if (!isTourMode && sec >= 920 && !state.rush920Done) {
      state.rush920Done = true; state.shake = 16;
      UI.showBanner('【最終総攻撃！】病霊と獣の群れが襲来！', 4500);
      for (let i = 0; i < 74; i++) spawnEnemy(state, W, H, 5.6, true, (Math.PI * 2 / 74) * i);
    }

    const elev = getElevation(p.x / WORLD_SIZE, p.y / WORLD_SIZE);
    const sea = getSeaLevel(sec);
    const inWater = elev < sea;
    const inDeepSea = elev < sea - 0.035;
    const inCoast = elev >= sea - 0.035 && elev < sea + 0.014;

    const canoeGearLv = p.weapons.canoe_gear || 0;
    const maxPortableFuel = getPortableCanoeMaxFuel(canoeGearLv);
    if (canoeGearLv > 0) {
      if (!inWater) {
        if (p.portableCanoeDepleted) {
          p.portableCanoeDepleted = false;
          state.effects.push({ type: 'dmg', x: p.x, y: p.y - 26, text: '携帯丸木船 再使用可能！', color: '#38bdf8', life: 1.1 });
        }
        p.portableCanoeFuel = maxPortableFuel;
      } else if (p.canoeBuff <= 0 && !p.portableCanoeDepleted) {
        p.portableCanoeFuel = Math.max(0, p.portableCanoeFuel - dt);
        if (p.portableCanoeFuel <= 0) {
          p.portableCanoeDepleted = true;
          UI.showBanner('携帯丸木船の耐久が尽きた！一度陸地を踏むと再び乗船できます。', 3600);
          state.effects.push({ type: 'dmg', x: p.x, y: p.y - 26, text: '舟が浸水！陸地で再使用可', color: '#fbbf24', life: 1.3 });
        }
      }
    }

    const isOnCanoe = isTourMode || p.canoeBuff > 0 || (canoeGearLv > 0 && inWater && !p.portableCanoeDepleted && p.portableCanoeFuel > 0);

    const worldRes = World.updateWorldInteractions(state, dt, {
      gainXp,
      spawnPickup,
      onMuraEvent: triggerMuraRandomEvent,
      onLandmarkEvent: openLandmarkDiscoveryModal
    });
    if (worldRes.aborted) return;

    if (!isTourMode && isAkahoya && !state.akahoyaCleared && !worldRes.nearShelter) {
      p.hp -= 5.5 * dt;
      if (p.hp <= 0) {
        if (!tryRevivePlayer()) { endGame(false); return; }
      }
    }

    let miasmaSlow = 1.0;
    if (isLate && !state.plagueKingCleared) {
      for (const e of state.enemies) {
        if (e.isByorei && Math.hypot(p.x - e.x, p.y - e.y) < 120) { miasmaSlow = 0.65; break; }
      }
    }

    const keys = UI.keys;
    let vx = 0, vy = 0;
    let analogMag = 1.0;
    if (keys['w'] || keys['arrowup']) vy -= 1;
    if (keys['s'] || keys['arrowdown']) vy += 1;
    if (keys['a'] || keys['arrowleft']) vx -= 1;
    if (keys['d'] || keys['arrowright']) vx += 1;

    if (vx === 0 && vy === 0 && pointer.active && (pointer.dx !== 0 || pointer.dy !== 0)) {
      vx = pointer.dx;
      vy = pointer.dy;
      analogMag = Math.min(1.0, Math.hypot(vx, vy));
    }

    const vLen = Math.hypot(vx, vy);
    if (vLen > 0) {
      if (vx < -0.05) p.facingLeft = true; else if (vx > 0.05) p.facingLeft = false;
      p.lastMoveAng = Math.atan2(vy, vx);
      p.walkTimer += dt * 7 * Math.max(0.45, analogMag);
      let terrainMult = isTourMode ? 2.6 : 1.0;
      if (!isTourMode) {
        if (inDeepSea) terrainMult = isOnCanoe ? 1.42 : 0.52;
        else if (inCoast) terrainMult = isOnCanoe ? 1.32 : 0.85;
      } else if (inWater) {
        terrainMult = 2.9;
      }
      const bootsMult = 1 + (p.weapons.boots || 0) * 0.08;
      terrainMult *= miasmaSlow * bootsMult * analogMag;
      p.x = Math.max(400, Math.min(WORLD_SIZE - 400, p.x + (vx / vLen) * p.spd * terrainMult * dt));
      p.y = Math.max(400, Math.min(WORLD_SIZE - 400, p.y + (vy / vLen) * p.spd * terrainMult * dt));
    } else { p.walkTimer = 0; }

    if (state.isOnogoroBattle && state.onogoroArena) {
      const ar = state.onogoroArena;
      const adx = p.x - ar.x, ady = p.y - ar.y;
      const ad = Math.hypot(adx, ady);
      if (ad > ar.r - 24) {
        p.x = ar.x + (adx / ad) * (ar.r - 24);
        p.y = ar.y + (ady / ad) * (ar.r - 24);
      }
    }

    if (!state.isOnogoroBattle && !isTourMode && Array.isArray(FRONTIER_ZONES)) {
      for (const key of Object.keys(state.frontierDeclinedCooldown)) {
        if (state.frontierDeclinedCooldown[key] > 0) {
          state.frontierDeclinedCooldown[key] = Math.max(0, state.frontierDeclinedCooldown[key] - dt);
        }
      }
      const nxNow = p.x / WORLD_SIZE, nyNow = p.y / WORLD_SIZE;
      for (const fz of FRONTIER_ZONES) {
        if (fz.inTrigger(nxNow, nyNow)) {
          if ((state.frontierDeclinedCooldown[fz.endingId] || 0) <= 0) {
            openFrontierConfirmModal(fz);
            return;
          }
        } else if (fz.inWarn(nxNow, nyNow)) {
          if (!state.frontierWarned.has(fz.endingId)) {
            state.frontierWarned.add(fz.endingId);
            UI.showBanner(fz.warnText, 5500);
          }
        }
      }
    }

    if (!state.isOnogoroBattle && !isTourMode && state.bossIndex < DOGU_DEFS.length && !state.activeBoss) {
      const bDef = DOGU_DEFS[state.bossIndex];
      if (sec >= bDef.spawnAt) spawnSpiritBoss(state, bDef);
    }

    if (!state.isOnogoroBattle && !isTourMode && Array.isArray(REGION_BOSS_DEFS)) {
      if (!state.announcedRegionBosses) state.announcedRegionBosses = new Set();
      for (const rDef of REGION_BOSS_DEFS) {
        if (state.spawnedRegionBosses.has(rDef.id)) continue;
        if (sec < rDef.appearSec || sec >= rDef.endSec) continue;
        if (rDef.appearSec > 0 && !state.announcedRegionBosses.has(rDef.id)) {
          state.announcedRegionBosses.add(rDef.id);
          UI.showBanner(`★ ${rDef.triggerName || '列島の聖地'} に強大な気配が立ちこめた！（マップの★に触れると出現）`, 4600);
        }
        if (state.activeBoss) continue;
        const d = Math.hypot(p.x - rDef.nx * WORLD_SIZE, p.y - rDef.ny * WORLD_SIZE);
        if (d <= rDef.triggerRadius) {
          state.spawnedRegionBosses.add(rDef.id);
          spawnRegionBoss(state, rDef);
          break;
        }
      }
    }

    state.spawnTimer -= dt;
    if (!state.isOnogoroBattle && !isTourMode && state.spawnTimer <= 0) {
      const diff = 1.15 + sec / 155;
      let interval = 1.35, batchCount = 1, maxCap = 16;
      if (sec >= 840) {
        interval = 0.25; batchCount = 7; maxCap = 145;
      } else if (sec >= 680) {
        interval = 0.28; batchCount = 6; maxCap = 125;
      } else if (sec >= 520) {
        interval = 0.32; batchCount = 5; maxCap = 105;
      } else if (sec >= 440) {
        interval = 0.38; batchCount = 4; maxCap = 85;
      } else if (sec >= 200) {
        interval = 0.54; batchCount = 4; maxCap = 64;
      } else if (sec >= 100) {
        interval = 0.85; batchCount = 2; maxCap = 34;
      }
      state.spawnTimer = interval;
      let combatEnemyCount = 0;
      for (let idx = 0; idx < state.enemies.length; idx++) {
        const en = state.enemies[idx];
        if (!en.isDeer && !en.isWhale) combatEnemyCount++;
      }
      const roomLeft = maxCap - combatEnemyCount;
      if (roomLeft > 0) {
        const spawnCnt = Math.min(batchCount, roomLeft);
        for (let i = 0; i < spawnCnt; i++) spawnEnemy(state, W, H, diff, isLate);
      }

      if (sec < 100 && sec >= state.miniRushTimer && !state.activeBoss && roomLeft > 0) {
        state.miniRushTimer = sec + 30;
        const cnt = Math.min(4, roomLeft);
        const baseAng = Math.random() * Math.PI * 2;
        const sp = Math.random() < 0.5 ? 'boar' : 'wolf';
        UI.showBanner(
          sp === 'boar' ? '【小群襲来】イノシシの群れが接近！' : '【小群襲来】オオカミの群れが接近！',
          2600
        );
        for (let i = 0; i < cnt; i++) {
          const a = baseAng + (i - (cnt - 1) / 2) * 0.22;
          spawnEnemy(state, W, H, diff, isLate, a, sp);
        }
      } else if (sec >= 110 && sec >= state.miniRushTimer && !state.activeBoss && roomLeft > 4) {
        state.miniRushTimer = sec + 42 + Math.random() * 14;
        const baseAng = Math.random() * Math.PI * 2;
        const roll = Math.random();
        if (inWater && sec >= 200) {
          const isNorth = (p.y / WORLD_SIZE) <= 0.46 && (p.x / WORLD_SIZE) >= 0.64;
          const marineSp = isNorth && Math.random() < 0.5 ? 'sea_lion' : 'shark';
          const cnt = Math.min(10, roomLeft);
          UI.showBanner('【海の群れ】海の猛者が一斉に迫る！', 3200);
          for (let i = 0; i < cnt; i++) {
            const a = baseAng + (i - (cnt - 1) / 2) * 0.14;
            spawnEnemy(state, W, H, diff, isLate, a, marineSp);
          }
        } else if (roll < 0.5) {
          const half = Math.min(6, Math.floor(roomLeft / 2));
          UI.showBanner('【挟み撃ち】オオカミが左右から迫る！', 3200);
          for (let i = 0; i < half; i++) {
            const spread = (i - (half - 1) / 2) * 0.16;
            spawnEnemy(state, W, H, diff, isLate, baseAng + spread, 'wolf');
            spawnEnemy(state, W, H, diff, isLate, baseAng + Math.PI + spread, 'wolf');
          }
        } else {
          const cnt = Math.min(12, Math.max(6, Math.floor(roomLeft * 0.6)));
          const stampSp = Math.random() < 0.6 ? 'deer' : 'boar';
          UI.showBanner(
            stampSp === 'deer'
              ? '【大移動】シカの群れが駆け抜ける！'
              : '【突進の波】イノシシが片側から迫る！',
            3200
          );
          for (let i = 0; i < cnt; i++) {
            const a = baseAng + (i - (cnt - 1) / 2) * 0.11;
            spawnEnemy(state, W, H, diff, isLate, a, stampSp);
          }
          if (stampSp === 'deer') {
            for (const e of state.enemies) { if (e.isDeer) e.isStampeding = true; }
          }
        }
      }
    }

    updateWeapons(state, dt);
    updateJomonDogs(state, dt);
    updateEquippedDogu(state, dt);
    if (state.isOnogoroBattle) {
      updatePartnerHero(state, dt);
      updateFutureEntities(state, dt, damagePlayer);
    }

    if (state.effects.length > 96) {
      state.effects.splice(0, state.effects.length - 96);
    }

    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const pr = state.projectiles[i];
      if (pr.homing) {
        const target = getNearestEnemy(state);
        if (target) {
          const desired = Math.atan2(target.y - pr.y, target.x - pr.x);
          const spd = Math.hypot(pr.vx, pr.vy);
          pr.vx = pr.vx * 0.88 + Math.cos(desired) * spd * 0.12;
          pr.vy = pr.vy * 0.88 + Math.sin(desired) * spd * 0.12;
          pr.angle = Math.atan2(pr.vy, pr.vx);
        }
      }
      if (pr.gravity) {
        pr.vy += pr.gravity * dt;
      }
      pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
      if (pr.spinSpd) {
        pr.angle = (pr.angle || 0) + pr.spinSpd * dt;
      }
      if (pr.kind === 'spirit_boar') {
        if (!pr.trail) pr.trail = [];
        pr.trail.push({ x: pr.x, y: pr.y });
        if (pr.trail.length > 5) pr.trail.shift();
      }
      if (pr.life <= 0) { state.projectiles.splice(i, 1); continue; }
      for (let j = state.enemies.length - 1; j >= 0; j--) {
        const e = state.enemies[j];
        if (pr.hitSet && pr.hitSet.has(e)) continue;
        if (Math.hypot(pr.x - e.x, pr.y - e.y) < pr.r + e.r) {
          const kbForce = pr.knockback || 180;
          const pAng = Math.atan2(pr.vy, pr.vx);
          damageEnemy(state, e, pr.dmg, pr.isSpiritMagic, Math.cos(pAng) * kbForce, Math.sin(pAng) * kbForce);
          if (pr.pierce > 0) {
            pr.pierce--; if (!pr.hitSet) pr.hitSet = new Set(); pr.hitSet.add(e);
          } else { state.projectiles.splice(i, 1); break; }
        }
      }
    }

    for (let i = state.enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = state.enemyProjectiles[i];
      ep.x += ep.vx * dt;
      ep.y += ep.vy * dt;
      ep.life -= dt;
      if (ep.life <= 0) { state.enemyProjectiles.splice(i, 1); continue; }
      if (Math.hypot(ep.x - p.x, ep.y - p.y) < ep.r + 12) {
        damagePlayer(ep.dmg);
        state.enemyProjectiles.splice(i, 1);
        if (!state) return;
      }
    }

    const GRID_CELL = 72;
    const spatialGrid = new Map();
    for (let idx = 0; idx < state.enemies.length; idx++) {
      const en = state.enemies[idx];
      const gx = Math.floor(en.x / GRID_CELL);
      const gy = Math.floor(en.y / GRID_CELL);
      const gKey = (gx << 16) ^ gy;
      let cell = spatialGrid.get(gKey);
      if (!cell) {
        cell = [];
        spatialGrid.set(gKey, cell);
      }
      cell.push(idx);
    }

    const herdSurge = sec >= 440 || state.enemies.length >= 34;

    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      const distToP = Math.hypot(p.x - e.x, p.y - e.y);

      if (e.isWhale) {
        e.escapeTimer -= dt;
        if (e.escapeTimer <= 0 || distToP > 1650) {
          state.enemies.splice(i, 1);
          continue;
        }
      } else if (e.isDeer && !e.isStampeding && !herdSurge && distToP > 1100) {
        state.enemies.splice(i, 1);
        continue;
      } else if (!e.isBoss && !e.isRaider && distToP > 1450) {
        let relocated = false;
        for (let attempt = 0; attempt < 6; attempt++) {
          const rAng = Math.random() * Math.PI * 2;
          const rx = Math.max(400, Math.min(WORLD_SIZE - 400, p.x + Math.cos(rAng) * 780));
          const ry = Math.max(400, Math.min(WORLD_SIZE - 400, p.y + Math.sin(rAng) * 780));
          const rElev = getElevation(rx / WORLD_SIZE, ry / WORLD_SIZE);
          if (e.isMarine ? (rElev < sea - 0.004) : (rElev >= sea)) {
            e.x = rx; e.y = ry; e.anchorX = rx; e.anchorY = ry;
            relocated = true;
            break;
          }
        }
        if (!relocated) state.enemies.splice(i, 1);
        continue;
      }

      if (e.flashTimer > 0) e.flashTimer = Math.max(0, e.flashTimer - dt);
      if (e.hitStun > 0) e.hitStun = Math.max(0, e.hitStun - dt);

      if (e.kbX || e.kbY) {
        e.x += e.kbX * dt;
        e.y += e.kbY * dt;
        e.kbX *= Math.pow(0.04, dt);
        e.kbY *= Math.pow(0.04, dt);
        if (Math.hypot(e.kbX, e.kbY) < 4) { e.kbX = 0; e.kbY = 0; }
      }

      if (e.isBoss) {
        updateBossBehavior(state, e, dt, damagePlayer);
        if (!state) return;
      } else if (e.futureKind === 'shinkansen') {
        e.x += (e.dir || 1) * e.spd * dt;
        e.facingLeft = (e.dir || 1) < 0;
      } else if (e.isRaider) {
        const ang = Math.atan2(p.y - e.y, p.x - e.x);
        const isArcher = e.sprite === 'raider_girl';
        e.facingLeft = Math.cos(ang) < 0;
        e.shootTimer -= dt;
        if (isArcher) {
          if (distToP > 270) {
            e.x += Math.cos(ang) * e.spd * dt;
            e.y += Math.sin(ang) * e.spd * dt;
          } else if (distToP < 180) {
            e.x -= Math.cos(ang) * e.spd * 0.7 * dt;
            e.y -= Math.sin(ang) * e.spd * 0.7 * dt;
          }
          if (e.shootTimer <= 0) {
            e.shootTimer = 2.1 + Math.random() * 0.8;
            state.enemyProjectiles.push({
              x: e.x, y: e.y,
              vx: Math.cos(ang) * 315, vy: Math.sin(ang) * 315,
              angle: ang, sprite: 'proj_arrow',
              r: 7, dmg: 12, color: '#f97316', life: 2.5
            });
          }
        } else {
          // 男性の敵対村人：主人公より少し短いリーチ(100)の近接槍突き
          const spearReach = 100;
          const spearWidth = 20;
          if (distToP > 78) {
            e.x += Math.cos(ang) * e.spd * dt;
            e.y += Math.sin(ang) * e.spd * dt;
          } else if (distToP < 48) {
            e.x -= Math.cos(ang) * e.spd * 0.45 * dt;
            e.y -= Math.sin(ang) * e.spd * 0.45 * dt;
          }
          if (e.shootTimer <= 0 && distToP <= spearReach + 16) {
            e.shootTimer = 1.55 + Math.random() * 0.65;
            Audio.seSlash(false, false);
            state.effects.push({
              type: 'spear_thrust', x1: e.x, y1: e.y, angle: ang,
              reach: spearReach, width: spearWidth, isEvo: false, isEnemy: true,
              life: 0.24, maxLife: 0.24
            });
            const dxP = p.x - e.x, dyP = p.y - e.y;
            const proj = dxP * Math.cos(ang) + dyP * Math.sin(ang);
            const perp = Math.abs(-dxP * Math.sin(ang) + dyP * Math.cos(ang));
            if (proj > -10 && proj < spearReach + 14 && perp < spearWidth + 14) {
              damagePlayer(12, 0, 0);
              if (!state) return;
            }
          }
        }
      } else if (e.isStoneMonkey) {
        const ang = Math.atan2(p.y - e.y, p.x - e.x);
        e.facingLeft = Math.cos(ang) < 0;
        e.shootTimer -= dt;
        if (distToP > 210) {
          e.x += Math.cos(ang) * e.spd * dt;
          e.y += Math.sin(ang) * e.spd * dt;
        } else if (distToP < 125) {
          e.x -= Math.cos(ang) * e.spd * 0.72 * dt;
          e.y -= Math.sin(ang) * e.spd * 0.72 * dt;
        } else {
          const strafe = ang + Math.PI * 0.5 * ((e.aiSeed || 0) > 50 ? 1 : -1);
          e.x += Math.cos(strafe) * e.spd * 0.55 * dt;
          e.y += Math.sin(strafe) * e.spd * 0.55 * dt;
        }
        if (e.shootTimer <= 0 && distToP < 340) {
          e.shootTimer = 2.0 + Math.random() * 1.1;
          state.enemyProjectiles.push({
            x: e.x, y: e.y,
            vx: Math.cos(ang) * 235, vy: Math.sin(ang) * 235,
            angle: ang, sprite: 'proj_stone', size: 18,
            r: 5, dmg: 9, color: '#a8a29e', life: 2.0
          });
        }
      } else if (e.isWhale) {
        const stepX = Math.cos(e.swimAng) * e.spd * dt;
        const stepY = Math.sin(e.swimAng) * e.spd * dt;
        const nxW = e.x + stepX;
        const nyW = e.y + stepY;
        if (getElevation(nxW / WORLD_SIZE, nyW / WORLD_SIZE) >= sea - 0.012) {
          e.swimAng += Math.PI * 0.65;
        } else {
          e.x = nxW;
          e.y = nyW;
        }
        e.facingLeft = Math.cos(e.swimAng) < 0;
      } else if (e.isDeer) {
        if (e.isStampeding || herdSurge) {
          const stampAng = Math.atan2(p.y - e.y, p.x - e.x) + Math.sin(sec * 3.5 + e.aiSeed) * 0.22;
          const stampSpd = e.spd * 1.15;
          const vxMove = Math.cos(stampAng) * stampSpd;
          const vyMove = Math.sin(stampAng) * stampSpd;
          e.x += vxMove * dt;
          e.y += vyMove * dt;
          if (Math.abs(vxMove) > 4) e.facingLeft = vxMove < 0;
        } else {
          const ax = e.anchorX !== undefined ? e.anchorX : e.x;
          const ay = e.anchorY !== undefined ? e.anchorY : e.y;
          let rx = 0, ry = 0;
          if (distToP < 210) {
            const awayAng = Math.atan2(e.y - p.y, e.x - p.x);
            const backSpd = e.spd * 0.65;
            rx = Math.cos(awayAng) * backSpd;
            ry = Math.sin(awayAng) * backSpd;
          } else {
            const toAnchorD = Math.hypot(ax - e.x, ay - e.y);
            if (toAnchorD > 110) {
              const backAng = Math.atan2(ay - e.y, ax - e.x);
              rx = Math.cos(backAng) * (e.spd * 0.35);
              ry = Math.sin(backAng) * (e.spd * 0.35);
            } else {
              e.wanderTimer = (e.wanderTimer || 0) - dt;
              if (e.wanderTimer <= 0) {
                e.wanderTimer = 2.2 + Math.random() * 2.5;
                e.wanderAng = Math.random() * Math.PI * 2;
              }
              rx = Math.cos(e.wanderAng) * (e.spd * 0.16);
              ry = Math.sin(e.wanderAng) * (e.spd * 0.16);
            }
          }
          e.x += rx * dt;
          e.y += ry * dt;
          if (Math.abs(rx) > 4) e.facingLeft = rx < 0;
        }
      } else if (e.hitStun <= 0) {
        let ang = Math.atan2(p.y - e.y, p.x - e.x);
        let moveSpd = e.spd;

        if (e.sprite === 'boar' || e.isShark) {
          if (distToP < 245 && !e.charging) { e.charging = true; e.chargeTimer = 0.8; e.chargeAng = ang; }
          if (e.charging) {
            ang = e.chargeAng; moveSpd = e.spd * (e.isShark ? 2.25 : 2.1);
            e.chargeTimer -= dt;
            if (e.chargeTimer <= 0) e.charging = false;
          }
        } else if (e.sprite === 'wolf') {
          const flankAngle = e.packFlank || 0;
          const surroundBlend = Math.min(1, Math.max(0, (distToP - 65) / 220));
          ang += flankAngle * surroundBlend + Math.sin(sec * 2.4 + e.aiSeed) * 0.25;
        } else if (e.sprite === 'orca') {
          ang += Math.sin(sec * 4.5 + e.aiSeed) * 0.35;
        } else if (e.sprite === 'sea_lion') {
          const eElev = getElevation(e.x / WORLD_SIZE, e.y / WORLD_SIZE);
          moveSpd = eElev < sea + 0.015 ? e.spd * 1.45 : e.spd * 0.72;
        } else if (e.sprite === 'mamushi' || e.sprite === 'habu' || e.isJellyfish) {
          const strikeRange = e.sprite === 'habu' ? 230 : (e.isJellyfish ? 190 : 170);
          if (distToP < strikeRange && !e.striking) {
            e.striking = true;
            e.strikeTimer = e.sprite === 'habu' ? 0.55 : 0.45;
            e.strikeAng = ang;
          }
          if (e.striking) {
            ang = e.strikeAng;
            moveSpd = e.spd * (e.sprite === 'habu' ? 2.6 : (e.isJellyfish ? 2.1 : 2.2));
            e.strikeTimer -= dt;
            if (e.strikeTimer <= 0) e.striking = false;
          } else {
            ang += Math.sin(sec * (e.isJellyfish ? 4.5 : 6) + e.aiSeed) * 0.55;
          }
        } else if (e.isByorei) {
          ang += Math.sin(sec * 4 + e.aiSeed) * 0.65;
        }

        let sepX = 0, sepY = 0;
        const cgx = Math.floor(e.x / GRID_CELL);
        const cgy = Math.floor(e.y / GRID_CELL);
        for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            const bucket = spatialGrid.get(((cgx + ox) << 16) ^ (cgy + oy));
            if (!bucket) continue;
            for (let b = 0; b < bucket.length; b++) {
              const k = bucket[b];
              if (i === k) continue;
              const other = state.enemies[k];
              if (!other) continue;
              const minSep = (e.r + other.r) * 1.12;
              const dx = e.x - other.x, dy = e.y - other.y;
              const dSq = dx * dx + dy * dy;
              if (dSq > 0 && dSq < minSep * minSep) {
                const d = Math.sqrt(dSq);
                const push = (minSep - d) / minSep;
                sepX += (dx / d) * push * 135;
                sepY += (dy / d) * push * 135;
              }
            }
          }
        }

        const vxMove = Math.cos(ang) * moveSpd + sepX;
        const vyMove = Math.sin(ang) * moveSpd + sepY;
        e.x += vxMove * dt;
        e.y += vyMove * dt;
        e.facingLeft = vxMove < 0;
      }

      const hitDist = e.r + 14;
      const curDist = Math.hypot(p.x - e.x, p.y - e.y);
      if (curDist < hitDist) {
        if (e.isWhale) {
          // クジラは攻撃しない
        } else if (e.isDeer && !herdSurge && !e.isStampeding) {
          const pushAng = Math.atan2(p.y - e.y, p.x - e.x);
          const overlap = hitDist - curDist;
          p.x += Math.cos(pushAng) * overlap;
          p.y += Math.sin(pushAng) * overlap;
        } else {
          const dmgTaken = e.isBoss ? 24
            : (e.sprite === 'brown_bear' ? 24
            : (e.isSuperRedBear ? 22
            : (e.isWhiteOrca ? 18
            : (e.sprite === 'sea_lion' ? 14
            : (e.isShark ? (e.isElite ? 18 : 13)
            : (e.isElite ? 16 : 10))))));
          const pSec = e.sprite === 'habu' ? 5.0 : ((e.sprite === 'mamushi' || e.isJellyfish) ? 3.5 : 0);
          const pDps = e.sprite === 'habu' ? 4.5 : ((e.sprite === 'mamushi' || e.isJellyfish) ? 2.8 : 0);
          damagePlayer(dmgTaken, pSec, pDps);
          if (!state) return;
        }
      }
    }

    for (let i = state.dyingEnemies.length - 1; i >= 0; i--) {
      const de = state.dyingEnemies[i];
      de.x += de.vx * dt; de.y += de.vy * dt;
      de.rot += de.rotSpd * dt;
      de.life -= dt;
      if (de.life <= 0) state.dyingEnemies.splice(i, 1);
    }

    if (state.pickups.length > 140) {
      while (state.pickups.length > 110) {
        const old = state.pickups.shift();
        const target = state.pickups.find(pk => pk.type === old.type);
        if (target) target.val += old.val;
        else { state.pickups.push(old); break; }
      }
    }

    const maskMult = 1 + (p.weapons.mask || 0) * 0.25;
    const effectiveMagnet = p.magnet * maskMult;

    for (let i = state.pickups.length - 1; i >= 0; i--) {
      const pk = state.pickups[i];
      if (pk.popTimer > 0) {
        pk.x += pk.vx * dt; pk.y += pk.vy * dt;
        pk.vx *= Math.pow(0.05, dt); pk.vy *= Math.pow(0.05, dt);
        pk.popTimer -= dt;
      }
      const d = Math.hypot(p.x - pk.x, p.y - pk.y);
      if (pk.forced || (d < effectiveMagnet && pk.popTimer <= 0.08)) {
        const ang = Math.atan2(p.y - pk.y, p.x - pk.x);
        const pullSpd = pk.forced ? 680 : 520;
        pk.x += Math.cos(ang) * pullSpd * dt;
        pk.y += Math.sin(ang) * pullSpd * dt;
      }
      if (d < 24) {
        if (pk.type === 'xp') { Audio.sePickup(false); gainXp(pk.val); }
        else if (pk.type === 'shell') {
          Audio.sePickup(true);
          const sMult = (state && state.diffConfig) ? state.diffConfig.shellMult : 1.0;
          const rawS = pk.val * sMult;
          const gainedS = Math.floor(rawS) + (Math.random() < (rawS % 1) ? 1 : 0);
          p.shells += Math.max(1, gainedS);
        }
        else if (pk.type === 'meat') {
          Audio.sePickup(true);
          const healAmt = pk.val || 5;
          const prevHp = p.hp;
          p.hp = Math.min(p.maxHp, p.hp + healAmt);
          const gained = Math.round(p.hp - prevHp);
          state.effects.push({
            type: 'dmg', x: p.x, y: p.y - 24,
            text: gained > 0 ? `+${gained}` : 'HP満タン',
            color: gained > 0 ? '#4ade80' : '#86efac',
            life: 0.65
          });
        }
        state.pickups.splice(i, 1);
      }
    }

    for (let i = state.effects.length - 1; i >= 0; i--) {
      const ef = state.effects[i];
      ef.life -= dt;
      if (ef.type === 'spark') {
        ef.x += ef.vx * dt;
        ef.y += ef.vy * dt;
        ef.vx *= Math.pow(0.12, dt);
        ef.vy *= Math.pow(0.12, dt);
      } else if (ef.type === 'mote') {
        ef.x += (p.x - ef.x) * Math.min(1, dt * 6.5);
        ef.y += (p.y - ef.y) * Math.min(1, dt * 6.5) - 24 * dt;
      } else if (ef.type === 'jomon_sigil') {
        if (ef.followPlayer) { ef.x = p.x; ef.y = p.y; }
        ef.rot += (ef.rotSpd || 1.8) * dt;
      } else if (ef.type === 'sword_slash') {
        ef.x = p.x;
        ef.y = p.y;
      } else if (ef.type === 'dogu_cast') {
        ef.x = p.x;
        ef.y = p.y - 46 - (1 - ef.life / (ef.maxLife || 0.85)) * 18;
      }
      if (ef.life <= 0) state.effects.splice(i, 1);
    }

    for (const wp of state.weatherParticles) {
      wp.y += wp.spdY * dt;
      wp.x += (wp.drift + Math.sin(sec * 2 + wp.y * 0.02) * 14) * dt;
      if (wp.y > H) { wp.y = -8; wp.x = Math.random() * W; }
      if (wp.x < 0) wp.x = W; else if (wp.x > W) wp.x = 0;
    }

    hudTickAccum += rawDt;
    if (hudTickAccum >= 0.16) {
      hudTickAccum = 0;
      UI.updateHud(state, inCoast, inDeepSea, isOnCanoe);
    }
  }

  function checkVisitMilestoneBonus() {
    if (!state || state.paused || isAnyModalOpen()) return;
    if (state.diffConfig && state.diffConfig.isTourMode) return;
    const totalVisited = (state.visitedMurasThisRun ? state.visitedMurasThisRun.size : 0)
                       + (state.visitedLandmarksThisRun ? state.visitedLandmarksThisRun.size : 0);
    const nextStep = Math.floor(totalVisited / 7);
    if (nextStep > (state.visitBonusStep || 0)) {
      state.visitBonusStep = nextStep;
      Audio.sePickup(true);
      UI.showBanner(`【探索ボーナス】累計${totalVisited}ヶ所訪問達成！縄文の知恵（LvUP）を獲得！`, 4200);
      openLevelUp();
    }
  }

  function openLandmarkDiscoveryModal(lm, bonusText = '') {
    if (!state || isAnyModalOpen()) return;
    state.paused = true;
    UI.clearMoveKeys();
    resetPointerStick();
    Audio.seMuraFound();

    const kindLabels = {
      mountain: '霊峰・名山',
      volcano: '活火山',
      lake: '聖なる湖',
      coast: '翡翠の海岸',
      caldera: '海底火山カルデラ',
      strait: '大海峡'
    };
    const natKeyMap = {
      mountain: 'landmark_nat_mountain',
      volcano: 'landmark_nat_volcano',
      lake: 'landmark_nat_lake',
      coast: 'landmark_nat_jade_coast',
      caldera: 'landmark_nat_caldera',
      strait: 'landmark_nat_strait'
    };

    const modal = document.getElementById('discoveryScreen');
    const kickerEl = document.getElementById('discKicker');
    if (kickerEl) kickerEl.textContent = 'NATURAL LANDMARK';
    document.getElementById('discMuraName').textContent = lm.name;
    document.getElementById('discMuraRegion').textContent = `${kindLabels[lm.kind] || '名所'}${bonusText ? ` ｜ 🎁 ${bonusText}` : ''}`;
    document.getElementById('discMuraDesc').textContent = lm.desc;

    const natUniqueKeyMap = {
      fujisan: 'landmark_nat_fuji',
      sakurajima: 'landmark_nat_sakurajima',
      asosan: 'landmark_nat_aso',
      biwako: 'landmark_nat_biwako'
    };
    const imgKey = natUniqueKeyMap[lm.id] || natKeyMap[lm.kind] || 'landmark_nat_mountain';
    const imgUrl = (ASSETS[imgKey] && ASSETS[imgKey].url) ? ASSETS[imgKey].url : '';
    const vis = document.getElementById('discMuraVisual');
    vis.innerHTML = imgUrl ? `<img src="${imgUrl}" style="max-height:110px;max-width:200px;object-fit:contain;">` : '';

    const closeBtn = document.getElementById('closeDiscoveryBtn');
    closeBtn.onclick = () => {
      if (kickerEl) kickerEl.textContent = 'NEW MURA DISCOVERED';
      modal.classList.add('hidden');
      UI.clearKbChoices();
      if (!state) return;
      state.paused = false;
      lastTime = performance.now();
      gainXp(20);
      if (!state.paused) checkVisitMilestoneBonus();
    };
    modal.classList.remove('hidden');
    UI.registerKbChoices([closeBtn]);
  }

  function openDiscoveryModal(m, conqueredRegion = null) {
    state.paused = true;
    UI.clearMoveKeys();
    resetPointerStick();
    Audio.seMuraFound();

    const modal = document.getElementById('discoveryScreen');
    const kickerEl = document.getElementById('discKicker');
    if (kickerEl) kickerEl.textContent = 'NEW MURA DISCOVERED';
    const hubTag = UI.REGIONAL_HUB_IDS.includes(m.id) ? '【新スタート拠点解放！】' : '';
    document.getElementById('discMuraName').textContent = m.name;
    document.getElementById('discMuraRegion').textContent = `${m.region} ${hubTag}`;
    document.getElementById('discMuraDesc').textContent = m.desc;

    const imgUrl = getMuraLandmarkAssetUrl(m);
    const vis = document.getElementById('discMuraVisual');
    vis.innerHTML = imgUrl ? `<img src="${imgUrl}" style="max-height:92px;max-width:180px;object-fit:contain;">` : '';

    const closeBtn = document.getElementById('closeDiscoveryBtn');
    closeBtn.onclick = () => {
      modal.classList.add('hidden');
      UI.clearKbChoices();
      if (conqueredRegion) {
        UI.openRegionConquestModal(conqueredRegion, () => {
          if (!state) return;
          state.paused = false;
          lastTime = performance.now();
          checkVisitMilestoneBonus();
        });
      } else {
        state.paused = false;
        lastTime = performance.now();
        checkVisitMilestoneBonus();
      }
    };
    modal.classList.remove('hidden');
    UI.registerKbChoices([closeBtn]);
  }

  function flushDiscoveryAfterEvent(m, isNewDiscovery, conqueredRegion) {
    if (!state) return;
    if (isNewDiscovery) {
      openDiscoveryModal(m, conqueredRegion);
      return;
    }
    if (conqueredRegion) {
      state.paused = true;
      resetPointerStick();
      UI.openRegionConquestModal(conqueredRegion, () => {
        if (!state) return;
        state.paused = false;
        lastTime = performance.now();
        checkVisitMilestoneBonus();
      });
      return;
    }
    checkVisitMilestoneBonus();
  }

  function triggerMuraRandomEvent(m, isNewDiscovery, conqueredRegion = null) {
    const p = state.player;
    const roll = Math.random();
    const afterSubMenu = () => flushDiscoveryAfterEvent(m, isNewDiscovery, conqueredRegion);

    if (roll < 0.25) {
      p.shells += 30;
      p.hp = Math.min(p.maxHp, p.hp + 40);
      Audio.sePickup(true);
      UI.showBanner(`【${m.name}】ムラの歓迎：HP+40回復 ＆ 貝殻+30枚！`, 4000);
    } else if (roll < 0.50) {
      Audio.sePickup(true);
      openMerchantMenu(m.name, afterSubMenu);
      return;
    } else if (roll < 0.75) {
      Audio.seMuraFound();
      openShrineMenu(m.name, afterSubMenu);
      return;
    } else {
      Audio.seBossSpawn();
      state.shake = 8;
      UI.showBanner(`【奇襲！】${m.name} の敵対部族に囲まれた！槍と矢を避けて撃退せよ！`, 4500);
      const count = 7;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 / count) * i;
        const rx = p.x + Math.cos(a) * 320;
        const ry = p.y + Math.sin(a) * 320;
        const isFemale = i % 2 === 1;
        state.enemies.push({
          x: rx, y: ry, hp: 55 + state.elapsed * 0.15, maxHp: 55 + state.elapsed * 0.15,
          spd: 95, r: 16, sprite: isFemale ? 'raider_girl' : 'raider_boy', size: 52,
          kbResist: 0.7, kbX: 0, kbY: 0, hitStun: 0, aiSeed: i,
          shootTimer: 1.0 + Math.random() * 1.2,
          shellChance: 1.0, isBoss: false, isRaider: true, isElite: false, facingLeft: Math.cos(a) > 0, flashTimer: 0
        });
      }
    }

    flushDiscoveryAfterEvent(m, isNewDiscovery, conqueredRegion);
  }

  function openMerchantMenu(muraName = '', onDone = null) {
    state.paused = true;
    UI.clearMoveKeys();
    resetPointerStick();
    document.getElementById('levelUpTools').innerHTML = '';
    const modal = document.getElementById('levelUpScreen');
    modal.querySelector('h2').textContent = `${muraName}の交易商人（所持貝殻: ${state.player.shells}枚）`;
    const list = document.getElementById('choiceList');
    list.innerHTML = '';

    const finishMerchant = (bannerMsg) => {
      modal.querySelector('h2').textContent = '縄文の知恵を授かる';
      modal.classList.add('hidden');
      UI.clearKbChoices();
      state.paused = false;
      lastTime = performance.now();
      if (bannerMsg) UI.showBanner(bannerMsg, 3800);
      if (typeof onDone === 'function') onDone();
    };

    const items = [];

    // 1. 進化アイテム枠（2つ、100枚）：未購入から優先し、不足分は購入済みから補填
    const unownedCharms = CHARMS.filter(c => !state.runCharms.has(c.id)).sort(() => Math.random() - 0.5);
    const ownedCharms = CHARMS.filter(c => state.runCharms.has(c.id)).sort(() => Math.random() - 0.5);
    const pickedCharms = [...unownedCharms, ...ownedCharms].slice(0, 2);

    pickedCharms.forEach(c => {
      const isOwned = state.runCharms.has(c.id);
      const cost = 100;
      const div = document.createElement('div');
      div.className = 'choice-item';
      if (isOwned) {
        div.style.opacity = '0.55';
        div.innerHTML = `<div style="font-size:15px;font-weight:bold;color:#a8a29e;">【進化秘宝】${c.name} — 購入済</div><div style="font-size:12px;color:#a8a29e;margin-top:3px;font-family:sans-serif;">${c.desc}</div>`;
        div.onclick = () => UI.showBanner('この進化アイテムはすでに所持しています', 1800);
      } else {
        div.innerHTML = `<div style="font-size:15px;font-weight:bold;color:#fde68a;">【進化秘宝】${c.name} — ${cost}枚</div><div style="font-size:12px;color:#e7e5e4;margin-top:3px;font-family:sans-serif;">${c.desc}</div>`;
        div.onclick = () => {
          if (state.player.shells >= cost) {
            state.player.shells -= cost;
            state.runCharms.add(c.id);
            if (c.id === 'boar_tusk') state.player.atkMult += 0.20;
            if (c.id === 'amber_magatama') state.player.magnet *= 1.5;
            if (c.id === 'dogu_fragment') { state.player.maxHp += 40; state.player.hp = state.player.maxHp; }
            if (c.id === 'jomon_rope') state.player.spd *= 1.18;
            Audio.sePickup(true);
            finishMerchant(`交易成立！お守り【${c.name}】を身につけた！`);
          } else {
            UI.showBanner('貝殻が足りません！', 2000);
          }
        };
      }
      list.appendChild(div);
      items.push(div);
    });

    const fieldGoods = [
      {
        id: 'trade_chestnut',
        name: '完熟クリの実セット',
        cost: 30,
        color: '#84cc16',
        desc: 'その場で HP+40 回復・毒解除 ＆ 経験値+8 を獲得する',
        apply: () => {
          const p = state.player;
          p.hp = Math.min(p.maxHp, p.hp + 40);
          p.poisonTimer = 0;
          Audio.seGimmick('chestnut');
          gainXp(8);
          state.effects.push({ type: 'dmg', x: p.x, y: p.y - 24, text: 'クリの実！HP+40', color: '#84cc16', life: 1.2 });
        }
      },
      {
        id: 'trade_obsidian',
        name: '黒曜石の鋭刃（砥石済）',
        cost: 30,
        color: '#e2e8f0',
        desc: 'その場で 25秒間 攻撃力+50% ＆ 会心率+25% の鋭刃状態になる',
        apply: () => {
          const p = state.player;
          p.obsidianBuff = Math.max(p.obsidianBuff, 25);
          Audio.seGimmick('obsidian');
          state.effects.push({ type: 'ring', x: p.x, y: p.y, r: 95, color: '#94a3b8', life: 0.55 });
          state.effects.push({ type: 'dmg', x: p.x, y: p.y - 24, text: '黒曜石の鋭刃！25秒間UP', color: '#e2e8f0', life: 1.3 });
        }
      },
      {
        id: 'trade_pot',
        name: '神秘の磁石壺（古い土器）',
        cost: 30,
        color: '#e9d5ff',
        desc: '列島中に散らばる全てのドングリと貝殻をプレイヤーのもとへ一斉吸引する',
        apply: () => {
          const p = state.player;
          for (let k = 0; k < 8; k++) {
            const a = (Math.PI * 2 / 8) * k;
            state.pickups.push({
              type: 'xp', x: p.x + Math.cos(a) * 260, y: p.y + Math.sin(a) * 260,
              val: 2, vx: 0, vy: 0, popTimer: 0, forced: true
            });
          }
          state.pickups.forEach(pk => { pk.forced = true; pk.popTimer = 0; });
          Audio.seMuraFound();
          state.effects.push({ type: 'ring', x: p.x, y: p.y, r: 220, color: '#a855f7', life: 0.65 });
          state.effects.push({ type: 'dmg', x: p.x, y: p.y - 24, text: '神秘の磁石壺！全回収！', color: '#e9d5ff', life: 1.3 });
        }
      },
      {
        id: 'trade_canoe',
        name: '大型丸木舟の貸し出し',
        cost: 30,
        color: '#38bdf8',
        desc: 'その場で 24秒間 海上を高速航行できる丸木舟に乗船する',
        apply: () => {
          const p = state.player;
          p.canoeBuff = Math.max(p.canoeBuff, 24);
          Audio.seGimmick('canoe');
          state.effects.push({ type: 'ring', x: p.x, y: p.y, r: 95, color: '#38bdf8', life: 0.55 });
          state.effects.push({ type: 'dmg', x: p.x, y: p.y - 24, text: '丸木舟に乗船！24秒間', color: '#38bdf8', life: 1.3 });
        }
      }
    ];

    const meatGood = {
      id: 'trade_meat',
      name: '獣の焼き肉',
      cost: 5,
      color: '#fca5a5',
      desc: 'その場で HP+10 回復する',
      apply: () => {
        const p = state.player;
        const prev = p.hp;
        p.hp = Math.min(p.maxHp, p.hp + 10);
        const gained = Math.round(p.hp - prev);
        Audio.sePickup(true);
        state.effects.push({ type: 'dmg', x: p.x, y: p.y - 24, text: gained > 0 ? `肉！HP+${gained}` : 'HP満タン', color: '#4ade80', life: 1.0 });
      }
    };

    // 2. 一般アイテム枠（1つ、30枚）＋ 3. 肉枠（1つ、5枚）
    const pickedGeneral = fieldGoods.sort(() => Math.random() - 0.5).slice(0, 1);
    const pickedGoods = [...pickedGeneral, meatGood];

    pickedGoods.forEach(g => {
      const div = document.createElement('div');
      div.className = 'choice-item';
      div.innerHTML = `<div style="font-size:15px;font-weight:bold;color:${g.color};">【交易品】${g.name} — ${g.cost}枚</div><div style="font-size:12px;color:#e7e5e4;margin-top:3px;font-family:sans-serif;">${g.desc}</div>`;
      div.onclick = () => {
        if (state.player.shells >= g.cost) {
          state.player.shells -= g.cost;
          finishMerchant(`交易成立！【${g.name}】を購入した！`);
          if (state) g.apply();
        } else {
          UI.showBanner('貝殻が足りません！', 2000);
        }
      };
      list.appendChild(div);
      items.push(div);
    });

    const leaveBtn = document.createElement('div');
    leaveBtn.className = 'choice-item';
    leaveBtn.innerHTML = `<div style="font-size:14px;color:#a8a29e;text-align:center;">取引を終えて旅に戻る</div>`;
    leaveBtn.onclick = () => finishMerchant(null);
    list.appendChild(leaveBtn);
    items.push(leaveBtn);

    modal.classList.remove('hidden');
    UI.registerKbChoices(items);
  }

  function openShrineMenu(muraName = '', onDone = null) {
    state.paused = true;
    UI.clearMoveKeys();
    resetPointerStick();
    document.getElementById('levelUpTools').innerHTML = '';
    const modal = document.getElementById('levelUpScreen');
    modal.querySelector('h2').textContent = `${muraName}の呪術師：どのムラへ転移する？`;
    const list = document.getElementById('choiceList');
    list.innerHTML = '';

    const finishShrine = (bannerMsg) => {
      modal.querySelector('h2').textContent = '縄文の知恵を授かる';
      modal.classList.add('hidden');
      UI.clearKbChoices();
      state.paused = false;
      lastTime = performance.now();
      if (bannerMsg) UI.showBanner(bannerMsg, 4000);
      if (typeof onDone === 'function') onDone();
    };

    const activeDiscovered = MURAS.filter(m => isMuraActive(m, state.elapsed) && saveData.discoveredMuras.includes(m.id));
    const picks = activeDiscovered.sort(() => Math.random() - 0.5).slice(0, 3);
    const items = [];

    picks.forEach(m => {
      const div = document.createElement('div');
      div.className = 'choice-item';
      div.innerHTML = `<div style="font-size:15px;font-weight:bold;color:#7dd3fc;">${m.name} へ転移する</div><div style="font-size:12px;color:#e7e5e4;margin-top:3px;font-family:sans-serif;">${m.region}</div>`;
      div.onclick = () => {
        state.player.x = m.nx * WORLD_SIZE;
        state.player.y = m.ny * WORLD_SIZE;
        state.effects.push({
          type: 'jomon_sigil', x: state.player.x, y: state.player.y,
          r: 170, theme: 'shell', color: '#38bdf8',
          rot: 0, rotSpd: 2.5, life: 0.8, maxLife: 0.8
        });
        Audio.seMuraFound();
        finishShrine(`呪術師の力で【${m.name}】へ瞬間移動した！`);
      };
      list.appendChild(div);
      items.push(div);
    });

    const cancelBtn = document.createElement('div');
    cancelBtn.className = 'choice-item';
    cancelBtn.innerHTML = `<div style="font-size:14px;color:#a8a29e;text-align:center;">転移せずにこの場に留まる</div>`;
    cancelBtn.onclick = () => finishShrine(null);
    list.appendChild(cancelBtn);
    items.push(cancelBtn);

    modal.classList.remove('hidden');
    UI.registerKbChoices(items);
  }

  function openLevelUp() {
    state.paused = true; Audio.seLevelUp();
    UI.clearMoveKeys();
    resetPointerStick();
    const modal = document.getElementById('levelUpScreen');
    const p = state.player;
    let banishMode = false;

    const MAX_SLOTS = 5;
    const weaponIds = UPGRADE_POOL.filter(u => u.category === 'weapon').map(u => u.id);
    const gearIds = UPGRADE_POOL.filter(u => u.category === 'gear').map(u => u.id);

    function buildChoices() {
      const ownedWeapons = weaponIds.filter(id => (p.weapons[id] || 0) > 0);
      const ownedGears = gearIds.filter(id => (p.weapons[id] || 0) > 0);
      const weaponSlotsFull = ownedWeapons.length >= MAX_SLOTS;
      const gearSlotsFull = ownedGears.length >= MAX_SLOTS;

      modal.querySelector('h2').textContent = banishMode
        ? '封印する知恵を選択（この周回から除外）'
        : `縄文の知恵を授かる（武器 ${ownedWeapons.length}/${MAX_SLOTS}・補助 ${ownedGears.length}/${MAX_SLOTS}）`;

      const toolsBox = document.getElementById('levelUpTools');
      toolsBox.innerHTML = '';

      if ((saveData.rerollLv || 0) > 0) {
        const rBtn = document.createElement('button');
        rBtn.type = 'button';
        rBtn.className = 'choice-tool-btn';
        rBtn.disabled = state.rerollsLeft <= 0;
        rBtn.textContent = `🔄 引き直し（残 ${state.rerollsLeft}回）`;
        rBtn.onclick = () => {
          if (state.rerollsLeft > 0) {
            state.rerollsLeft--;
            banishMode = false;
            Audio.sePickup(true);
            buildChoices();
          }
        };
        toolsBox.appendChild(rBtn);
      }

      if ((saveData.banishLv || 0) > 0) {
        const bBtn = document.createElement('button');
        bBtn.type = 'button';
        bBtn.className = 'choice-tool-btn' + (banishMode ? ' active-mode' : '');
        bBtn.disabled = state.banishesLeft <= 0;
        bBtn.textContent = banishMode
          ? `🚫 封印モード中（候補をクリックで除外）`
          : `🚫 封印（残 ${state.banishesLeft}回）`;
        bBtn.onclick = () => {
          if (state.banishesLeft > 0) {
            banishMode = !banishMode;
            buildChoices();
          }
        };
        toolsBox.appendChild(bBtn);
      }

      const readyEvos = EVOLUTIONS.filter(ev => {
        const maxLv = getEquipmentMaxLevel(ev.weapon);
        const hasCatalyst = ev.gear
          ? (p.weapons[ev.gear] || 0) >= 1
          : state.runCharms.has(ev.charm);
        return !state.evolutions.has(ev.id) &&
               !state.banishedIds.has(ev.id) &&
               (p.weapons[ev.weapon] || 0) >= maxLv &&
               hasCatalyst;
      });

      const avail = UPGRADE_POOL.filter(u => {
        if (!isEquipUnlocked(u.id)) return false;
        if (state.banishedIds.has(u.id)) return false;
        const curLv = p.weapons[u.id] || 0;
        const maxLv = getEquipmentMaxLevel(u.id);
        if (curLv >= maxLv) return false;
        if (curLv === 0) {
          if (u.category === 'weapon' && weaponSlotsFull) return false;
          if (u.category === 'gear' && gearSlotsFull) return false;
        }
        return true;
      });

      let choices = [...readyEvos, ...avail.sort(() => Math.random() - 0.5)].slice(0, 3);
      if (choices.length === 0) {
        choices = [{
          id: 'spirit_feast',
          name: '祖霊の糧（完凸ボーナス）',
          desc: '全装備が極みに達した！HPを40回復・毒解除し、貝殻を12枚獲得する'
        }];
      }

      const list = document.getElementById('choiceList');
      list.innerHTML = '';
      const items = [];

      choices.forEach(u => {
        const isEvo = u.id.startsWith('evo_');
        const isFeast = u.id === 'spirit_feast';
        const lv = p.weapons[u.id] || 0;
        const iconUrl = getUpgradeIconUrl(u.id);
        const iconHtml = iconUrl
          ? `<div class="choice-icon-box"><img src="${iconUrl}" alt="${u.name}"></div>`
          : '';
        const catTag = u.category === 'weapon' ? '武器' : (u.category === 'gear' ? '補助' : '');

        const div = document.createElement('div');
        div.className = 'choice-item choice-item-with-icon';
        if (banishMode && !isFeast) div.style.borderColor = '#f87171';
        else if (isEvo) div.style.borderColor = '#38bdf8';

        if (isEvo) {
          div.innerHTML = `${iconHtml}<div class="choice-text-box"><div style="font-size:14px;font-weight:bold;color:#38bdf8;">${u.name}</div><div style="font-size:11.5px;color:#e7e5e4;margin-top:2px;font-family:sans-serif;">${banishMode ? 'クリックで封印します' : u.desc}</div></div>`;
        } else if (isFeast) {
          div.innerHTML = `${iconHtml}<div class="choice-text-box"><div style="font-size:14px;font-weight:bold;color:#4ade80;">${u.name}</div><div style="font-size:11.5px;color:#e7e5e4;margin-top:2px;font-family:sans-serif;">${u.desc}</div></div>`;
        } else {
          const maxLv = getEquipmentMaxLevel(u.id);
          const lvLabel = lv === 0 ? `${catTag} NEW 1/${maxLv}` : `${catTag} Lv.${lv}→${lv + 1}/${maxLv}`;
          div.innerHTML = `${iconHtml}<div class="choice-text-box"><div style="font-size:14px;font-weight:bold;color:#fde68a;">${u.name} <span style="font-size:11.5px;color:#fcd34d;">${lvLabel}</span></div><div style="font-size:11.5px;color:#e7e5e4;margin-top:2px;font-family:sans-serif;">${banishMode ? 'クリックで封印します' : u.desc}</div></div>`;
        }

        div.onclick = () => {
          if (banishMode) {
            if (isFeast) {
              UI.showBanner('祖霊の糧は封印できません', 1800);
              return;
            }
            state.banishesLeft--;
            state.banishedIds.add(u.id);
            banishMode = false;
            Audio.seHit(false, false);
            buildChoices();
            return;
          }
          if (isEvo) {
            state.evolutions.add(u.id);
            UI.showBanner(`${u.name} に超進化した！`, 4000);
          } else if (isFeast) {
            p.hp = Math.min(p.maxHp, p.hp + 40);
            p.poisonTimer = 0;
            p.shells += 12;
            Audio.sePickup(true);
          } else {
            p.weapons[u.id] = lv + 1;
            if (u.id === 'acorn') {
              p.maxHp += 20;
              p.hp = Math.min(p.maxHp, p.hp + 20);
              p.poisonTimer = 0;
            } else if (u.id === 'canoe_gear') {
              p.portableCanoeDepleted = false;
              p.portableCanoeFuel = getPortableCanoeMaxFuel(p.weapons.canoe_gear);
            } else if (u.id === 'jade_barrier' && lv === 0) {
              p.jadeBarrierReady = true;
              p.jadeBarrierCd = 0;
            }
          }
          toolsBox.innerHTML = '';
          modal.classList.add('hidden');
          UI.clearKbChoices();
          state.paused = false; lastTime = performance.now();
        };
        list.appendChild(div);
        items.push(div);
      });

      modal.classList.remove('hidden');
      UI.registerKbChoices(items);
    }

    buildChoices();
  }

  function openFrontierConfirmModal(fz) {
    if (!state || isAnyModalOpen()) return;
    state.paused = true;
    UI.clearMoveKeys();
    resetPointerStick();
    Audio.seMuraFound();
    document.getElementById('levelUpTools').innerHTML = '';
    const modal = document.getElementById('levelUpScreen');
    modal.querySelector('h2').textContent = `【縄文の境界】${fz.name}`;
    const list = document.getElementById('choiceList');
    list.innerHTML = '';

    const descBox = document.createElement('div');
    descBox.style.cssText = 'font-size:12.5px;color:#e7e5e4;line-height:1.55;margin-bottom:10px;white-space:pre-line;';
    descBox.textContent = fz.confirmText;
    list.appendChild(descBox);

    const goBtn = document.createElement('div');
    goBtn.className = 'choice-item';
    goBtn.style.borderColor = '#38bdf8';
    goBtn.innerHTML = `<div style="font-size:14px;font-weight:bold;color:#7dd3fc;">⛵ 境界を越えて旅立つ（エンディングへ）</div><div style="font-size:11.5px;color:#e7e5e4;margin-top:2px;">この探索を終え、新たな歴史の旅路へ進みます</div>`;
    goBtn.onclick = () => {
      modal.classList.add('hidden');
      UI.clearKbChoices();
      endGame(true, fz.endingId);
    };

    const backBtn = document.createElement('div');
    backBtn.className = 'choice-item';
    backBtn.innerHTML = `<div style="font-size:14px;font-weight:bold;color:#fde68a;">↩ まだ列島に留まる</div><div style="font-size:11.5px;color:#e7e5e4;margin-top:2px;">縄文列島へ引き返し、探索を続けます</div>`;
    backBtn.onclick = () => {
      modal.classList.add('hidden');
      UI.clearKbChoices();
      if (!state) return;
      state.frontierDeclinedCooldown[fz.endingId] = 10.0;
      state.paused = false;
      lastTime = performance.now();
    };

    list.appendChild(goBtn);
    list.appendChild(backBtn);
    modal.classList.remove('hidden');
    UI.registerKbChoices([goBtn, backBtn]);
  }

  function resolveEndingDef(forcedEndingId = null) {
    if (forcedEndingId) {
      return ENDING_DEFS.find(e => e.id === forcedEndingId) || ENDING_DEFS.find(e => e.id === 'end_normal');
    }
    const p = state.player;
    const totalVisited = (state.visitedMurasThisRun ? state.visitedMurasThisRun.size : 0)
                       + (state.visitedLandmarksThisRun ? state.visitedLandmarksThisRun.size : 0);
    if (state.akahoyaCleared && state.plagueKingCleared && totalVisited >= 50) {
      return ENDING_DEFS.find(e => e.id === 'end_true_jomon');
    }
    const nx = p.x / WORLD_SIZE, ny = p.y / WORLD_SIZE;
    if (isRegionConquered('沖縄') && nx < 0.28 && ny > 0.80) {
      return ENDING_DEFS.find(e => e.id === 'end_kaizuka');
    }
    if (isRegionConquered('北海道') && nx > 0.62 && ny < 0.34) {
      return ENDING_DEFS.find(e => e.id === 'end_zokujomon');
    }
    return ENDING_DEFS.find(e => e.id === 'end_normal');
  }

  let pendingOnogoroSnapshot = null;

  function showOnogoroDialog(mode, onDone) {
    const dlg = document.getElementById('onogoroDialogScreen');
    const kicker = document.getElementById('onogoroDialogKicker');
    const title = document.getElementById('onogoroDialogTitle');
    const text = document.getElementById('onogoroDialogText');
    const btn = document.getElementById('onogoroDialogBtn');
    if (!dlg || !text || !btn) {
      if (onDone) onDone();
      return;
    }
    if (state) state.paused = true;
    UI.clearMoveKeys();
    resetPointerStick();
    const lines = mode === 'defeat'
      ? (ONOGORO_DEF ? ONOGORO_DEF.defeatLines : ['縄文ガ好キ…ソノ気持チガ…未来ヲ消シタノダ…'])
      : (ONOGORO_DEF ? ONOGORO_DEF.introLines : ['イザナギ、イザナミヨ…未来ノ怨ミヲ知レ！']);
    if (kicker) kicker.textContent = mode === 'defeat' ? 'ONOGORO TITAN — FALLEN' : 'ONOGORO TITAN — AWAJI ISLAND';
    if (title) title.textContent = mode === 'defeat' ? 'オノゴロの巨人 崩壊' : '国生みの地・淡路島 ― オノゴロの巨人';
    text.textContent = lines.join('\n\n');
    btn.textContent = mode === 'defeat' ? '縄文の未来へ' : '決戦へ！';
    btn.onclick = () => {
      dlg.classList.add('hidden');
      UI.clearKbChoices();
      if (onDone) onDone();
    };
    dlg.classList.remove('hidden');
    UI.registerKbChoices([btn]);
  }

  function launchOnogoroBattleFromSnapshot() {
    if (!pendingOnogoroSnapshot) return;
    window.JomonOnogoroTwistHook = null;
    document.getElementById('resultScreen').classList.add('hidden');
    document.getElementById('titleScreen').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');

    const snap = pendingOnogoroSnapshot;
    const arena = {
      x: (ONOGORO_DEF ? ONOGORO_DEF.nx : 0.4590) * WORLD_SIZE,
      y: (ONOGORO_DEF ? ONOGORO_DEF.ny : 0.5768) * WORLD_SIZE,
      r: (ONOGORO_DEF ? ONOGORO_DEF.arenaRadius : 680)
    };

    const pClone = JSON.parse(JSON.stringify(snap.player));
    const playerIsBoy = (typeof snap.isBoy === 'boolean') ? snap.isBoy : (UI.getSelectedChar() === 'boy');
    pClone.isBoy = playerIsBoy;
    pClone.x = arena.x - 46;
    pClone.y = arena.y + 155;
    pClone.hp = pClone.maxHp;
    pClone.invuln = 1.2;
    pClone.poisonTimer = 0;
    pClone.poisonDps = 0;
    pClone.canoeBuff = 0;
    pClone.jadeBarrierReady = (pClone.weapons.jade_barrier || 0) > 0;
    pClone.jadeBarrierCd = 0;

    state = {
      paused: true,
      isOnogoroBattle: true,
      onogoroArena: arena,
      onogoroDefeatedThisRun: false,
      doguMenuShownOnce: true,
      pendingDoguMenuTimer: 0,
      diffConfig: snap.diffConfig,
      xpFrac: 0,
      elapsed: snap.elapsed || 1000,
      shake: 12,
      hitstop: 0,
      muraHealTick: 0,
      newMurasThisRun: snap.newMurasThisRun || 0,
      visitedMurasThisRun: new Set(snap.visitedMuras || []),
      visitedLandmarksThisRun: new Set(snap.visitedLandmarks || []),
      visitBonusStep: 999,
      earlyWarned: true, midWarned: true, postMidWarned: true,
      akahoyaWarned: true, kaishinWarned: true, lateWarned: true,
      rush180Done: true, rush420Done: true,
      rush600Done: true, rush780Done: true, rush920Done: true,
      akahoyaRedBearSpawned: true,
      spawnedRegionBosses: new Set(),
      defeatedRegionBosses: new Set(),
      akahoyaCleared: true,
      plagueKingCleared: true,
      frontierWarned: new Set(),
      frontierDeclinedCooldown: {},
      miniRushTimer: 9999,
      rerollsLeft: snap.rerollsLeft || 0,
      banishesLeft: snap.banishesLeft || 0,
      banishedIds: new Set(snap.banishedIds || []),
      revivesLeft: snap.revivesLeft || 0,
      runCharms: new Set(snap.runCharms || []),
      evolutions: new Set(snap.evolutions || []),
      dogs: [],
      weatherParticles: Array.from({ length: 34 }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        spdY: 25 + Math.random() * 45, drift: (Math.random() - 0.5) * 35, size: 2 + Math.random() * 2.5
      })),
      player: pClone,
      partnerHero: {
        isBoy: !playerIsBoy,
        x: arena.x + 46,
        y: arena.y - 155,
        facingLeft: true,
        walkPhase: 0,
        orbitPhase: 0,
        spearCd: 0.4,
        bowCd: 0.7,
        slingCd: 0.4,
        dokiAngle: 0,
        dokiHitCd: 0
      },
      enemies: [],
      dyingEnemies: [],
      projectiles: [],
      enemyProjectiles: [],
      shinkansenRuns: [],
      lavaZones: [],
      pickups: [],
      effects: [],
      spawnTimer: 99,
      bossIndex: DOGU_DEFS.length,
      activeBoss: null,
      onOnogoroDefeated: () => {
        showOnogoroDialog('defeat', () => {
          endGame(true, 'end_true_jomon');
        });
      }
    };

    // 縄文犬を所持していれば再展開
    const dogLv = pClone.weapons.dog || 0;
    for (let i = 0; i < dogLv; i++) {
      state.dogs.push({
        x: pClone.x + (i - 1) * 34, y: pClone.y + 28,
        facingLeft: false, walkPhase: i * 1.4, biteCd: 0
      });
    }

    spawnOnogoroBoss(state);
    isUserPaused = false;
    syncPauseBtnIcon();
    Audio.stopBgm();
    Audio.setMode('crisis');
    Audio.startBgm();

    lastTime = performance.now();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);

    showOnogoroDialog('intro', () => {
      if (!state) return;
      state.paused = false;
      lastTime = performance.now();
      UI.showMajorCutin('FINAL BATTLE', 'オノゴロの巨人', 'ナギとナミ、二人で縄文の未来を守り抜け！', false, 3600);
    });
  }

  function endGame(cleared, forcedEndingId = null) {
    Audio.stopBgm();
    if (cleared) Audio.seEndingClear();
    isUserPaused = false;
    resetPointerStick();

    const p = state.player;
    const isTourMode = !!(state.diffConfig && state.diffConfig.isTourMode);
    const isOnogoroTest = !!(state.diffConfig && state.diffConfig.isOnogoroTest);
    const wasOnogoroBattle = !!state.isOnogoroBattle;
    const sec = Math.floor(state.elapsed);
    const bc = Math.max(1000, Math.round(11000 - sec * 10));
    const endingDef = cleared ? resolveEndingDef(forcedEndingId) : null;
    let gotFirstDefeatBonus = false;
    if (!isTourMode && !isOnogoroTest && !wasOnogoroBattle) {
      saveData.shells += p.shells; saveData.totalDeposited += p.shells;
      if (!cleared && !saveData.firstDefeatBonusGiven) {
        saveData.firstDefeatBonusGiven = true;
        saveData.shells += 500;
        saveData.totalDeposited += 500;
        gotFirstDefeatBonus = true;
      }
      if (cleared) {
        saveData.clearedOnce = true;
        if (endingDef && Array.isArray(saveData.unlockedEndings) && !saveData.unlockedEndings.includes(endingDef.id)) {
          saveData.unlockedEndings.push(endingDef.id);
        }
      }
      save();
    }

    const shouldTriggerOnogoroTwist = cleared && !wasOnogoroBattle && endingDef && endingDef.id === 'end_true_jomon';
    if (shouldTriggerOnogoroTwist) {
      pendingOnogoroSnapshot = {
        isBoy: UI.getSelectedChar() === 'boy',
        player: JSON.parse(JSON.stringify(p)),
        diffConfig: state.diffConfig,
        elapsed: state.elapsed,
        newMurasThisRun: state.newMurasThisRun,
        rerollsLeft: state.rerollsLeft || 0,
        banishesLeft: state.banishesLeft || 0,
        revivesLeft: state.revivesLeft || 0,
        banishedIds: state.banishedIds ? Array.from(state.banishedIds) : [],
        runCharms: state.runCharms ? Array.from(state.runCharms) : [],
        evolutions: state.evolutions ? Array.from(state.evolutions) : [],
        visitedMuras: state.visitedMurasThisRun ? Array.from(state.visitedMurasThisRun) : [],
        visitedLandmarks: state.visitedLandmarksThisRun ? Array.from(state.visitedLandmarksThisRun) : []
      };
    } else if (cleared && wasOnogoroBattle) {
      pendingOnogoroSnapshot = null;
    }

    const newMuraCnt = state.newMurasThisRun;
    const rankDiffId = (state.diffConfig && typeof state.diffConfig.id === 'number') ? state.diffConfig.id : 0;
    const rankChar = UI.getSelectedChar() === 'girl' ? 'girl' : 'boy';
    const rankEndingLabel = cleared && endingDef
      ? ((wasOnogoroBattle && endingDef.id === 'end_true_jomon') ? '真・縄文(オノゴロ討伐)' : (endingDef.badge || endingDef.title))
      : (wasOnogoroBattle ? 'オノゴロ戦敗退' : '途中帰還');
    state = null;
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('pauseScreen').classList.add('hidden');
    document.getElementById('majorCutin').classList.add('hidden');
    document.getElementById('eventBanner').classList.add('hidden');
    document.getElementById('resultScreen').classList.remove('hidden');

    const rankBox = document.getElementById('resultRankSubmitBox');
    const rankInput = document.getElementById('rankPlayerNameInput');
    const rankBtn = document.getElementById('submitRankBtn');
    const rankMsg = document.getElementById('rankSubmitMsg');
    if (rankBox) {
      const canSubmitRank = !isTourMode && !isOnogoroTest && !shouldTriggerOnogoroTwist && p.shells > 0 && window.JomonRanking;
      rankBox.classList.toggle('hidden', !canSubmitRank);
      if (canSubmitRank && rankInput && rankBtn) {
        rankInput.value = window.JomonRanking.getSavedPlayerName();
        rankBtn.disabled = false;
        rankBtn.textContent = '登録する';
        if (rankMsg) { rankMsg.style.color = '#a8a29e'; rankMsg.textContent = `対象記録：🐚 ${p.shells.toLocaleString()}枚（${sec}秒）`; }
        rankBtn.onclick = async () => {
          rankBtn.disabled = true;
          rankBtn.textContent = '送信中...';
          const res = await window.JomonRanking.submitRanking({
            name: rankInput.value,
            shells: p.shells,
            diff: rankDiffId,
            char: rankChar,
            sec,
            ending: rankEndingLabel
          });
          if (res.ok) {
            rankBtn.textContent = '登録済';
            if (rankMsg) {
              rankMsg.style.color = '#4ade80';
              rankMsg.textContent = res.mode === 'online'
                ? '✓ オンラインランキングに登録しました！'
                : '✓ ローカル自己ベストに記録しました！（Vercel公開時にオンライン対応）';
            }
          } else {
            rankBtn.disabled = false;
            rankBtn.textContent = '登録する';
            if (rankMsg) { rankMsg.style.color = '#f87171'; rankMsg.textContent = `✕ ${res.error}`; }
          }
        };
      }
    }

    const backBtn = document.getElementById('backTitleBtn');
    const retryOnoBtn = document.getElementById('retryOnogoroBtn');
    window.JomonOnogoroTwistHook = null;
    if (backBtn) {
      backBtn.textContent = 'タイトルへ戻る';
      backBtn.style.background = '';
      backBtn.style.border = '';
      backBtn.style.letterSpacing = '';
    }
    if (retryOnoBtn) {
      retryOnoBtn.classList.add('hidden');
      retryOnoBtn.onclick = null;
    }

    const endCanvas = document.getElementById('endingVisualCanvas');
    if (cleared && endingDef) {
      endCanvas.classList.remove('hidden');
      renderStoryIllustration('endingVisualCanvas', endingDef.sprite || 'ending');
      document.getElementById('resultBadge').textContent = (wasOnogoroBattle && endingDef.id === 'end_true_jomon')
        ? `${endingDef.badge} 🏆 オノゴロ討伐済`
        : endingDef.badge;
      document.getElementById('resultTitle').textContent = (wasOnogoroBattle && endingDef.id === 'end_true_jomon')
        ? '真・縄文サバイバー ― オノゴロを超えた一万年'
        : endingDef.title;
      document.getElementById('resultStory').textContent = (wasOnogoroBattle && endingDef.id === 'end_true_jomon')
        ? endingDef.story + '\n\n──国生みの地・淡路島にて、否定された未来の怨念「オノゴロの巨人」をも退けたナギとナミ。二人が守り抜いた縄目の時代は、永遠の輝きを放ち続ける。'
        : endingDef.story;
      if (shouldTriggerOnogoroTwist && backBtn) {
        backBtn.textContent = '許サン…！';
        backBtn.style.background = 'linear-gradient(135deg, #7f1d1d, #dc2626)';
        backBtn.style.border = '1px solid #fca5a5';
        backBtn.style.letterSpacing = '0.16em';
        window.JomonOnogoroTwistHook = () => {
          launchOnogoroBattleFromSnapshot();
          return true;
        };
      }
    } else if (!cleared && wasOnogoroBattle) {
      endCanvas.classList.add('hidden');
      document.getElementById('resultBadge').textContent = '淡路島・オノゴロ決戦';
      document.getElementById('resultTitle').textContent = '未来の怨念に押し流された…';
      document.getElementById('resultStory').textContent =
        'オノゴロの巨人と否定された未来の軍勢の前に力尽きた…\n' +
        'だが、真・縄文サバイバー到達の記録と獲得した貝殻はすでに刻まれている！\n' +
        '今の装備のまま、何度でも淡路島決戦に再挑戦できる。';
      if (retryOnoBtn && pendingOnogoroSnapshot) {
        retryOnoBtn.classList.remove('hidden');
        retryOnoBtn.onclick = () => launchOnogoroBattleFromSnapshot();
      }
    } else if (isTourMode) {
      endCanvas.classList.add('hidden');
      document.getElementById('resultBadge').textContent = '観光モード';
      document.getElementById('resultTitle').textContent = '列島探索をおつかれさまでした！';
      document.getElementById('resultStory').textContent =
        "観光モードでの日本列島探索を終えました。\n" +
        "※ 観光モードでは獲得した貝殻・図鑑発見・クリア記録はセーブデータに保存されません。";
    } else {
      endCanvas.classList.add('hidden');
      document.getElementById('resultBadge').textContent = 'サバイバル記録';
      document.getElementById('resultTitle').textContent = '列島の大地に還った…';
      document.getElementById('resultStory').textContent =
        "旅は途中で途絶えたが、持ち帰った貝殻はムラの貝塚に積み上がり、\n" +
        "発見したムラの記憶と土偶の加護は、次の世代の旅人へと引き継がれる。\n\n" +
        (gotFirstDefeatBonus
          ? "🎁 【初回敗北応援ボーナス】貝殻 +500枚 を獲得しました！\nタイトル画面の「マイ貝塚（強化）」で基礎ステータスを強化して再挑戦しよう！"
          : "💡 再スタート時はタイトル画面の「マイ貝塚（強化）」で、持ち帰った貝殻を使って基礎ステータスを強化できます！");
    }
    document.getElementById('resYear').textContent = bc.toLocaleString();
    document.getElementById('resTime').textContent = sec;
    document.getElementById('resShells').textContent = gotFirstDefeatBonus ? `${p.shells} (+500)` : p.shells;
    document.getElementById('resNewMura').textContent = newMuraCnt;
    document.getElementById('resTotalMura').textContent = saveData.discoveredMuras.length;
  }
})();
