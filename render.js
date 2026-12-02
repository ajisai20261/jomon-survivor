// =========================================================================
// render.js : メイン画面描画・広視野カメラ・縄文祭祀陣・仮想スティック描画
// =========================================================================
window.JomonRender = (() => {
  const { WORLD_SIZE, getElevation, getSeaLevel } = window.JomonData;
  const { ASSETS, getTintedSource, drawEntity } = window.JomonAssets;
  const UI = window.JomonUI;
  const World = window.JomonWorld;

  function getCameraZoom(W, H) {
    const minSide = Math.min(W, H);
    if (minSide <= 460) return 0.74;
    if (minSide <= 720) return 0.80;
    return 0.88;
  }

  function drawPlayerCanoeFallback(ctx, cx, cy, facingLeft, sec) {
    const bob = Math.sin(sec * 7) * 2;
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 16, 36 + (sec * 18) % 12, 11 + (sec * 6) % 4, 0, 0, Math.PI * 2);
    ctx.stroke();

    const dockAsset = ASSETS.canoe_dock;
    if (dockAsset && dockAsset.isExternal) {
      const dw = 78, dh = 78;
      ctx.save();
      ctx.translate(Math.round(cx), Math.round(cy + 4 + bob));
      if (facingLeft) ctx.scale(-1, 1);
      ctx.beginPath();
      ctx.rect(-dw / 2, -dh * 0.14, dw, dh * 0.64);
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(dockAsset.source, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    } else {
      drawEntity(ctx, 'canoe_hull', cx, cy + 6 + bob, 54, { flip: facingLeft, shadow: false });
    }
  }

  function drawJomonSigil(ctx, sx, sy, radNow, rot, color, theme, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(sx, sy);

    ctx.fillStyle = 'rgba(255, 251, 235, 0.10)';
    ctx.beginPath(); ctx.arc(0, 0, radNow * 0.96, 0, Math.PI * 2); ctx.fill();

    // 1. 外周の環状列石（ストーンサークル・12本の立石）
    ctx.save();
    ctx.rotate(rot * 0.45);
    const stoneCount = 12;
    ctx.fillStyle = '#44403c';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < stoneCount; i++) {
      const a = (Math.PI * 2 / stoneCount) * i;
      const dist = radNow * 0.94;
      ctx.save();
      ctx.translate(Math.cos(a) * dist, Math.sin(a) * dist);
      ctx.rotate(a + Math.PI / 2);
      ctx.beginPath();
      ctx.roundRect(-4.5, -8, 9, 16, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // 2. 二重の縄目リング（撚り紐文様）
    ctx.save();
    ctx.rotate(-rot * 0.7);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.arc(0, 0, radNow * 0.80, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath(); ctx.arc(0, 0, radNow * 0.73, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 3. 縄文土器の渦巻文・S字隆起文
    ctx.save();
    ctx.rotate(rot);
    const spiralCount = (theme === 'flame' || theme === 'boar') ? 6 : 4;
    ctx.strokeStyle = '#fffbeb';
    ctx.lineWidth = 2.2;
    for (let s = 0; s < spiralCount; s++) {
      const baseA = (Math.PI * 2 / spiralCount) * s;
      const cx = Math.cos(baseA) * (radNow * 0.48);
      const cy = Math.sin(baseA) * (radNow * 0.48);
      ctx.beginPath();
      for (let t = 0; t <= 12; t++) {
        const ratio = t / 12;
        const rSp = ratio * (radNow * 0.22);
        const aSp = baseA + ratio * Math.PI * 3.2;
        const px = cx + Math.cos(aSp) * rSp;
        const py = cy + Math.sin(aSp) * rSp;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // 4. 中心の日時計状組石
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, radNow * 0.22, 0, Math.PI * 2); ctx.stroke();
    for (let r = 0; r < 8; r++) {
      const ra = (Math.PI * 2 / 8) * r;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ra) * (radNow * 0.12), Math.sin(ra) * (radNow * 0.12));
      ctx.lineTo(Math.cos(ra) * (radNow * 0.28), Math.sin(ra) * (radNow * 0.28));
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();
  }

  function drawVirtualJoystick(ctx, pointer) {
    if (!pointer || !pointer.active) return;
    const maxR = pointer.maxR || 54;
    const bx = pointer.startX;
    const by = pointer.startY;
    const kx = pointer.curX;
    const ky = pointer.curY;

    ctx.save();
    ctx.fillStyle = 'rgba(28, 25, 23, 0.36)';
    ctx.beginPath();
    ctx.arc(bx, by, maxR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(bx, by, maxR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(253, 230, 138, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(kx, ky);
    ctx.stroke();

    ctx.fillStyle = 'rgba(245, 158, 11, 0.72)';
    ctx.strokeStyle = '#fffbeb';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(kx, ky, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function renderFrame(ctx, state, W, H, getPortableCanoeMaxFuel, pointer = null) {
    const p = state.player, sec = state.elapsed;
    const zoom = getCameraZoom(W, H);
    const vW = W / zoom;
    const vH = H / zoom;

    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const camX = Math.floor(p.x - vW / 2 + shakeX);
    const camY = Math.floor(p.y - vH / 2 + shakeY);
    const sea = getSeaLevel(sec);
    const isAkahoya = sec >= 440 && sec < 520 && !state.akahoyaCleared;
    const isLate = sec >= 840;
    const isPostMid = sec >= 680 && sec < 840;
    const isMidAutumn = sec >= 520 && sec < 680;

    // ワールド座標系の描画開始（広視野ズーム適用）
    ctx.save();
    ctx.scale(zoom, zoom);

    World.renderTerrainChunks(ctx, camX, camY, vW, vH, sea, isAkahoya, isLate, isPostMid, isMidAutumn);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    World.renderWorldObjects(ctx, state, camX, camY, vW, vH, sea, isAkahoya, isLate);

    // オノゴロ決戦：淡路島・国生みの結界リング
    if (state.onogoroArena) {
      const ar = state.onogoroArena;
      const ax = ar.x - camX, ay = ar.y - camY;
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
      ctx.lineWidth = 6;
      ctx.setLineDash([18, 10]);
      ctx.lineDashOffset = -sec * 42;
      ctx.beginPath(); ctx.arc(ax, ay, ar.r, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 14;
      ctx.beginPath(); ctx.arc(ax, ay, ar.r + 8, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    if (state.lavaZones && state.lavaZones.length > 0) {
      for (const lz of state.lavaZones) {
        const sx = lz.x - camX, sy = lz.y - camY;
        if (sx < -lz.r - 20 || sx > vW + lz.r + 20 || sy < -lz.r - 20 || sy > vH + lz.r + 20) continue;
        const alpha = Math.min(1, lz.life / 0.6);
        const pulse = 1 + Math.sin(sec * 8 + lz.x) * 0.06;
        const rOut = lz.r * pulse;
        ctx.save();
        // 外周の黒曜石・焦土リム
        ctx.globalAlpha = 0.55 * alpha;
        ctx.fillStyle = '#451a03';
        ctx.beginPath(); ctx.arc(sx, sy, rOut * 1.06, 0, Math.PI * 2); ctx.fill();
        // マグマ層
        const grad = ctx.createRadialGradient(sx, sy, rOut * 0.12, sx, sy, rOut);
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.45, '#f97316');
        grad.addColorStop(1, '#9a3412');
        ctx.globalAlpha = 0.72 * alpha;
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(sx, sy, rOut, 0, Math.PI * 2); ctx.fill();
        // 放射状の溶岩亀裂
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.2;
        ctx.globalAlpha = 0.75 * alpha;
        for (let k = 0; k < 5; k++) {
          const ca = (lz.x * 0.03) + (Math.PI * 2 / 5) * k + Math.sin(sec * 2 + k) * 0.08;
          ctx.beginPath();
          ctx.moveTo(sx + Math.cos(ca) * (rOut * 0.18), sy + Math.sin(ca) * (rOut * 0.18));
          ctx.lineTo(sx + Math.cos(ca + 0.18) * (rOut * 0.55), sy + Math.sin(ca + 0.18) * (rOut * 0.55));
          ctx.lineTo(sx + Math.cos(ca - 0.05) * (rOut * 0.92), sy + Math.sin(ca - 0.05) * (rOut * 0.92));
          ctx.stroke();
        }
        // 沸き立つ火の粉
        for (let b = 0; b < 4; b++) {
          const ph = (sec * 2.2 + b * 0.27 + lz.y * 0.01) % 1;
          const ba = b * 1.7 + lz.x;
          const bx = sx + Math.cos(ba) * (rOut * 0.55 * (1 - ph * 0.3));
          const by = sy + Math.sin(ba) * (rOut * 0.4) - ph * 26;
          ctx.fillStyle = b % 2 === 0 ? '#fef08a' : '#fb923c';
          ctx.globalAlpha = (1 - ph) * alpha * 0.9;
          ctx.beginPath(); ctx.arc(bx, by, 3.2 * (1 - ph * 0.5), 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }

    for (const pk of state.pickups) {
      const sx = pk.x - camX, sy = pk.y - camY;
      if (sx < -30 || sx > vW + 30 || sy < -30 || sy > vH + 30) continue;
      const pkSprite = pk.type === 'shell' ? 'shell' : (pk.type === 'meat' ? 'meat' : 'acorn');
      const pkSize = pk.type === 'meat' ? 19 : 17;
      drawEntity(ctx, pkSprite, sx, sy, pkSize);
    }

    if (p.weapons.doki > 0) {
      const isEvo = state.evolutions.has('evo_doki');
      const cnt = isEvo ? 6 : Math.min(6, p.weapons.doki);
      const rad = isEvo ? 115 : 76 + p.weapons.doki * 6;
      for (let i = 0; i < cnt; i++) {
        const a = p.timers.dokiAngle + (Math.PI * 2 / cnt) * i;
        drawEntity(ctx, isEvo ? 'dogu_flame' : 'doki', (p.x + Math.cos(a) * rad) - camX, (p.y + Math.sin(a) * rad) - camY, isEvo ? 42 : 34);
      }
    }

    for (const de of state.dyingEnemies) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, de.life / (de.maxLife || 0.26));
      drawEntity(ctx, de.sprite, de.x - camX, de.y - camY, de.size, { rotation: de.rot, flash: true, shadow: false });
      ctx.restore();
    }

    const visibleEnemies = [];
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      const padX = e.futureKind === 'shinkansen' ? 180 : 0;
      if (Math.abs(e.x - p.x) < vW * 0.65 + padX && Math.abs(e.y - p.y) < vH * 0.65) {
        visibleEnemies.push(e);
      }
    }
    visibleEnemies.sort((a, b) => a.y - b.y);

    for (let i = 0; i < visibleEnemies.length; i++) {
      const e = visibleEnemies[i];
      const sx = e.x - camX, sy = e.y - camY;
      if (e.futureKind === 'shinkansen') {
        const d = e.dir || 1;
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(sx - d * 240, sy - 10);
        ctx.lineTo(sx + d * 60, sy - 10);
        ctx.moveTo(sx - d * 200, sy + 12);
        ctx.lineTo(sx + d * 40, sy + 12);
        ctx.stroke();
        // 破壊可能HPバー
        const barW = 110;
        const ratio = Math.max(0, e.hp / Math.max(1, e.maxHp));
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(sx - barW / 2, sy - 42, barW, 7);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(sx - barW / 2 + 1, sy - 41, (barW - 2) * ratio, 5);
        ctx.restore();
      }
      if (e.isByorei) {
        ctx.fillStyle = 'rgba(168, 85, 247, 0.14)';
        ctx.beginPath(); ctx.arc(sx, sy, 100, 0, Math.PI * 2); ctx.fill();
      }
      if (e.isWhale) {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.ellipse(sx, sy + 28, 115 + Math.sin(sec * 4) * 8, 34, 0, 0, Math.PI * 2); ctx.stroke();
      }
      if (e.isBoss && e.bossPhase === 'windup') {
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(e.chargeAng) * 420, sy + Math.sin(e.chargeAng) * 420);
        ctx.stroke();
      }
      if (e.isBoss || e.isElite) {
        const ringColor = e.isBoss ? 'rgba(250, 204, 21, 0.70)'
          : (e.isWhale ? 'rgba(56, 189, 248, 0.75)'
          : (e.isWhiteOrca ? 'rgba(248, 250, 252, 0.85)'
          : (e.isGoldenSeaLion ? 'rgba(250, 204, 21, 0.85)'
          : (e.isSuperRedBear ? 'rgba(239, 68, 68, 0.85)' : 'rgba(249, 115, 22, 0.72)'))));
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = e.isBoss || e.isWhale ? 4 : 2.5;
        ctx.beginPath(); ctx.arc(sx, sy, (e.isBoss ? 92 : (e.isWhale ? 108 : (e.isSuperRedBear ? 54 : 36))) + Math.sin(sec * 6) * 4, 0, Math.PI * 2); ctx.stroke();
      }

      const bob = Math.sin(sec * 8 + e.x * 0.05) * 2.5;
      // 通常エリートへの一律紫ティントを廃止（固有色のみ維持）
      let enemyTint = null;
      let enemyTintAlpha = 0.45;
      if (e.isSuperRedBear) { enemyTint = '#dc2626'; enemyTintAlpha = 0.55; }
      else if (e.isWhiteOrca) { enemyTint = '#f8fafc'; enemyTintAlpha = 0.62; }
      else if (e.isGoldenSeaLion) { enemyTint = '#facc15'; enemyTintAlpha = 0.50; }

      drawEntity(ctx, e.sprite, sx, sy, e.size, {
        flip: e.facingLeft,
        flash: e.flashTimer > 0,
        bob,
        tint: enemyTint,
        tintAlpha: enemyTintAlpha
      });

      if (e.isBoss || e.isElite || e.isWhale) {
        const bw = e.isBoss ? 140 : (e.isWhale ? 150 : (e.isSuperRedBear ? 84 : 56));
        ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(sx - bw / 2, sy - e.size * 0.56, bw, 7);
        ctx.fillStyle = e.isWhale ? '#38bdf8' : (e.isBoss || e.isSuperRedBear ? '#ef4444' : '#f97316');
        ctx.fillRect(sx - bw / 2, sy - e.size * 0.56, bw * Math.max(0, e.hp / e.maxHp), 7);
      }
    }

    const hasCustomDog = !!(ASSETS.jomon_dog && ASSETS.jomon_dog.isExternal);
    const isDogEvo = state.evolutions.has('evo_dog');
    for (const dog of state.dogs) {
      const dx = dog.x - camX, dy = dog.y - camY;
      const bob = Math.abs(Math.sin(dog.bobTimer)) * -3.5;

      ctx.strokeStyle = isDogEvo ? 'rgba(56, 189, 248, 0.85)' : 'rgba(253, 224, 71, 0.65)';
      ctx.lineWidth = isDogEvo ? 2.5 : 2;
      ctx.beginPath();
      ctx.ellipse(dx, dy + 13, isDogEvo ? 19 : 16, 6, 0, 0, Math.PI * 2);
      ctx.stroke();

      drawEntity(ctx, hasCustomDog ? 'jomon_dog' : 'wolf', dx, dy, Math.round((isDogEvo ? 62 : 54) * 0.85), {
        flip: dog.facingLeft,
        bob,
        tint: isDogEvo ? '#e0f2fe' : (!hasCustomDog ? '#d97706' : null),
        tintAlpha: isDogEvo ? 0.52 : 0.42
      });
    }

    for (const pr of state.projectiles) {
      const sx = pr.x - camX, sy = pr.y - camY;
      if (sx < -90 || sx > vW + 90 || sy < -90 || sy > vH + 90) continue;

      if (pr.kind === 'spirit_boar') {
        if (pr.trail && pr.trail.length > 0) {
          pr.trail.forEach((pt, idx) => {
            const ratio = (idx + 1) / (pr.trail.length + 1);
            ctx.save();
            ctx.globalAlpha = ratio * 0.42;
            drawEntity(ctx, 'boss_boar', pt.x - camX, pt.y - camY, 54 + ratio * 16, { flip: pr.vx < 0, shadow: false });
            ctx.restore();
          });
        }
        ctx.fillStyle = 'rgba(251, 146, 60, 0.25)';
        ctx.beginPath(); ctx.arc(sx, sy, 44, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(sx, sy, 36, 0, Math.PI * 2); ctx.stroke();
        drawEntity(ctx, 'boss_boar', sx, sy, 74, { flip: pr.vx < 0 });
        continue;
      }

      if (pr.kind === 'stone_axe') {
        const axeSize = pr.isSpiritMagic ? 56 : 40;
        if (ASSETS.proj_stone_axe && ASSETS.proj_stone_axe.isExternal) {
          if (pr.isSpiritMagic) {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
            ctx.beginPath(); ctx.arc(sx, sy, axeSize * 0.48, 0, Math.PI * 2); ctx.fill();
          }
          drawEntity(ctx, 'proj_stone_axe', sx, sy, axeSize, {
            rotation: pr.angle || 0,
            shadow: false,
            tint: pr.isSpiritMagic ? '#38bdf8' : null,
            tintAlpha: 0.42
          });
        } else {
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(pr.angle || 0);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(-16, -2.5, 32, 5);
          ctx.fillStyle = pr.isSpiritMagic ? '#38bdf8' : '#cbd5e1';
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(4, -12); ctx.lineTo(15, -8); ctx.lineTo(15, 8); ctx.lineTo(4, 12);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
        continue;
      }

      const projSpriteMap = {
        spear: 'proj_spear',
        evo_spear: 'proj_evo_spear',
        stone: 'proj_stone',
        arrow: 'proj_arrow',
        evo_bow: 'proj_evo_bow'
      };
      const projSizeMap = {
        spear: 42,
        evo_spear: 58,
        stone: pr.isSpiritMagic ? 30 : 22,
        arrow: 38,
        evo_bow: 48
      };
      const pKey = projSpriteMap[pr.kind];
      if (pKey && ASSETS[pKey] && ASSETS[pKey].isExternal) {
        const rot = pr.kind === 'stone' ? (sec * 16 + pr.x * 0.05) : (pr.angle || 0);
        const isJadeStone = pr.kind === 'stone' && pr.isSpiritMagic;
        if (isJadeStone) {
          ctx.fillStyle = 'rgba(74, 222, 128, 0.30)';
          ctx.beginPath(); ctx.arc(sx, sy, 16, 0, Math.PI * 2); ctx.fill();
        }
        drawEntity(ctx, pKey, sx, sy, projSizeMap[pr.kind] || 36, {
          rotation: rot,
          shadow: false,
          tint: isJadeStone ? '#4ade80' : null,
          tintAlpha: 0.58
        });
      } else {
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(pr.angle || 0);
        if (pr.kind === 'evo_spear') {
          ctx.fillStyle = '#38bdf8'; ctx.fillRect(-20, -3, 32, 6);
          ctx.fillStyle = '#fde047'; ctx.fillRect(10, -5, 14, 10);
        } else if (pr.kind === 'spear') {
          ctx.fillStyle = '#78350f'; ctx.fillRect(-12, -2, 18, 4);
          ctx.fillStyle = p.obsidianBuff > 0 ? '#38bdf8' : '#cbd5e1'; ctx.fillRect(6, -3, 8, 6);
        } else if (pr.kind === 'evo_bow') {
          ctx.fillStyle = '#e879f9'; ctx.fillRect(-16, -3, 26, 5);
          ctx.fillStyle = '#fde047'; ctx.fillRect(8, -4, 8, 8);
        } else if (pr.kind === 'arrow') {
          ctx.fillStyle = '#a855f7'; ctx.fillRect(-12, -2, 20, 3);
          ctx.fillStyle = '#4ade80'; ctx.fillRect(6, -3, 6, 5);
        } else {
          ctx.fillStyle = pr.isSpiritMagic ? '#34d399' : '#cbd5e1';
          ctx.beginPath(); ctx.arc(0, 0, pr.isSpiritMagic ? 7 : 5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }

    for (const ep of state.enemyProjectiles) {
      const sx = ep.x - camX, sy = ep.y - camY;
      if (sx < -40 || sx > vW + 40 || sy < -40 || sy > vH + 40) continue;

      if (ep.sprite && ASSETS[ep.sprite] && ASSETS[ep.sprite].isExternal) {
        drawEntity(ctx, ep.sprite, sx, sy, ep.size || 36, {
          rotation: ep.angle || 0,
          shadow: false,
          tint: '#ef4444',
          tintAlpha: 0.45
        });
      } else {
        const baseCol = ep.color || '#ef4444';
        ctx.fillStyle = baseCol;
        ctx.globalAlpha = 0.30;
        ctx.beginPath(); ctx.arc(sx, sy, ep.r * 1.7, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;

        ctx.fillStyle = baseCol;
        ctx.beginPath(); ctx.arc(sx, sy, ep.r, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = '#fffbeb';
        ctx.beginPath(); ctx.arc(sx, sy, Math.max(2.5, ep.r * 0.42), 0, Math.PI * 2); ctx.fill();
      }
    }

    // オノゴロ決戦：新幹線（予兆レール表示）
    if (state.shinkansenRuns && state.shinkansenRuns.length > 0) {
      for (const tr of state.shinkansenRuns) {
        if (tr.warnTimer <= 0) continue;
        const sy = tr.y - camY;
        const blink = 0.45 + 0.55 * Math.abs(Math.sin(sec * 18));
        ctx.save();
        ctx.globalAlpha = blink;
        ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
        ctx.fillRect(0, sy - 30, vW, 60);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3;
        ctx.setLineDash([20, 12]);
        ctx.beginPath(); ctx.moveTo(0, sy - 26); ctx.lineTo(vW, sy - 26); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, sy + 26); ctx.lineTo(vW, sy + 26); ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = 'bold 16px sans-serif';
        ctx.fillStyle = '#fef08a';
        ctx.fillText(tr.dir > 0 ? '⚠ 新幹線接近 >>>' : '<<< 新幹線接近 ⚠', vW / 2, sy);
        ctx.restore();
      }
    }

    // オノゴロ決戦：相棒主人公（ナギ＆ナミ共闘）
    if (state.partnerHero) {
      const ph = state.partnerHero;
      const phx = ph.x - camX, phy = ph.y - camY;
      const pCxTmp = vW / 2, pCyTmp = vH / 2;
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(pCxTmp, pCyTmp); ctx.lineTo(phx, phy); ctx.stroke();
      ctx.setLineDash([]);
      // 相棒がナミの場合、周囲に縄文土器 Lv.MAX（3個）を描画
      if (!ph.isBoy) {
        const orbR = 76;
        for (let o = 0; o < 3; o++) {
          const oa = (ph.dokiAngle || 0) + (Math.PI * 2 / 3) * o;
          drawEntity(ctx, 'doki', phx + Math.cos(oa) * orbR, phy + Math.sin(oa) * orbR, 30, { shadow: false });
        }
      }
      const pBob = Math.sin(ph.walkPhase || 0) * 3;
      drawEntity(ctx, ph.isBoy ? 'boy' : 'girl', phx, phy, 60, { flip: ph.facingLeft, bob: pBob, shadow: true });
      ctx.font = 'bold 11px sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(ph.isBoy ? 'ナギ (Lv.MAX)' : 'ナミ (Lv.MAX)', phx, phy - 38);
      ctx.restore();
    }

    const elevNow = getElevation(p.x / WORLD_SIZE, p.y / WORLD_SIZE);
    const canoeGearLv = p.weapons.canoe_gear || 0;
    const renderOnCanoe = p.canoeBuff > 0 || (canoeGearLv > 0 && elevNow < sea && !p.portableCanoeDepleted && p.portableCanoeFuel > 0);
    const pCx = vW / 2;
    const pCy = vH / 2;

    if (elevNow < sea && !renderOnCanoe) {
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(pCx, pCy + 20, 18 + (sec * 24) % 14, 7 + (sec * 10) % 6, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (p.weapons.armor > 0) {
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(pCx, pCy, 26, 0, Math.PI * 2); ctx.stroke();
    }
    if (p.obsidianBuff > 0) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(pCx, pCy, 31 + Math.sin(sec * 10) * 3, 0, Math.PI * 2); ctx.stroke();
    }
    if ((p.weapons.jade_barrier || 0) > 0 && p.jadeBarrierReady) {
      const rB = 36 + Math.sin(sec * 5) * 2.2;
      ctx.save();
      const gradB = ctx.createRadialGradient(pCx, pCy, rB * 0.35, pCx, pCy, rB);
      gradB.addColorStop(0, 'rgba(52, 211, 153, 0.04)');
      gradB.addColorStop(1, 'rgba(16, 185, 129, 0.28)');
      ctx.fillStyle = gradB;
      ctx.beginPath(); ctx.arc(pCx, pCy, rB, 0, Math.PI * 2); ctx.fill();
      // 回転する翡翠の八角結界リング
      ctx.strokeStyle = 'rgba(110, 231, 183, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const oa = sec * 1.4 + (Math.PI * 2 / 8) * i;
        const ox = pCx + Math.cos(oa) * (rB * 0.94);
        const oy = pCy + Math.sin(oa) * (rB * 0.94);
        if (i === 0) ctx.moveTo(ox, oy); else ctx.lineTo(ox, oy);
      }
      ctx.stroke();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(pCx, pCy, rB, 0, Math.PI * 2); ctx.stroke();
      for (let b = 0; b < 2; b++) {
        const ga = sec * 3.4 + b * Math.PI;
        const gx = pCx + Math.cos(ga) * rB;
        const gy = pCy + Math.sin(ga) * rB;
        ctx.fillStyle = '#34d399';
        ctx.beginPath(); ctx.arc(gx, gy, 6.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ecfdf5';
        ctx.beginPath(); ctx.arc(gx, gy, 3.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    const selChar = UI.getSelectedChar();
    const canoeSpriteKey = selChar === 'girl' ? 'girl_canoe' : 'boy_canoe';
    const hasCustomCanoeSprite = renderOnCanoe && !!(ASSETS[canoeSpriteKey] && ASSETS[canoeSpriteKey].isExternal);

    ctx.save();
    if (p.invuln > 0 && Math.floor(sec * 20) % 2 === 0) ctx.globalAlpha = 0.45;
    const playerTint = p.poisonTimer > 0 ? { tint: '#a855f7', tintAlpha: 0.55 } : {};

    if (hasCustomCanoeSprite) {
      const canoeBob = Math.sin(sec * 7) * 2.2;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(pCx, pCy + 18, 40 + (sec * 18) % 12, 12 + (sec * 6) % 4, 0, 0, Math.PI * 2);
      ctx.stroke();

      drawEntity(ctx, canoeSpriteKey, pCx, pCy, 82, {
        flip: p.facingLeft,
        bob: canoeBob,
        shadow: false,
        ...playerTint
      });
    } else {
      const pSize = (ASSETS[selChar] && ASSETS[selChar].isExternal) ? 58 : 46;
      const canoeBob = renderOnCanoe ? Math.sin(sec * 7) * 2 : 0;
      const walkBob = p.walkTimer > 0 && !renderOnCanoe ? Math.abs(Math.sin(p.walkTimer * 2)) * -4 : canoeBob;

      drawEntity(ctx, selChar, pCx, pCy - (renderOnCanoe ? 6 : 0), pSize, {
        flip: p.facingLeft,
        bob: walkBob,
        shadow: !renderOnCanoe,
        ...playerTint
      });

      if (renderOnCanoe) {
        drawPlayerCanoeFallback(ctx, pCx, pCy, p.facingLeft, sec);
      }
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(pCx - 24, pCy + 32, 48, 6);
    ctx.fillStyle = p.poisonTimer > 0 ? '#a855f7' : '#22c55e';
    ctx.fillRect(pCx - 24, pCy + 32, 48 * Math.max(0, p.hp / p.maxHp), 6);

    let dmgRendered = 0;
    for (const ef of state.effects) {
      if (ef.type === 'dmg') {
        if (dmgRendered >= 22) continue;
        dmgRendered++;
        ctx.font = 'bold 14px sans-serif'; ctx.fillStyle = ef.color;
        ctx.fillText(ef.text, ef.x - camX, ef.y - camY - (0.45 - ef.life) * 24);
      } else if (ef.type === 'spear_thrust') {
        const progress = 1 - Math.max(0, ef.life / (ef.maxLife || 0.24));
        const thrustRatio = Math.sin(Math.min(1, progress) * Math.PI * 0.85);
        const lenNow = ef.reach * (0.35 + 0.65 * thrustRatio);
        const sx1 = ef.x1 - camX, sy1 = ef.y1 - camY;
        const sx2 = sx1 + Math.cos(ef.angle) * lenNow;
        const sy2 = sy1 + Math.sin(ef.angle) * lenNow;
        const alpha = Math.max(0, Math.min(1, (ef.life / (ef.maxLife || 0.24)) * 1.4));

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = ef.isEnemy
          ? 'rgba(239, 68, 68, 0.34)'
          : (ef.isEvo ? 'rgba(56, 189, 248, 0.42)' : 'rgba(253, 224, 71, 0.30)');
        ctx.lineWidth = ef.width * 1.1;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sx1, sy1); ctx.lineTo(sx2, sy2); ctx.stroke();

        const spKey = ef.isEvo ? 'proj_evo_spear' : 'proj_spear';
        const spAsset = ASSETS[spKey];
        if (spAsset && spAsset.isExternal) {
          const midX = (sx1 + sx2) * 0.5;
          const midY = (sy1 + sy2) * 0.5;
          const srcToDraw = ef.isEnemy
            ? (getTintedSource(spKey, '#ef4444', 0.45) || spAsset.source)
            : (ef.isEvo ? (getTintedSource(spKey, '#38bdf8', 0.35) || spAsset.source) : spAsset.source);
          ctx.save();
          ctx.translate(midX, midY);
          ctx.rotate(ef.angle);
          const spLen = Math.max(64, lenNow * 1.05);
          const spThick = Math.max(36, ef.width * 1.15);
          ctx.drawImage(srcToDraw, -spLen * 0.45, -spThick * 0.5, spLen, spThick);
          ctx.restore();
        }

        ctx.strokeStyle = ef.isEnemy ? '#fca5a5' : (ef.isEvo ? '#38bdf8' : '#fde68a');
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(sx2, sy2, 10 + progress * 16, ef.width * 0.65, ef.angle, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (ef.type === 'sword_slash') {
        const progress = 1 - Math.max(0, ef.life / (ef.maxLife || 0.26));
        const sx = ef.x - camX, sy = ef.y - camY;
        const startA = ef.angle - ef.halfArc;
        const endA = ef.angle + ef.halfArc;
        const curBladeA = startA + (endA - startA) * Math.min(1, progress * 1.25);

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, 1 - progress * 0.85));
        ctx.fillStyle = ef.isEvo ? 'rgba(56, 189, 248, 0.26)' : 'rgba(251, 191, 36, 0.24)';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.arc(sx, sy, ef.radius, startA, curBladeA);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = ef.isEvo ? '#38bdf8' : '#fffbeb';
        ctx.lineWidth = ef.isEvo ? 6 : 4.5;
        ctx.beginPath();
        ctx.arc(sx, sy, ef.radius, startA, curBladeA);
        ctx.stroke();

        const swAsset = ASSETS.icon_sword;
        if (swAsset && swAsset.isExternal) {
          const swSrc = ef.isEvo ? (getTintedSource('icon_sword', '#38bdf8', 0.45) || swAsset.source) : swAsset.source;
          const bladeCnt = ef.isEvo ? 4 : 1;
          for (let b = 0; b < bladeCnt; b++) {
            const ba = curBladeA + (Math.PI * 2 / bladeCnt) * b;
            const bx = sx + Math.cos(ba) * (ef.radius * 0.68);
            const by = sy + Math.sin(ba) * (ef.radius * 0.68);
            ctx.save();
            ctx.translate(bx, by);
            ctx.rotate(ba + Math.PI * 0.25);
            const bSize = ef.isEvo ? 68 : 54;
            ctx.drawImage(swSrc, -bSize / 2, -bSize / 2, bSize, bSize);
            ctx.restore();
          }
        }
        ctx.restore();
      } else if (ef.type === 'omiwatari_crack') {
        const progress = 1 - Math.max(0, ef.life / (ef.maxLife || 0.48));
        const sx1 = ef.x1 - camX, sy1 = ef.y1 - camY;
        const sx2 = ef.x2 - camX, sy2 = ef.y2 - camY;
        const ext = Math.min(1, progress * 1.75);
        const curX = sx1 + (sx2 - sx1) * ext;
        const curY = sy1 + (sy2 - sy1) * ext;
        const dx = curX - sx1, dy = curY - sy1;
        const len = Math.hypot(dx, dy);
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - progress * 0.85);
        // 氷の裂け目オーラ
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx1, sy1);
        const segs = 7;
        const perpX = len > 0 ? -dy / len : 0, perpY = len > 0 ? dx / len : 0;
        const pts = [{ x: sx1, y: sy1 }];
        for (let s = 1; s <= segs; s++) {
          const t = s / segs;
          const jit = (s === segs) ? 0 : ((s % 2 === 0 ? 1 : -1) * 11);
          const px = sx1 + dx * t + perpX * jit;
          const py = sy1 + dy * t + perpY * jit;
          pts.push({ x: px, y: py });
          ctx.lineTo(px, py);
        }
        ctx.stroke();
        // 氷柱の突起（御神渡りの氷稜）
        for (let s = 1; s < pts.length; s++) {
          const pt = pts[s];
          const side = s % 2 === 0 ? 1 : -1;
          const h = 14 + (s % 3) * 6;
          ctx.fillStyle = s % 2 === 0 ? 'rgba(186, 230, 253, 0.85)' : 'rgba(125, 211, 252, 0.78)';
          ctx.beginPath();
          ctx.moveTo(pt.x - 5, pt.y);
          ctx.lineTo(pt.x + perpX * side * 6, pt.y - h);
          ctx.lineTo(pt.x + 5, pt.y);
          ctx.closePath();
          ctx.fill();
        }
        ctx.strokeStyle = '#f0f9ff';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s].x, pts[s].y);
        ctx.stroke();
        ctx.restore();
      } else if (ef.type === 'trunk_sweep') {
        const progress = 1 - Math.max(0, ef.life / (ef.maxLife || 0.28));
        const sx = ef.x - camX, sy = ef.y - camY;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - progress * 0.88);
        const curRad = ef.radius * (0.42 + progress * 0.68);
        const grad = ctx.createRadialGradient(sx, sy, curRad * 0.2, sx, sy, curRad);
        grad.addColorStop(0, 'rgba(186, 230, 253, 0.05)');
        grad.addColorStop(0.7, 'rgba(125, 211, 252, 0.34)');
        grad.addColorStop(1, 'rgba(224, 242, 254, 0.55)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.arc(sx, sy, curRad, ef.angle - ef.halfArc, ef.angle + ef.halfArc);
        ctx.closePath();
        ctx.fill();
        // 多重の烈風アーク
        for (let ring = 0; ring < 3; ring++) {
          ctx.strokeStyle = ring === 0 ? '#ffffff' : (ring === 1 ? '#bae6fd' : '#38bdf8');
          ctx.lineWidth = ring === 0 ? 5.5 : 3.5;
          ctx.beginPath();
          ctx.arc(sx, sy, curRad * (1 - ring * 0.14), ef.angle - ef.halfArc * (1 - ring * 0.08), ef.angle + ef.halfArc * (1 - ring * 0.08));
          ctx.stroke();
        }
        // 太古の牙アイコンを弧に沿ってスイープ描画
        const tuskAsset = ASSETS.icon_trunk;
        if (tuskAsset && tuskAsset.isExternal) {
          const sweepAng = (ef.angle - ef.halfArc * 0.65) + (ef.halfArc * 1.3) * Math.min(1, progress * 1.35);
          const tx = sx + Math.cos(sweepAng) * (curRad * 0.72);
          const ty = sy + Math.sin(sweepAng) * (curRad * 0.72);
          ctx.save();
          ctx.translate(tx, ty);
          ctx.rotate(sweepAng + Math.PI * 0.25);
          ctx.drawImage(tuskAsset.source, -26, -26, 52, 52);
          ctx.restore();
        }
        ctx.restore();
      } else if (ef.type === 'boss_aoe') {
        const progress = 1 - Math.max(0, ef.life / (ef.maxLife || 0.85));
        const sx = ef.x - camX, sy = ef.y - camY;
        const col = ef.color || '#ef4444';
        ctx.save();
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.arc(sx, sy, ef.r, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.16 + progress * 0.22;
        ctx.beginPath(); ctx.arc(sx, sy, ef.r * Math.max(0.1, progress), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (ef.type === 'boss_laser_warn') {
        const pulse = 0.45 + 0.4 * Math.sin((ef.life || 0) * 28);
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.strokeStyle = ef.color || '#e879f9';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(ef.x1 - camX, ef.y1 - camY);
        ctx.lineTo(ef.x2 - camX, ef.y2 - camY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (ef.type === 'boss_aura') {
        const alpha = Math.max(0, Math.min(1, ef.life / (ef.maxLife || 0.85)));
        const sx = ef.x - camX, sy = ef.y - camY;
        const scale = 1.0 + (1 - alpha) * 0.65;
        ctx.save();
        ctx.globalAlpha = alpha * 0.65;
        drawEntity(ctx, ef.sprite, sx, sy, ef.size * scale, { shadow: false, tint: '#ef4444', tintAlpha: 0.75 });
        ctx.restore();
      } else if (ef.type === 'ring') {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, ef.life * 1.6));
        const radNow = ef.r * (1.1 - ef.life);
        const rx = ef.x - camX, ry = ef.y - camY;
        ctx.strokeStyle = ef.color; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(rx, ry, radNow, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 251, 235, 0.75)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(rx, ry, Math.max(4, radNow * 0.88), 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (ef.type === 'jomon_sigil' || ef.type === 'sigil') {
        const alpha = Math.max(0, Math.min(1, ef.life / (ef.maxLife || 0.82)));
        const sx = ef.x - camX, sy = ef.y - camY;
        const radNow = ef.r * (1.12 - alpha * 0.35);
        drawJomonSigil(ctx, sx, sy, radNow, ef.rot || 0, ef.color || '#fbbf24', ef.theme || 'boar', alpha * 0.9);
      } else if (ef.type === 'laser') {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, ef.life * 2.4));
        ctx.strokeStyle = 'rgba(232, 121, 249, 0.35)'; ctx.lineWidth = 24;
        ctx.beginPath(); ctx.moveTo(ef.x1 - camX, ef.y1 - camY); ctx.lineTo(ef.x2 - camX, ef.y2 - camY); ctx.stroke();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)'; ctx.lineWidth = 11;
        ctx.beginPath(); ctx.moveTo(ef.x1 - camX, ef.y1 - camY); ctx.lineTo(ef.x2 - camX, ef.y2 - camY); ctx.stroke();
        ctx.strokeStyle = '#fdf4ff'; ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.moveTo(ef.x1 - camX, ef.y1 - camY); ctx.lineTo(ef.x2 - camX, ef.y2 - camY); ctx.stroke();
        ctx.restore();
      } else if (ef.type === 'spark' || ef.type === 'mote') {
        const alpha = Math.max(0, Math.min(1, ef.life / (ef.maxLife || 0.5)));
        const sx = ef.x - camX, sy = ef.y - camY;
        const rad = ef.size || 4;
        ctx.save();
        ctx.globalAlpha = alpha * 0.32;
        ctx.fillStyle = ef.color;
        ctx.beginPath(); ctx.arc(sx, sy, rad * 1.9, 0, Math.PI * 2); ctx.fill();

        ctx.globalAlpha = alpha;
        ctx.beginPath(); ctx.arc(sx, sy, rad, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (ef.type === 'dogu_cast') {
        const alpha = Math.max(0, Math.min(1, ef.life / (ef.maxLife || 0.85) * 1.35));
        const sx = ef.x - camX, sy = ef.y - camY;
        ctx.save();
        ctx.globalAlpha = alpha * 0.35;
        ctx.fillStyle = ef.color || '#38bdf8';
        ctx.beginPath(); ctx.arc(sx, sy, 36, 0, Math.PI * 2); ctx.fill();

        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#fffbeb';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(sx, sy, 28, 0, Math.PI * 2); ctx.stroke();

        ctx.strokeStyle = ef.color || '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(sx, sy, 23, 0, Math.PI * 2); ctx.stroke();

        drawEntity(ctx, ef.sprite, sx, sy, 44, { shadow: false });
        ctx.font = 'bold 11px sans-serif';
        ctx.fillStyle = '#fffbeb';
        ctx.fillText(ef.name, sx, sy - 29);
        ctx.restore();
      }
    }

    // ワールド座標系のズームを解除し、スクリーン座標系（天候・仮想スティック）を描画
    ctx.restore();

    if (isAkahoya) {
      ctx.fillStyle = 'rgba(180, 83, 9, 0.18)'; ctx.fillRect(0, 0, W, H);
      for (const wp of state.weatherParticles) {
        ctx.fillStyle = wp.size > 3.5 ? '#fb923c' : '#a8a29e';
        ctx.fillRect(wp.x, wp.y, wp.size, wp.size);
      }
    } else if (isLate || sec < 120) {
      if (isLate) { ctx.fillStyle = 'rgba(15, 23, 42, 0.22)'; ctx.fillRect(0, 0, W, H); }
      ctx.fillStyle = 'rgba(248, 250, 252, 0.75)';
      for (const wp of state.weatherParticles) ctx.fillRect(wp.x, wp.y, wp.size, wp.size);
    } else if (isPostMid) {
      ctx.fillStyle = 'rgba(203, 213, 225, 0.42)';
      for (const wp of state.weatherParticles) ctx.fillRect(wp.x, wp.y, wp.size, wp.size);
    } else if (isMidAutumn) {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
      for (const wp of state.weatherParticles) ctx.fillRect(wp.x, wp.y, wp.size + 1, wp.size);
    }

    drawVirtualJoystick(ctx, pointer);
  }

  return { renderFrame };
})();
