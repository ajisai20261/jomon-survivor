// =========================================================================
// entities.js : エネミー出現・地域別生態系・海獣・ボスAI・武器・縄文犬
// =========================================================================
window.JomonEntities = (() => {
  const {
    WORLD_SIZE, saveData, save, getElevation, getSeaLevel
  } = window.JomonData;
  const Audio = window.JomonAudio;
  const { showBanner, showMajorCutin } = window.JomonUI;

  function getNearestEnemy(state) {
    const p = state.player;
    let best = null, bestD = Infinity;
    for (const e of state.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  function spawnPickup(state, type, x, y, val) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 70 + Math.random() * 110;
    state.pickups.push({
      type, x, y, val,
      vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      popTimer: 0.25, forced: false
    });
  }

  function spawnEnemy(state, viewW, viewH, diff, isLate, forcedAng = null, forcedType = null) {
    const p = state.player;
    const ang = forcedAng !== null ? forcedAng : Math.random() * Math.PI * 2;
    const dist = Math.max(viewW, viewH) * 0.62;
    const ex = Math.max(400, Math.min(WORLD_SIZE - 400, p.x + Math.cos(ang) * dist));
    const ey = Math.max(400, Math.min(WORLD_SIZE - 400, p.y + Math.sin(ang) * dist));
    const nx = ex / WORLD_SIZE;
    const ny = ey / WORLD_SIZE;
    const elevAtSpawn = getElevation(nx, ny);
    const sea = getSeaLevel(state.elapsed);

    const isHokkaido = ny < 0.24;
    const isOkinawa = ny > 0.80;
    const isNorthernSea = ny < 0.48 && nx >= 0.52;

    const isBiwaLake = nx > 0.455 && nx < 0.490 && ny > 0.525 && ny < 0.562;
    const isSetoInland = nx > 0.310 && nx < 0.450 && ny > 0.550 && ny < 0.602;
    const isInnerTokyoBay = nx > 0.640 && nx < 0.695 && ny > 0.480 && ny < 0.516;
    const isInnerAriake = nx > 0.195 && nx < 0.232 && ny > 0.622 && ny < 0.668;
    const isOpenOceanCoast = !isBiwaLake && !isSetoInland && !isInnerTokyoBay && !isInnerAriake;

    const isInWater = elevAtSpawn < sea - 0.004;
    const isShoreline = elevAtSpawn >= sea - 0.015 && elevAtSpawn < sea + 0.018;
    const isCoast = elevAtSpawn >= sea && elevAtSpawn < sea + 0.035;

    // 1. 海域（elevAtSpawn < sea）からは海獣・海洋生物のみ出現
    if (elevAtSpawn < sea) {
      if (forcedType) return;
      const seaRoll = Math.random();

      if (isInWater && isOpenOceanCoast && seaRoll < 0.06 && !state.enemies.some(e => e.isWhale)) {
        const outAng = Math.atan2(ey - p.y, ex - p.x) + (Math.random() - 0.5) * 0.8;
        state.enemies.push({
          x: ex, y: ey,
          hp: 390 * diff, maxHp: 390 * diff,
          spd: 56, r: 74, sprite: 'whale', size: 220,
          kbResist: 0.04, kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 10,
          swimAng: outAng, escapeTimer: 18.0,
          shellChance: 1.0, isBoss: false, isWhale: true, isMarine: true, isElite: true, facingLeft: Math.cos(outAng) < 0, flashTimer: 0
        });
        return;
      }

      if (seaRoll < 0.28) {
        const isEliteJelly = Math.random() < 0.10;
        state.enemies.push({
          x: ex, y: ey,
          hp: (isEliteJelly ? 42 : 15) * diff,
          maxHp: (isEliteJelly ? 42 : 15) * diff,
          spd: isEliteJelly ? 96 : 82,
          r: isEliteJelly ? 18 : 13,
          sprite: 'jellyfish',
          size: isEliteJelly ? 64 : 48,
          kbResist: isEliteJelly ? 0.5 : 0.85,
          kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 10,
          shellChance: isEliteJelly ? 1.0 : 0.45,
          isBoss: false, isMarine: true, isJellyfish: true, isElite: isEliteJelly, facingLeft: false, flashTimer: 0
        });
        return;
      }

      if (seaRoll < 0.52) {
        const isEliteShark = Math.random() < 0.12;
        state.enemies.push({
          x: ex, y: ey,
          hp: (isEliteShark ? 96 : 30) * diff,
          maxHp: (isEliteShark ? 96 : 30) * diff,
          spd: isEliteShark ? 112 : 94,
          r: isEliteShark ? 25 : 18,
          sprite: 'shark',
          size: isEliteShark ? 84 : 62,
          kbResist: isEliteShark ? 0.35 : 0.7,
          kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 10,
          shellChance: isEliteShark ? 1.0 : 0.55,
          isBoss: false, isMarine: true, isShark: true, isElite: isEliteShark, facingLeft: false, flashTimer: 0
        });
        return;
      }

      if (seaRoll < 0.70) {
        const packCnt = 2 + (Math.random() < 0.35 ? 1 : 0);
        for (let k = 0; k < packCnt; k++) {
          const subAng = ang + (k - (packCnt - 1) / 2) * 0.16;
          const dx = Math.max(400, Math.min(WORLD_SIZE - 400, p.x + Math.cos(subAng) * dist));
          const dy = Math.max(400, Math.min(WORLD_SIZE - 400, p.y + Math.sin(subAng) * dist));
          if (getElevation(dx / WORLD_SIZE, dy / WORLD_SIZE) >= sea) continue;
          state.enemies.push({
            x: dx, y: dy, anchorX: dx, anchorY: dy,
            hp: 38 * diff, maxHp: 38 * diff, spd: 104, r: 19,
            sprite: 'dolphin', size: 62,
            kbResist: 0.45, kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 10 + k,
            wanderTimer: 0, wanderAng: Math.random() * Math.PI * 2,
            shellChance: 0.55, isBoss: false, isMarine: true, isDolphin: true, isDeer: true, isElite: false, facingLeft: false, flashTimer: 0
          });
        }
        return;
      }

      if (isNorthernSea && isOpenOceanCoast && seaRoll < 0.84) {
        const isGoldenSeaLion = Math.random() < 0.12;
        state.enemies.push({
          x: ex, y: ey,
          hp: (isGoldenSeaLion ? 105 : 44) * diff,
          maxHp: (isGoldenSeaLion ? 105 : 44) * diff,
          spd: isGoldenSeaLion ? 96 : 84,
          r: isGoldenSeaLion ? 26 : 20,
          sprite: 'sea_lion',
          size: isGoldenSeaLion ? 82 : 66,
          kbResist: isGoldenSeaLion ? 0.2 : 0.45,
          kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 10,
          shellChance: 1.0, isBoss: false, isMarine: true, isElite: isGoldenSeaLion, isGoldenSeaLion, facingLeft: false, flashTimer: 0
        });
        return;
      }

      if (isInWater && isOpenOceanCoast && seaRoll < 0.98) {
        const isWhiteOrca = Math.random() < 0.14;
        state.enemies.push({
          x: ex, y: ey,
          hp: (isWhiteOrca ? 95 : 34) * diff,
          maxHp: (isWhiteOrca ? 95 : 34) * diff,
          spd: isWhiteOrca ? 128 : 114,
          r: isWhiteOrca ? 24 : 18,
          sprite: 'orca',
          size: isWhiteOrca ? 78 : 62,
          kbResist: isWhiteOrca ? 0.25 : 0.6,
          kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 10,
          shellChance: 1.0, isBoss: false, isMarine: true, isElite: isWhiteOrca, isWhiteOrca, facingLeft: false, flashTimer: 0
        });
        return;
      }
      return;
    }

    if (isShoreline && !forcedType && Math.random() < 0.24) {
      const shoreRoll = Math.random();
      if (shoreRoll < 0.36) {
        state.enemies.push({
          x: ex, y: ey,
          hp: 15 * diff, maxHp: 15 * diff, spd: 80, r: 13,
          sprite: 'jellyfish', size: 48,
          kbResist: 0.85, kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 10,
          shellChance: 0.45, isBoss: false, isMarine: false, isJellyfish: true, isElite: false, facingLeft: false, flashTimer: 0
        });
        return;
      }
      if (shoreRoll < 0.68) {
        state.enemies.push({
          x: ex, y: ey, anchorX: ex, anchorY: ey,
          hp: 38 * diff, maxHp: 38 * diff, spd: 98, r: 19,
          sprite: 'dolphin', size: 62,
          kbResist: 0.45, kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 10,
          wanderTimer: 0, wanderAng: Math.random() * Math.PI * 2,
          shellChance: 0.55, isBoss: false, isMarine: false, isDolphin: true, isDeer: true, isElite: false, facingLeft: false, flashTimer: 0
        });
        return;
      }
      if (isNorthernSea && isOpenOceanCoast) {
        const isGoldenSeaLion = Math.random() < 0.12;
        state.enemies.push({
          x: ex, y: ey,
          hp: (isGoldenSeaLion ? 105 : 44) * diff,
          maxHp: (isGoldenSeaLion ? 105 : 44) * diff,
          spd: isGoldenSeaLion ? 96 : 84,
          r: isGoldenSeaLion ? 26 : 20,
          sprite: 'sea_lion',
          size: isGoldenSeaLion ? 82 : 66,
          kbResist: isGoldenSeaLion ? 0.2 : 0.45,
          kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 10,
          shellChance: 1.0, isBoss: false, isMarine: false, isElite: isGoldenSeaLion, isGoldenSeaLion, facingLeft: false, flashTimer: 0
        });
        return;
      }
    }

    if (isLate && !forcedType && Math.random() < 0.45) {
      const isElite = Math.random() < 0.10;
      state.enemies.push({
        x: ex, y: ey, hp: 32 * diff * (isElite ? 3 : 1), maxHp: 32 * diff * (isElite ? 3 : 1),
        spd: 92, r: isElite ? 24 : 16, sprite: 'byorei', size: isElite ? 76 : 54,
        kbResist: isElite ? 0.3 : 0.85, kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 10,
        shellChance: isElite ? 1.0 : 0.4, isBoss: false, isByorei: true, isElite, facingLeft: false, flashTimer: 0
      });
      return;
    }

    const isElite = !forcedType && Math.random() < 0.09;
    const hpMult = isElite ? 3.2 : 1.0;
    const sizeMult = isElite ? 1.38 : 1.0;

    let pool = [];
    if (isHokkaido) {
      pool = [
        { sprite: 'brown_bear', size: 78 * sizeMult, hp: 72 * diff * hpMult, spd: 74, r: 26 * sizeMult, kbResist: 0.22, shellChance: 0.80 },
        { sprite: 'wolf', size: 52, hp: 14 * diff, spd: 115, r: 13, kbResist: 1.0, shellChance: 0.35, isPackWolf: true },
        { sprite: 'deer', size: 56, hp: 38 * diff, spd: 86, r: 18, kbResist: 0.45, shellChance: 0.45, isDeer: true }
      ];
    } else if (isOkinawa) {
      pool = [
        { sprite: 'habu', size: 46 * sizeMult, hp: 16 * diff * hpMult, spd: 108, r: 13 * sizeMult, kbResist: 0.85, shellChance: 0.55 },
        { sprite: 'boar', size: 50 * sizeMult, hp: 18 * diff * hpMult, spd: 84, r: 15 * sizeMult, kbResist: 0.75, shellChance: 0.75 }
      ];
    } else {
      pool = [
        { sprite: 'boar', size: 52 * sizeMult, hp: 18 * diff * hpMult, spd: 82, r: 15 * sizeMult, kbResist: 0.75, shellChance: isCoast ? 0.85 : 0.35 },
        { sprite: 'wolf', size: 52, hp: 14 * diff, spd: 112, r: 13, kbResist: 1.0, shellChance: isCoast ? 0.80 : 0.30, isPackWolf: true },
        { sprite: 'bear', size: 62 * sizeMult, hp: 46 * diff * hpMult, spd: 66, r: 21 * sizeMult, kbResist: 0.35, shellChance: isCoast ? 0.95 : 0.65 },
        { sprite: 'mamushi', size: 42 * sizeMult, hp: 13 * diff * hpMult, spd: 94, r: 12 * sizeMult, kbResist: 0.90, shellChance: 0.40 },
        { sprite: 'deer', size: 54, hp: 36 * diff, spd: 84, r: 18, kbResist: 0.45, shellChance: 0.45, isDeer: true }
      ];
    }

    const t = forcedType
      ? (pool.find(x => x.sprite === forcedType) || { sprite: forcedType, size: 52, hp: 18 * diff, spd: 82, r: 15, kbResist: 0.45, shellChance: 0.4, isDeer: forcedType === 'deer' })
      : pool[Math.floor(Math.random() * pool.length)];

    if (t.isPackWolf && !forcedType) {
      const packCount = 3 + (Math.random() < 0.4 ? 1 : 0);
      const flankAngles = [-0.75, 0, 0.75, 1.35];
      for (let k = 0; k < packCount; k++) {
        const subAng = ang + (k - (packCount - 1) / 2) * 0.14;
        const wx = Math.max(400, Math.min(WORLD_SIZE - 400, p.x + Math.cos(subAng) * dist));
        const wy = Math.max(400, Math.min(WORLD_SIZE - 400, p.y + Math.sin(subAng) * dist));
        if (getElevation(wx / WORLD_SIZE, wy / WORLD_SIZE) < sea) continue;
        state.enemies.push({
          x: wx, y: wy,
          hp: t.hp, maxHp: t.hp, spd: t.spd, r: t.r,
          sprite: 'wolf', size: t.size,
          kbResist: t.kbResist, kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 10,
          packFlank: flankAngles[k % flankAngles.length],
          shellChance: t.shellChance,
          isBoss: false, isByorei: false, isDeer: false, isElite: false, facingLeft: false, flashTimer: 0
        });
      }
      return;
    }

    const isSuperRedBear = isElite && (t.sprite === 'bear' || t.sprite === 'brown_bear') && Math.random() < 0.35;

    state.enemies.push({
      x: ex, y: ey, anchorX: ex, anchorY: ey,
      hp: isSuperRedBear ? t.hp * 2.2 : t.hp,
      maxHp: isSuperRedBear ? t.hp * 2.2 : t.hp,
      spd: isSuperRedBear ? t.spd * 1.15 : t.spd,
      r: isSuperRedBear ? t.r * 1.35 : t.r,
      sprite: t.sprite,
      size: isSuperRedBear ? Math.round(t.size * 1.35) : t.size,
      kbResist: isSuperRedBear ? 0.15 : (isElite && !t.isDeer ? t.kbResist * 0.4 : t.kbResist),
      kbX: 0, kbY: 0, hitStun: 0, aiSeed: Math.random() * 10,
      wanderTimer: 0, wanderAng: Math.random() * Math.PI * 2,
      shellChance: isElite ? 1.0 : t.shellChance,
      isBoss: false, isByorei: false, isDeer: !!t.isDeer,
      isElite: !t.isDeer && isElite, isSuperRedBear, facingLeft: false, flashTimer: 0
    });
  }

  function spawnSpiritBoss(state, def) {
    const p = state.player;
    const ang = Math.random() * Math.PI * 2;
    const bx = p.x + Math.cos(ang) * 380;
    const by = p.y + Math.sin(ang) * 380;
    const hp = 680 + state.bossIndex * 780;
    const boss = {
      x: bx, y: by,
      hp, maxHp: hp, spd: 95, r: 64, sprite: def.bossSprite, size: 176,
      kbResist: 0.08, kbX: 0, kbY: 0, hitStun: 0, aiSeed: 0,
      bossPhase: 'move', phaseTimer: 0, shootTimer: 1.5,
      name: def.bossName, isBoss: true, doguDef: def, facingLeft: false, flashTimer: 0
    };
    state.enemies.push(boss); state.activeBoss = boss; state.bossIndex++;
    state.shake = 16; Audio.seBossSpawn();

    // ボス降臨時の縄文祭祀陣＋シルエット拡大フラッシュ
    state.effects.push({
      type: 'jomon_sigil', x: bx, y: by,
      r: 220, theme: def.id, color: '#f87171',
      rot: 0, rotSpd: 1.5, life: 1.1, maxLife: 1.1
    });
    state.effects.push({
      type: 'boss_aura', x: bx, y: by,
      sprite: def.bossSprite, size: 176, color: '#fde047',
      life: 0.85, maxLife: 0.85
    });

    showMajorCutin('SPIRIT BOSS', `【${def.bossName}】降臨！`, `「${def.name}」の力を掴み取れ！`, true, 4000);
    showBanner(`巨大精霊【${def.bossName}】降臨！弾幕を避けて「${def.name}」の力を得よ！`, 4800);
  }

  function damageEnemy(state, e, dmg, isSpiritMagic = false, kbVx = 0, kbVy = 0) {
    const p = state.player;
    const isCrit = Math.random() < (p.crit + (p.obsidianBuff > 0 ? 0.25 : 0));
    const byoreiMult = e.isByorei ? (isSpiritMagic ? 2.0 : 0.5) : 1.0;
    const finalDmg = dmg * p.atkMult * (p.obsidianBuff > 0 ? 1.5 : 1.0) * (isCrit ? 1.8 : 1) * byoreiMult;
    e.hp -= finalDmg;
    e.flashTimer = 0.08;

    const resist = e.kbResist !== undefined ? e.kbResist : 0.8;
    e.kbX = (e.kbX || 0) + kbVx * resist;
    e.kbY = (e.kbY || 0) + kbVy * resist;
    if (!e.isBoss && resist > 0.3) e.hitStun = 0.06;

    if (isCrit || isSpiritMagic) state.shake = Math.max(state.shake, 4);

    Audio.seHit(isCrit, isSpiritMagic);
    state.effects.push({
      type: 'dmg', x: e.x, y: e.y - e.r,
      text: Math.round(finalDmg) + (isSpiritMagic && e.isByorei ? '!' : ''),
      color: isSpiritMagic ? '#38bdf8' : (isCrit ? '#fde047' : '#ffffff'), life: 0.42
    });

    if (e.hp <= 0) {
      const idx = state.enemies.indexOf(e);
      if (idx !== -1) state.enemies.splice(idx, 1);

      const isBigTarget = e.isBoss || e.isWhale || e.isElite;
      Audio.seKill(isBigTarget);

      state.dyingEnemies.push({
        x: e.x, y: e.y, vx: kbVx * 1.4, vy: kbVy * 1.4 - 40,
        rot: 0, rotSpd: (kbVx >= 0 ? 1 : -1) * 9,
        sprite: e.sprite, size: e.size, isElite: e.isElite, life: 0.26
      });

      const eraTier = Math.floor(state.elapsed / 250);
      const baseNormalXp = 2 + eraTier;
      const xpVal = e.isBoss ? (32 + eraTier * 8)
        : (e.isWhale ? (32 + eraTier * 8)
        : (e.sprite === 'brown_bear' ? (14 + eraTier * 3)
        : (e.isSuperRedBear ? (18 + eraTier * 4)
        : (e.isWhiteOrca || e.isGoldenSeaLion ? (16 + eraTier * 3)
        : (e.isElite ? (9 + eraTier * 3) : baseNormalXp)))));
      spawnPickup(state, 'xp', e.x, e.y, xpVal);

      if (e.isBoss || e.isWhale || e.isWhiteOrca || e.isGoldenSeaLion || e.isElite || e.isRaider || Math.random() < e.shellChance) {
        const cnt = e.isBoss ? 18
          : (e.isWhale ? 36
          : (e.isSuperRedBear ? 10
          : (e.isWhiteOrca || e.isGoldenSeaLion ? 9
          : (e.sprite === 'brown_bear' ? 4
          : (e.isElite ? 5 : (e.isRaider ? 3 : 1))))));
        for (let k = 0; k < cnt; k++) spawnPickup(state, 'shell', e.x, e.y, 1);
      }
      if (e.isBoss && e.doguDef) {
        state.activeBoss = null; state.shake = 18; state.hitstop = 0.08;

        // ボス撃破の縄文祭祀陣＋光の粒子バースト
        state.effects.push({
          type: 'jomon_sigil', x: e.x, y: e.y,
          r: 260, theme: e.doguDef.id, color: '#fde047',
          rot: 0, rotSpd: 2.8, life: 1.0, maxLife: 1.0
        });
        for (let k = 0; k < 34; k++) {
          const sa = (Math.PI * 2 / 34) * k + Math.random() * 0.2;
          const sp = 140 + Math.random() * 260;
          state.effects.push({
            type: 'spark', x: e.x, y: e.y,
            vx: Math.cos(sa) * sp, vy: Math.sin(sa) * sp,
            size: 4.5 + Math.random() * 4.5,
            color: k % 3 === 0 ? '#ffffff' : (k % 2 === 0 ? '#fde047' : '#38bdf8'),
            life: 0.78, maxLife: 0.78
          });
        }

        const id = e.doguDef.id;
        saveData.doguLevels[id] = (saveData.doguLevels[id] || 0) + 1;
        if (!p.dogu) {
          saveData.equippedDogu = id;
          p.dogu = { ...e.doguDef, lv: saveData.doguLevels[id], timer: 1.5 };
        } else if (p.dogu.id === id) {
          p.dogu.lv = saveData.doguLevels[id];
        }
        save();
        Audio.seMuraFound();
        showBanner(`【${e.doguDef.name} Lv.${saveData.doguLevels[id]}】を獲得！`, 4500);
      }
    }
  }

  function pushBossBullet(state, x, y, vx, vy, r, dmg, color, life, kind) {
    state.enemyProjectiles.push({
      x, y, vx, vy, r, dmg, color, life, maxLife: life,
      kind, angle: Math.atan2(vy, vx), trail: []
    });
  }

  function updateBossBehavior(state, e, dt) {
    const p = state.player;
    const id = e.doguDef.id;
    e.aiTimer = (e.aiTimer || 0) + dt;
    e.shootTimer = (e.shootTimer || 1.5) - dt;

    if (id === 'boar') {
      if (e.bossPhase === 'charge') {
        e.x += Math.cos(e.chargeAng) * 430 * dt;
        e.y += Math.sin(e.chargeAng) * 430 * dt;
        e.phaseTimer -= dt;
        if (e.phaseTimer <= 0) {
          e.bossPhase = 'rest';
          e.phaseTimer = 1.4;
          for (let k = -2; k <= 2; k++) {
            const a = e.chargeAng + k * 0.24;
            pushBossBullet(state, e.x, e.y, Math.cos(a) * 245, Math.sin(a) * 245, 9, 16, '#fb923c', 2.6, 'boar_fang');
          }
        }
      } else if (e.bossPhase === 'windup') {
        e.phaseTimer -= dt;
        if (e.phaseTimer <= 0) {
          e.bossPhase = 'charge';
          e.phaseTimer = 0.85;
        }
      } else {
        const ang = Math.atan2(p.y - e.y, p.x - e.x);
        e.x += Math.cos(ang) * 75 * dt;
        e.y += Math.sin(ang) * 75 * dt;
        e.facingLeft = Math.cos(ang) < 0;
        if (e.shootTimer <= 0) {
          e.shootTimer = 3.6;
          e.bossPhase = 'windup';
          e.phaseTimer = 0.65;
          e.chargeAng = ang;
        }
      }
    } else if (id === 'heart') {
      const angToP = Math.atan2(p.y - e.y, p.x - e.x);
      const dist = Math.hypot(p.x - e.x, p.y - e.y);
      const moveAng = dist > 260 ? angToP : angToP + Math.PI * 0.45;
      e.x += Math.cos(moveAng) * 85 * dt;
      e.y += Math.sin(moveAng) * 85 * dt;
      e.facingLeft = Math.cos(angToP) < 0;

      if (e.shootTimer <= 0) {
        e.shootTimer = 0.28;
        e.spiralAng = (e.spiralAng || 0) + 0.45;
        for (let arm = 0; arm < 2; arm++) {
          const a = e.spiralAng + arm * Math.PI;
          pushBossBullet(state, e.x, e.y, Math.cos(a) * 195, Math.sin(a) * 195, 8, 15, '#4ade80', 3.4, 'heart_spore');
        }
      }
    } else if (id === 'shell') {
      const angToP = Math.atan2(p.y - e.y, p.x - e.x);
      const waveAng = angToP + Math.sin(e.aiTimer * 3.5) * 0.75;
      e.x += Math.cos(waveAng) * 125 * dt;
      e.y += Math.sin(waveAng) * 125 * dt;
      e.facingLeft = Math.cos(waveAng) < 0;

      if (e.shootTimer <= 0) {
        e.shootTimer = 2.4;
        const count = 14;
        for (let k = 0; k < count; k++) {
          const a = (Math.PI * 2 / count) * k + e.aiTimer;
          pushBossBullet(state, e.x, e.y, Math.cos(a) * 215, Math.sin(a) * 215, 8, 17, '#38bdf8', 3.2, 'shell_bubble');
        }
      }
    } else if (id === 'flame') {
      const angToP = Math.atan2(p.y - e.y, p.x - e.x);
      e.x += Math.cos(angToP) * 95 * dt;
      e.y += Math.sin(angToP) * 95 * dt;
      e.facingLeft = Math.cos(angToP) < 0;

      if (e.shootTimer <= 0) {
        e.shootTimer = 1.7;
        for (let k = -1; k <= 1; k++) {
          const a = angToP + k * 0.22;
          pushBossBullet(state, e.x, e.y, Math.cos(a) * 285, Math.sin(a) * 285, 9, 19, '#ef4444', 2.8, 'flame_ember');
        }
        for (let c = 0; c < 4; c++) {
          const a = (Math.PI / 2) * c + Math.PI / 4;
          pushBossBullet(state, e.x, e.y, Math.cos(a) * 180, Math.sin(a) * 180, 11, 20, '#facc15', 3.0, 'flame_ember');
        }
      }
    } else if (id === 'shakoki') {
      const angToP = Math.atan2(p.y - e.y, p.x - e.x);
      e.x += Math.cos(angToP) * 70 * dt;
      e.y += Math.sin(angToP) * 70 * dt;

      if (e.shootTimer <= 0) {
        e.shootTimer = 2.8;
        const warpAng = Math.random() * Math.PI * 2;
        e.x = p.x + Math.cos(warpAng) * 310;
        e.y = p.y + Math.sin(warpAng) * 310;
        state.effects.push({
          type: 'jomon_sigil', x: e.x, y: e.y,
          r: 145, theme: 'shakoki', color: '#e879f9',
          rot: 0, rotSpd: 3.2, life: 0.65, maxLife: 0.65
        });

        for (let k = 0; k < 12; k++) {
          const a = (Math.PI * 2 / 12) * k;
          pushBossBullet(state, e.x, e.y, Math.cos(a) * 210, Math.sin(a) * 210, 8, 20, '#e879f9', 3.0, 'star_orb');
        }
        const aim = Math.atan2(p.y - e.y, p.x - e.x);
        pushBossBullet(state, e.x, e.y, Math.cos(aim) * 340, Math.sin(aim) * 340, 10, 24, '#fde047', 2.5, 'star_orb');
      }
    }
  }

  function pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function updateWeapons(state, dt) {
    const p = state.player, w = p.weapons;
    const dirAng = p.lastMoveAng !== undefined ? p.lastMoveAng : (p.facingLeft ? Math.PI : 0);

    // 1. 黒曜石の槍（超進化：神槍・黒曜雷光）
    if (w.spear > 0) {
      p.timers.spear -= dt;
      const isEvo = state.evolutions.has('evo_spear');
      if (p.timers.spear <= 0) {
        p.timers.spear = isEvo ? 0.30 : Math.max(0.38, 0.92 - w.spear * 0.09);
        Audio.seSlash(isEvo, false);

        const reach = isEvo ? 320 : (135 + w.spear * 32);
        const width = isEvo ? 84 : (28 + w.spear * 7.5);
        const dmg = isEvo ? 88 : (32 + w.spear * 13);
        const x1 = p.x + Math.cos(dirAng) * 16;
        const y1 = p.y + Math.sin(dirAng) * 16;
        const x2 = p.x + Math.cos(dirAng) * reach;
        const y2 = p.y + Math.sin(dirAng) * reach;

        state.effects.push({
          type: 'spear_thrust',
          x1, y1, x2, y2,
          angle: dirAng,
          reach,
          width,
          isEvo,
          life: 0.24,
          maxLife: 0.24
        });

        for (let j = state.enemies.length - 1; j >= 0; j--) {
          const e = state.enemies[j];
          if (pointToSegmentDist(e.x, e.y, x1, y1, x2, y2) <= width + e.r) {
            damageEnemy(state, e, dmg, isEvo, Math.cos(dirAng) * (isEvo ? 420 : 270), Math.sin(dirAng) * (isEvo ? 420 : 270));
          }
        }

        if (isEvo) {
          state.projectiles.push({
            x: x2, y: y2,
            vx: Math.cos(dirAng) * 640, vy: Math.sin(dirAng) * 640,
            r: 22, dmg: 56, pierce: 99, knockback: 360, life: 0.90,
            kind: 'evo_spear', angle: dirAng, isSpiritMagic: true
          });
        }
      }
    }

    // 2. 祭祀の石剣（超進化：天叢雲・神楽剣）
    if (w.sword > 0) {
      p.timers.sword = (p.timers.sword || 0) - dt;
      const isEvo = state.evolutions.has('evo_sword');
      if (p.timers.sword <= 0) {
        p.timers.sword = isEvo ? 0.36 : Math.max(0.55, 1.25 - w.sword * 0.11);
        Audio.seSlash(isEvo, true);

        const radius = isEvo ? 235 : (105 + w.sword * 22);
        const halfArc = isEvo ? Math.PI : (((110 + w.sword * 24) * Math.PI) / 360);
        const dmg = isEvo ? 82 : (24 + w.sword * 10);

        state.effects.push({
          type: 'sword_slash',
          x: p.x, y: p.y,
          angle: dirAng,
          radius,
          halfArc,
          isEvo,
          life: 0.26,
          maxLife: 0.26
        });

        if (isEvo) {
          state.effects.push({ type: 'ring', x: p.x, y: p.y, r: radius, color: '#38bdf8', life: 0.28 });
          for (let k = 0; k < 4; k++) {
            const wa = dirAng + (Math.PI / 2) * k;
            state.projectiles.push({
              x: p.x, y: p.y,
              vx: Math.cos(wa) * 560, vy: Math.sin(wa) * 560,
              r: 18, dmg: 48, pierce: 99, knockback: 340, life: 0.65,
              kind: 'evo_spear', angle: wa, isSpiritMagic: true
            });
          }
        }

        for (let j = state.enemies.length - 1; j >= 0; j--) {
          const e = state.enemies[j];
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d <= radius + e.r) {
            const angToE = Math.atan2(e.y - p.y, e.x - p.x);
            let diffAng = angToE - dirAng;
            while (diffAng > Math.PI) diffAng -= Math.PI * 2;
            while (diffAng < -Math.PI) diffAng += Math.PI * 2;
            if (isEvo || Math.abs(diffAng) <= halfArc + 0.18) {
              damageEnemy(state, e, dmg, isEvo, Math.cos(angToE) * (isEvo ? 400 : 320), Math.sin(angToE) * (isEvo ? 400 : 320));
            }
          }
        }
      }
    }

    // 3. 磨製石斧（超進化：轟雷・大石斧嵐）
    if (w.axe > 0) {
      p.timers.axe = (p.timers.axe || 0) - dt;
      const isEvo = state.evolutions.has('evo_axe');
      if (p.timers.axe <= 0) {
        p.timers.axe = isEvo ? 0.52 : Math.max(0.75, 1.55 - w.axe * 0.12);
        Audio.seShoot('axe');

        const cnt = isEvo ? 4 : (w.axe >= 5 ? 3 : (w.axe >= 3 ? 2 : 1));
        const baseSide = Math.cos(dirAng) < -0.1 ? -1 : 1;
        for (let i = 0; i < cnt; i++) {
          const spread = (i - (cnt - 1) / 2) * (isEvo ? 115 : 95);
          const vx = baseSide * ((isEvo ? 175 : 145) + Math.abs(spread) * 0.35) + spread;
          const vy = (isEvo ? -490 : -440) - i * 25;
          state.projectiles.push({
            x: p.x, y: p.y - 12,
            vx, vy,
            gravity: 780,
            r: isEvo ? 24 : 15,
            dmg: isEvo ? 115 : (32 + w.axe * 12),
            pierce: 99,
            knockback: isEvo ? 380 : 260,
            life: 1.55,
            kind: 'stone_axe',
            angle: 0,
            spinSpd: baseSide * (isEvo ? 18 : 13),
            isSpiritMagic: isEvo
          });
        }
      }
    }

    // 4. 投石紐（スリング）（超進化：流星・翡翠弾幕）
    if (w.sling > 0) {
      p.timers.sling -= dt;
      const isEvo = state.evolutions.has('evo_sling');
      if (p.timers.sling <= 0) {
        p.timers.sling = isEvo ? 0.19 : Math.max(0.24, 0.72 - w.sling * 0.08);
        Audio.seShoot('stone');

        const t = getNearestEnemy(state);
        const baseA = t ? Math.atan2(t.y - p.y, t.x - p.x) : dirAng;
        const cnt = isEvo ? 5 : 1;
        for (let i = 0; i < cnt; i++) {
          const a = baseA + (i - (cnt - 1) / 2) * 0.14;
          state.projectiles.push({
            x: p.x, y: p.y,
            vx: Math.cos(a) * (isEvo ? 680 : 560),
            vy: Math.sin(a) * (isEvo ? 680 : 560),
            r: isEvo ? 10 : 7,
            dmg: isEvo ? 36 : (12 + w.sling * 4),
            pierce: isEvo ? 2 : 0,
            knockback: isEvo ? 520 : (380 + w.sling * 25),
            life: 0.95, kind: 'stone', angle: a, isSpiritMagic: isEvo
          });
        }
      }
    }

    // 5. 鹿角の弓（超進化：星辰の連弩弓）
    if (w.bow > 0) {
      p.timers.bow -= dt;
      const isEvo = state.evolutions.has('evo_bow');
      if (p.timers.bow <= 0) {
        p.timers.bow = isEvo ? 0.38 : Math.max(0.65, 1.5 - w.bow * 0.14);
        Audio.seShoot('bow');

        const cnt = isEvo ? 3 : 1;
        for (let i = 0; i < cnt; i++) {
          const a = Math.random() * Math.PI * 2;
          state.projectiles.push({
            x: p.x, y: p.y, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520,
            r: isEvo ? 11 : 8, dmg: isEvo ? 46 : (18 + w.bow * 7),
            pierce: isEvo ? 6 : 2 + w.bow, knockback: 160, life: 1.6,
            kind: isEvo ? 'evo_bow' : 'arrow', angle: a, homing: isEvo, isSpiritMagic: isEvo
          });
        }
      }
    }

    // 6. 回転する縄文土器（超進化：大噴火・火焔結界）
    if (w.doki > 0) {
      const isEvo = state.evolutions.has('evo_doki');
      p.timers.dokiAngle += dt * (isEvo ? 4.4 : 2.5 + w.doki * 0.25);
      const cnt = isEvo ? 6 : Math.min(5, w.doki);
      const rad = isEvo ? 115 : 76 + w.doki * 6;
      for (let i = 0; i < cnt; i++) {
        const a = p.timers.dokiAngle + (Math.PI * 2 / cnt) * i;
        const ox = p.x + Math.cos(a) * rad, oy = p.y + Math.sin(a) * rad;
        for (let j = state.enemies.length - 1; j >= 0; j--) {
          const e = state.enemies[j];
          if (Math.hypot(ox - e.x, oy - e.y) < (isEvo ? 24 : 18) + e.r) {
            const pushAng = Math.atan2(e.y - p.y, e.x - p.x);
            damageEnemy(state, e, (isEvo ? 34 : 16 + w.doki * 6) * dt * 6, isEvo, Math.cos(pushAng) * 240, Math.sin(pushAng) * 240);
          }
        }
      }
    }
  }

  function updateJomonDogs(state, dt) {
    const p = state.player;
    const lv = p.weapons.dog || 0;
    if (lv <= 0) return;

    const isEvo = state.evolutions.has('evo_dog');
    const targetCount = isEvo ? 4 : (lv >= 5 ? 3 : (lv >= 3 ? 2 : 1));
    while (state.dogs.length < targetCount) {
      const idx = state.dogs.length;
      const initAng = (Math.PI * 2 / targetCount) * idx;
      state.dogs.push({
        x: p.x + Math.cos(initAng) * 75,
        y: p.y + Math.sin(initAng) * 75,
        biteCd: 0, facingLeft: false, flipCd: 0, bobTimer: idx * 2.1
      });
    }

    const dogSpd = isEvo ? 540 : (350 + lv * 25);
    const dogDmg = isEvo ? 68 : (14 + lv * 7);
    const searchRange = isEvo ? 540 : 380;
    const claimedTargets = new Set();

    state.dogs.forEach((dog, idx) => {
      dog.bobTimer += dt * (isEvo ? 16 : 12);
      if (dog.biteCd > 0) dog.biteCd -= dt;
      if (dog.flipCd > 0) dog.flipCd -= dt;

      let target = null, bestD = searchRange;
      for (const e of state.enemies) {
        if (claimedTargets.has(e) && state.enemies.length > state.dogs.length) continue;
        const d = Math.hypot(e.x - dog.x, e.y - dog.y);
        if (d < bestD) { bestD = d; target = e; }
      }
      if (target) claimedTargets.add(target);

      if (Math.hypot(p.x - dog.x, p.y - dog.y) > (isEvo ? 620 : 460)) target = null;

      let sepX = 0, sepY = 0;
      for (let k = 0; k < state.dogs.length; k++) {
        if (k === idx) continue;
        const other = state.dogs[k];
        const dx = dog.x - other.x, dy = dog.y - other.y;
        const distBetween = Math.hypot(dx, dy);
        const minDogGap = 54;
        if (distBetween > 0 && distBetween < minDogGap) {
          const push = (minDogGap - distBetween) / minDogGap;
          sepX += (dx / distBetween) * push * 260;
          sepY += (dy / distBetween) * push * 260;
        }
      }

      const updateDogFacing = (vxVal, targetObj = null) => {
        if (dog.flipCd > 0) return;
        if (targetObj && Math.abs(targetObj.x - dog.x) > 18) {
          const wantLeft = targetObj.x < dog.x;
          if (dog.facingLeft !== wantLeft) {
            dog.facingLeft = wantLeft;
            dog.flipCd = 0.28;
          }
        } else if (Math.abs(vxVal) > 32) {
          const wantLeft = vxVal < 0;
          if (dog.facingLeft !== wantLeft) {
            dog.facingLeft = wantLeft;
            dog.flipCd = 0.28;
          }
        }
      };

      if (target) {
        const baseAng = Math.atan2(target.y - dog.y, target.x - dog.x);
        const flankOffset = (idx - (state.dogs.length - 1) / 2) * 0.45;
        const ang = bestD > 55 ? baseAng + flankOffset * 0.5 : baseAng;
        const vx = Math.cos(ang) * dogSpd + sepX;
        const vy = Math.sin(ang) * dogSpd + sepY;
        dog.x += vx * dt;
        dog.y += vy * dt;
        updateDogFacing(vx, target);
        if (bestD < target.r + (isEvo ? 32 : 24) && dog.biteCd <= 0) {
          dog.biteCd = isEvo ? 0.22 : Math.max(0.35, 0.75 - lv * 0.08);
          damageEnemy(state, target, dogDmg, isEvo, Math.cos(baseAng) * (isEvo ? 240 : 140), Math.sin(baseAng) * (isEvo ? 240 : 140));
          if (isEvo) {
            state.effects.push({ type: 'ring', x: target.x, y: target.y, r: 44, color: '#38bdf8', life: 0.22 });
          }
        }
      } else {
        const sectorAngle = (Math.PI * 2 / state.dogs.length) * idx;
        const orbitAng = state.elapsed * (isEvo ? 2.6 : 1.9) + sectorAngle;
        const orbitRad = 74 + idx * 8;
        const tx = p.x + Math.cos(orbitAng) * orbitRad;
        const ty = p.y + Math.sin(orbitAng) * orbitRad;
        const ang = Math.atan2(ty - dog.y, tx - dog.x);
        const dist = Math.hypot(tx - dog.x, ty - dog.y);
        if (dist > 6) {
          const vx = Math.cos(ang) * Math.min(dogSpd, dist * 6) + sepX;
          const vy = Math.sin(ang) * Math.min(dogSpd, dist * 6) + sepY;
          dog.x += vx * dt;
          dog.y += vy * dt;
          updateDogFacing(vx, null);
        }
      }
    });
  }

  function updateEquippedDogu(state, dt) {
    const p = state.player, d = p.dogu;
    if (!d) return;
    d.timer -= dt;
    if (d.timer <= 0) {
      d.timer = Math.max(2.2, (d.cd || 6.0) * Math.pow(0.9, d.lv - 1));
      const power = 1 + (d.lv - 1) * 0.35;
      state.shake = 9; Audio.seDoguMagic(d.id);

      const accent = d.id === 'heart' ? '#4ade80'
        : (d.id === 'shell' ? '#38bdf8'
        : (d.id === 'flame' ? '#f97316'
        : (d.id === 'shakoki' ? '#e879f9' : '#fb923c')));

      state.effects.push({
        type: 'dogu_cast', x: p.x, y: p.y - 46,
        sprite: d.sprite, name: d.name, color: accent,
        life: 0.85, maxLife: 0.85
      });

      // 西洋魔方陣を廃止し、縄文文様・環状列石の祭祀陣を展開
      state.effects.push({
        type: 'jomon_sigil', x: p.x, y: p.y,
        r: d.id === 'shell' ? 255 : (d.id === 'flame' ? 215 : 165),
        theme: d.id,
        color: accent, rot: Math.random() * Math.PI * 2,
        rotSpd: d.id === 'flame' ? 3.2 : 1.8,
        life: 0.82, maxLife: 0.82
      });

      if (d.id === 'boar') {
        const t = getNearestEnemy(state);
        const a = t ? Math.atan2(t.y - p.y, t.x - p.x) : 0;
        state.projectiles.push({
          x: p.x, y: p.y, vx: Math.cos(a) * 640, vy: Math.sin(a) * 640,
          r: 36, dmg: 95 * power, pierce: 99, knockback: 460, life: 1.25,
          kind: 'spirit_boar', angle: a, isSpiritMagic: true, trail: []
        });
        for (let k = 0; k < 22; k++) {
          const spAng = a + Math.PI + (Math.random() - 0.5) * 1.35;
          const spSpd = 110 + Math.random() * 240;
          state.effects.push({
            type: 'spark', x: p.x, y: p.y,
            vx: Math.cos(spAng) * spSpd, vy: Math.sin(spAng) * spSpd,
            size: 4 + Math.random() * 4.5, color: k % 3 === 0 ? '#fffbeb' : (k % 2 === 0 ? '#fb923c' : '#fde047'),
            life: 0.52, maxLife: 0.52
          });
        }
      } else if (d.id === 'heart') {
        p.hp = Math.min(p.maxHp, p.hp + 30 * power);
        p.poisonTimer = 0;
        state.pickups.forEach(pk => { pk.forced = true; pk.popTimer = 0; });
        state.effects.push({ type: 'ring', x: p.x, y: p.y, r: 250, color: '#4ade80', life: 0.72 });
        state.effects.push({ type: 'ring', x: p.x, y: p.y, r: 175, color: '#f9a8d4', life: 0.58 });
        for (let k = 0; k < 26; k++) {
          const a = (Math.PI * 2 / 26) * k + Math.random() * 0.25;
          const rad = 55 + Math.random() * 155;
          state.effects.push({
            type: 'mote', x: p.x + Math.cos(a) * rad, y: p.y + Math.sin(a) * rad,
            targetX: p.x, targetY: p.y,
            size: 3.5 + Math.random() * 3.5, color: k % 3 === 0 ? '#f9a8d4' : (k % 2 === 0 ? '#4ade80' : '#fef08a'),
            life: 0.72, maxLife: 0.72
          });
        }
      } else if (d.id === 'shell') {
        state.effects.push({ type: 'ring', x: p.x, y: p.y, r: 295, color: '#38bdf8', life: 0.75 });
        state.effects.push({ type: 'ring', x: p.x, y: p.y, r: 215, color: '#bae6fd', life: 0.60 });
        for (let k = 0; k < 28; k++) {
          const a = (Math.PI * 2 / 28) * k;
          const spd = 150 + Math.random() * 180;
          state.effects.push({
            type: 'spark', x: p.x + Math.cos(a) * 28, y: p.y + Math.sin(a) * 28,
            vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            size: 3.5 + Math.random() * 4, color: k % 3 === 0 ? '#ffffff' : (k % 2 === 0 ? '#38bdf8' : '#bae6fd'),
            life: 0.56, maxLife: 0.56
          });
        }
        for (let i = state.enemies.length - 1; i >= 0; i--) {
          const e = state.enemies[i];
          if (Math.hypot(e.x - p.x, e.y - p.y) <= 275) {
            const ang = Math.atan2(e.y - p.y, e.x - p.x);
            damageEnemy(state, e, 90 * power, true, Math.cos(ang) * 420, Math.sin(ang) * 420);
          }
        }
      } else if (d.id === 'flame') {
        state.effects.push({ type: 'ring', x: p.x, y: p.y, r: 240, color: '#f97316', life: 0.75 });
        state.effects.push({ type: 'ring', x: p.x, y: p.y, r: 165, color: '#ef4444', life: 0.60 });
        for (let k = 0; k < 30; k++) {
          const a = (Math.PI * 2 / 30) * k + Math.random() * 0.2;
          const spd = 120 + Math.random() * 210;
          state.effects.push({
            type: 'spark', x: p.x, y: p.y,
            vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 35,
            size: 4 + Math.random() * 4.5, color: k % 4 === 0 ? '#fffbeb' : (k % 3 === 0 ? '#facc15' : (k % 2 === 0 ? '#f97316' : '#ef4444')),
            life: 0.62, maxLife: 0.62
          });
        }
        for (let i = state.enemies.length - 1; i >= 0; i--) {
          if (Math.hypot(state.enemies[i].x - p.x, state.enemies[i].y - p.y) <= 225) damageEnemy(state, state.enemies[i], 130 * power, true);
        }
      } else if (d.id === 'shakoki') {
        state.effects.push({ type: 'ring', x: p.x, y: p.y, r: 175, color: '#e879f9', life: 0.62 });
        [...state.enemies].slice(0, 6).forEach(e => {
          state.effects.push({ type: 'laser', x1: p.x, y1: p.y, x2: e.x, y2: e.y, life: 0.48 });
          for (let s = 0; s < 10; s++) {
            const sa = (Math.PI * 2 / 10) * s;
            state.effects.push({
              type: 'spark', x: e.x, y: e.y,
              vx: Math.cos(sa) * 175, vy: Math.sin(sa) * 175,
              size: 4 + Math.random() * 2, color: s % 3 === 0 ? '#ffffff' : (s % 2 === 0 ? '#fde047' : '#e879f9'),
              life: 0.42, maxLife: 0.42
            });
          }
          damageEnemy(state, e, 160 * power, true);
        });
      }
    }
  }

  return {
    getNearestEnemy,
    spawnPickup,
    spawnEnemy,
    spawnSpiritBoss,
    damageEnemy,
    updateBossBehavior,
    updateWeapons,
    updateJomonDogs,
    updateEquippedDogu
  };
})();