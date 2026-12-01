// =========================================================================
// world.js : 地形チャンクキャッシュ・ギミック・森林・ムラ発見＆滞在回復
// =========================================================================
window.JomonWorld = (() => {
  const {
    WORLD_SIZE, GIMMICK_CELL, MURAS, NATURAL_LANDMARKS, getMuraGroupRegion,
    saveData, save, getElevation, getSeaLevel, getGimmickAtCell, getMuraState, isMuraActive
  } = window.JomonData;
  const Audio = window.JomonAudio;
  const { ASSETS, TILE_PATTERNS, drawEntity, drawMuraLandmark } = window.JomonAssets;

  const CHUNK_PX = 512;
  const terrainChunkCache = new Map();
  let lastTerrainSig = '';
  const gimmickCooldowns = new Map();

  function releaseChunkCache() {
    for (const c of terrainChunkCache.values()) {
      if (c) { c.width = 0; c.height = 0; }
    }
    terrainChunkCache.clear();
  }

  function clearTerrainCache() {
    releaseChunkCache();
  }

  function resetWorldState() {
    gimmickCooldowns.clear();
    releaseChunkCache();
  }

  function getTerrainChunk(cx, cy, sea, isAkahoya, isLate, isPostMid, isMidAutumn) {
    const seaBucket = Math.round(sea * 200);
    const sig = `${seaBucket}|${isAkahoya ? 1 : 0}|${isLate ? 1 : 0}|${isPostMid ? 1 : 0}|${isMidAutumn ? 1 : 0}`;
    if (sig !== lastTerrainSig) {
      releaseChunkCache();
      lastTerrainSig = sig;
    }

    const key = `${cx}_${cy}`;
    if (terrainChunkCache.has(key)) return terrainChunkCache.get(key);

    if (terrainChunkCache.size >= 28) {
      const oldest = terrainChunkCache.keys().next().value;
      const oldCanvas = terrainChunkCache.get(oldest);
      if (oldCanvas) { oldCanvas.width = 0; oldCanvas.height = 0; }
      terrainChunkCache.delete(oldest);
    }

    const off = document.createElement('canvas');
    off.width = CHUNK_PX;
    off.height = CHUNK_PX;
    const octx = off.getContext('2d', { alpha: false });

    const tile = 64;
    const tilesPerChunk = CHUNK_PX / tile;
    const baseTx = cx * tilesPerChunk;
    const baseTy = cy * tilesPerChunk;

    const getBiomeAt = (tx, ty) => {
      const gx = tx * tile, gy = ty * tile;
      const el = getElevation((gx + tile / 2) / WORLD_SIZE, (gy + tile / 2) / WORLD_SIZE);
      if (el < sea - 0.035) return { base: 'tile_sea', biome: 'deep_sea', el };
      if (el < sea) return { base: 'tile_sea', biome: 'shallow_sea', el };
      if (isLate) return { base: 'tile_snow', biome: el >= 0.45 ? 'high_snow' : 'snow', el };
      if (el >= 0.54) return { base: 'tile_mountain', biome: 'alpine', el };
      if (el >= 0.42) return { base: 'tile_mountain', biome: 'mountain', el };
      if (el >= 0.34) return { base: 'tile_grass', biome: 'forest', el };
      if (el >= sea + 0.014) return { base: 'tile_grass', biome: 'plain', el };
      return { base: 'tile_grass', biome: 'beach', el };
    };

    const fillChunkPattern = (patKey, rx, ry, rw, rh) => {
      const pat = TILE_PATTERNS[patKey];
      if (pat) {
        octx.save();
        octx.translate(-(cx * CHUNK_PX), -(cy * CHUNK_PX));
        octx.fillStyle = pat;
        octx.fillRect(rx + cx * CHUNK_PX, ry + cy * CHUNK_PX, rw, rh);
        octx.restore();
      } else {
        octx.fillStyle = patKey === 'tile_sea' ? '#0c3559'
          : (patKey === 'tile_snow' ? '#334155'
          : (patKey === 'tile_mountain' ? '#36322d' : '#21321b'));
        octx.fillRect(rx, ry, rw, rh);
      }
    };

    fillChunkPattern('tile_sea', 0, 0, CHUNK_PX, CHUNK_PX);

    for (let lx = 0; lx < tilesPerChunk; lx++) {
      for (let ly = 0; ly < tilesPerChunk; ly++) {
        const tx = baseTx + lx;
        const ty = baseTy + ly;
        const info = getBiomeAt(tx, ty);
        if (info.biome === 'deep_sea') continue;

        const rx = lx * tile;
        const ry = ly * tile;

        if (info.biome === 'shallow_sea') {
          octx.fillStyle = 'rgba(56, 189, 248, 0.24)';
          octx.fillRect(rx, ry, tile, tile);
          continue;
        }

        const nTop = getBiomeAt(tx, ty - 1).base === 'tile_sea';
        const nBot = getBiomeAt(tx, ty + 1).base === 'tile_sea';
        const nLeft = getBiomeAt(tx - 1, ty).base === 'tile_sea';
        const nRight = getBiomeAt(tx + 1, ty).base === 'tile_sea';
        const isCoastTile = nTop || nBot || nLeft || nRight;

        octx.save();
        if (isCoastTile) {
          const rTL = (nTop && nLeft) ? 32 : 0;
          const rTR = (nTop && nRight) ? 32 : 0;
          const rBR = (nBot && nRight) ? 32 : 0;
          const rBL = (nBot && nLeft) ? 32 : 0;
          octx.beginPath();
          octx.roundRect(rx, ry, tile, tile, [rTL, rTR, rBR, rBL]);
          octx.clip();
        }

        fillChunkPattern(info.base, rx, ry, tile, tile);

        if (info.biome === 'beach') {
          octx.fillStyle = 'rgba(253, 224, 71, 0.22)';
          octx.fillRect(rx, ry, tile, tile);
        } else if (info.biome === 'forest') {
          octx.fillStyle = (isMidAutumn || isPostMid) ? 'rgba(180, 83, 9, 0.28)' : 'rgba(6, 78, 59, 0.34)';
          octx.fillRect(rx, ry, tile, tile);
        } else if (info.biome === 'alpine') {
          octx.fillStyle = 'rgba(241, 245, 249, 0.45)';
          octx.fillRect(rx, ry, tile, tile);
        } else if (info.biome === 'high_snow') {
          octx.fillStyle = 'rgba(255, 255, 255, 0.30)';
          octx.fillRect(rx, ry, tile, tile);
        } else if ((isMidAutumn || isPostMid) && info.biome === 'plain') {
          octx.fillStyle = isPostMid ? 'rgba(148, 163, 184, 0.16)' : 'rgba(217, 119, 6, 0.16)';
          octx.fillRect(rx, ry, tile, tile);
        }

        if (isAkahoya) {
          octx.fillStyle = 'rgba(120, 53, 15, 0.32)';
          octx.fillRect(rx, ry, tile, tile);
        }

        const elNW = getElevation(((tx - 1) * tile + tile / 2) / WORLD_SIZE, ((ty - 1) * tile + tile / 2) / WORLD_SIZE);
        const slope = (info.el - elNW) * 18;
        if (slope > 0.02) {
          octx.fillStyle = `rgba(255, 251, 235, ${Math.min(0.22, slope)})`;
          octx.fillRect(rx, ry, tile, tile);
        } else if (slope < -0.02) {
          octx.fillStyle = `rgba(12, 10, 9, ${Math.min(0.28, -slope)})`;
          octx.fillRect(rx, ry, tile, tile);
        }

        octx.restore();
      }
    }

    terrainChunkCache.set(key, off);
    return off;
  }

  function renderTerrainChunks(ctx, camX, camY, W, H, sea, isAkahoya, isLate, isPostMid, isMidAutumn) {
    const cx0 = Math.floor(camX / CHUNK_PX);
    const cy0 = Math.floor(camY / CHUNK_PX);
    const cx1 = Math.floor((camX + W) / CHUNK_PX);
    const cy1 = Math.floor((camY + H) / CHUNK_PX);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const chunk = getTerrainChunk(cx, cy, sea, isAkahoya, isLate, isPostMid, isMidAutumn);
        ctx.drawImage(chunk, cx * CHUNK_PX - camX, cy * CHUNK_PX - camY);
      }
    }
  }

  function checkNewlyConqueredRegion(mura) {
    const regName = getMuraGroupRegion(mura);
    if (!regName || regName === 'その他') return null;
    if (saveData.conqueredRegions.includes(regName)) return null;

    const regMuras = MURAS.filter(m => getMuraGroupRegion(m) === regName);
    if (regMuras.length === 0) return null;

    const allFound = regMuras.every(m => saveData.discoveredMuras.includes(m.id));
    if (!allFound) return null;

    saveData.conqueredRegions.push(regName);
    save();
    return regName;
  }

  function updateWorldInteractions(state, dt, callbacks) {
    const p = state.player;
    const sec = state.elapsed;
    const isAkahoya = sec >= 440 && sec < 520;
    const isLate = sec >= 840;

    const cgx = Math.floor(p.x / GIMMICK_CELL), cgy = Math.floor(p.y / GIMMICK_CELL);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const g = getGimmickAtCell(cgx + dx, cgy + dy, sec);
        if (!g || Math.hypot(p.x - g.wx, p.y - g.wy) >= 44) continue;
        if (sec >= (gimmickCooldowns.get(g.key) || 0)) {
          if (g.type === 'chestnut' && !isAkahoya && !isLate) {
            gimmickCooldowns.set(g.key, sec + 45); Audio.seGimmick('chestnut');
            p.hp = Math.min(p.maxHp, p.hp + 20);
            if (callbacks.gainXp) callbacks.gainXp(6);
            state.effects.push({ type: 'dmg', x: g.wx, y: g.wy - 20, text: 'クリの実収穫！HP+20', color: '#84cc16', life: 1.2 });
            if (state.paused) return { nearShelter: false, aborted: true };
          } else if (g.type === 'obsidian') {
            gimmickCooldowns.set(g.key, sec + 60); Audio.seGimmick('obsidian');
            p.obsidianBuff = 25;
            state.effects.push({ type: 'ring', x: g.wx, y: g.wy, r: 90, color: '#94a3b8', life: 0.5 });
            state.effects.push({ type: 'dmg', x: g.wx, y: g.wy - 22, text: '黒曜石の鋭刃！25秒間 攻撃＆会心UP', color: '#e2e8f0', life: 1.4 });
          } else if (g.type === 'canoe') {
            gimmickCooldowns.set(g.key, sec + 40); Audio.seGimmick('canoe');
            p.canoeBuff = 24;
            state.effects.push({ type: 'ring', x: g.wx, y: g.wy, r: 90, color: '#38bdf8', life: 0.5 });
            state.effects.push({ type: 'dmg', x: g.wx, y: g.wy - 22, text: '丸木舟に乗船！24秒間 海上高速航行', color: '#38bdf8', life: 1.4 });
          } else if (g.type === 'pot') {
            gimmickCooldowns.set(g.key, sec + 999); Audio.seHit(false, false);
            const roll = Math.random();
            if (roll < 0.30) {
              for (let k = 0; k < 12; k++) {
                const a = (Math.PI * 2 / 12) * k;
                state.pickups.push({
                  type: 'xp', x: p.x + Math.cos(a) * 280, y: p.y + Math.sin(a) * 280,
                  val: 2, vx: 0, vy: 0, popTimer: 0, forced: true
                });
              }
              state.pickups.forEach(pk => { pk.forced = true; pk.popTimer = 0; });
              state.effects.push({ type: 'ring', x: g.wx, y: g.wy, r: 220, color: '#a855f7', life: 0.6 });
              state.effects.push({ type: 'dmg', x: g.wx, y: g.wy - 20, text: '神秘の磁石壺！全アイテム吸引！', color: '#e9d5ff', life: 1.4 });
            } else if (roll < 0.65) {
              p.hp = Math.min(p.maxHp, p.hp + 25);
              state.effects.push({ type: 'dmg', x: g.wx, y: g.wy - 20, text: '保存食の壺！HP+25', color: '#4ade80', life: 1.2 });
            } else {
              for (let k = 0; k < 4; k++) {
                if (callbacks.spawnPickup) callbacks.spawnPickup(state, 'shell', g.wx, g.wy, 1);
              }
              state.effects.push({ type: 'dmg', x: g.wx, y: g.wy - 20, text: '貝殻の壺！+4枚', color: '#fde047', life: 1.2 });
            }
          }
        }
      }
    }

    const isTour = !!(state.diffConfig && state.diffConfig.isTourMode);
    let nearShelter = false;
    for (const m of MURAS) {
      if (!isMuraActive(m, sec, isTour)) continue;
      const d = Math.hypot(p.x - m.nx * WORLD_SIZE, p.y - m.ny * WORLD_SIZE);
      if (d < 150) {
        nearShelter = true;
        if (p.poisonTimer > 0) p.poisonTimer = Math.max(0, p.poisonTimer - dt * 2);

        if (!state.visitedMurasThisRun.has(m.id)) {
          state.visitedMurasThisRun.add(m.id);
          const isTour = !!(state.diffConfig && state.diffConfig.isTourMode);
          const isNewDiscovery = !saveData.discoveredMuras.includes(m.id);
          let conqueredRegion = null;
          if (isNewDiscovery && !isTour) {
            saveData.discoveredMuras.push(m.id);
            save();
            state.newMurasThisRun++;
            conqueredRegion = checkNewlyConqueredRegion(m);
          }
          if (callbacks.onMuraEvent) {
            callbacks.onMuraEvent(m, isNewDiscovery, conqueredRegion);
          }
          if (state.paused) return { nearShelter, aborted: true };
        }
      }
    }

    if (nearShelter) {
      state.muraHealTick = (state.muraHealTick || 0) + dt;
      if (state.muraHealTick >= 1.0) {
        state.muraHealTick -= 1.0;
        const healAmt = isAkahoya ? 6 : 1;
        if (p.hp < p.maxHp) {
          p.hp = Math.min(p.maxHp, p.hp + healAmt);
          state.effects.push({ type: 'dmg', x: p.x, y: p.y - 26, text: `+${healAmt}`, color: '#4ade80', life: 0.7 });
          state.effects.push({ type: 'ring', x: p.x, y: p.y, r: 42, color: '#4ade80', life: 0.45 });
        }
      }
    } else {
      state.muraHealTick = 0;
    }

    if (!state.visitedLandmarksThisRun) state.visitedLandmarksThisRun = new Set();
    for (const lm of NATURAL_LANDMARKS) {
      if (state.visitedLandmarksThisRun.has(lm.id)) continue;
      const d = Math.hypot(p.x - lm.nx * WORLD_SIZE, p.y - lm.ny * WORLD_SIZE);
      if (d < 165) {
        state.visitedLandmarksThisRun.add(lm.id);
        if (!isTour && Array.isArray(saveData.discoveredLandmarks) && !saveData.discoveredLandmarks.includes(lm.id)) {
          saveData.discoveredLandmarks.push(lm.id);
          save();
        }
        let bonusText = '';
        if (lm.kind === 'lake' || lm.kind === 'coast') {
          p.hp = Math.min(p.maxHp, p.hp + 20);
          bonusText = 'EXP +20 ＆ HP +20 回復';
          state.effects.push({ type: 'dmg', x: p.x, y: p.y - 30, text: `${lm.name}！EXP+20`, color: '#38bdf8', life: 1.4 });
        } else {
          p.shells += 10;
          bonusText = 'EXP +20 ＆ 貝殻 +10枚';
          state.effects.push({ type: 'dmg', x: p.x, y: p.y - 30, text: `${lm.name}！EXP+20`, color: '#fde047', life: 1.4 });
        }
        state.effects.push({ type: 'ring', x: lm.nx * WORLD_SIZE, y: lm.ny * WORLD_SIZE, r: 120, color: '#7dd3fc', life: 0.65 });
        if (callbacks.onLandmarkEvent) {
          callbacks.onLandmarkEvent(lm, bonusText);
        } else if (callbacks.gainXp) {
          callbacks.gainXp(20);
        }
        if (state.paused) return { nearShelter, aborted: true };
      }
    }

    return { nearShelter, aborted: false };
  }

  function drawForestTree(ctx, sx, sy, variant, sec, isAkahoya, isLate) {
    const isConifer = variant % 3 === 0 || sec < 140;
    const key = isConifer ? 'tree_conifer' : 'tree_broadleaf';

    if (ASSETS[key] && ASSETS[key].isExternal) {
      const isMidAutumn = sec >= 520 && sec < 840;
      let tintOpts = { shadowY: 0.34 };
      if (isLate) {
        tintOpts.tint = '#e2e8f0';
        tintOpts.tintAlpha = 0.55;
      } else if (isAkahoya) {
        tintOpts.tint = '#78350f';
        tintOpts.tintAlpha = 0.50;
      } else if (isMidAutumn && !isConifer) {
        tintOpts.tint = variant % 2 === 0 ? '#ea580c' : '#dc2626';
        tintOpts.tintAlpha = 0.42;
      }
      drawEntity(ctx, key, sx, sy, isConifer ? 74 : 68, tintOpts);
      return;
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 18, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#451a03'; ctx.fillRect(sx - 3, sy + 2, 6, 16);
    ctx.fillStyle = isLate ? '#cbd5e1' : '#166534';
    ctx.beginPath(); ctx.arc(sx, sy - 8, 14, 0, Math.PI * 2); ctx.fill();
  }

  const NAT_ASSET_MAP = {
    mountain: 'landmark_nat_mountain',
    volcano: 'landmark_nat_volcano',
    lake: 'landmark_nat_lake',
    coast: 'landmark_nat_jade_coast',
    caldera: 'landmark_nat_caldera',
    strait: 'landmark_nat_strait'
  };

  const NAT_UNIQUE_ASSET_MAP = {
    fujisan: 'landmark_nat_fuji',
    sakurajima: 'landmark_nat_sakurajima',
    asosan: 'landmark_nat_aso',
    biwako: 'landmark_nat_biwako'
  };

  function drawNaturalLandmark(ctx, lm, sx, sy, sec) {
    ctx.save();
    const uniqueKey = NAT_UNIQUE_ASSET_MAP[lm.id];
    const assetKey = (uniqueKey && ASSETS[uniqueKey] && ASSETS[uniqueKey].isExternal)
      ? uniqueKey
      : (NAT_ASSET_MAP[lm.kind] || 'landmark_nat_mountain');
    const natAsset = ASSETS[assetKey];
    if (natAsset && natAsset.isExternal) {
      drawEntity(ctx, assetKey, sx, sy - 8, 156, { shadow: false });
    } else if (lm.kind === 'mountain' || lm.kind === 'volcano') {
      // フォールバック：霊峰シルエット＋雪冠
      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.beginPath(); ctx.ellipse(sx, sy + 18, 62, 18, 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#57534e';
      ctx.beginPath();
      ctx.moveTo(sx - 56, sy + 16);
      ctx.lineTo(sx, sy - 46);
      ctx.lineTo(sx + 56, sy + 16);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = lm.kind === 'volcano' ? '#fb923c' : '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(sx - 18, sy - 26);
      ctx.lineTo(sx, sy - 46);
      ctx.lineTo(sx + 18, sy - 26);
      ctx.lineTo(sx + 7, sy - 20);
      ctx.lineTo(sx, sy - 27);
      ctx.lineTo(sx - 7, sy - 20);
      ctx.closePath();
      ctx.fill();
    } else {
      // フォールバック：聖湖・ヒスイ海岸・カルデラ・海峡
      const isFire = lm.kind === 'caldera';
      const isJade = lm.kind === 'coast';
      const col = isFire ? '#f97316' : (isJade ? '#34d399' : '#38bdf8');
      const pulse = 1 + Math.sin(sec * 2.5) * 0.08;
      ctx.fillStyle = isFire ? 'rgba(239, 68, 68, 0.22)' : (isJade ? 'rgba(52, 211, 153, 0.20)' : 'rgba(56, 189, 248, 0.22)');
      ctx.beginPath(); ctx.ellipse(sx, sy, 58 * pulse, 34 * pulse, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.ellipse(sx, sy, 64 * pulse, 38 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.font = 'bold 11.5px sans-serif';
    ctx.fillStyle = 'rgba(12, 10, 9, 0.72)';
    const tw = ctx.measureText(lm.name).width + 14;
    ctx.fillRect(sx - tw / 2, sy + 44, tw, 18);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx - tw / 2, sy + 44, tw, 18);
    ctx.fillStyle = '#fef3c7';
    ctx.fillText(lm.name, sx, sy + 53);
    ctx.restore();
  }

  function renderWorldObjects(ctx, state, camX, camY, W, H, sea, isAkahoya, isLate) {
    const p = state.player;
    const sec = state.elapsed;

    const gxMin = Math.floor(camX / GIMMICK_CELL) - 1, gxMax = Math.floor((camX + W) / GIMMICK_CELL) + 1;
    const gyMin = Math.floor(camY / GIMMICK_CELL) - 1, gyMax = Math.floor((camY + H) / GIMMICK_CELL) + 1;
    for (let gx = gxMin; gx <= gxMax; gx++) {
      for (let gy = gyMin; gy <= gyMax; gy++) {
        const g = getGimmickAtCell(gx, gy, sec);
        if (!g) continue;
        const sx = g.wx - camX, sy = g.wy - camY;
        const isReady = sec >= (gimmickCooldowns.get(g.key) || 0);
        if (g.type === 'chestnut') {
          const withered = isAkahoya || isLate;
          drawEntity(ctx, (!withered && isReady) ? 'chestnut_full' : 'chestnut_empty', sx, sy, 54, { shadowY: 0.34 });
          if (!withered && isReady) { ctx.font = 'bold 10px sans-serif'; ctx.fillStyle = '#bef264'; ctx.fillText('クリ林(回復)', sx, sy + 30); }
        } else if (g.type === 'obsidian') {
          ctx.globalAlpha = isReady ? 1 : 0.45;
          drawEntity(ctx, 'obsidian', sx, sy, 48, { shadowY: 0.34 });
          ctx.globalAlpha = 1;
          if (isReady) { ctx.font = 'bold 10px sans-serif'; ctx.fillStyle = '#e2e8f0'; ctx.fillText('黒曜石の露頭', sx, sy + 26); }
        } else if (g.type === 'canoe') {
          ctx.globalAlpha = isReady ? 1 : 0.45;
          drawEntity(ctx, 'canoe_dock', sx, sy, 52, { shadowY: 0.34 });
          ctx.globalAlpha = 1;
          if (isReady) { ctx.font = 'bold 10px sans-serif'; ctx.fillStyle = '#7dd3fc'; ctx.fillText('丸木舟の渡し場', sx, sy + 26); }
        } else if (g.type === 'pot' && isReady) {
          const potKey = (ASSETS.old_pot && ASSETS.old_pot.isExternal) ? 'old_pot' : 'doki';
          drawEntity(ctx, potKey, sx, sy, 42, { shadowY: 0.36 });
          ctx.font = 'bold 10px sans-serif'; ctx.fillStyle = '#fde68a'; ctx.fillText('古い土器壺', sx, sy + 25);
        }
      }
    }

    const TREE_CELL = 160;
    const ftx0 = Math.floor(camX / TREE_CELL) - 1, ftx1 = Math.floor((camX + W) / TREE_CELL) + 1;
    const fty0 = Math.floor(camY / TREE_CELL) - 1, fty1 = Math.floor((camY + H) / TREE_CELL) + 1;
    for (let ftx = ftx0; ftx <= ftx1; ftx++) {
      for (let fty = fty0; fty <= fty1; fty++) {
        let h = Math.imul(ftx, 374761393) ^ Math.imul(fty, 668265263);
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        const r = ((h >>> 0) % 1000) / 1000;
        if (r > 0.42) continue;
        const wx = (ftx + 0.25 + (r * 1.1) % 0.5) * TREE_CELL;
        const wy = (fty + 0.25 + (r * 2.7) % 0.5) * TREE_CELL;
        const el = getElevation(wx / WORLD_SIZE, wy / WORLD_SIZE);
        if (el < 0.34 || el >= 0.43 || el < sea) continue;
        drawForestTree(ctx, wx - camX, wy - camY, (h >>> 4) & 7, sec, isAkahoya, isLate);
      }
    }

    for (const lm of NATURAL_LANDMARKS) {
      const lx = lm.nx * WORLD_SIZE, ly = lm.ny * WORLD_SIZE;
      if (Math.abs(lx - p.x) < W * 0.78 && Math.abs(ly - p.y) < H * 0.78) {
        drawNaturalLandmark(ctx, lm, lx - camX, ly - camY, sec);
      }
    }

    const isTour = !!(state.diffConfig && state.diffConfig.isTourMode);
    let nearestUnvisited = null, bestUnvisitedDist = Infinity;
    for (const m of MURAS) {
      const mState = getMuraState(m, sec, isTour);
      if (mState === 'hidden') continue;
      const mx = m.nx * WORLD_SIZE, my = m.ny * WORLD_SIZE;
      const found = saveData.discoveredMuras.includes(m.id);
      const visitedThisRun = state.visitedMurasThisRun.has(m.id);
      if (mState === 'active' && !visitedThisRun) {
        const d = Math.hypot(mx - p.x, my - p.y);
        if (d < bestUnvisitedDist) { bestUnvisitedDist = d; nearestUnvisited = m; }
      }
      if (Math.abs(mx - p.x) < W * 0.78 && Math.abs(my - p.y) < H * 0.78) {
        drawMuraLandmark(
          ctx, m, mx - camX, my - camY, sec, found,
          visitedThisRun,
          mState === 'ruin',
          mState === 'omen'
        );
      }
    }

    // 最寄り未訪問ムラガイド：透過した竪穴式住居アイコン ＋ NEWマーク(新規時) ＋ （000キロ）
    if (nearestUnvisited && bestUnvisitedDist > 220) {
      const ang = Math.atan2(nearestUnvisited.ny * WORLD_SIZE - p.y, nearestUnvisited.nx * WORLD_SIZE - p.x);
      const gx = W / 2 + Math.cos(ang) * (Math.min(W, H) * 0.36);
      const gy = H / 2 + Math.sin(ang) * (Math.min(W, H) * 0.36);
      const km = Math.max(0, Math.min(999, Math.round(bestUnvisitedDist / 120)));
      const isNewMura = !saveData.discoveredMuras.includes(nearestUnvisited.id);

      ctx.save();
      ctx.globalAlpha = 0.58;
      drawEntity(ctx, 'hut', gx, gy - 8, 34, { shadow: false });
      ctx.restore();

      if (isNewMura) {
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.2;
        const bx = gx + 14, by = gy - 22, bw = 28, bh = 13, br = 4;
        ctx.beginPath();
        ctx.moveTo(bx - bw / 2 + br, by - bh / 2);
        ctx.lineTo(bx + bw / 2 - br, by - bh / 2);
        ctx.quadraticCurveTo(bx + bw / 2, by - bh / 2, bx + bw / 2, by - bh / 2 + br);
        ctx.lineTo(bx + bw / 2, by + bh / 2 - br);
        ctx.quadraticCurveTo(bx + bw / 2, by + bh / 2, bx + bw / 2 - br, by + bh / 2);
        ctx.lineTo(bx - bw / 2 + br, by + bh / 2);
        ctx.quadraticCurveTo(bx - bw / 2, by + bh / 2, bx - bw / 2, by + bh / 2 - br);
        ctx.lineTo(bx - bw / 2, by - bh / 2 + br);
        ctx.quadraticCurveTo(bx - bw / 2, by - bh / 2, bx - bw / 2 + br, by - bh / 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.font = 'bold 9px sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('NEW', bx, by + 0.5);
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = 0.82;
      ctx.font = 'bold 11px sans-serif';
      ctx.fillStyle = isNewMura ? '#fde047' : '#e7e5e4';
      ctx.fillText(`${km}㎞`, gx, gy + 15);
      ctx.restore();
    }
  }

  return {
    clearTerrainCache,
    resetWorldState,
    renderTerrainChunks,
    updateWorldInteractions,
    renderWorldObjects
  };
})();
