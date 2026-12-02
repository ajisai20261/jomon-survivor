// =========================================================================
// entities.js : エネミー・精霊ボス・武器・縄文犬・守護土偶ロジック
// =========================================================================
window.JomonEntities = (() => {
  const { WORLD_SIZE, DOGU_DEFS, MAX_DOGU_LV, REGION_BOSS_DEFS, ONOGORO_DEF, saveData, save, getElevation, getSeaLevel } = window.JomonData;
  const Audio = window.JomonAudio;
  const UI = window.JomonUI;

  const ENEMY_TYPES = [
    { sprite: 'boar', hp: 22, spd: 82, r: 16, size: 52, xp: 1, shell: 0.14, kb: 0.72 },
    { sprite: 'wolf', hp: 18, spd: 102, r: 14, size: 48, xp: 1, shell: 0.12, kb: 0.85 },
    { sprite: 'bear', hp: 58, spd: 66, r: 22, size: 68, xp: 3, shell: 0.30, kb: 0.35 }
  ];

  const BROWN_BEAR_TYPE = {
    sprite: 'brown_bear', hp: 78, spd: 70, r: 24, size: 74, xp: 4, shell: 0.36, kb: 0.28
  };

  const MAMUSHI_TYPE = {
    sprite: 'mamushi', hp: 20, spd: 96, r: 13, size: 44, xp: 2, shell: 0.18, kb: 0.82
  };

  const HABU_TYPE = {
    sprite: 'habu', hp: 24, spd: 102, r: 14, size: 46, xp: 2, shell: 0.20, kb: 0.78
  };

  const BYOREI_TYPE = {
    sprite: 'byorei', hp: 65, spd: 96, r: 18, size: 56, xp: 3, shell: 0.32, kb: 0.55, isByorei: true
  };

  const LATE_ENEMY_TYPES = [
    BYOREI_TYPE,
    BYOREI_TYPE,
    { sprite: 'wolf', hp: 52, spd: 118, r: 15, size: 50, xp: 2, shell: 0.24, kb: 0.78 },
    { sprite: 'boar', hp: 62, spd: 96, r: 17, size: 54, xp: 2, shell: 0.26, kb: 0.68 },
    { sprite: 'serow', hp: 82, spd: 92, r: 15, size: 46, xp: 3, shell: 0.32, kb: 0.44 },
    { sprite: 'bear', hp: 115, spd: 76, r: 24, size: 74, xp: 4, shell: 0.40, kb: 0.30 }
  ];

  const MONKEY_TYPE = {
    sprite: 'monkey', hp: 17, spd: 114, r: 11, size: 32, xp: 1, shell: 0.15, kb: 0.85
  };

  const SEROW_TYPE = {
    sprite: 'serow', hp: 46, spd: 86, r: 14, size: 44, xp: 2, shell: 0.25, kb: 0.45
  };

  const MARINE_ENEMY_TYPES = [
    { sprite: 'jellyfish', hp: 24, spd: 74, r: 16, size: 50, xp: 2, shell: 0.22, kb: 0.75, isJellyfish: true, isMarine: true },
    { sprite: 'shark', hp: 46, spd: 96, r: 19, size: 62, xp: 2, shell: 0.28, kb: 0.45, isShark: true, isMarine: true },
    { sprite: 'orca', hp: 72, spd: 88, r: 23, size: 72, xp: 3, shell: 0.36, kb: 0.32, isMarine: true }
  ];

  const SEA_TURTLE_TYPE = {
    sprite: 'sea_turtle', hp: 48, spd: 68, r: 18, size: 56, xp: 2, shell: 0.26, kb: 0.35, isMarine: true
  };

  const STINGRAY_TYPE = {
    sprite: 'stingray', hp: 30, spd: 94, r: 16, size: 54, xp: 2, shell: 0.22, kb: 0.65, isJellyfish: true, isMarine: true
  };

  const SEA_LION_TYPE = {
    sprite: 'sea_lion', hp: 54, spd: 86, r: 21, size: 66, xp: 3, shell: 0.32, kb: 0.38, isMarine: true
  };

  const DEER_TYPE = {
    sprite: 'deer', hp: 16, spd: 114, r: 15, size: 50, xp: 1, shell: 0.12, kb: 0.90, isDeer: true
  };

  const DOLPHIN_TYPE = {
    sprite: 'dolphin', hp: 22, spd: 122, r: 16, size: 52, xp: 1, shell: 0.16, kb: 0.85, isDeer: true, isMarine: true
  };

  const WHALE_TYPE = {
    sprite: 'whale', hp: 240, spd: 68, r: 34, size: 128, xp: 12, shell: 1.0, kb: 0.08, isWhale: true, isMarine: true
  };

  function getNearestEnemy(state) {
    const p = state.player;
    let best = null, bestD = Infinity;
    for (const e of state.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  function spawnPickup(state, type, x, y, val = 1) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 45 + Math.random() * 65;
    state.pickups.push({
      type, x, y, val,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      popTimer: 0.22
    });
  }

  function spawnEnemy(state, W, H, diff, isLate, forcedAngle = null, forcedSprite = null) {
    const p = state.player, sec = state.elapsed;
    const dc = state.diffConfig || { enemyHpMult: 1.0, enemySpdMult: 1.0, shellMult: 1.0 };
    const sea = getSeaLevel(sec);
    const ang = forcedAngle !== null ? forcedAngle : Math.random() * Math.PI * 2;
    const dist = Math.max(W, H) * 0.58 + 70 + Math.random() * 110;
    const ex = Math.max(400, Math.min(WORLD_SIZE - 400, p.x + Math.cos(ang) * dist));
    const ey = Math.max(400, Math.min(WORLD_SIZE - 400, p.y + Math.sin(ang) * dist));
    const nx = ex / WORLD_SIZE;
    const ny = ey / WORLD_SIZE;
    const elev = getElevation(nx, ny);
    const inWater = elev < sea;

    // 地理・生態区分（北海道 / 東北以北 / 沖縄・奄美）
    const isHokkaido = ny < 0.235;
    const isTohokuOrNorth = ny <= 0.46 && nx >= 0.64;
    const isOkinawaAmami = nx <= 0.18 && ny >= 0.80;

    if (sec >= 200 && inWater && forcedAngle === null && !forcedSprite && elev < sea - 0.022 && Math.random() < 0.035) {
      const wDist = Math.max(W, H) * 0.68 + 140 + Math.random() * 140;
      const wx = Math.max(400, Math.min(WORLD_SIZE - 400, p.x + Math.cos(ang) * wDist));
      const wy = Math.max(400, Math.min(WORLD_SIZE - 400, p.y + Math.sin(ang) * wDist));
      if (getElevation(wx / WORLD_SIZE, wy / WORLD_SIZE) < sea - 0.022) {
        let wAng = ang + Math.PI * 0.5 + (Math.random() - 0.5) * 0.6;
        for (let k = 0; k < 6; k++) {
          const cand = wAng + (Math.PI / 3) * k;
          const ax = Math.max(400, Math.min(WORLD_SIZE - 400, wx + Math.cos(cand) * 240));
          const ay = Math.max(400, Math.min(WORLD_SIZE - 400, wy + Math.sin(cand) * 240));
          if (getElevation(ax / WORLD_SIZE, ay / WORLD_SIZE) < sea - 0.015) {
            wAng = cand;
            break;
          }
        }
        state.enemies.push({
          x: wx, y: wy,
          hp: WHALE_TYPE.hp * (1 + sec / 900) * dc.enemyHpMult,
          maxHp: WHALE_TYPE.hp * (1 + sec / 900) * dc.enemyHpMult,
          spd: WHALE_TYPE.spd * dc.enemySpdMult, r: WHALE_TYPE.r, sprite: WHALE_TYPE.sprite, size: WHALE_TYPE.size,
          xpVal: WHALE_TYPE.xp, shellChance: 1.0,
          kbResist: WHALE_TYPE.kb, kbX: 0, kbY: 0, hitStun: 0,
          aiSeed: Math.random() * 100,
          isBoss: false, isElite: true, isWhale: true, isMarine: true,
          swimAng: wAng, escapeTimer: 18.0,
          facingLeft: Math.cos(wAng) < 0, flashTimer: 0
        });
        return;
      }
    }

    // 鬼界アカホヤ噴火期（440〜520秒）は混乱による他集落の襲撃者（槍の男性）が混ざる
    if (!inWater && !forcedSprite && sec >= 440 && sec < 520 && Math.random() < 0.14) {
      state.enemies.push({
        x: ex, y: ey,
        hp: (48 + sec * 0.12) * dc.enemyHpMult, maxHp: (48 + sec * 0.12) * dc.enemyHpMult,
        spd: 98 * dc.enemySpdMult, r: 16, sprite: 'raider_boy', size: 52,
        xpVal: 3, shellChance: 0.65,
        kbResist: 0.68, kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 100,
        shootTimer: 0.8 + Math.random() * 0.9,
        isBoss: false, isRaider: true, isElite: false,
        facingLeft: Math.cos(ang) > 0, flashTimer: 0
      });
      return;
    }

    let t;
    if (forcedSprite) {
      const allKnown = [
        ...ENEMY_TYPES, BROWN_BEAR_TYPE, MONKEY_TYPE, SEROW_TYPE, MAMUSHI_TYPE, HABU_TYPE, BYOREI_TYPE,
        ...MARINE_ENEMY_TYPES, SEA_TURTLE_TYPE, STINGRAY_TYPE, SEA_LION_TYPE, DEER_TYPE, DOLPHIN_TYPE
      ];
      t = allKnown.find(item => item.sprite === forcedSprite) || DEER_TYPE;
    } else if (inWater) {
      if (Math.random() < 0.22) {
        t = DOLPHIN_TYPE;
      } else if (sec >= 200 && Math.random() < 0.09) {
        t = MARINE_ENEMY_TYPES[2]; // シャチは希少枠
      } else {
        const marinePool = [
          MARINE_ENEMY_TYPES[0], MARINE_ENEMY_TYPES[0],
          MARINE_ENEMY_TYPES[1], MARINE_ENEMY_TYPES[1],
          SEA_TURTLE_TYPE, SEA_TURTLE_TYPE,
          STINGRAY_TYPE, STINGRAY_TYPE
        ];
        if (sec >= 200 && isTohokuOrNorth) marinePool.push(SEA_LION_TYPE, SEA_LION_TYPE);
        t = marinePool[Math.floor(Math.random() * marinePool.length)];
      }
    } else {
      const deerRate = elev < 0.34 ? 0.26 : 0.14;
      if (Math.random() < deerRate) {
        t = DEER_TYPE;
      } else if (isLate) {
        const latePool = LATE_ENEMY_TYPES.map(item => (item.sprite === 'bear' && isHokkaido) ? { ...BROWN_BEAR_TYPE, hp: 135, spd: 78 } : item);
        t = latePool[Math.floor(Math.random() * latePool.length)];
      } else if (sec < 100) {
        // 草創期：イノシシ・オオカミ中心（平地はオオカミ多め、森林はサルも混ざる）
        const earlyPool = elev < 0.34
          ? [ENEMY_TYPES[0], ENEMY_TYPES[1], ENEMY_TYPES[1]]
          : [ENEMY_TYPES[0], ENEMY_TYPES[1], ...(isHokkaido ? [] : [MONKEY_TYPE])];
        t = earlyPool[Math.floor(Math.random() * earlyPool.length)];
      } else {
        // 早期以降：クマを希少枠にし、ニホンザル（森・丘）・カモシカ（山岳）を中心に配置
        const bearType = isHokkaido ? BROWN_BEAR_TYPE : ENEMY_TYPES[2];
        const snakeType = isOkinawaAmami ? HABU_TYPE : MAMUSHI_TYPE;
        const bearChance = elev >= 0.42 ? 0.10 : (elev >= 0.34 ? 0.06 : 0.03);
        if (Math.random() < bearChance) {
          t = bearType;
        } else {
          const pool = [ENEMY_TYPES[0], ENEMY_TYPES[1], snakeType];

          if (elev >= 0.42) {
            if (!isHokkaido) pool.push(SEROW_TYPE, SEROW_TYPE, MONKEY_TYPE);
            else pool.push(ENEMY_TYPES[0], ENEMY_TYPES[1]);
          } else if (elev >= 0.34) {
            pool.push(ENEMY_TYPES[0], snakeType);
            if (!isHokkaido) pool.push(MONKEY_TYPE, MONKEY_TYPE);
          } else {
            pool.push(ENEMY_TYPES[1], ENEMY_TYPES[1]);
            if (!isHokkaido) pool.push(MONKEY_TYPE);
          }

          if (sec >= 680) {
            pool.push(ENEMY_TYPES[1]);
            if (Math.random() < 0.14) pool.push(BYOREI_TYPE);
          }

          t = pool[Math.floor(Math.random() * pool.length)];
        }
      }
    }

    const isDeerLike = !!t.isDeer;
    const isStampeding = isDeerLike && (sec >= 440 || state.enemies.length >= 34);
    const eliteChance = (isDeerLike || sec < 200) ? 0 : Math.min(0.11, 0.025 + (sec - 200) / 9000);
    const isElite = !isDeerLike && sec >= 200 && Math.random() < eliteChance;

    const isBearSprite = t.sprite === 'bear' || t.sprite === 'brown_bear';
    let isSuperRedBear = false;
    if (isElite && isBearSprite) {
      if (sec >= 520) {
        isSuperRedBear = Math.random() < 0.35;
      } else if (sec >= 440 && !state.akahoyaRedBearSpawned) {
        isSuperRedBear = true;
        state.akahoyaRedBearSpawned = true;
      }
    }
    const isWhiteOrca = isElite && t.sprite === 'orca' && Math.random() < 0.35;
    const isGoldenSeaLion = isElite && t.sprite === 'sea_lion' && Math.random() < 0.35;

    const sizeMult = isSuperRedBear ? 1.52 : (isElite ? 1.32 : 1.0);
    const hpMult = isSuperRedBear ? 3.8 : (isElite ? 2.6 : 1.0);
    const spdMult = isSuperRedBear ? 1.18 : (isElite ? 1.08 : 1.0);
    const xpMult = isSuperRedBear ? 4 : (isElite ? 2.5 : 1.0);
    const shellMult = isSuperRedBear ? 2.2 : (isElite ? 1.6 : 1.0);

    const packFlank = t.sprite === 'wolf' ? ((Math.random() - 0.5) * 1.1) : 0;
    const isStoneMonkey = t.sprite === 'monkey' && !isElite && Math.random() < 0.42;

    state.enemies.push({
      x: ex, y: ey, anchorX: ex, anchorY: ey,
      hp: t.hp * diff * hpMult * dc.enemyHpMult, maxHp: t.hp * diff * hpMult * dc.enemyHpMult,
      spd: t.spd * (0.9 + Math.random() * 0.2) * spdMult * dc.enemySpdMult,
      r: t.r * sizeMult, sprite: t.sprite, size: Math.round(t.size * sizeMult),
      xpVal: Math.max(1, Math.round(t.xp * xpMult)),
      shellChance: Math.min(1, t.shell * shellMult * (dc.shellMult > 1 ? 1.25 : 1.0)),
      kbResist: isElite ? Math.min(0.92, t.kb + 0.22) : t.kb,
      kbX: 0, kbY: 0, hitStun: 0,
      aiSeed: Math.random() * 100,
      packFlank,
      wanderTimer: Math.random() * 2, wanderAng: Math.random() * Math.PI * 2,
      isDeer: isDeerLike, isStampeding,
      isStoneMonkey,
      shootTimer: isStoneMonkey ? (1.4 + Math.random() * 1.1) : 0,
      isByorei: !!t.isByorei, isJellyfish: !!t.isJellyfish,
      isShark: !!t.isShark, isMarine: !!t.isMarine,
      isBoss: false, isElite,
      isSuperRedBear, isWhiteOrca, isGoldenSeaLion,
      facingLeft: Math.cos(ang) > 0, flashTimer: 0
    });
  }

  function spawnSpiritBoss(state, bDef) {
    const p = state.player;
    const dc = state.diffConfig || { enemyHpMult: 1.0, enemySpdMult: 1.0 };
    const ang = Math.random() * Math.PI * 2;
    const dist = 340;
    const bx = Math.max(600, Math.min(WORLD_SIZE - 600, p.x + Math.cos(ang) * dist));
    const by = Math.max(600, Math.min(WORLD_SIZE - 600, p.y + Math.sin(ang) * dist));
    const hp = (680 + state.elapsed * 1.65) * dc.enemyHpMult;
    const boss = {
      x: bx, y: by, hp, maxHp: hp,
      spd: 78 * dc.enemySpdMult, r: 38, sprite: bDef.bossSprite, name: bDef.bossName, doguId: bDef.id,
      size: 108, xpVal: 25, shellChance: 1.0,
      kbResist: 0.96, kbX: 0, kbY: 0, hitStun: 0,
      isBoss: true, isElite: true, facingLeft: false, flashTimer: 0,
      bossTimer: 0.45, bossFirstAction: true, bossPhase: 'chase', chargeTimer: 0, chargeAng: 0,
      comboLeft: 0, burstLeft: 0, burstCd: 0, spiralPhase: 0,
      orbitDir: Math.random() < 0.5 ? 1 : -1,
      pendingAoes: [], pendingLasers: []
    };
    state.enemies.push(boss);
    state.activeBoss = boss;
    state.shake = 12;
    Audio.seBossSpawn();
    UI.showMajorCutin('SPIRIT BOSS', bDef.bossName, `守護土偶「${bDef.name}」の試練が迫る！`, true, 3600);
    UI.showBanner(`【精霊ボス出現】${bDef.bossName} が現れた！`, 4500);
  }

  function spawnRegionBoss(state, rDef) {
    const p = state.player;
    const dc = state.diffConfig || { enemyHpMult: 1.0, enemySpdMult: 1.0 };
    const homeX = rDef.nx * WORLD_SIZE;
    const homeY = rDef.ny * WORLD_SIZE;
    const angToHome = Math.atan2(homeY - p.y, homeX - p.x);
    const spawnDist = Math.min(380, Math.max(240, Math.hypot(homeX - p.x, homeY - p.y)));
    const bx = Math.max(600, Math.min(WORLD_SIZE - 600, p.x + Math.cos(angToHome) * spawnDist));
    const by = Math.max(600, Math.min(WORLD_SIZE - 600, p.y + Math.sin(angToHome) * spawnDist));
    const hp = (rDef.hpBase + state.elapsed * (rDef.hpScale || 1.2)) * dc.enemyHpMult;
    const boss = {
      x: bx, y: by, hp, maxHp: hp,
      spd: (rDef.spd || 74) * dc.enemySpdMult, r: rDef.r || 42,
      sprite: rDef.sprite, name: rDef.name, doguId: rDef.id,
      regionBossId: rDef.id, shellBonus: rDef.shellBonus || 40,
      size: rDef.size || 126, xpVal: rDef.xpVal || 70, shellChance: 1.0,
      kbResist: 0.96, kbX: 0, kbY: 0, hitStun: 0,
      isBoss: true, isRegionBoss: true, isElite: true, facingLeft: bx > p.x, flashTimer: 0,
      bossTimer: 0.55, bossFirstAction: true, bossPhase: 'chase', chargeTimer: 0, chargeAng: 0,
      comboLeft: 0, burstLeft: 0, burstCd: 0, spiralPhase: 0,
      orbitDir: Math.random() < 0.5 ? 1 : -1,
      pendingAoes: [], pendingLasers: []
    };
    state.enemies.push(boss);
    state.activeBoss = boss;
    state.shake = 12;
    Audio.seBossSpawn();
    UI.showMajorCutin('REGIONAL BOSS', rDef.name, rDef.lore, true, 3600);
    UI.showBanner(`【地域ボス出現】${rDef.name} が現れた！`, 4800);
  }

  function damageEnemy(state, e, dmg, isSpiritMagic = false, kbVx = 0, kbVy = 0) {
    const p = state.player;
    const obsAtk = p.obsidianBuff > 0 ? 1.5 : 1.0;
    const obsCrit = p.obsidianBuff > 0 ? 0.25 : 0;
    const armletLv = p.weapons.daita_armlet || 0;
    const charmMult = (isSpiritMagic && state.runCharms.has('boar_tusk')) ? 1.25 : 1.0;
    const isCrit = Math.random() < (p.crit + obsCrit + armletLv * 0.07);
    const critMult = 1.6 + armletLv * 0.15;
    const finalDmg = Math.max(1, Math.round(dmg * p.atkMult * obsAtk * charmMult * (isCrit ? critMult : 1)));
    e.hp -= finalDmg;
    e.flashTimer = 0.11;

    if (kbVx || kbVy) {
      const factor = Math.max(0.05, 1 - (e.kbResist || 0.5));
      e.kbX = (e.kbX || 0) + kbVx * factor;
      e.kbY = (e.kbY || 0) + kbVy * factor;
      if (!e.isBoss && factor > 0.25) e.hitStun = 0.10;
    }

    Audio.seHit(isCrit, isSpiritMagic);
    state.effects.push({
      type: 'dmg', x: e.x + (Math.random() - 0.5) * 16, y: e.y - 18,
      text: isCrit ? `${finalDmg}!` : `${finalDmg}`,
      color: isCrit ? '#fde047' : (isSpiritMagic ? '#7dd3fc' : '#ffffff'),
      life: 0.45
    });

    if (state.effects.length < 84) {
      const sparkCnt = isCrit ? 5 : 3;
      const sparkCol = isCrit ? '#fde047' : (isSpiritMagic ? '#38bdf8' : '#fb923c');
      for (let s = 0; s < sparkCnt; s++) {
        const sa = Math.random() * Math.PI * 2;
        const sp = 55 + Math.random() * 95;
        state.effects.push({
          type: 'spark', x: e.x, y: e.y,
          vx: Math.cos(sa) * sp, vy: Math.sin(sa) * sp,
          color: sparkCol, size: isCrit ? 4.5 : 3.2,
          life: 0.22 + Math.random() * 0.12, maxLife: 0.34
        });
      }
    }

    if (e.hp <= 0) {
      const idx = state.enemies.indexOf(e);
      if (idx !== -1) state.enemies.splice(idx, 1);

      const deathAng = Math.atan2(e.y - p.y, e.x - p.x) + (Math.random() - 0.5) * 0.5;
      const deathSpd = e.isBoss ? 140 : 210;
      const deathLife = e.isBoss ? 0.65 : 0.24;
      state.dyingEnemies.push({
        sprite: e.sprite, x: e.x, y: e.y, size: e.size,
        vx: Math.cos(deathAng) * deathSpd,
        vy: Math.sin(deathAng) * deathSpd - 45,
        rot: 0, rotSpd: (Math.random() < 0.5 ? -1 : 1) * 11,
        life: deathLife, maxLife: deathLife
      });

      Audio.seKill(e.isBoss || e.isSuperRedBear || e.isWhale);
      if (e.isBoss || e.isSuperRedBear || e.isWhale) {
        state.shake = Math.max(state.shake, e.isBoss ? 14 : 9);
      }

      const xpDropCnt = e.isBoss ? 8 : (e.isWhale ? 5 : (e.isSuperRedBear ? 3 : 1));
      const xpPerDrop = Math.max(1, Math.round((e.xpVal || 1) / xpDropCnt));
      for (let k = 0; k < xpDropCnt; k++) {
        spawnPickup(state, 'xp', e.x, e.y, xpPerDrop);
      }
      if (Math.random() < e.shellChance) {
        const shellCnt = e.isBoss ? 15 : (e.isWhale ? 5 : (e.isSuperRedBear ? 3 : 1));
        for (let s = 0; s < shellCnt; s++) spawnPickup(state, 'shell', e.x, e.y, 1);
      }

      // 肉（HP小回復）ドロップ：敵が少ない時ほど出やすく、ラッシュ等で敵が多いほど出現率を抑える
      const enemyDensity = state.enemies.length;
      let meatChance = 0.03;
      if (enemyDensity <= 8) meatChance = 0.34;
      else if (enemyDensity <= 20) meatChance = 0.24;
      else if (enemyDensity <= 40) meatChance = 0.13;
      else if (enemyDensity <= 70) meatChance = 0.06;
      if (e.isDeer) meatChance = Math.min(0.45, meatChance + 0.10);

      if (e.isBoss || e.isSuperRedBear || e.isWhale) {
        const meatCnt = e.isBoss ? 3 : 2;
        for (let m = 0; m < meatCnt; m++) spawnPickup(state, 'meat', e.x, e.y, 5);
      } else if (Math.random() < meatChance) {
        spawnPickup(state, 'meat', e.x, e.y, 5);
      }

      if (e.futureKind === 'shinkansen') {
        state.shake = Math.max(state.shake, 11);
        state.effects.push({ type: 'ring', x: e.x, y: e.y, r: 150, color: '#38bdf8', life: 0.55, maxLife: 0.55 });
        state.effects.push({ type: 'ring', x: e.x, y: e.y, r: 95, color: '#fbbf24', life: 0.4, maxLife: 0.4 });
        state.effects.push({ type: 'dmg', x: e.x, y: e.y - 34, text: '新幹線撃破！', color: '#7dd3fc', life: 1.1 });
      }
      if (e.isBoss) {
        if (state.activeBoss === e) state.activeBoss = null;
        if (e.isOnogoroBoss) {
          state.enemies = state.enemies.filter(other => other === e);
          state.enemyProjectiles = [];
          state.shinkansenRuns = [];
          state.shake = Math.max(state.shake, 22);
          state.effects.push({ type: 'ring', x: e.x, y: e.y, r: 320, color: '#fbbf24', life: 0.9, maxLife: 0.9 });
          state.effects.push({ type: 'ring', x: e.x, y: e.y, r: 220, color: '#ef4444', life: 0.7, maxLife: 0.7 });
          if (!(state.diffConfig && (state.diffConfig.isTourMode || state.diffConfig.isOnogoroTest))) {
            saveData.onogoroDefeated = true;
            save();
          }
          state.onogoroDefeatedThisRun = true;
          if (typeof state.onOnogoroDefeated === 'function') {
            state.onOnogoroDefeated();
          }
          return;
        }
        if (e.isRegionBoss) {
          if (state.defeatedRegionBosses) state.defeatedRegionBosses.add(e.regionBossId);
          if (Array.isArray(saveData.defeatedRegionBosses) && !saveData.defeatedRegionBosses.includes(e.regionBossId)) {
            saveData.defeatedRegionBosses.push(e.regionBossId);
          }
          const bonus = e.shellBonus || 40;
          p.shells += bonus;
          saveData.shells += bonus;
          const rDef = REGION_BOSS_DEFS.find(r => r.id === e.regionBossId);
          let unlockMsg = '';
          if (rDef && rDef.unlockEquipId) {
            const eqId = rDef.unlockEquipId;
            const firstUnlock = !saveData.unlockedRegionEquips.includes(eqId);
            if (firstUnlock) saveData.unlockedRegionEquips.push(eqId);
            const eqPool = window.JomonData.UPGRADE_POOL.find(u => u.id === eqId);
            const eqName = eqPool ? eqPool.name : eqId;
            if ((p.weapons[eqId] || 0) === 0) {
              const catIds = window.JomonData.UPGRADE_POOL.filter(u => u.category === (eqPool ? eqPool.category : 'weapon')).map(u => u.id);
              const ownedCnt = catIds.filter(id => (p.weapons[id] || 0) > 0).length;
              if (ownedCnt < 5) {
                p.weapons[eqId] = 1;
                if (eqId === 'jade_barrier') { p.jadeBarrierReady = true; p.jadeBarrierCd = 0; }
              }
            }
            unlockMsg = firstUnlock ? `＆新装備「${eqName}」解禁！` : `（「${eqName}」強化可能）`;
          }
          save();
          if (e.regionBossId === 'region_akahoya') {
            state.akahoyaCleared = true;
            UI.showMajorCutin('CALAMITY CLEARED', 'アカホヤの火霊 討伐', `火山灰の災厄が即座に晴れた！${unlockMsg}`, false, 3800);
            UI.showBanner(`【災厄鎮静】アカホヤの火霊を討伐！火山灰解消＆貝殻+${bonus}${unlockMsg}`, 5200);
          } else if (e.regionBossId === 'region_plague_king') {
            state.plagueKingCleared = true;
            UI.showMajorCutin('MIASMA PURIFIED', '病霊の王 討伐', `晩期病霊の鈍足瘴気が霧散した！${unlockMsg}`, false, 3800);
            UI.showBanner(`【疫病浄化】病霊の王を討伐！鈍足瘴気解消＆貝殻+${bonus}${unlockMsg}`, 5200);
          } else {
            UI.showMajorCutin('REGIONAL BOSS SLAIN', `${e.name} 討伐`, `貝殻+${bonus} ${unlockMsg}`, false, 3600);
            UI.showBanner(`【地域ボス撃破】${e.name} を倒した！貝殻+${bonus}${unlockMsg}`, 5000);
          }
          return;
        }
        state.bossIndex++;
        const dDef = DOGU_DEFS.find(d => d.id === e.doguId);
        if (dDef) {
          const maxLv = MAX_DOGU_LV || 5;
          const prevLv = Math.min(maxLv, saveData.doguLevels[dDef.id] || 0);
          const nextLv = Math.min(maxLv, prevLv + 1);
          const isAlreadyMax = prevLv >= maxLv;
          saveData.doguLevels[dDef.id] = nextLv;
          if (!saveData.equippedDogu) saveData.equippedDogu = dDef.id;
          save();
          const curEq = DOGU_DEFS.find(d => d.id === saveData.equippedDogu) || dDef;
          p.dogu = { ...curEq, lv: Math.min(maxLv, saveData.doguLevels[curEq.id] || 1), timer: 0.5 };
          UI.showMajorCutin(
            prevLv === 0 ? 'DOGU UNLOCKED' : (isAlreadyMax ? 'DOGU MASTERED' : 'DOGU AWAKENED'),
            `${dDef.name} Lv.${nextLv}${nextLv >= maxLv ? ' (MAX)' : ''}`,
            prevLv === 0
              ? '新たな守護土偶の加護を授かった！'
              : (isAlreadyMax ? '守護土偶の加護はすでに最大レベルに達している！' : '守護土偶の祈りがさらに強まった！'),
            false, 3600
          );
          UI.showBanner(
            prevLv === 0
              ? `【守護土偶解放】${dDef.name} Lv.${nextLv} を獲得！`
              : (isAlreadyMax
                ? `【守護土偶】${dDef.name} はすでに最大 Lv.${nextLv} (MAX)！`
                : `【守護土偶強化】${dDef.name} が Lv.${nextLv}${nextLv >= maxLv ? ' (MAX)' : ''} に成長！`),
            4500
          );

          // 解放済み土偶が1つ以上ある場合、ボス撃破後に切り替えメニューを開き、以降は右上の土偶ボタンを常時表示
          const unlockedDogus = DOGU_DEFS.filter(d => (saveData.doguLevels[d.id] || 0) > 0);
          if (unlockedDogus.length >= 1 && typeof UI.onBossDefeatedDoguMenu === 'function') {
            UI.onBossDefeatedDoguMenu();
          }
        }
      }
    }
  }

  function distPointToSeg(px, py, x1, y1, x2, y2) {
    const vx = x2 - x1, vy = y2 - y1;
    const lenSq = vx * vx + vy * vy;
    if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
    return Math.hypot(px - (x1 + vx * t), py - (y1 + vy * t));
  }

  function updateBossBehavior(state, e, dt, damagePlayer) {
    const p = state.player;
    const dist = Math.hypot(p.x - e.x, p.y - e.y);
    const angToP = Math.atan2(p.y - e.y, p.x - e.x);

    // ボスが設置した時限AoE（予兆円→爆発）の更新
    if (e.pendingAoes && e.pendingAoes.length > 0) {
      for (let i = e.pendingAoes.length - 1; i >= 0; i--) {
        const aoe = e.pendingAoes[i];
        aoe.timer -= dt;
        if (aoe.timer <= 0) {
          e.pendingAoes.splice(i, 1);
          state.effects.push({ type: 'ring', x: aoe.x, y: aoe.y, r: aoe.r, color: aoe.color, life: 0.45 });
          state.shake = Math.max(state.shake, 5);
          if (Math.hypot(p.x - aoe.x, p.y - aoe.y) <= aoe.r + 10) {
            if (typeof damagePlayer === 'function') damagePlayer(aoe.dmg || 15, 0, 0);
            if (aoe.knockback) {
              const ka = Math.atan2(p.y - aoe.y, p.x - aoe.x);
              p.x = Math.max(400, Math.min(WORLD_SIZE - 400, p.x + Math.cos(ka) * aoe.knockback));
              p.y = Math.max(400, Math.min(WORLD_SIZE - 400, p.y + Math.sin(ka) * aoe.knockback));
            }
          }
        }
      }
    }

    // ボスの予告線レーザーの更新
    if (e.pendingLasers && e.pendingLasers.length > 0) {
      for (let i = e.pendingLasers.length - 1; i >= 0; i--) {
        const lz = e.pendingLasers[i];
        lz.timer -= dt;
        if (lz.timer <= 0) {
          e.pendingLasers.splice(i, 1);
          state.effects.push({ type: 'laser', x1: lz.x1, y1: lz.y1, x2: lz.x2, y2: lz.y2, life: 0.35 });
          state.shake = Math.max(state.shake, 7);
          if (distPointToSeg(p.x, p.y, lz.x1, lz.y1, lz.x2, lz.y2) <= 20) {
            if (typeof damagePlayer === 'function') damagePlayer(lz.dmg || 18, 0, 0);
          }
        }
      }
    }

    // 1. イノシシ（boar）：高速連続突進＋石つぶて＋イノシシ召喚
    if (e.doguId === 'boar') {
      if (e.bossPhase === 'charging') {
        e.x += Math.cos(e.chargeAng) * e.spd * 3.55 * dt;
        e.y += Math.sin(e.chargeAng) * e.spd * 3.55 * dt;
        e.facingLeft = Math.cos(e.chargeAng) < 0;
        e.chargeTimer -= dt;
        if (e.chargeTimer <= 0) {
          if (e.comboLeft > 0) {
            e.comboLeft--;
            e.bossPhase = 'windup';
            e.chargeAng = angToP;
            e.chargeTimer = 0.42;
            state.effects.push({ type: 'boss_aura', sprite: e.sprite, x: e.x, y: e.y, size: e.size, life: 0.42, maxLife: 0.42 });
          } else {
            e.bossPhase = 'chase';
            e.bossTimer = 1.9 + Math.random() * 0.6;
          }
        }
        return;
      }
      if (e.bossPhase === 'windup') {
        e.chargeTimer -= dt;
        if (e.chargeTimer <= 0) {
          e.bossPhase = 'charging';
          e.chargeTimer = 0.50;
        }
        return;
      }
      if (dist > 130) {
        e.x += Math.cos(angToP) * e.spd * 1.12 * dt;
        e.y += Math.sin(angToP) * e.spd * 1.12 * dt;
        e.facingLeft = Math.cos(angToP) < 0;
      }
      e.bossTimer -= dt;
      if (e.bossTimer <= 0) {
        const roll = e.bossFirstAction ? 0.1 : Math.random();
        e.bossFirstAction = false;
        if (roll < 0.58) {
          e.bossPhase = 'windup';
          e.chargeAng = angToP;
          e.chargeTimer = 0.52;
          e.comboLeft = Math.random() < 0.5 ? 1 : 0;
          state.effects.push({ type: 'boss_aura', sprite: e.sprite, x: e.x, y: e.y, size: e.size, life: 0.52, maxLife: 0.52 });
        } else if (roll < 0.84) {
          for (let i = -2; i <= 2; i++) {
            const a = angToP + i * 0.22;
            state.enemyProjectiles.push({
              x: e.x, y: e.y, vx: Math.cos(a) * 265, vy: Math.sin(a) * 265,
              angle: a, sprite: 'proj_stone', r: 8, dmg: 13, color: '#fb923c', life: 2.5
            });
          }
          e.bossTimer = 1.6;
        } else {
          for (let k = 0; k < 2; k++) {
            const sa = angToP + (k === 0 ? -0.6 : 0.6);
            state.enemies.push({
              x: e.x + Math.cos(sa) * 55, y: e.y + Math.sin(sa) * 55,
              hp: 40 + state.elapsed * 0.1, maxHp: 40 + state.elapsed * 0.1,
              spd: 105, r: 16, sprite: 'boar', size: 50, xpVal: 1, shellChance: 0.18,
              kbResist: 0.6, kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 50,
              isBoss: false, isElite: false, facingLeft: Math.cos(sa) < 0, flashTimer: 0
            });
          }
          e.bossTimer = 1.8;
        }
      }
      return;
    }

    // 2. ハート形土偶（heart）：突進せず中距離維持＋花びら弾幕＋大地波動＋自己回復＆召喚
    if (e.doguId === 'heart') {
      if (dist > 260) {
        e.x += Math.cos(angToP) * e.spd * 0.85 * dt;
        e.y += Math.sin(angToP) * e.spd * 0.85 * dt;
      } else if (dist < 170) {
        e.x -= Math.cos(angToP) * e.spd * 0.65 * dt;
        e.y -= Math.sin(angToP) * e.spd * 0.65 * dt;
      } else {
        const strafe = angToP + Math.PI * 0.5 * e.orbitDir;
        e.x += Math.cos(strafe) * e.spd * 0.65 * dt;
        e.y += Math.sin(strafe) * e.spd * 0.65 * dt;
      }
      e.facingLeft = Math.cos(angToP) < 0;

      e.bossTimer -= dt;
      if (e.bossTimer <= 0) {
        const roll = e.bossFirstAction ? 0.1 : Math.random();
        e.bossFirstAction = false;
        if (roll < 0.45) {
          for (let ring = 0; ring < 2; ring++) {
            const ways = 6;
            const spd = ring === 0 ? 185 : 240;
            const offset = ring * (Math.PI / ways);
            for (let i = 0; i < ways; i++) {
              const a = angToP + offset + (Math.PI * 2 / ways) * i;
              state.enemyProjectiles.push({
                x: e.x, y: e.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
                angle: a, r: 8, dmg: 13, color: '#4ade80', life: 3.4
              });
            }
          }
          e.bossTimer = 1.6;
        } else if (roll < 0.78) {
          const rAoe = 185;
          state.effects.push({ type: 'boss_aoe', x: e.x, y: e.y, r: rAoe, color: '#4ade80', life: 0.85, maxLife: 0.85 });
          e.pendingAoes.push({ x: e.x, y: e.y, r: rAoe, color: '#4ade80', timer: 0.85, dmg: 15, knockback: 90 });
          e.bossTimer = 1.7;
        } else {
          const heal = Math.round(e.maxHp * 0.03);
          e.hp = Math.min(e.maxHp, e.hp + heal);
          state.effects.push({ type: 'dmg', x: e.x, y: e.y - 36, text: `大地の癒やし +${heal}`, color: '#4ade80', life: 1.0 });
          for (let k = 0; k < 2; k++) {
            const sa = angToP + (k === 0 ? -0.7 : 0.7);
            const sp = k === 0 ? 'bear' : 'mamushi';
            state.enemies.push({
              x: e.x + Math.cos(sa) * 60, y: e.y + Math.sin(sa) * 60,
              hp: sp === 'bear' ? 68 + state.elapsed * 0.12 : 28 + state.elapsed * 0.08,
              maxHp: sp === 'bear' ? 68 + state.elapsed * 0.12 : 28 + state.elapsed * 0.08,
              spd: sp === 'bear' ? 74 : 102, r: sp === 'bear' ? 22 : 13,
              sprite: sp, size: sp === 'bear' ? 66 : 44, xpVal: 2, shellChance: 0.25,
              kbResist: 0.5, kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 50,
              isBoss: false, isElite: false, facingLeft: Math.cos(sa) < 0, flashTimer: 0
            });
          }
          e.bossTimer = 2.0;
        }
      }
      return;
    }

    // 3. 貝輪の土偶（shell）：周囲を旋回＋スパイラル連射＋吹き飛ばし衝撃波
    if (e.doguId === 'shell') {
      const targetDist = 215;
      const radialSpd = dist > targetDist + 25 ? 0.9 : (dist < targetDist - 25 ? -0.7 : 0);
      const orbitAng = angToP + Math.PI * 0.5 * e.orbitDir;
      const vx = Math.cos(angToP) * e.spd * radialSpd + Math.cos(orbitAng) * e.spd * 1.45;
      const vy = Math.sin(angToP) * e.spd * radialSpd + Math.sin(orbitAng) * e.spd * 1.45;
      e.x += vx * dt;
      e.y += vy * dt;
      e.facingLeft = vx < 0;

      if (e.burstLeft > 0) {
        e.burstCd -= dt;
        if (e.burstCd <= 0) {
          e.burstCd = 0.15;
          e.burstLeft--;
          e.spiralPhase += 0.44 * e.orbitDir;
          for (let k = 0; k < 2; k++) {
            const a = e.spiralPhase + Math.PI * k;
            state.enemyProjectiles.push({
              x: e.x, y: e.y, vx: Math.cos(a) * 235, vy: Math.sin(a) * 235,
              angle: a, r: 8, dmg: 13, color: '#38bdf8', life: 3.1
            });
          }
        }
      }

      e.bossTimer -= dt;
      if (e.bossTimer <= 0) {
        const roll = e.bossFirstAction ? 0.5 : Math.random();
        e.bossFirstAction = false;
        if (dist < 175 || roll < 0.35) {
          const rAoe = 205;
          state.effects.push({ type: 'boss_aoe', x: e.x, y: e.y, r: rAoe, color: '#38bdf8', life: 0.72, maxLife: 0.72 });
          e.pendingAoes.push({ x: e.x, y: e.y, r: rAoe, color: '#38bdf8', timer: 0.72, dmg: 15, knockback: 140 });
          e.orbitDir *= -1;
          e.bossTimer = 1.6;
        } else if (roll < 0.82) {
          e.spiralPhase = angToP;
          e.burstLeft = 8;
          e.burstCd = 0;
          e.bossTimer = 1.9;
        } else {
          for (let k = 0; k < 2; k++) {
            const sa = angToP + (k === 0 ? -0.8 : 0.8);
            state.enemies.push({
              x: e.x + Math.cos(sa) * 58, y: e.y + Math.sin(sa) * 58,
              hp: 44 + state.elapsed * 0.1, maxHp: 44 + state.elapsed * 0.1,
              spd: 98, r: 17, sprite: 'shark', size: 58, xpVal: 2, shellChance: 0.25,
              kbResist: 0.5, kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 50,
              isBoss: false, isElite: false, isShark: true, isMarine: true, facingLeft: Math.cos(sa) < 0, flashTimer: 0
            });
          }
          e.bossTimer = 2.0;
        }
      }
      return;
    }

    // 4. 火焔土器の霊（flame）：狙い撃ち4連火球＋足元爆発トラップ＋火焔リング
    if (e.doguId === 'flame') {
      if (dist > 220) {
        e.x += Math.cos(angToP) * e.spd * 0.95 * dt;
        e.y += Math.sin(angToP) * e.spd * 0.95 * dt;
      } else if (dist < 140) {
        e.x -= Math.cos(angToP) * e.spd * 0.5 * dt;
        e.y -= Math.sin(angToP) * e.spd * 0.5 * dt;
      }
      e.facingLeft = Math.cos(angToP) < 0;

      if (e.burstLeft > 0) {
        e.burstCd -= dt;
        if (e.burstCd <= 0) {
          e.burstCd = 0.20;
          e.burstLeft--;
          state.enemyProjectiles.push({
            x: e.x, y: e.y, vx: Math.cos(angToP) * 325, vy: Math.sin(angToP) * 325,
            angle: angToP, r: 9, dmg: 15, color: '#f97316', life: 2.6
          });
        }
      }

      e.bossTimer -= dt;
      if (e.bossTimer <= 0) {
        const roll = e.bossFirstAction ? 0.55 : Math.random();
        e.bossFirstAction = false;
        if (roll < 0.42) {
          e.burstLeft = 4;
          e.burstCd = 0;
          e.bossTimer = 1.5;
        } else if (roll < 0.78) {
          // プレイヤーの足元＋周囲2ヶ所に時限炎爆発を設置
          for (let k = 0; k < 3; k++) {
            const tx = k === 0 ? p.x : p.x + Math.cos(angToP + (k === 1 ? 1.2 : -1.2)) * 110;
            const ty = k === 0 ? p.y : p.y + Math.sin(angToP + (k === 1 ? 1.2 : -1.2)) * 110;
            state.effects.push({ type: 'boss_aoe', x: tx, y: ty, r: 82, color: '#f97316', life: 0.95, maxLife: 0.95 });
            e.pendingAoes.push({ x: tx, y: ty, r: 82, color: '#f97316', timer: 0.95, dmg: 16, knockback: 45 });
          }
          e.bossTimer = 1.75;
        } else {
          const rAoe = 195;
          state.effects.push({ type: 'boss_aoe', x: e.x, y: e.y, r: rAoe, color: '#ef4444', life: 0.85, maxLife: 0.85 });
          e.pendingAoes.push({ x: e.x, y: e.y, r: rAoe, color: '#ef4444', timer: 0.85, dmg: 18, knockback: 100 });
          e.bossTimer = 1.75;
        }
      }
      return;
    }

    // 5. 遮光器土偶（shakoki）：瞬間移動ワープ＋予告線3連レーザー＋12方向星辰弾＋病霊召喚
    if (e.doguId === 'shakoki') {
      if (dist > 340) {
        e.x += Math.cos(angToP) * e.spd * 0.75 * dt;
        e.y += Math.sin(angToP) * e.spd * 0.75 * dt;
      }
      e.facingLeft = Math.cos(angToP) < 0;

      e.bossTimer -= dt;
      if (e.bossTimer <= 0) {
        const roll = e.bossFirstAction ? 0.1 : Math.random();
        e.bossFirstAction = false;
        if (roll < 0.38) {
          // ワープして直後にレーザー予告
          state.effects.push({ type: 'boss_aura', sprite: e.sprite, x: e.x, y: e.y, size: e.size, life: 0.45, maxLife: 0.45 });
          const warpAng = Math.random() * Math.PI * 2;
          const warpDist = 230 + Math.random() * 60;
          e.x = Math.max(500, Math.min(WORLD_SIZE - 500, p.x + Math.cos(warpAng) * warpDist));
          e.y = Math.max(500, Math.min(WORLD_SIZE - 500, p.y + Math.sin(warpAng) * warpDist));
          state.effects.push({ type: 'jomon_sigil', x: e.x, y: e.y, r: 95, theme: 'shakoki', color: '#e879f9', rot: 0, rotSpd: 3.0, life: 0.55, maxLife: 0.55 });
          const newAng = Math.atan2(p.y - e.y, p.x - e.x);
          for (let i = -1; i <= 1; i++) {
            const la = newAng + i * 0.32;
            const lx2 = e.x + Math.cos(la) * 480;
            const ly2 = e.y + Math.sin(la) * 480;
            state.effects.push({ type: 'boss_laser_warn', x1: e.x, y1: e.y, x2: lx2, y2: ly2, color: '#e879f9', life: 0.75, maxLife: 0.75 });
            e.pendingLasers.push({ x1: e.x, y1: e.y, x2: lx2, y2: ly2, timer: 0.75, dmg: 18 });
          }
          e.bossTimer = 1.75;
        } else if (roll < 0.76) {
          const ways = 12;
          for (let i = 0; i < ways; i++) {
            const a = angToP + (Math.PI * 2 / ways) * i;
            state.enemyProjectiles.push({
              x: e.x, y: e.y, vx: Math.cos(a) * 245, vy: Math.sin(a) * 245,
              angle: a, r: 8, dmg: 15, color: '#e879f9', life: 3.1
            });
          }
          e.bossTimer = 1.6;
        } else {
          for (let k = 0; k < 2; k++) {
            const sa = angToP + (k === 0 ? -0.75 : 0.75);
            state.enemies.push({
              x: e.x + Math.cos(sa) * 60, y: e.y + Math.sin(sa) * 60,
              hp: 65 + state.elapsed * 0.1, maxHp: 65 + state.elapsed * 0.1,
              spd: 96, r: 18, sprite: 'byorei', size: 56, xpVal: 3, shellChance: 0.32,
              kbResist: 0.55, kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 50,
              isBoss: false, isElite: false, isByorei: true, facingLeft: Math.cos(sa) < 0, flashTimer: 0
            });
          }
          e.bossTimer = 2.0;
        }
      }
      return;
    }

    // 地域ボス共通：突進フェーズ処理
    if (e.bossPhase === 'charging') {
      e.x += Math.cos(e.chargeAng) * e.spd * 3.1 * dt;
      e.y += Math.sin(e.chargeAng) * e.spd * 3.1 * dt;
      e.facingLeft = Math.cos(e.chargeAng) < 0;
      e.chargeTimer -= dt;
      if (e.chargeTimer <= 0) {
        e.bossPhase = 'chase';
        e.bossTimer = 1.6 + Math.random() * 0.5;
      }
      return;
    }
    if (e.bossPhase === 'windup') {
      e.chargeTimer -= dt;
      if (e.chargeTimer <= 0) {
        e.bossPhase = 'charging';
        e.chargeTimer = 0.52;
      }
      return;
    }

    // 6. ナウマンゾウの霊（region_naumann）：重突進＋氷霧AoE＋氷礫
    if (e.doguId === 'region_naumann') {
      if (dist > 140) {
        e.x += Math.cos(angToP) * e.spd * 1.05 * dt;
        e.y += Math.sin(angToP) * e.spd * 1.05 * dt;
        e.facingLeft = Math.cos(angToP) < 0;
      }
      e.bossTimer -= dt;
      if (e.bossTimer <= 0) {
        const roll = e.bossFirstAction ? 0.15 : Math.random();
        e.bossFirstAction = false;
        if (roll < 0.48) {
          e.bossPhase = 'windup';
          e.chargeAng = angToP;
          e.chargeTimer = 0.55;
          state.effects.push({ type: 'boss_aura', sprite: e.sprite, x: e.x, y: e.y, size: e.size, life: 0.55, maxLife: 0.55 });
        } else if (roll < 0.78) {
          const ax = p.x, ay = p.y;
          e.pendingAoes.push({ x: ax, y: ay, r: 95, timer: 1.0, dmg: 16, knockback: 55, color: '#7dd3fc' });
          state.effects.push({ type: 'boss_aoe', x: ax, y: ay, r: 95, color: '#7dd3fc', life: 1.0, maxLife: 1.0 });
          e.bossTimer = 1.8;
        } else {
          for (let i = -2; i <= 2; i++) {
            const a = angToP + i * 0.24;
            state.enemyProjectiles.push({
              x: e.x, y: e.y, vx: Math.cos(a) * 235, vy: Math.sin(a) * 235,
              angle: a, r: 8, dmg: 12, color: '#bae6fd', life: 2.5
            });
          }
          e.bossTimer = 1.65;
        }
      }
      return;
    }

    // 7. ダイタ（region_daita）：巨石踏みつけAoE＋落石扇状弾＋震動リング
    if (e.doguId === 'region_daita') {
      if (dist > 155) {
        e.x += Math.cos(angToP) * e.spd * 0.95 * dt;
        e.y += Math.sin(angToP) * e.spd * 0.95 * dt;
        e.facingLeft = Math.cos(angToP) < 0;
      }
      e.bossTimer -= dt;
      if (e.bossTimer <= 0) {
        const roll = e.bossFirstAction ? 0.1 : Math.random();
        e.bossFirstAction = false;
        if (roll < 0.52) {
          for (let k = 0; k < 2; k++) {
            const ox = k === 0 ? p.x : p.x + (Math.random() - 0.5) * 140;
            const oy = k === 0 ? p.y : p.y + (Math.random() - 0.5) * 140;
            e.pendingAoes.push({ x: ox, y: oy, r: 112, timer: 1.15, dmg: 20, knockback: 75, color: '#d97706' });
            state.effects.push({ type: 'boss_aoe', x: ox, y: oy, r: 112, color: '#d97706', life: 1.15, maxLife: 1.15 });
          }
          e.bossTimer = 2.0;
        } else if (roll < 0.85) {
          for (let i = -3; i <= 3; i++) {
            const a = angToP + i * 0.20;
            state.enemyProjectiles.push({
              x: e.x, y: e.y, vx: Math.cos(a) * 245, vy: Math.sin(a) * 245,
              angle: a, sprite: 'proj_stone', r: 9, dmg: 15, color: '#fbbf24', life: 2.6
            });
          }
          e.bossTimer = 1.8;
        } else {
          e.pendingAoes.push({ x: e.x, y: e.y, r: 165, timer: 0.95, dmg: 22, knockback: 95, color: '#a8a29e' });
          state.effects.push({ type: 'boss_aoe', x: e.x, y: e.y, r: 165, color: '#a8a29e', life: 0.95, maxLife: 0.95 });
          e.bossTimer = 1.9;
        }
      }
      return;
    }

    // 8. アカホヤの火霊（region_akahoya）：マグマ噴火AoE＋火球螺旋＋溶岩レーザー
    if (e.doguId === 'region_akahoya') {
      if (dist > 220) {
        e.x += Math.cos(angToP) * e.spd * 0.96 * dt;
        e.y += Math.sin(angToP) * e.spd * 0.96 * dt;
      } else {
        const strafe = angToP + Math.PI * 0.5 * e.orbitDir;
        e.x += Math.cos(strafe) * e.spd * 0.72 * dt;
        e.y += Math.sin(strafe) * e.spd * 0.72 * dt;
      }
      e.facingLeft = Math.cos(angToP) < 0;
      e.bossTimer -= dt;
      if (e.bossTimer <= 0) {
        const roll = e.bossFirstAction ? 0.1 : Math.random();
        e.bossFirstAction = false;
        if (roll < 0.42) {
          for (let k = 0; k < 3; k++) {
            const ox = p.x + (Math.random() - 0.5) * 160;
            const oy = p.y + (Math.random() - 0.5) * 160;
            e.pendingAoes.push({ x: ox, y: oy, r: 88, timer: 1.0, dmg: 18, knockback: 45, color: '#f97316' });
            state.effects.push({ type: 'boss_aoe', x: ox, y: oy, r: 88, color: '#f97316', life: 1.0, maxLife: 1.0 });
          }
          e.bossTimer = 1.85;
        } else if (roll < 0.76) {
          e.spiralPhase = (e.spiralPhase || 0) + 0.45;
          for (let i = 0; i < 10; i++) {
            const a = e.spiralPhase + (Math.PI * 2 / 10) * i;
            state.enemyProjectiles.push({
              x: e.x, y: e.y, vx: Math.cos(a) * 235, vy: Math.sin(a) * 235,
              angle: a, r: 8, dmg: 15, color: '#fb923c', life: 2.9
            });
          }
          e.bossTimer = 1.5;
        } else {
          const x2 = e.x + Math.cos(angToP) * 560, y2 = e.y + Math.sin(angToP) * 560;
          e.pendingLasers.push({ x1: e.x, y1: e.y, x2, y2, timer: 0.9, dmg: 22 });
          state.effects.push({ type: 'boss_laser_warn', x1: e.x, y1: e.y, x2, y2, life: 0.9, maxLife: 0.9 });
          e.bossTimer = 1.8;
        }
      }
      return;
    }

    // 9. ミシャグチ（region_mishaguji）：石棒結界AoE＋白蛇霊火弾＋神域レーザー
    if (e.doguId === 'region_mishaguji') {
      if (dist > 235) {
        e.x += Math.cos(angToP) * e.spd * 0.92 * dt;
        e.y += Math.sin(angToP) * e.spd * 0.92 * dt;
      } else if (dist < 150) {
        e.x -= Math.cos(angToP) * e.spd * 0.65 * dt;
        e.y -= Math.sin(angToP) * e.spd * 0.65 * dt;
      } else {
        const strafe = angToP + Math.PI * 0.5 * e.orbitDir;
        e.x += Math.cos(strafe) * e.spd * 0.72 * dt;
        e.y += Math.sin(strafe) * e.spd * 0.72 * dt;
      }
      e.facingLeft = Math.cos(angToP) < 0;
      e.bossTimer -= dt;
      if (e.bossTimer <= 0) {
        const roll = e.bossFirstAction ? 0.15 : Math.random();
        e.bossFirstAction = false;
        if (roll < 0.42) {
          for (let i = 0; i < 8; i++) {
            const a = angToP + (Math.PI * 2 / 8) * i;
            state.enemyProjectiles.push({
              x: e.x, y: e.y, vx: Math.cos(a) * 245, vy: Math.sin(a) * 245,
              angle: a, r: 8, dmg: 15, color: '#86efac', life: 2.8
            });
          }
          e.bossTimer = 1.65;
        } else if (roll < 0.75) {
          e.pendingAoes.push({ x: p.x, y: p.y, r: 92, timer: 1.0, dmg: 18, knockback: 50, color: '#bbf7d0' });
          state.effects.push({ type: 'boss_aoe', x: p.x, y: p.y, r: 92, color: '#bbf7d0', life: 1.0, maxLife: 1.0 });
          e.bossTimer = 1.8;
        } else {
          const x2 = e.x + Math.cos(angToP) * 560, y2 = e.y + Math.sin(angToP) * 560;
          e.pendingLasers.push({ x1: e.x, y1: e.y, x2, y2, timer: 0.9, dmg: 21 });
          state.effects.push({ type: 'boss_laser_warn', x1: e.x, y1: e.y, x2, y2, life: 0.9, maxLife: 0.9 });
          e.bossTimer = 1.8;
        }
      }
      return;
    }

    // 10. ヌナカワの翡翠龍（region_jade_dragon）：高速遊泳突進＋翡翠螺旋弾＋潮汐AoE
    if (e.doguId === 'region_jade_dragon') {
      if (dist > 170) {
        e.x += Math.cos(angToP) * e.spd * 1.08 * dt;
        e.y += Math.sin(angToP) * e.spd * 1.08 * dt;
      } else {
        const strafe = angToP + Math.PI * 0.5 * e.orbitDir;
        e.x += Math.cos(strafe) * e.spd * 0.85 * dt;
        e.y += Math.sin(strafe) * e.spd * 0.85 * dt;
      }
      e.facingLeft = Math.cos(angToP) < 0;
      e.bossTimer -= dt;
      if (e.bossTimer <= 0) {
        const roll = e.bossFirstAction ? 0.15 : Math.random();
        e.bossFirstAction = false;
        if (roll < 0.42) {
          e.bossPhase = 'windup';
          e.chargeAng = angToP;
          e.chargeTimer = 0.46;
          state.effects.push({ type: 'boss_aura', sprite: e.sprite, x: e.x, y: e.y, size: e.size, life: 0.46, maxLife: 0.46 });
        } else if (roll < 0.78) {
          e.spiralPhase = (e.spiralPhase || 0) + 0.5;
          for (let i = 0; i < 9; i++) {
            const a = e.spiralPhase + (Math.PI * 2 / 9) * i;
            state.enemyProjectiles.push({
              x: e.x, y: e.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260,
              angle: a, r: 8, dmg: 16, color: '#34d399', life: 2.9
            });
          }
          e.bossTimer = 1.5;
        } else {
          e.pendingAoes.push({ x: p.x, y: p.y, r: 96, timer: 0.95, dmg: 18, knockback: 60, color: '#10b981' });
          state.effects.push({ type: 'boss_aoe', x: p.x, y: p.y, r: 96, color: '#10b981', life: 0.95, maxLife: 0.95 });
          e.bossTimer = 1.75;
        }
      }
      return;
    }

    // 11. 病霊の王（region_plague_king）：瘴気AoE＋紫緑呪弾＋病霊召喚
    if (e.doguId === 'region_plague_king') {
      if (dist > 250) {
        e.x += Math.cos(angToP) * e.spd * 0.92 * dt;
        e.y += Math.sin(angToP) * e.spd * 0.92 * dt;
      } else if (dist < 165) {
        e.x -= Math.cos(angToP) * e.spd * 0.65 * dt;
        e.y -= Math.sin(angToP) * e.spd * 0.65 * dt;
      } else {
        const strafe = angToP + Math.PI * 0.5 * e.orbitDir;
        e.x += Math.cos(strafe) * e.spd * 0.72 * dt;
        e.y += Math.sin(strafe) * e.spd * 0.72 * dt;
      }
      e.facingLeft = Math.cos(angToP) < 0;
      e.bossTimer -= dt;
      if (e.bossTimer <= 0) {
        const roll = e.bossFirstAction ? 0.15 : Math.random();
        e.bossFirstAction = false;
        if (roll < 0.42) {
          for (let k = 0; k < 2; k++) {
            const ox = p.x + (Math.random() - 0.5) * 140;
            const oy = p.y + (Math.random() - 0.5) * 140;
            e.pendingAoes.push({ x: ox, y: oy, r: 98, timer: 1.05, dmg: 20, knockback: 35, color: '#a855f7' });
            state.effects.push({ type: 'boss_aoe', x: ox, y: oy, r: 98, color: '#a855f7', life: 1.05, maxLife: 1.05 });
          }
          e.bossTimer = 1.85;
        } else if (roll < 0.76) {
          for (let i = -3; i <= 3; i++) {
            const a = angToP + i * 0.22;
            state.enemyProjectiles.push({
              x: e.x, y: e.y, vx: Math.cos(a) * 255, vy: Math.sin(a) * 255,
              angle: a, r: 8, dmg: 17, color: '#c084fc', life: 3.0
            });
          }
          e.bossTimer = 1.6;
        } else {
          for (let k = 0; k < 2; k++) {
            const sa = angToP + (k === 0 ? -0.8 : 0.8);
            state.enemies.push({
              x: e.x + Math.cos(sa) * 65, y: e.y + Math.sin(sa) * 65,
              hp: 75 + state.elapsed * 0.1, maxHp: 75 + state.elapsed * 0.1,
              spd: 98, r: 18, sprite: 'byorei', size: 56, xpVal: 3, shellChance: 0.32,
              kbResist: 0.55, kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 50,
              isBoss: false, isElite: false, isByorei: true, facingLeft: Math.cos(sa) < 0, flashTimer: 0
            });
          }
          e.bossTimer = 2.0;
        }
      }
      return;
    }

    // 12. 真・ラスボス：オノゴロの巨人（boss_onogoro）
    if (e.doguId === 'boss_onogoro') {
      const arena = state.onogoroArena || { x: e.x, y: e.y, r: 680 };
      if (dist > 260) {
        e.x += Math.cos(angToP) * e.spd * 1.05 * dt;
        e.y += Math.sin(angToP) * e.spd * 1.05 * dt;
      } else if (dist < 150) {
        e.x -= Math.cos(angToP) * e.spd * 0.6 * dt;
        e.y -= Math.sin(angToP) * e.spd * 0.6 * dt;
      } else {
        const strafe = angToP + Math.PI * 0.5 * e.orbitDir;
        e.x += Math.cos(strafe) * e.spd * 0.78 * dt;
        e.y += Math.sin(strafe) * e.spd * 0.78 * dt;
      }
      // アリーナ内に留める
      const adx = e.x - arena.x, ady = e.y - arena.y;
      const ad = Math.hypot(adx, ady);
      if (ad > arena.r - 90) {
        e.x = arena.x + (adx / ad) * (arena.r - 90);
        e.y = arena.y + (ady / ad) * (arena.r - 90);
      }
      e.facingLeft = Math.cos(angToP) < 0;

      // HP割合に応じた6時代の「否定された未来」召喚フェーズ
      const hpRatio = e.hp / Math.max(1, e.maxHp);
      const summonFutureEra = (era) => {
        const hpMult = (state.diffConfig && state.diffConfig.enemyHpMult) || 1.0;
        if (era === 1) {
          // ① ハニワの軍勢
          for (let i = 0; i < 6; i++) {
            const a = (Math.PI * 2 / 6) * i + Math.random() * 0.3;
            const rDist = 230 + Math.random() * 60;
            state.enemies.push({
              x: p.x + Math.cos(a) * rDist, y: p.y + Math.sin(a) * rDist,
              hp: Math.round(240 * hpMult), maxHp: Math.round(240 * hpMult),
              spd: 96, r: 18, sprite: 'future_haniwa', size: 56, xpVal: 0, shellChance: 0,
              kbResist: 0.45, kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 50,
              isBoss: false, isElite: false, isFutureSummon: true, futureKind: 'haniwa',
              facingLeft: Math.cos(a) > 0, flashTimer: 0
            });
          }
          UI.showBanner('【オノゴロ】第一ノ未来…古墳ノ埴輪軍団ヨ、太古ヲ包囲セヨ！', 3800);
        } else if (era === 2) {
          // ② 十二単の平安美人
          for (let i = 0; i < 3; i++) {
            const a = angToP + (i - 1) * 1.1;
            state.enemies.push({
              x: e.x + Math.cos(a) * 140, y: e.y + Math.sin(a) * 140,
              hp: Math.round(330 * hpMult), maxHp: Math.round(330 * hpMult),
              spd: 76, r: 20, sprite: 'future_heian', size: 70, xpVal: 0, shellChance: 0,
              kbResist: 0.4, kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 50,
              isBoss: false, isElite: false, isFutureSummon: true, futureKind: 'heian',
              shootTimer: 1.4 + i * 0.4,
              facingLeft: Math.cos(a) > 0, flashTimer: 0
            });
          }
          UI.showBanner('【オノゴロ】第二ノ未来…都ノ雅、十二単ノ呪歌ヲ聞ケ！', 3800);
        } else if (era === 3) {
          // ③ 馬に乗った鎧武者
          for (let i = 0; i < 3; i++) {
            const a = (Math.PI * 2 / 3) * i + Math.random() * 0.4;
            state.enemies.push({
              x: arena.x + Math.cos(a) * (arena.r - 120), y: arena.y + Math.sin(a) * (arena.r - 120),
              hp: Math.round(440 * hpMult), maxHp: Math.round(440 * hpMult),
              spd: 175, r: 24, sprite: 'future_samurai', size: 86, xpVal: 0, shellChance: 0,
              kbResist: 0.25, kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 50,
              isBoss: false, isElite: false, isFutureSummon: true, futureKind: 'samurai',
              chargeTimer: 1.5 + i * 0.5, chargeVx: 0, chargeVy: 0, chargeDur: 0,
              facingLeft: Math.cos(a) > 0, flashTimer: 0
            });
          }
          UI.showBanner('【オノゴロ】第三ノ未来…鉄ト馬ノ戦乱、鎧武者ノ蹄ニ砕ケヨ！', 3800);
        } else if (era === 4) {
          // ④ 新選組
          for (let i = 0; i < 4; i++) {
            const a = (Math.PI * 2 / 4) * i + 0.4;
            state.enemies.push({
              x: p.x + Math.cos(a) * 260, y: p.y + Math.sin(a) * 260,
              hp: Math.round(350 * hpMult), maxHp: Math.round(350 * hpMult),
              spd: 168, r: 18, sprite: 'future_shinsengumi', size: 68, xpVal: 0, shellChance: 0,
              kbResist: 0.4, kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 50,
              isBoss: false, isElite: false, isFutureSummon: true, futureKind: 'shinsengumi',
              dashTimer: 1.2 + i * 0.35,
              facingLeft: Math.cos(a) > 0, flashTimer: 0
            });
          }
          UI.showBanner('【オノゴロ】第四ノ未来…誠ノ刃、新選組ヨ、太古ヲ斬リ伏セヨ！', 3800);
        } else if (era === 5) {
          // ⑤ 自動車
          for (let i = 0; i < 3; i++) {
            const side = (i % 2 === 0) ? -1 : 1;
            const sy = p.y + (i - 1) * 140;
            const sx = arena.x + side * (arena.r - 70);
            state.enemies.push({
              x: sx, y: sy,
              hp: Math.round(480 * hpMult), maxHp: Math.round(480 * hpMult),
              spd: 245, r: 24, sprite: 'future_car', size: 96, xpVal: 0, shellChance: 0,
              kbResist: 0.15, kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 50,
              isBoss: false, isElite: false, isFutureSummon: true, futureKind: 'car',
              facingLeft: side > 0, flashTimer: 0
            });
          }
          UI.showBanner('【オノゴロ】第五ノ未来…鉄ノ車輪ガ大地ヲ駆ケル、自動車ノ暴走ヨ！', 3800);
        } else if (era === 6) {
          // ⑥ 新幹線（超高速横断レール攻撃）
          if (!state.shinkansenRuns) state.shinkansenRuns = [];
          const launchTrain = (offsetY, dir) => {
            const ty = Math.max(arena.y - arena.r + 120, Math.min(arena.y + arena.r - 120, p.y + offsetY));
            state.shinkansenRuns.push({
              y: ty,
              dir,
              x: dir > 0 ? arena.x - arena.r - 220 : arena.x + arena.r + 220,
              startX: arena.x - arena.r - 120,
              endX: arena.x + arena.r + 120,
              warnTimer: 1.2,
              maxWarn: 1.2,
              spd: 1180,
              dmg: 32,
              hitPlayer: false
            });
          };
          launchTrain(0, Math.random() < 0.5 ? 1 : -1);
          launchTrain((Math.random() < 0.5 ? -1 : 1) * 155, Math.random() < 0.5 ? 1 : -1);
          state.shake = Math.max(state.shake, 10);
          UI.showBanner('【オノゴロ】終極ノ未来…時速三百粁ノ光弾、新幹線ヨ、縄文ヲ貫ケ！', 4200);
        }
      };

      const thresholds = [0.96, 0.82, 0.68, 0.52, 0.36, 0.22];
      while (e.onogoroPhase < thresholds.length && hpRatio <= thresholds[e.onogoroPhase]) {
        e.onogoroPhase++;
        summonFutureEra(e.onogoroPhase);
        state.effects.push({ type: 'ring', x: e.x, y: e.y, r: 220, color: '#ef4444', life: 0.6, maxLife: 0.6 });
      }

      // 解放済み時代の定期再召喚（画面が寂しくならないよう上限14体まで）
      e.summonCooldown = (e.summonCooldown ?? 5.5) - dt;
      if (e.summonCooldown <= 0 && e.onogoroPhase >= 1) {
        const currentSummons = state.enemies.filter(en => en.isFutureSummon).length;
        if (currentSummons < 10) {
          const pickEra = 1 + Math.floor(Math.random() * Math.min(5, e.onogoroPhase));
          summonFutureEra(pickEra);
        }
        e.summonCooldown = 9.5;
      }

      // 新幹線フェーズ到達後は定期発車
      if (e.onogoroPhase >= 6) {
        e.trainCooldown = (e.trainCooldown ?? 6.2) - dt;
        if (e.trainCooldown <= 0) {
          summonFutureEra(6);
          e.trainCooldown = 6.8;
        }
      }

      // オノゴロ自身の攻撃（天沼矛の雷撃AoE＆放射神弾）
      e.bossTimer -= dt;
      if (e.bossTimer <= 0) {
        const roll = Math.random();
        if (roll < 0.48) {
          for (let k = 0; k < 3; k++) {
            const ox = p.x + (Math.random() - 0.5) * 200;
            const oy = p.y + (Math.random() - 0.5) * 200;
            e.pendingAoes.push({ x: ox, y: oy, r: 88, timer: 1.0, dmg: 22, knockback: 140, color: '#ef4444' });
            state.effects.push({ type: 'boss_aoe', x: ox, y: oy, r: 88, color: '#ef4444', life: 1.0, maxLife: 1.0 });
          }
          e.bossTimer = 2.0;
        } else {
          const count = e.onogoroPhase >= 4 ? 12 : 8;
          for (let i = 0; i < count; i++) {
            const a = angToP + (Math.PI * 2 / count) * i;
            state.enemyProjectiles.push({
              x: e.x, y: e.y, vx: Math.cos(a) * 250, vy: Math.sin(a) * 250,
              angle: a, r: 9, dmg: 18, color: '#f59e0b', life: 3.0
            });
          }
          e.bossTimer = 1.8;
        }
      }
      return;
    }
  }

  function updateWeapons(state, dt) {
    const p = state.player;
    const w = p.weapons;
    const t = p.timers;
    const bellCdMult = Math.max(0.55, 1 - (w.purify_bell || 0) * 0.06);
    const wDt = dt / bellCdMult;
    const target = getNearestEnemy(state);
    const aimAng = target ? Math.atan2(target.y - p.y, target.x - p.x) : p.lastMoveAng;

    if (w.spear > 0) {
      const isEvo = state.evolutions.has('evo_spear');
      t.spear -= wDt;
      if (t.spear <= 0) {
        t.spear = isEvo ? 0.42 : Math.max(0.55, 1.05 - w.spear * 0.08);
        const reach = isEvo ? 235 : 118 + w.spear * 18;
        const thrustWidth = isEvo ? 42 : 24 + w.spear * 3;
        const dmg = isEvo ? 68 : 20 + w.spear * 7;
        Audio.seSlash(isEvo, false);
        state.effects.push({
          type: 'spear_thrust', x1: p.x, y1: p.y, angle: aimAng,
          reach, width: thrustWidth, isEvo, life: 0.24, maxLife: 0.24
        });
        for (let i = state.enemies.length - 1; i >= 0; i--) {
          const e = state.enemies[i];
          const dx = e.x - p.x, dy = e.y - p.y;
          const proj = dx * Math.cos(aimAng) + dy * Math.sin(aimAng);
          const perp = Math.abs(-dx * Math.sin(aimAng) + dy * Math.cos(aimAng));
          if (proj > -12 && proj < reach + e.r && perp < thrustWidth + e.r) {
            damageEnemy(state, e, dmg, isEvo, Math.cos(aimAng) * 240, Math.sin(aimAng) * 240);
          }
        }
        if (isEvo) {
          state.projectiles.push({
            kind: 'evo_spear', x: p.x + Math.cos(aimAng) * 32, y: p.y + Math.sin(aimAng) * 32,
            vx: Math.cos(aimAng) * 560, vy: Math.sin(aimAng) * 560,
            angle: aimAng, r: 22, dmg: 54, pierce: 99, isSpiritMagic: true, knockback: 260, life: 0.85
          });
        }
      }
    }

    if (w.sword > 0) {
      const isEvo = state.evolutions.has('evo_sword');
      t.sword -= wDt;
      if (t.sword <= 0) {
        t.sword = isEvo ? 0.48 : Math.max(0.65, 1.15 - w.sword * 0.08);
        const radius = isEvo ? 185 : 105 + w.sword * 14;
        const halfArc = isEvo ? Math.PI : Math.min(Math.PI * 0.85, 0.72 + w.sword * 0.14);
        const dmg = isEvo ? 62 : 18 + w.sword * 6;
        Audio.seSlash(isEvo, true);
        state.effects.push({
          type: 'sword_slash', x: p.x, y: p.y, angle: aimAng,
          radius, halfArc, isEvo, life: 0.26, maxLife: 0.26
        });
        for (let i = state.enemies.length - 1; i >= 0; i--) {
          const e = state.enemies[i];
          const dx = e.x - p.x, dy = e.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < radius + e.r) {
            let diffA = Math.atan2(dy, dx) - aimAng;
            while (diffA > Math.PI) diffA -= Math.PI * 2;
            while (diffA < -Math.PI) diffA += Math.PI * 2;
            if (isEvo || Math.abs(diffA) <= halfArc + 0.25) {
              const kbAng = Math.atan2(dy, dx);
              damageEnemy(state, e, dmg, isEvo, Math.cos(kbAng) * 280, Math.sin(kbAng) * 280);
            }
          }
        }
        if (isEvo) {
          for (let k = 0; k < 4; k++) {
            const wa = aimAng + (Math.PI / 2) * k;
            state.projectiles.push({
              kind: 'evo_spear', x: p.x + Math.cos(wa) * 24, y: p.y + Math.sin(wa) * 24,
              vx: Math.cos(wa) * 440, vy: Math.sin(wa) * 440,
              angle: wa, r: 20, dmg: 44, pierce: 6, isSpiritMagic: true, knockback: 240, life: 0.65
            });
          }
        }
      }
    }

    if (w.axe > 0) {
      const isEvo = state.evolutions.has('evo_axe');
      t.axe -= wDt;
      if (t.axe <= 0) {
        t.axe = isEvo ? 0.68 : Math.max(0.85, 1.45 - w.axe * 0.10);
        const cnt = isEvo ? 4 : Math.min(4, 1 + Math.floor((w.axe + 1) / 2));
        const dmg = isEvo ? 76 : 26 + w.axe * 8;
        Audio.seShoot('axe');
        for (let i = 0; i < cnt; i++) {
          const spread = (i - (cnt - 1) / 2) * 0.24;
          const throwAng = aimAng + spread;
          const hSpd = (210 + i * 35) * (Math.cos(throwAng) >= 0 ? 1 : -1);
          state.projectiles.push({
            kind: 'stone_axe',
            x: p.x, y: p.y - 14,
            vx: hSpd, vy: -340 - (i % 2) * 45,
            gravity: 760,
            angle: 0, spinSpd: (hSpd >= 0 ? 1 : -1) * 14,
            r: isEvo ? 24 : 17, dmg,
            pierce: isEvo ? 99 : 2 + Math.floor(w.axe / 2),
            isSpiritMagic: isEvo, knockback: 260, life: 1.35
          });
        }
      }
    }

    if (w.sling > 0) {
      const isEvo = state.evolutions.has('evo_sling');
      t.sling -= wDt;
      if (t.sling <= 0) {
        t.sling = isEvo ? 0.36 : Math.max(0.42, 0.88 - w.sling * 0.08);
        const cnt = isEvo ? 5 : (w.sling >= 4 ? 2 : 1);
        const dmg = isEvo ? 44 : 15 + w.sling * 5;
        Audio.seShoot('stone');
        for (let i = 0; i < cnt; i++) {
          const a = aimAng + (i - (cnt - 1) / 2) * 0.16;
          state.projectiles.push({
            kind: 'stone', x: p.x, y: p.y,
            vx: Math.cos(a) * 520, vy: Math.sin(a) * 520,
            angle: a, r: isEvo ? 13 : 9, dmg,
            pierce: isEvo ? 2 : 0, isSpiritMagic: isEvo,
            knockback: isEvo ? 360 : 310, life: 1.05
          });
        }
      }
    }

    if (w.doki > 0) {
      const isEvo = state.evolutions.has('evo_doki');
      t.dokiAngle += dt * (isEvo ? 4.8 : 2.5 + w.doki * 0.35);
      const cnt = isEvo ? 6 : Math.min(6, w.doki);
      const rad = isEvo ? 115 : 76 + w.doki * 6;
      const dmg = (isEvo ? 58 : 14 + w.doki * 5) * dt * 4.2;
      for (let i = 0; i < cnt; i++) {
        const a = t.dokiAngle + (Math.PI * 2 / cnt) * i;
        const dx = p.x + Math.cos(a) * rad, dy = p.y + Math.sin(a) * rad;
        for (let j = state.enemies.length - 1; j >= 0; j--) {
          const e = state.enemies[j];
          if (Math.hypot(dx - e.x, dy - e.y) < (isEvo ? 24 : 19) + e.r) {
            damageEnemy(state, e, dmg, isEvo, Math.cos(a) * 140, Math.sin(a) * 140);
          }
        }
      }
    }

    if (w.bow > 0 && target) {
      const isEvo = state.evolutions.has('evo_bow');
      t.bow -= wDt;
      if (t.bow <= 0) {
        t.bow = isEvo ? 0.52 : Math.max(0.60, 1.15 - w.bow * 0.09);
        const cnt = isEvo ? 3 : (w.bow >= 3 ? 2 : 1);
        const dmg = isEvo ? 56 : 24 + w.bow * 7;
        Audio.seShoot('bow');
        for (let i = 0; i < cnt; i++) {
          const a = aimAng + (i - (cnt - 1) / 2) * 0.14;
          state.projectiles.push({
            kind: isEvo ? 'evo_bow' : 'arrow', x: p.x, y: p.y,
            vx: Math.cos(a) * 480, vy: Math.sin(a) * 480,
            angle: a, r: isEvo ? 12 : 8, dmg,
            pierce: isEvo ? 5 : 1 + Math.floor(w.bow / 2),
            homing: isEvo, isSpiritMagic: isEvo, knockback: 160, life: 1.4
          });
        }
      }
    }

    // 新武器1：火霊の溶岩弾（着弾地点に継続ダメージの溶岩だまりを生成）
    if (w.lava > 0) {
      const isEvo = state.evolutions.has('evo_lava');
      t.lava -= wDt;
      if (t.lava <= 0) {
        t.lava = isEvo ? 0.95 : Math.max(1.3, 2.5 - w.lava * 0.2);
        const cnt = isEvo ? 4 : (1 + Math.floor(w.lava / 2));
        const zoneR = isEvo ? 85 : (54 + w.lava * 8);
        const zoneDmg = isEvo ? (26 + w.lava * 6) : (13 + w.lava * 5);
        Audio.seShoot('axe');
        if (!state.lavaZones) state.lavaZones = [];
        for (let i = 0; i < cnt; i++) {
          let tx = p.x + Math.cos(aimAng + (i - (cnt - 1) / 2) * 0.6) * 140;
          let ty = p.y + Math.sin(aimAng + (i - (cnt - 1) / 2) * 0.6) * 140;
          if (state.enemies.length > 0) {
            const nearby = state.enemies.filter(e => Math.hypot(e.x - p.x, e.y - p.y) < 380);
            if (nearby.length > 0) {
              const pick = nearby[(i === 0 && target) ? 0 : Math.floor(Math.random() * nearby.length)];
              if (i === 0 && target) { tx = target.x; ty = target.y; }
              else { tx = pick.x; ty = pick.y; }
            }
          }
          state.lavaZones.push({ x: tx, y: ty, r: zoneR, dmg: zoneDmg, tick: 0.05, life: isEvo ? 4.2 : 3.4, maxLife: isEvo ? 4.2 : 3.4 });
          state.effects.push({ type: 'ring', x: tx, y: ty, r: zoneR * (isEvo ? 1.15 : 0.7), color: isEvo ? '#ef4444' : '#fb923c', life: 0.35 });
          for (let sp = 0; sp < (isEvo ? 8 : 5); sp++) {
            const sa = Math.random() * Math.PI * 2;
            const spd = 45 + Math.random() * 90;
            state.effects.push({
              type: 'spark', x: tx, y: ty,
              vx: Math.cos(sa) * spd, vy: Math.sin(sa) * spd - 40,
              color: sp % 2 === 0 ? '#fde047' : '#fb923c', size: isEvo ? 5 : 3.8, life: 0.35, maxLife: 0.35
            });
          }
          if (isEvo) {
            for (let j = state.enemies.length - 1; j >= 0; j--) {
              const e = state.enemies[j];
              if (Math.hypot(e.x - tx, e.y - ty) <= zoneR * 1.15 + e.r) {
                damageEnemy(state, e, zoneDmg * 1.5, true, 0, 0);
              }
            }
          }
        }
      }
    }

    if (state.lavaZones && state.lavaZones.length > 0) {
      for (let i = state.lavaZones.length - 1; i >= 0; i--) {
        const lz = state.lavaZones[i];
        lz.life -= dt;
        if (lz.life <= 0) { state.lavaZones.splice(i, 1); continue; }
        lz.tick -= dt;
        if (lz.tick <= 0) {
          lz.tick = 0.42;
          for (let j = state.enemies.length - 1; j >= 0; j--) {
            const e = state.enemies[j];
            if (Math.hypot(e.x - lz.x, e.y - lz.y) <= lz.r + e.r) {
              damageEnemy(state, e, lz.dmg, true, 0, 0);
            }
          }
        }
      }
    }

    // 新武器2：御神渡り（周囲へ氷の亀裂が走り貫通ダメージ＋減速、Lvで本数UP）
    if (w.omiwatari > 0) {
      const isEvo = state.evolutions.has('evo_omiwatari');
      t.omiwatari -= wDt;
      if (t.omiwatari <= 0) {
        t.omiwatari = isEvo ? 0.88 : Math.max(1.15, 2.2 - w.omiwatari * 0.18);
        const cnt = isEvo ? Math.max(8, 3 + w.omiwatari) : (1 + w.omiwatari);
        const reach = (isEvo ? 360 : 250) + w.omiwatari * 28;
        const crackDmg = isEvo ? (46 + w.omiwatari * 9) : (24 + w.omiwatari * 8);
        Audio.seSlash(true, false);
        for (let i = 0; i < cnt; i++) {
          const a = aimAng + (Math.PI * 2 / cnt) * i;
          const x2 = p.x + Math.cos(a) * reach;
          const y2 = p.y + Math.sin(a) * reach;
          state.effects.push({ type: 'omiwatari_crack', x1: p.x, y1: p.y, x2, y2, life: 0.48, maxLife: 0.48 });
          for (let sp = 0; sp < 2; sp++) {
            const frac = 0.4 + sp * 0.4;
            state.effects.push({
              type: 'spark', x: p.x + Math.cos(a) * reach * frac, y: p.y + Math.sin(a) * reach * frac,
              vx: Math.cos(a + (sp === 0 ? 0.5 : -0.5)) * 90, vy: Math.sin(a + (sp === 0 ? 0.5 : -0.5)) * 90 - 25,
              color: '#e0f2fe', size: 4, life: 0.28, maxLife: 0.28
            });
          }
          for (let j = state.enemies.length - 1; j >= 0; j--) {
            const e = state.enemies[j];
            if (distPointToSeg(e.x, e.y, p.x, p.y, x2, y2) <= (isEvo ? 34 : 26) + e.r) {
              damageEnemy(state, e, crackDmg, true, Math.cos(a) * 180, Math.sin(a) * 180);
              if (!e.isBoss) e.hitStun = Math.max(e.hitStun || 0, isEvo ? 0.65 : 0.25);
            }
          }
        }
      }
    }

    // 新武器3：太古の鼻払い（超強ノックバックの冷気衝撃波）
    if (w.trunk > 0) {
      const isEvo = state.evolutions.has('evo_trunk');
      t.trunk -= wDt;
      if (t.trunk <= 0) {
        t.trunk = isEvo ? 0.82 : Math.max(1.05, 1.95 - w.trunk * 0.16);
        const radius = (isEvo ? 235 : 148) + w.trunk * 22;
        const halfArc = isEvo ? Math.PI : Math.min(Math.PI, 0.92 + w.trunk * 0.10);
        const dmg = isEvo ? (44 + w.trunk * 8) : (22 + w.trunk * 7);
        const kbForce = (isEvo ? 1050 : 680) + w.trunk * 90;
        Audio.seSlash(isEvo, true);
        state.effects.push({ type: 'trunk_sweep', x: p.x, y: p.y, angle: aimAng, radius, halfArc, life: 0.28, maxLife: 0.28 });
        for (let j = state.enemies.length - 1; j >= 0; j--) {
          const e = state.enemies[j];
          const dx = e.x - p.x, dy = e.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < radius + e.r) {
            let diffA = Math.atan2(dy, dx) - aimAng;
            while (diffA > Math.PI) diffA -= Math.PI * 2;
            while (diffA < -Math.PI) diffA += Math.PI * 2;
            if (isEvo || Math.abs(diffA) <= halfArc + 0.2) {
              const kbAng = Math.atan2(dy, dx);
              damageEnemy(state, e, dmg, isEvo, Math.cos(kbAng) * kbForce, Math.sin(kbAng) * kbForce);
            }
          }
        }
      }
    }
  }

  function updateJomonDogs(state, dt) {
    const p = state.player;
    const dogLv = p.weapons.dog || 0;
    if (dogLv <= 0) {
      state.dogs = [];
      return;
    }

    const isEvo = state.evolutions.has('evo_dog');
    const desiredCount = isEvo ? 4 : (dogLv >= 5 ? 3 : (dogLv >= 3 ? 2 : 1));

    while (state.dogs.length < desiredCount) {
      const idx = state.dogs.length;
      const a = (Math.PI * 2 / Math.max(1, desiredCount)) * idx;
      state.dogs.push({
        x: p.x + Math.cos(a) * 46,
        y: p.y + Math.sin(a) * 46,
        facingLeft: false,
        biteCd: 0.25 + idx * 0.15,
        bobTimer: idx * 1.4,
        orbitAngle: a
      });
    }
    if (state.dogs.length > desiredCount) {
      state.dogs.length = desiredCount;
    }

    const moveSpd = isEvo ? 410 : 315 + dogLv * 14;
    const biteDmg = isEvo ? 54 : 18 + dogLv * 6;
    const biteInterval = isEvo ? 0.36 : Math.max(0.42, 0.72 - dogLv * 0.05);

    state.dogs.forEach((dog, idx) => {
      dog.biteCd = Math.max(0, dog.biteCd - dt);
      dog.bobTimer += dt * 11;

      let assignedTarget = null;
      let bestScore = Infinity;
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        const dPlayer = Math.hypot(e.x - p.x, e.y - p.y);
        if (dPlayer > 560) continue;
        const dDog = Math.hypot(e.x - dog.x, e.y - dog.y);
        const alreadyTargeted = state.dogs.some((other, oIdx) => oIdx !== idx && other.targetRef === e);
        const score = dDog + (alreadyTargeted ? 220 : 0);
        if (score < bestScore) {
          bestScore = score;
          assignedTarget = e;
        }
      }
      dog.targetRef = assignedTarget;

      let destX, destY;
      if (assignedTarget) {
        destX = assignedTarget.x;
        destY = assignedTarget.y;
      } else {
        dog.orbitAngle += dt * 2.2;
        const slotAng = dog.orbitAngle + (Math.PI * 2 / Math.max(1, desiredCount)) * idx;
        destX = p.x + Math.cos(slotAng) * 54;
        destY = p.y + Math.sin(slotAng) * 54;
      }

      const dx = destX - dog.x;
      const dy = destY - dog.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 4) {
        const step = Math.min(dist, moveSpd * dt);
        dog.x += (dx / dist) * step;
        dog.y += (dy / dist) * step;
        if (Math.abs(dx) > 2) dog.facingLeft = dx < 0;
      }

      if (dog.biteCd <= 0) {
        for (let i = state.enemies.length - 1; i >= 0; i--) {
          const e = state.enemies[i];
          if (Math.hypot(e.x - dog.x, e.y - dog.y) < e.r + 24) {
            const kbAng = Math.atan2(e.y - dog.y, e.x - dog.x);
            damageEnemy(state, e, biteDmg, isEvo, Math.cos(kbAng) * 210, Math.sin(kbAng) * 210);
            state.effects.push({
              type: 'spark', x: e.x, y: e.y,
              vx: Math.cos(kbAng) * 80, vy: Math.sin(kbAng) * 80,
              color: isEvo ? '#7dd3fc' : '#fde047', size: 4, life: 0.2, maxLife: 0.2
            });
            dog.biteCd = biteInterval;
            break;
          }
        }
      }
    });
  }

  function updateEquippedDogu(state, dt) {
    const p = state.player;
    if (!p.dogu) return;
    p.dogu.timer -= dt;
    if (p.dogu.timer > 0) return;

    const d = p.dogu;
    const lvMult = 1 + (d.lv - 1) * 0.25;
    d.timer = Math.max(2.6, d.cd - (d.lv - 1) * 0.35);
    Audio.seDoguMagic(d.id);

    const castThemeMap = {
      boar: { color: '#fb923c', theme: 'boar' },
      heart: { color: '#4ade80', theme: 'heart' },
      shell: { color: '#38bdf8', theme: 'shell' },
      flame: { color: '#f97316', theme: 'flame' },
      shakoki: { color: '#e879f9', theme: 'shakoki' }
    };
    const ct = castThemeMap[d.id] || { color: '#fbbf24', theme: 'boar' };
    state.effects.push({
      type: 'dogu_cast', sprite: d.sprite, name: `${d.name} Lv.${d.lv}`,
      color: ct.color, x: p.x, y: p.y - 46, life: 0.85, maxLife: 0.85
    });
    state.effects.push({
      type: 'jomon_sigil', x: p.x, y: p.y, r: 120,
      theme: ct.theme, color: ct.color, rot: 0, rotSpd: 2.2,
      life: 0.65, maxLife: 0.65, followPlayer: true
    });

    if (d.id === 'boar') {
      const target = getNearestEnemy(state);
      const ang = target ? Math.atan2(target.y - p.y, target.x - p.x) : p.lastMoveAng;
      state.shake = Math.max(state.shake, 7);
      state.projectiles.push({
        kind: 'spirit_boar', x: p.x, y: p.y,
        vx: Math.cos(ang) * 440, vy: Math.sin(ang) * 440,
        r: 42, dmg: Math.round(95 * lvMult), pierce: 999, isSpiritMagic: true, knockback: 380, life: 1.6
      });
    } else if (d.id === 'heart') {
      const heal = Math.round(14 * lvMult);
      p.hp = Math.min(p.maxHp, p.hp + heal);
      p.poisonTimer = 0; p.poisonDps = 0;
      state.effects.push({
        type: 'jomon_sigil', x: p.x, y: p.y, r: 220,
        theme: 'heart', color: '#4ade80', rot: 0, rotSpd: 1.6, life: 0.85, maxLife: 0.85
      });
      state.effects.push({ type: 'dmg', x: p.x, y: p.y - 28, text: `土偶の祈り！HP+${heal}`, color: '#4ade80', life: 1.3 });
    } else if (d.id === 'shell') {
      state.shake = Math.max(state.shake, 6);
      state.pickups.forEach(pk => { pk.forced = true; pk.popTimer = 0; });
      state.effects.push({
        type: 'jomon_sigil', x: p.x, y: p.y, r: 240,
        theme: 'shell', color: '#38bdf8', rot: 0, rotSpd: 2.0, life: 0.75, maxLife: 0.75
      });
      state.effects.push({ type: 'dmg', x: p.x, y: p.y - 28, text: '潮騒の加護！全吸引', color: '#7dd3fc', life: 1.1 });
      for (let i = state.enemies.length - 1; i >= 0; i--) {
        const e = state.enemies[i];
        const dx = e.x - p.x, dy = e.y - p.y;
        if (Math.hypot(dx, dy) < 240 + e.r) {
          const ka = Math.atan2(dy, dx);
          damageEnemy(state, e, Math.round(68 * lvMult), true, Math.cos(ka) * 420, Math.sin(ka) * 420);
        }
      }
    } else if (d.id === 'flame') {
      state.shake = Math.max(state.shake, 7);
      state.effects.push({
        type: 'jomon_sigil', x: p.x, y: p.y, r: 215,
        theme: 'flame', color: '#f97316', rot: 0, rotSpd: 2.8, life: 0.8, maxLife: 0.8
      });
      for (let i = state.enemies.length - 1; i >= 0; i--) {
        const e = state.enemies[i];
        const dx = e.x - p.x, dy = e.y - p.y;
        if (Math.hypot(dx, dy) < 215 + e.r) {
          const ka = Math.atan2(dy, dx);
          damageEnemy(state, e, Math.round(78 * lvMult), true, Math.cos(ka) * 260, Math.sin(ka) * 260);
        }
      }
    } else if (d.id === 'shakoki') {
      state.shake = Math.max(state.shake, 6);
      state.effects.push({
        type: 'jomon_sigil', x: p.x, y: p.y, r: 160,
        theme: 'shakoki', color: '#e879f9', rot: 0, rotSpd: 3.2, life: 0.7, maxLife: 0.7
      });
      const near = state.enemies
        .map(e => ({ e, d: Math.hypot(e.x - p.x, e.y - p.y) }))
        .filter(item => item.d < 420)
        .sort((a, b) => a.d - b.d)
        .slice(0, 3 + Math.floor(d.lv / 2));
      near.forEach(item => {
        state.effects.push({ type: 'laser', x1: p.x, y1: p.y - 10, x2: item.e.x, y2: item.e.y, life: 0.35 });
        damageEnemy(state, item.e, Math.round(74 * lvMult), true, 0, 0);
      });
    }
  }

  function spawnOnogoroBoss(state) {
    const arena = state.onogoroArena || {
      x: (ONOGORO_DEF ? ONOGORO_DEF.nx : 0.459) * WORLD_SIZE,
      y: (ONOGORO_DEF ? ONOGORO_DEF.ny : 0.5768) * WORLD_SIZE,
      r: (ONOGORO_DEF ? ONOGORO_DEF.arenaRadius : 680)
    };
    const hpMult = (state.diffConfig && state.diffConfig.enemyHpMult) || 1.0;
    const bossHp = Math.round(38000 * hpMult);
    const boss = {
      x: arena.x,
      y: arena.y - 220,
      hp: bossHp,
      maxHp: bossHp,
      spd: 88,
      r: 58,
      size: 196,
      sprite: 'boss_onogoro',
      name: (ONOGORO_DEF && ONOGORO_DEF.name) || 'オノゴロの巨人',
      doguId: 'boss_onogoro',
      xpVal: 0,
      shellChance: 0,
      kbResist: 0.03,
      kbX: 0,
      kbY: 0,
      hitStun: 0,
      aiSeed: 0,
      isBoss: true,
      isOnogoroBoss: true,
      isElite: false,
      facingLeft: false,
      flashTimer: 0,
      bossTimer: 1.8,
      bossFirstAction: true,
      orbitDir: 1,
      onogoroPhase: 0,
      summonCooldown: 5.5,
      trainCooldown: 6.2,
      pendingAoes: []
    };
    state.enemies.push(boss);
    state.activeBoss = boss;
    return boss;
  }

  function updateFutureEntities(state, dt, damagePlayer) {
    const p = state.player;
    // 未来召喚の個別行動（平安美人の霊弾・鎧武者の騎馬突撃・新選組の踏み込み）
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (!e.isFutureSummon) continue;
      const dx = p.x - e.x, dy = p.y - e.y;
      const ang = Math.atan2(dy, dx);
      if (e.futureKind === 'heian') {
        e.shootTimer = (e.shootTimer ?? 1.8) - dt;
        if (e.shootTimer <= 0) {
          for (let k = -1; k <= 1; k++) {
            const a = ang + k * 0.25;
            state.enemyProjectiles.push({
              x: e.x, y: e.y, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210,
              angle: a, r: 7, dmg: 14, color: '#e879f9', life: 2.8
            });
          }
          e.shootTimer = 2.6;
        }
      } else if (e.futureKind === 'samurai') {
        if (e.chargeDur > 0) {
          e.chargeDur -= dt;
          e.x += e.chargeVx * dt;
          e.y += e.chargeVy * dt;
        } else {
          e.chargeTimer = (e.chargeTimer ?? 2.2) - dt;
          if (e.chargeTimer <= 0) {
            e.chargeVx = Math.cos(ang) * 320;
            e.chargeVy = Math.sin(ang) * 320;
            e.chargeDur = 0.7;
            e.chargeTimer = 2.8;
            e.facingLeft = e.chargeVx < 0;
            state.effects.push({ type: 'ring', x: e.x, y: e.y, r: 44, color: '#f59e0b', life: 0.35, maxLife: 0.35 });
          }
        }
      } else if (e.futureKind === 'shinsengumi') {
        e.dashTimer = (e.dashTimer ?? 1.6) - dt;
        if (e.dashTimer <= 0) {
          e.kbX += Math.cos(ang) * 360;
          e.kbY += Math.sin(ang) * 360;
          e.dashTimer = 2.1;
          state.effects.push({ type: 'slash', x: e.x + Math.cos(ang) * 22, y: e.y + Math.sin(ang) * 22, ang, life: 0.22, maxLife: 0.22, color: '#38bdf8' });
        }
      }
    }

    // 新幹線（予兆完了後に破壊可能な実体エネミーとして発車！）
    const arena = state.onogoroArena || { x: p.x, y: p.y, r: 680 };
    if (state.shinkansenRuns && state.shinkansenRuns.length > 0) {
      const hpMult = (state.diffConfig && state.diffConfig.enemyHpMult) || 1.0;
      for (let i = state.shinkansenRuns.length - 1; i >= 0; i--) {
        const tr = state.shinkansenRuns[i];
        tr.warnTimer -= dt;
        if (tr.warnTimer <= 0) {
          state.shake = Math.max(state.shake, 7);
          const trainHp = Math.round(920 * hpMult);
          state.enemies.push({
            x: tr.dir > 0 ? arena.x - arena.r - 180 : arena.x + arena.r + 180,
            y: tr.y,
            hp: trainHp,
            maxHp: trainHp,
            spd: 740,
            r: 44,
            size: 220,
            sprite: 'future_shinkansen',
            xpVal: 0,
            shellChance: 0,
            kbResist: 0,
            kbX: 0,
            kbY: 0,
            hitStun: 0,
            aiSeed: 0,
            isBoss: false,
            isElite: true,
            isFutureSummon: true,
            futureKind: 'shinkansen',
            dir: tr.dir,
            facingLeft: tr.dir < 0,
            flashTimer: 0
          });
          state.shinkansenRuns.splice(i, 1);
        }
      }
    }
    // 画面外へ抜け切った新幹線を整理
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (e.futureKind === 'shinkansen' && Math.abs(e.x - arena.x) > arena.r + 360) {
        state.enemies.splice(i, 1);
      }
    }
  }

  function updatePartnerHero(state, dt) {
    const ph = state.partnerHero;
    if (!ph) return;
    const p = state.player;
    const pivot = state.onogoroArena || { x: p.x, y: p.y, r: 680 };
    let dx = p.x - pivot.x;
    let dy = p.y - pivot.y;
    const distFromPivot = Math.hypot(dx, dy);
    let targetX = pivot.x - dx;
    let targetY = pivot.y - dy;
    // 主人公が中央付近にいる時も重ならないよう対面へ120px離す
    if (distFromPivot < 95) {
      const fallbackAng = Math.atan2(ph.y - pivot.y, ph.x - pivot.x) || -Math.PI * 0.5;
      targetX = pivot.x + Math.cos(fallbackAng) * 120;
      targetY = pivot.y + Math.sin(fallbackAng) * 120;
    }
    const mdx = targetX - pivot.x, mdy = targetY - pivot.y;
    const md = Math.hypot(mdx, mdy);
    if (md > pivot.r - 36) {
      targetX = pivot.x + (mdx / md) * (pivot.r - 36);
      targetY = pivot.y + (mdy / md) * (pivot.r - 36);
    }
    const stepX = targetX - ph.x, stepY = targetY - ph.y;
    ph.x += stepX * Math.min(1, dt * 8.5);
    ph.y += stepY * Math.min(1, dt * 8.5);
    ph.facingLeft = !p.facingLeft;
    ph.walkPhase = (ph.walkPhase || 0) + (Math.hypot(stepX, stepY) > 3 ? dt * 10 : dt * 3);

    const target = getNearestEnemy(state);
    const dmgScale = p.atkMult || 1.0;

    if (ph.isBoy) {
      // 相棒ナギ：初期装備（石槍 Lv.MAX ＋ 丸木弓 Lv.MAX）で自動援護！
      ph.spearCd -= dt;
      if (ph.spearCd <= 0 && target) {
        const baseAng = Math.atan2(target.y - ph.y, target.x - ph.x);
        for (let k = -1; k <= 1; k++) {
          const a = baseAng + k * 0.16;
          state.projectiles.push({
            kind: 'spear', x: ph.x, y: ph.y,
            vx: Math.cos(a) * 540, vy: Math.sin(a) * 540,
            r: 14, dmg: Math.round(54 * dmgScale), pierce: 4, knockback: 130, life: 1.35
          });
        }
        ph.spearCd = 0.85;
      }
      ph.bowCd -= dt;
      if (ph.bowCd <= 0 && target) {
        const baseAng = Math.atan2(target.y - ph.y, target.x - ph.x);
        for (let k = -1; k <= 1; k++) {
          const a = baseAng + k * 0.22;
          state.projectiles.push({
            kind: 'arrow', x: ph.x, y: ph.y,
            vx: Math.cos(a) * 620, vy: Math.sin(a) * 620,
            r: 11, dmg: Math.round(46 * dmgScale), pierce: 2, knockback: 90, life: 1.25
          });
        }
        ph.bowCd = 1.05;
      }
    } else {
      // 相棒ナミ：初期装備（石礫 Lv.MAX ＋ 縄文土器 Lv.MAX）で自動援護！
      ph.slingCd -= dt;
      if (ph.slingCd <= 0 && target) {
        const baseAng = Math.atan2(target.y - ph.y, target.x - ph.x);
        for (let k = 0; k < 4; k++) {
          const a = baseAng + (k - 1.5) * 0.14;
          state.projectiles.push({
            kind: 'stone', x: ph.x, y: ph.y,
            vx: Math.cos(a) * 490, vy: Math.sin(a) * 490,
            r: 12, dmg: Math.round(42 * dmgScale), pierce: 3, knockback: 110, life: 1.3
          });
        }
        ph.slingCd = 0.8;
      }
      // 縄文土器 Lv.MAX（周囲に3個の回転土器オーブ）
      ph.dokiAngle = (ph.dokiAngle || 0) + dt * 3.8;
      ph.dokiHitCd = Math.max(0, (ph.dokiHitCd || 0) - dt);
      if (ph.dokiHitCd <= 0) {
        const orbR = 76;
        for (let o = 0; o < 3; o++) {
          const oa = ph.dokiAngle + (Math.PI * 2 / 3) * o;
          const ox = ph.x + Math.cos(oa) * orbR;
          const oy = ph.y + Math.sin(oa) * orbR;
          for (let i = state.enemies.length - 1; i >= 0; i--) {
            const e = state.enemies[i];
            if (Math.hypot(e.x - ox, e.y - oy) < 26 + e.r) {
              damageEnemy(state, e, Math.round(38 * dmgScale), false, Math.cos(oa) * 90, Math.sin(oa) * 90);
            }
          }
        }
        ph.dokiHitCd = 0.28;
      }
    }
  }

  return {
    getNearestEnemy, spawnPickup, spawnEnemy, spawnSpiritBoss, spawnRegionBoss, spawnOnogoroBoss, damageEnemy,
    updateBossBehavior, updateFutureEntities, updatePartnerHero, updateWeapons, updateJomonDogs, updateEquippedDogu
  };
})();
