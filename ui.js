// =========================================================================
// ui.js : 画面UI・起動プロローグ・装備HUDスロット・図鑑・祭壇・ミニマップ
// =========================================================================
window.JomonUI = (() => {
  const {
    WORLD_SIZE, MURAS, NATURAL_LANDMARKS, DOGU_DEFS, MAX_DOGU_LV, REGION_BOSS_DEFS, ONOGORO_DEF, ENDING_DEFS, CHARMS, UPGRADE_POOL, EVOLUTIONS, REGION_LORE, REGION_BONUSES,
    DIFFICULTY_TIERS,
    getMuraGroupRegion, isRegionConquered, getEquipmentMaxLevel, getKaizukaInfo, getActiveDifficultyConfig,
    saveData, save, exportSaveCode, importSaveCode, resetAllSaveData, getElevation, getSeaLevel, getMuraState
  } = window.JomonData;
  const Audio = window.JomonAudio;
  const { ASSETS, drawEntity, renderStoryIllustration } = window.JomonAssets;

  // 草創期（0秒出現）の旅立ち拠点候補（6ヶ所）
  const REGIONAL_HUB_IDS = [
    'odai', 'inokashira', 'hoshigato', 'taishakukyo', 'kamikuroiwa', 'sozudai'
  ];

  const REGION_ORDER = [
    '北海道', '東北', '関東', '北陸', '中部', '東海', '近畿', '中国', '四国', '九州', '沖縄'
  ];

  // 装備スロットカテゴリ定義（上段5枠：武器・相棒 / 下段5枠：補助・防具・どんぐり）
  const WEAPON_SLOT_IDS = ['spear', 'sword', 'axe', 'sling', 'doki', 'bow', 'dog', 'lava', 'omiwatari', 'trunk'];
  const GEAR_SLOT_IDS = ['canoe_gear', 'boots', 'mask', 'armor', 'acorn', 'jade_barrier', 'daita_armlet', 'purify_bell'];
  const MAX_EQUIP_SLOTS = 5;

  const EQUIP_ICON_MAP = {
    spear: 'icon_spear',
    sword: 'icon_sword',
    axe: 'proj_stone_axe',
    sling: 'icon_sling',
    doki: 'doki',
    evo_doki: 'dogu_flame',
    bow: 'icon_bow',
    dog: 'jomon_dog',
    lava: 'icon_lava',
    omiwatari: 'icon_omiwatari',
    trunk: 'icon_trunk',
    canoe_gear: 'icon_canoe_gear',
    boots: 'icon_boots',
    mask: 'icon_mask',
    armor: 'icon_armor',
    acorn: 'icon_acorn_dango',
    jade_barrier: 'icon_jade_barrier',
    daita_armlet: 'icon_daita_armlet',
    purify_bell: 'icon_purify_bell'
  };

  let selectedChar = 'boy';
  let gameSpeed = 1;
  let bannerTimer = null;
  let eraToastTimer = null;
  let majorCutinTimer = null;
  let lastEquipSig = '';

  const keys = {};
  let kbChoiceEls = [];
  let kbChoiceIndex = 0;

  function getSelectedChar() { return selectedChar; }
  function getGameSpeed() { return gameSpeed; }
  function clearMoveKeys() { Object.keys(keys).forEach(k => { keys[k] = false; }); }

  function syncSpeedButtons() {
    const btn = document.getElementById('speedToggleBtn');
    if (!btn) return;
    btn.textContent = gameSpeed === 2 ? '速度×2' : '速度×1';
    btn.classList.toggle('active', gameSpeed === 2);
  }

  function setGameSpeed(spd) {
    gameSpeed = spd === 2 ? 2 : 1;
    syncSpeedButtons();
    showBanner(gameSpeed === 2 ? 'ゲーム速度：×2' : 'ゲーム速度：×1', 1500);
  }

  function toggleGameSpeed() {
    setGameSpeed(gameSpeed === 2 ? 1 : 2);
  }

  function clearKbChoices() {
    kbChoiceEls.forEach(el => el.classList.remove('kb-selected'));
    kbChoiceEls = [];
    kbChoiceIndex = 0;
  }

  function updateKbHighlight() {
    kbChoiceEls.forEach((el, i) => {
      const active = i === kbChoiceIndex;
      el.classList.toggle('kb-selected', active);
      if (active) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }

  function registerKbChoices(els) {
    clearKbChoices();
    kbChoiceEls = Array.from(els || []).filter(Boolean);
    kbChoiceIndex = 0;
    if (kbChoiceEls.length > 0) updateKbHighlight();
  }

  function showBanner(msg, ms = 3200) {
    const el = document.getElementById('eventBanner');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => el.classList.add('hidden'), ms);
  }

  function showEraToast(msg, ms = 4200) {
    const el = document.getElementById('eraToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(eraToastTimer);
    eraToastTimer = setTimeout(() => el.classList.add('hidden'), ms);
  }

  function showMajorCutin(kicker, title, sub = '', isBoss = false, ms = 3200) {
    const el = document.getElementById('majorCutin');
    if (!el) return;
    const banner = document.getElementById('eventBanner');
    if (banner) {
      banner.classList.add('hidden');
      clearTimeout(bannerTimer);
    }
    document.getElementById('cutinKicker').textContent = kicker;
    document.getElementById('cutinTitle').textContent = title;
    const subEl = document.getElementById('cutinSub');
    subEl.textContent = sub;
    subEl.style.display = sub ? 'block' : 'none';
    el.classList.toggle('boss-cutin', !!isBoss);
    el.classList.remove('hidden');
    clearTimeout(majorCutinTimer);
    majorCutinTimer = setTimeout(() => el.classList.add('hidden'), ms);
  }

  function openRegionConquestModal(regionName, onClosed) {
    const lore = REGION_LORE[regionName] || {
      title: `${regionName}の縄文文化`,
      desc: `${regionName}地方の全ムラを制覇しました。`
    };
    clearMoveKeys();
    Audio.seMuraFound();
    showMajorCutin('REGION CONQUERED', `【${regionName}地方】全ムラ制覇！`, lore.title, false, 3400);

    const regBonus = REGION_BONUSES[regionName];
    document.getElementById('regConqName').textContent = `${regionName}地方 全ムラ制覇！`;
    document.getElementById('regConqSubtitle').textContent = lore.title;
    document.getElementById('regConqDesc').textContent = lore.desc;
    const bonusEl = document.getElementById('regConqBonus');
    if (bonusEl) {
      bonusEl.textContent = regBonus ? `🎁 制覇ボーナス：${regBonus.label} 解放！` : '';
    }

    const modal = document.getElementById('regionConquestScreen');
    const closeBtn = document.getElementById('closeRegionConquestBtn');
    closeBtn.onclick = () => {
      modal.classList.add('hidden');
      clearKbChoices();
      if (typeof onClosed === 'function') onClosed();
    };
    modal.classList.remove('hidden');
    registerKbChoices([closeBtn]);
  }

  function getEraInfo(sec) {
    if (sec < 100) return { name: '縄文草創期', bc: Math.round(11000 - sec * 10) };
    if (sec < 200) return { name: '縄文早期', bc: Math.round(11000 - sec * 10) };
    if (sec < 440) return { name: '縄文前期（縄文海進）', bc: Math.round(11000 - sec * 10) };
    if (sec < 520) return { name: '鬼界アカホヤ大噴火', bc: Math.round(11000 - sec * 10) };
    if (sec < 680) return { name: '縄文中期', bc: Math.round(11000 - sec * 10) };
    if (sec < 840) return { name: '縄文後期', bc: Math.round(11000 - sec * 10) };
    return { name: '縄文晩期', bc: Math.round(11000 - sec * 10) };
  }

  function selectChar(charKey) {
    selectedChar = charKey;
    document.getElementById('charBoyCard').classList.toggle('selected', charKey === 'boy');
    document.getElementById('charGirlCard').classList.toggle('selected', charKey === 'girl');
  }

  function renderCharPreviewInto(containerId, charKey) {
    const box = document.getElementById(containerId);
    if (!box) return;
    box.innerHTML = '';
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const cctx = c.getContext('2d');
    if (ASSETS[charKey] && ASSETS[charKey].isExternal) {
      drawEntity(cctx, charKey, 32, 34, 54, { shadow: false });
    } else {
      cctx.fillStyle = charKey === 'boy' ? '#38bdf8' : '#f472b6';
      cctx.beginPath(); c.getContext('2d').arc(32, 34, 18, 0, Math.PI * 2); cctx.fill();
    }
    box.appendChild(c);
  }

  function refreshPreviewIcons() {
    renderCharPreviewInto('charBoyPreview', 'boy');
    renderCharPreviewInto('charGirlPreview', 'girl');
  }

  function refreshSpawnMuraSelect() {
    const sel = document.getElementById('spawnMuraSelect');
    if (!sel) return;
    const prevVal = sel.value;
    sel.innerHTML = '';

    const unlockedHubs = MURAS.filter(
      m => REGIONAL_HUB_IDS.includes(m.id) && (m.id === 'odai' || saveData.discoveredMuras.includes(m.id))
    );

    unlockedHubs.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = `${m.name} (${getMuraGroupRegion(m)})`;
      sel.appendChild(opt);
    });

    if (prevVal && Array.from(sel.options).some(o => o.value === prevVal)) {
      sel.value = prevVal;
    } else {
      sel.value = 'odai';
    }
  }

  function refreshTitleDoguSelect() {
    const box = document.getElementById('titleDoguSelectBox');
    const sel = document.getElementById('titleDoguSelect');
    if (!box || !sel) return;

    const unlockedDogus = DOGU_DEFS.filter(d => (saveData.doguLevels[d.id] || 0) > 0);
    if (unlockedDogus.length === 0) {
      box.classList.add('hidden');
      sel.innerHTML = '';
      return;
    }

    box.classList.remove('hidden');
    sel.innerHTML = '';
    unlockedDogus.forEach(d => {
      const lv = saveData.doguLevels[d.id] || 1;
      const opt = document.createElement('option');
      opt.value = d.id;
      opt.textContent = `${d.name} Lv.${lv}${lv >= MAX_DOGU_LV ? ' (MAX)' : ''}`;
      sel.appendChild(opt);
    });

    const cur = saveData.equippedDogu && unlockedDogus.some(d => d.id === saveData.equippedDogu)
      ? saveData.equippedDogu
      : unlockedDogus[0].id;
    sel.value = cur;
    if (saveData.equippedDogu !== cur) {
      saveData.equippedDogu = cur;
      save();
    }

    sel.onchange = () => {
      saveData.equippedDogu = sel.value;
      save();
      Audio.seDoguMagic(sel.value);
    };
  }

  function refreshTitleDifficultySelect() {
    const sel = document.getElementById('titleDifficultySelect');
    if (!sel) return;
    const kLv = getKaizukaInfo().lv;
    const active = getActiveDifficultyConfig();
    sel.innerHTML = '';

    DIFFICULTY_TIERS.forEach(d => {
      const unlocked = kLv >= d.minKaizukaLv;
      const opt = document.createElement('option');
      opt.value = String(d.id);
      opt.disabled = !unlocked;
      opt.textContent = unlocked
        ? `${d.name} — ${d.desc}`
        : `🔒 ${d.name}（貝塚Lv.${d.minKaizukaLv}で解放）`;
      sel.appendChild(opt);
    });

    sel.value = String(active.id);
    if (saveData.selectedDifficulty !== active.id) {
      saveData.selectedDifficulty = active.id;
      save();
    }
    sel.onchange = () => {
      saveData.selectedDifficulty = Number(sel.value) || 0;
      save();
    };
  }

  function renderTitle() {
    const onoBadge = document.getElementById('titleOnogoroBadge');
    if (onoBadge) onoBadge.classList.toggle('hidden', !saveData.onogoroDefeated);
    refreshSpawnMuraSelect();
    refreshTitleDoguSelect();
    refreshTitleDifficultySelect();
    refreshPreviewIcons();
  }

  function renderOpening() {
    const modal = document.getElementById('openingScreen');
    const storyEl = document.getElementById('openingStoryText');
    const btn = document.getElementById('startJourneyBtn');
    if (!modal || !storyEl || !btn) return;

    renderStoryIllustration('openingVisualCanvas', 'prologue');
    storyEl.textContent =
      `最後のナウマンゾウが倒れ、氷河期の恵みが尽きた大地──。\n` +
      `飢えと吹雪を生き抜いた旧石器の狩人が、旅の果てに辿り着いた北のムラ。\n\n` +
      `そこは火を囲み、土器を焼く、“縄文”の始まりのムラであった。\n` +
      `――あなたは縄文の化身として、一万年の時と自然の荒波を越える。`;

    try {
      Audio.init();
      Audio.setMode('title');
      Audio.startBgm();
    } catch (e) {}

    btn.onclick = () => {
      Audio.init();
      Audio.seMuraFound();
      modal.classList.add('hidden');
      clearKbChoices();
      document.getElementById('titleScreen').classList.remove('hidden');
      renderTitle();
    };

    modal.classList.remove('hidden');
    registerKbChoices([btn]);
  }

  function renderKaizukaVisual(lv) {
    const c = document.getElementById('kaizukaCanvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    const w = c.width, h = c.height;
    ctx.clearRect(0, 0, w, h);

    // 地面
    ctx.fillStyle = '#3f2e21';
    ctx.fillRect(0, h - 16, w, 16);
    ctx.fillStyle = '#4d7c0f';
    ctx.fillRect(0, h - 19, w, 3);

    // 貝塚の土盛り（縦長キャンバスに合わせて高さ・幅が成長）
    const moundW = 36 + lv * 6.0;
    const moundH = 12 + lv * 5.2;
    ctx.fillStyle = '#786858';
    ctx.beginPath();
    ctx.ellipse(w / 2, h - 16, moundW / 2, moundH, 0, Math.PI, 0);
    ctx.fill();

    // 周囲の住居・土器・土偶・かがり火
    if (lv >= 5) drawEntity(ctx, 'hut', 18, h - 25, 26, { shadow: false });
    if (lv >= 7) drawEntity(ctx, 'hut', w - 18, h - 25, 26, { shadow: false });
    if (lv >= 3) drawEntity(ctx, 'doki', w - 16, h - 20, 18, { shadow: false });
    if (lv >= 8) drawEntity(ctx, 'dogu_shakoki', 16, h - 20, 20, { shadow: false });
    if (lv >= 10) drawEntity(ctx, 'fire', w / 2, h - 20 - moundH, 18, { shadow: false });

    // 貝殻を縦に高くピラミッド状に積み上げる
    const rows = Math.min(6, 1 + Math.floor((lv + 1) / 2));
    for (let r = 0; r < rows; r++) {
      const cntInRow = Math.max(1, (rows - r) + Math.floor(lv / 3));
      const spacing = 11;
      const startX = w / 2 - ((cntInRow - 1) * spacing) / 2;
      const sy = h - 21 - r * 10;
      for (let i = 0; i < cntInRow; i++) {
        drawEntity(ctx, 'shell', startX + i * spacing, sy, 13, { shadow: false });
      }
    }
  }

  function renderShop() {
    const totalCumul = Math.max(saveData.totalDeposited || 0, saveData.shells || 0);
    const usedShells = Math.max(0, totalCumul - (saveData.shells || 0));
    const cumulEl = document.getElementById('shopCumulShells');
    const usedEl = document.getElementById('shopUsedShells');
    if (cumulEl) cumulEl.textContent = totalCumul.toLocaleString();
    if (usedEl) usedEl.textContent = usedShells.toLocaleString();
    document.getElementById('shopShells').textContent = (saveData.shells || 0).toLocaleString();

    const kInfo = getKaizukaInfo(totalCumul);
    const lvBadge = document.getElementById('kaizukaLvBadge');
    const titleTxt = document.getElementById('kaizukaTitleText');
    const nextTxt = document.getElementById('kaizukaNextText');
    const progBar = document.getElementById('kaizukaProgBar');
    if (lvBadge) lvBadge.textContent = `Lv.${kInfo.lv}`;
    if (titleTxt) titleTxt.textContent = kInfo.title;
    if (nextTxt) {
      nextTxt.textContent = kInfo.nextMin
        ? `次Lvまであと ${Math.max(0, kInfo.nextMin - kInfo.total).toLocaleString()}枚`
        : `最大Lv到達！`;
    }
    if (progBar) progBar.style.width = `${Math.round(kInfo.progress * 100)}%`;
    renderKaizukaVisual(kInfo.lv);

    const list = document.getElementById('shopList');
    list.innerHTML = '';

    const items = [
      { key: 'atk', name: '攻撃力強化', lv: saveData.upgrades.atk || 0, max: 10, cost: (lv) => 50 + lv * 100, desc: '全攻撃力 +15%/Lv' },
      { key: 'hp', name: '最大HP強化', lv: saveData.upgrades.hp || 0, max: 10, cost: (lv) => 50 + lv * 100, desc: '最大HP +20/Lv' },
      { key: 'spd', name: '移動速度強化', lv: saveData.upgrades.spd || 0, max: 8, cost: (lv) => 50 + lv * 100, desc: '移動速度 +2.5%/Lv' },
      { key: 'mag', name: '回収範囲強化', lv: saveData.upgrades.mag || 0, max: 8, cost: (lv) => 50 + lv * 100, desc: '吸引範囲 +12%/Lv' },
      { key: 'rerollLv', name: '能力振り直し', lv: saveData.rerollLv || 0, max: 5, cost: (lv) => 500 + lv * 500, desc: '引き直し +1回/Lv' },
      { key: 'banishLv', name: '禁則（封印）', lv: saveData.banishLv || 0, max: 5, cost: (lv) => 1000 + lv * 1000, desc: '候補除外 +1回/Lv' },
      { key: 'reviveLv', name: '祖霊の復活', lv: Math.min(1, saveData.reviveLv || 0), max: 1, cost: () => 5000, desc: 'HP60%で復活（最大1回）', wide: true }
    ];

    const shellImgUrl = ASSETS.shell ? ASSETS.shell.url : '';
    items.forEach(it => {
      const isMax = it.lv >= it.max;
      const cost = isMax ? 0 : it.cost(it.lv);
      const card = document.createElement('div');
      card.className = 'shop-card' + (it.wide ? ' shop-card-wide' : '');
      card.innerHTML =
        `<div>` +
          `<div class="shop-card-head">${it.name} <span class="shop-card-lv">Lv.${it.lv}/${it.max}</span></div>` +
          `<div class="shop-card-desc">${it.desc}</div>` +
        `</div>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-btn';
      btn.innerHTML = isMax
        ? 'MAX'
        : `${shellImgUrl ? `<img src="${shellImgUrl}" alt="">` : ''}${cost.toLocaleString()}`;
      btn.disabled = isMax || saveData.shells < cost;
      btn.onclick = () => {
        saveData.shells -= cost;
        if (it.key === 'rerollLv') saveData.rerollLv = it.lv + 1;
        else if (it.key === 'banishLv') saveData.banishLv = it.lv + 1;
        else if (it.key === 'reviveLv') saveData.reviveLv = 1;
        else saveData.upgrades[it.key] = it.lv + 1;
        save(); Audio.sePickup(true); renderShop();
      };
      card.appendChild(btn);
      list.appendChild(card);
    });
  }

  let currentBookTab = 'muras';

  function renderMuraBook(tab = currentBookTab) {
    currentBookTab = tab || 'muras';
    const tabsEl = document.getElementById('muraBookTabs');
    if (tabsEl) {
      tabsEl.querySelectorAll('[data-book-tab]').forEach(btn => {
        btn.classList.toggle('active-mode', btn.getAttribute('data-book-tab') === currentBookTab);
      });
    }

    const titleEl = document.getElementById('muraBookTitle');
    const regBox = document.getElementById('regionConquestBox');

    if (currentBookTab === 'endings') {
      const ends = ENDING_DEFS || [];
      const unlocked = Array.isArray(saveData.unlockedEndings) ? saveData.unlockedEndings : [];
      const doneCnt = ends.filter(ed => unlocked.includes(ed.id)).length;
      if (titleEl) {
        titleEl.innerHTML = `縄文図鑑（<span id="muraBookCnt">${doneCnt}</span>/<span id="muraBookTotal">${ends.length}</span>）`;
      }
      regBox.innerHTML = `<div style="font-size:13px;font-weight:bold;color:#fde68a;margin-bottom:8px;">🌅 エンディング記録（${doneCnt} / ${ends.length}）</div>`;
      ends.forEach(ed => {
        const isDone = unlocked.includes(ed.id);
        const imgAsset = (ASSETS[ed.sprite] && ASSETS[ed.sprite].isExternal) ? ASSETS[ed.sprite] : ASSETS.story_ending;
        const imgUrl = imgAsset ? imgAsset.url : '';
        const card = document.createElement('div');
        card.className = 'mura-card' + (isDone ? '' : ' locked');
        if (isDone) {
          const onogoroMedal = (ed.id === 'end_true_jomon' && saveData.onogoroDefeated)
            ? ` <span style="display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;background:linear-gradient(135deg,#dc2626,#f59e0b);color:#fff;font-size:10.5px;font-weight:bold;box-shadow:0 0 8px rgba(245,158,11,0.6);">🏆 オノゴロ討伐済</span>`
            : '';
          card.innerHTML =
            `<div style="font-size:11px;color:#fcd34d;font-weight:bold;">[${ed.category}] ${ed.badge}${onogoroMedal}</div>` +
            `<div style="font-size:14px;font-weight:bold;color:#fef3c7;margin:2px 0 6px;">${ed.title}</div>` +
            (imgUrl ? `<img src="${imgUrl}" style="width:100%;max-height:150px;object-fit:cover;border-radius:8px;border:1px solid rgba(255,255,255,0.16);margin-bottom:6px;">` : '') +
            `<div style="font-size:11.5px;color:#e7e5e4;line-height:1.55;white-space:pre-line;">${ed.story}</div>`;
        } else {
          card.innerHTML =
            `<div style="font-size:12.5px;font-weight:bold;color:#a8a29e;">？？？ <span style="font-size:11px;">[${ed.category}]</span></div>` +
            `<div style="font-size:11px;color:#78716c;margin-top:2px;">解放条件：${ed.unlockHint}</div>`;
        }
        regBox.appendChild(card);
      });
      return;
    }

    if (currentBookTab === 'bosses') {
      const spiritDefs = DOGU_DEFS || [];
      const regDefs = REGION_BOSS_DEFS || [];
      const defeatedSpiritCnt = spiritDefs.filter(d => (saveData.doguLevels[d.id] || 0) > 0).length;
      const defeatedRegCnt = regDefs.filter(rb => Array.isArray(saveData.defeatedRegionBosses) && saveData.defeatedRegionBosses.includes(rb.id)).length;
      const onogoroDone = saveData.onogoroDefeated ? 1 : 0;
      const totalCnt = spiritDefs.length + regDefs.length + 1;
      const doneCnt = defeatedSpiritCnt + defeatedRegCnt + onogoroDone;
      if (titleEl) {
        titleEl.innerHTML = `縄文図鑑（<span id="muraBookCnt">${doneCnt}</span>/<span id="muraBookTotal">${totalCnt}</span>）`;
      }
      regBox.innerHTML = `<div style="font-size:13px;font-weight:bold;color:#fbbf24;margin-bottom:8px;">👹 守護精霊ボス（${defeatedSpiritCnt}/${spiritDefs.length}）</div>`;
      spiritDefs.forEach(d => {
        const defeated = (saveData.doguLevels[d.id] || 0) > 0;
        const imgUrl = (ASSETS[d.bossSprite] && ASSETS[d.bossSprite].url) ? ASSETS[d.bossSprite].url : '';
        const card = document.createElement('div');
        card.className = 'mura-card' + (defeated ? '' : ' locked');
        card.style.cssText = 'display:flex;align-items:center;gap:10px;';
        card.innerHTML = defeated
          ? `${imgUrl ? `<img src="${imgUrl}" style="width:48px;height:48px;object-fit:contain;flex-shrink:0;">` : ''}` +
            `<div><div style="font-size:13px;font-weight:bold;color:#fde68a;">${d.bossName} <span style="font-size:11px;color:#7dd3fc;">(${d.spawnAt}秒〜 / 土偶：${d.name} Lv.${saveData.doguLevels[d.id]}${saveData.doguLevels[d.id] >= MAX_DOGU_LV ? ' MAX' : ''})</span></div>` +
            `<div style="font-size:11.5px;color:#e7e5e4;margin-top:2px;line-height:1.45;">${d.desc}</div></div>`
          : `<div style="width:48px;height:48px;display:flex;align-items:center;justify-content:center;font-size:20px;color:#78716c;flex-shrink:0;">？</div>` +
            `<div><div style="font-size:12.5px;font-weight:bold;color:#a8a29e;">？？？ <span style="font-size:11px;">(守護精霊ボス / ${d.spawnAt}秒〜)</span></div>` +
            `<div style="font-size:11px;color:#78716c;margin-top:2px;">未討伐の精霊ボス</div></div>`;
        regBox.appendChild(card);
      });

      const regHeader = document.createElement('div');
      regHeader.style.cssText = 'font-size:13px;font-weight:bold;color:#facc15;margin:14px 0 8px;';
      regHeader.textContent = `🗻 地域ボス（${defeatedRegCnt}/${regDefs.length}）`;
      regBox.appendChild(regHeader);

      regDefs.forEach(rb => {
        const defeated = Array.isArray(saveData.defeatedRegionBosses) && saveData.defeatedRegionBosses.includes(rb.id);
        const imgUrl = (ASSETS[rb.sprite] && ASSETS[rb.sprite].url) ? ASSETS[rb.sprite].url : '';
        const eqDef = rb.unlockEquipId ? UPGRADE_POOL.find(u => u.id === rb.unlockEquipId) : null;
        const card = document.createElement('div');
        card.className = 'mura-card' + (defeated ? '' : ' locked');
        card.style.cssText = 'display:flex;align-items:center;gap:10px;';
        card.innerHTML = defeated
          ? `${imgUrl ? `<img src="${imgUrl}" style="width:48px;height:48px;object-fit:contain;flex-shrink:0;">` : ''}` +
            `<div><div style="font-size:13px;font-weight:bold;color:#fde68a;">${rb.name} <span style="font-size:11px;color:#a8a29e;">(${rb.appearSec}〜${rb.endSec}秒)</span>${eqDef ? ` <span style="font-size:10.5px;color:#4ade80;">[解禁：${eqDef.name}]</span>` : ''}</div>` +
            `<div style="font-size:11.5px;color:#e7e5e4;margin-top:2px;line-height:1.45;">${rb.lore}</div></div>`
          : `<div style="width:48px;height:48px;display:flex;align-items:center;justify-content:center;font-size:20px;color:#78716c;flex-shrink:0;">？</div>` +
            `<div><div style="font-size:12.5px;font-weight:bold;color:#a8a29e;">？？？ <span style="font-size:11px;">(地域ボス / 出現目安: ${rb.appearSec}〜${rb.endSec}秒)</span></div>` +
            `<div style="font-size:11px;color:#78716c;margin-top:2px;">大マップの ★ 付近で遭遇する隠しボス</div></div>`;
        regBox.appendChild(card);
      });

      if (ONOGORO_DEF) {
        const onoHeader = document.createElement('div');
        onoHeader.style.cssText = 'font-size:13px;font-weight:bold;color:#f87171;margin:14px 0 8px;';
        onoHeader.textContent = `⚡ 真の隠しボス（${onogoroDone}/1）`;
        regBox.appendChild(onoHeader);

        const onoCard = document.createElement('div');
        onoCard.className = 'mura-card' + (onogoroDone ? '' : ' locked');
        onoCard.style.cssText = 'display:flex;align-items:center;gap:10px;border-color:' + (onogoroDone ? 'rgba(248,113,113,0.65)' : 'rgba(255,255,255,0.12)') + ';';
        const onoUrl = (ASSETS[ONOGORO_DEF.sprite] && ASSETS[ONOGORO_DEF.sprite].url) ? ASSETS[ONOGORO_DEF.sprite].url : '';
        onoCard.innerHTML = onogoroDone
          ? `${onoUrl ? `<img src="${onoUrl}" style="width:54px;height:54px;object-fit:contain;flex-shrink:0;">` : ''}` +
            `<div><div style="font-size:13px;font-weight:bold;color:#fca5a5;">${ONOGORO_DEF.name} <span style="font-size:11px;color:#fbbf24;">[${ONOGORO_DEF.title}]</span></div>` +
            `<div style="font-size:11.5px;color:#e7e5e4;margin-top:2px;line-height:1.45;">${ONOGORO_DEF.lore}</div></div>`
          : `<div style="width:54px;height:54px;display:flex;align-items:center;justify-content:center;font-size:20px;color:#78716c;flex-shrink:0;">？</div>` +
            `<div><div style="font-size:12.5px;font-weight:bold;color:#a8a29e;">？？？ <span style="font-size:11px;">(国生みの地・淡路島)</span></div>` +
            `<div style="font-size:11px;color:#78716c;margin-top:2px;">真・縄文サバイバー到達の先に待ち受ける存在</div></div>`;
        regBox.appendChild(onoCard);
      }
      return;
    }

    if (currentBookTab === 'landmarks') {
      const lms = NATURAL_LANDMARKS || [];
      const foundCnt = lms.filter(lm => Array.isArray(saveData.discoveredLandmarks) && saveData.discoveredLandmarks.includes(lm.id)).length;
      if (titleEl) {
        titleEl.innerHTML = `縄文図鑑（<span id="muraBookCnt">${foundCnt}</span>/<span id="muraBookTotal">${lms.length}</span>）`;
      }
      const kindLabels = {
        mountain: '霊峰・名山', volcano: '活火山', lake: '聖なる湖',
        coast: '翡翠海岸', caldera: 'カルデラ', strait: '大海峡'
      };
      regBox.innerHTML = `<div style="font-size:13px;font-weight:bold;color:#7dd3fc;margin-bottom:8px;">⛰ 列島の自然名勝・ランドマーク（${foundCnt} / ${lms.length}）</div>`;
      lms.forEach(lm => {
        const found = Array.isArray(saveData.discoveredLandmarks) && saveData.discoveredLandmarks.includes(lm.id);
        const card = document.createElement('div');
        card.className = 'mura-card' + (found ? '' : ' locked');
        card.innerHTML = found
          ? `<div style="font-size:13px;font-weight:bold;color:#7dd3fc;">${lm.name} <span style="font-size:11px;color:#a8a29e;">[${kindLabels[lm.kind] || '名勝'}]</span></div>` +
            `<div style="font-size:11.5px;color:#e7e5e4;margin-top:2px;line-height:1.45;">${lm.desc}</div>`
          : `<div style="font-size:12.5px;font-weight:bold;color:#a8a29e;">？？？ <span style="font-size:11px;">[${kindLabels[lm.kind] || '名勝'}]</span></div>` +
            `<div style="font-size:11px;color:#78716c;margin-top:2px;">未発見の自然名勝</div>`;
        regBox.appendChild(card);
      });
      return;
    }

    if (titleEl) {
      titleEl.innerHTML = `縄文図鑑（<span id="muraBookCnt">${saveData.discoveredMuras.length}</span>/<span id="muraBookTotal">${MURAS.length}</span>）`;
    }

    const conqueredCount = REGION_ORDER.filter(r => isRegionConquered(r)).length;
    regBox.innerHTML = `<div style="font-size:13px;font-weight:bold;color:#fbbf24;margin-bottom:8px;">🏆 地方別ムラ図鑑 ＆ 制覇ボーナス（${conqueredCount} / ${REGION_ORDER.length} 地方）</div>`;

    REGION_ORDER.forEach((regName, idx) => {
      const regMuras = MURAS.filter(m => getMuraGroupRegion(m) === regName);
      const foundCnt = regMuras.filter(m => saveData.discoveredMuras.includes(m.id)).length;
      const isConquered = isRegionConquered(regName);
      const lore = REGION_LORE[regName] || { title: `${regName}の縄文文化`, desc: '' };
      const bonus = REGION_BONUSES[regName];

      const acc = document.createElement('div');
      acc.className = 'region-accordion' + (isConquered ? ' conquered' : '');

      const header = document.createElement('button');
      header.type = 'button';
      header.className = 'region-acc-header';
      const arrow = document.createElement('span');
      arrow.style.cssText = 'font-size:11px;color:#a8a29e;margin-right:4px;';
      arrow.textContent = '▶';

      header.innerHTML =
        `<div class="region-acc-top">` +
          `<span style="font-size:13.5px;font-weight:bold;color:${isConquered ? '#fde68a' : '#e7e5e4'};">${regName}地方</span>` +
          `<span class="region-badge ${isConquered ? 'done' : 'todo'}">${isConquered ? '制覇済' : `${foundCnt}/${regMuras.length}`}</span>` +
        `</div>` +
        (bonus
          ? `<div class="region-acc-bonus">${isConquered ? '✓ 発動中：' : '制覇特典：'}${bonus.label}</div>`
          : '');
      header.querySelector('.region-acc-top span').prepend(arrow);

      const body = document.createElement('div');
      body.className = 'region-acc-body hidden';

      const loreHtml = isConquered
        ? `<div style="font-size:12px;font-weight:bold;color:#7dd3fc;margin-top:8px;">${lore.title}</div>` +
          `<div style="font-size:11.5px;color:#e7e5e4;line-height:1.5;margin:3px 0 8px;">${lore.desc}</div>`
        : `<div style="font-size:11.5px;color:#a8a29e;margin:8px 0;">未制覇（残り ${Math.max(0, regMuras.length - foundCnt)} 遺跡発見で解説＆特典解放）</div>`;
      body.innerHTML = loreHtml;

      regMuras.forEach(m => {
        const found = saveData.discoveredMuras.includes(m.id);
        const isHub = REGIONAL_HUB_IDS.includes(m.id);
        const card = document.createElement('div');
        card.className = 'mura-card' + (found ? '' : ' locked') + (isHub ? ' hub-mura' : '');
        card.innerHTML = found
          ? `<div style="font-size:13px;font-weight:bold;color:#fde68a;">${m.name} <span style="font-size:11px;color:#a8a29e;">(${m.region})</span>${isHub ? ' <span style="font-size:10.5px;color:#7dd3fc;">[拠点]</span>' : ''}</div><div style="font-size:11.5px;color:#e7e5e4;margin-top:2px;line-height:1.45;">${m.desc}</div>`
          : `<div style="font-size:12.5px;font-weight:bold;color:#a8a29e;">？？？ <span style="font-size:11px;">(${m.region})</span>${isHub ? ' <span style="font-size:10.5px;color:#7dd3fc;">[拠点]</span>' : ''}</div><div style="font-size:11px;color:#78716c;margin-top:2px;">未発見のムラ（出現目安: ${m.appearSec}秒〜）</div>`;
        body.appendChild(card);
      });

      header.onclick = () => {
        const isOpen = !body.classList.contains('hidden');
        body.classList.toggle('hidden', isOpen);
        arrow.textContent = isOpen ? '▶' : '▼';
      };

      acc.appendChild(header);
      acc.appendChild(body);
      regBox.appendChild(acc);
    });
  }

  function renderEquipSlotRow(rowEl, ownedList, state, isGear) {
    if (!rowEl) return;
    rowEl.innerHTML = '';

    for (let i = 0; i < MAX_EQUIP_SLOTS; i++) {
      const slot = document.createElement('div');
      const item = ownedList[i];

      if (!item) {
        slot.className = 'equip-slot' + (isGear ? ' gear' : '');
        slot.title = isGear ? '補助・防具空き枠' : '武器・相棒空き枠';
        rowEl.appendChild(slot);
        continue;
      }

      const { id, lv } = item;
      const wDef = UPGRADE_POOL.find(u => u.id === id);
      const evoDef = !isGear ? EVOLUTIONS.find(ev => ev.weapon === id) : null;
      const charmDef = evoDef ? CHARMS.find(c => c.id === evoDef.charm) : null;

      const hasCatalyst = !!(evoDef && state.runCharms && state.runCharms.has(evoDef.charm));
      const isEvoDone = !!(evoDef && state.evolutions && state.evolutions.has(evoDef.id));
      const maxLv = getEquipmentMaxLevel(id);
      const isEvoReady = !isEvoDone && hasCatalyst && lv >= maxLv;

      let cls = 'equip-slot filled' + (isGear ? ' gear' : '');
      if (isEvoDone) cls += ' evo-done';
      else if (isEvoReady) cls += ' evo-ready';
      slot.className = cls;

      const iconKey = (isEvoDone && EQUIP_ICON_MAP[evoDef.id]) ? EQUIP_ICON_MAP[evoDef.id] : EQUIP_ICON_MAP[id];
      const assetObj = iconKey ? ASSETS[iconKey] : null;
      if (assetObj && assetObj.url) {
        const img = document.createElement('img');
        img.src = assetObj.url;
        img.alt = wDef ? wDef.name : id;
        slot.appendChild(img);
      } else {
        const span = document.createElement('span');
        span.className = 'equip-fallback-txt';
        span.textContent = (wDef ? wDef.name : id).slice(0, 1);
        slot.appendChild(span);
      }

      if (hasCatalyst && !isEvoDone) {
        const cat = document.createElement('span');
        cat.className = 'equip-catalyst';
        cat.textContent = '✦';
        slot.appendChild(cat);
      }

      const lvBadge = document.createElement('span');
      lvBadge.className = 'equip-lv';
      lvBadge.textContent = isEvoDone ? '★MAX' : (lv >= maxLv ? 'MAX' : `Lv${lv}`);
      slot.appendChild(lvBadge);

      const baseName = isEvoDone ? evoDef.name : (wDef ? wDef.name : id);
      let tip = `${baseName}（Lv.${lv}/${maxLv}）`;
      if (isEvoReady) tip += `\n★超進化可能！レベルアップで覚醒（触媒：${charmDef ? charmDef.name : '所持済'}）`;
      else if (hasCatalyst && !isEvoDone) tip += `\n✦進化触媒【${charmDef ? charmDef.name : 'お守り'}】所持済（Lv.${maxLv}で超進化解放）`;
      else if (evoDef && !isEvoDone && charmDef) tip += `\n※超進化条件：交易お守り「${charmDef.name}」＋Lv.${maxLv}`;
      slot.title = tip;

      rowEl.appendChild(slot);
    }
  }

  function updateEquipSlots(state) {
    const w = state.player.weapons || {};
    const evos = state.evolutions ? Array.from(state.evolutions).sort().join(',') : '';
    const charms = state.runCharms ? Array.from(state.runCharms).sort().join(',') : '';
    const sig = WEAPON_SLOT_IDS.map(k => `${k}:${w[k] || 0}`).join('|') + '#' +
                GEAR_SLOT_IDS.map(k => `${k}:${w[k] || 0}`).join('|') + '#' +
                evos + '#' + charms;
    if (sig === lastEquipSig) return;
    lastEquipSig = sig;

    const ownedWeapons = WEAPON_SLOT_IDS
      .filter(id => (w[id] || 0) > 0)
      .map(id => ({ id, lv: w[id] }));
    const ownedGears = GEAR_SLOT_IDS
      .filter(id => (w[id] || 0) > 0)
      .map(id => ({ id, lv: w[id] }));

    renderEquipSlotRow(document.getElementById('equipWeaponRow'), ownedWeapons, state, false);
    renderEquipSlotRow(document.getElementById('equipGearRow'), ownedGears, state, true);
  }

  function updateHud(state, inCoast, inDeepSea, isOnCanoe = false) {
    const p = state.player, sec = state.elapsed;
    const era = getEraInfo(sec);
    document.getElementById('eraLabel').textContent = era.name;
    document.getElementById('timeLabel').textContent = `BC ${era.bc.toLocaleString()}年（${Math.floor(sec)} / 1000秒）`;
    document.getElementById('hpBar').style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
    document.getElementById('xpBar').style.width = `${Math.min(100, (p.xp / p.nextXp) * 100)}%`;
    document.getElementById('lvVal').textContent = p.lv;
    document.getElementById('shellVal').textContent = p.shells;
    const visitedCount = (state.visitedMurasThisRun ? state.visitedMurasThisRun.size : 0)
                       + (state.visitedLandmarksThisRun ? state.visitedLandmarksThisRun.size : 0);
    document.getElementById('muraVal').textContent = visitedCount;

    updateEquipSlots(state);

    const doguBtn = document.getElementById('hudDoguSwitchBtn');
    if (doguBtn) {
      doguBtn.classList.remove('hidden');
    }

    const buffs = [];
    if (p.canoeBuff > 0) {
      buffs.push(`丸木舟 ${p.canoeBuff.toFixed(0)}s`);
    } else if ((p.weapons.canoe_gear || 0) > 0) {
      if (p.portableCanoeDepleted) buffs.push('携帯舟:要上陸');
      else if (isOnCanoe) buffs.push(`携帯舟航行 ${p.portableCanoeFuel.toFixed(1)}s`);
      else buffs.push(`携帯舟 ${Math.ceil(p.portableCanoeFuel)}s`);
    }
    if (p.obsidianBuff > 0) buffs.push(`黒曜石 ${p.obsidianBuff.toFixed(0)}s`);
    if (p.poisonTimer > 0) buffs.push(`毒 ${p.poisonTimer.toFixed(1)}s`);
    if (inDeepSea && !isOnCanoe) buffs.push('深海減速');
    else if (inCoast && !isOnCanoe) buffs.push('浅瀬減速');
    document.getElementById('buffVal').textContent = buffs.join(' / ');

    const bossHud = document.getElementById('bossHud');
    if (state.activeBoss) {
      bossHud.classList.remove('hidden');
      const bossLabel = state.activeBoss.isRegionBoss
        ? `${state.activeBoss.name}【地域ボス】`
        : `${state.activeBoss.name}（${p.dogu ? p.dogu.name + ' Lv.' + p.dogu.lv : '土偶未装備'}）`;
      document.getElementById('bossName').textContent = bossLabel;
      document.getElementById('bossHpBar').style.width = `${Math.max(0, (state.activeBoss.hp / state.activeBoss.maxHp) * 100)}%`;
    } else {
      bossHud.classList.add('hidden');
    }

    renderMinimap(state);
  }

  function renderMapCanvas(mm, state, isBig = false) {
    if (!mm || !state) return;
    const mctx = mm.getContext('2d');
    const mw = mm.width, mh = mm.height;
    const p = state.player, sec = state.elapsed;
    const sea = getSeaLevel(sec);
    const isLate = sec >= 840;

    mctx.fillStyle = '#0a2239';
    mctx.fillRect(0, 0, mw, mh);

    const step = isBig ? 1 : 2;
    for (let py = 0; py < mh; py += step) {
      for (let px = 0; px < mw; px += step) {
        const nx = (px + step * 0.5) / mw;
        const ny = (py + step * 0.5) / mh;
        const el = getElevation(nx, ny);
        if (el < sea) continue;
        if (isLate) {
          mctx.fillStyle = el >= 0.45 ? '#f8fafc' : '#cbd5e1';
        } else if (el >= 0.54) {
          mctx.fillStyle = '#e2e8f0';
        } else if (el >= 0.42) {
          mctx.fillStyle = '#78716c';
        } else if (el >= 0.34) {
          mctx.fillStyle = '#15803d';
        } else if (el >= sea + 0.014) {
          mctx.fillStyle = '#3f6212';
        } else {
          mctx.fillStyle = '#eab308';
        }
        mctx.fillRect(px, py, step, step);
      }
    }

    if (isBig && Array.isArray(NATURAL_LANDMARKS)) {
      mctx.save();
      mctx.font = '9px sans-serif';
      mctx.textAlign = 'center';
      for (const lm of NATURAL_LANDMARKS) {
        const lx = lm.nx * mw, ly = lm.ny * mh;
        const isMtn = lm.kind === 'mountain' || lm.kind === 'volcano';
        mctx.fillStyle = lm.kind === 'volcano' ? '#fca5a5' : (isMtn ? '#d6d3d1' : '#7dd3fc');
        if (isMtn) {
          mctx.beginPath();
          mctx.moveTo(lx, ly - 4);
          mctx.lineTo(lx - 4, ly + 3);
          mctx.lineTo(lx + 4, ly + 3);
          mctx.closePath();
          mctx.fill();
        } else {
          mctx.beginPath();
          mctx.arc(lx, ly, 3, 0, Math.PI * 2);
          mctx.fill();
        }
        mctx.fillStyle = 'rgba(245, 245, 244, 0.78)';
        mctx.fillText(lm.name.replace('霊峰 ', ''), lx, ly + 11);
      }
      mctx.restore();
    }

    const rScale = isBig ? (mw / 112) * 0.72 : 1.0;
    const isTour = !!(state.diffConfig && state.diffConfig.isTourMode);
    for (const m of MURAS) {
      const mState = getMuraState(m, sec, isTour);
      if (mState === 'hidden') continue;
      const mx = m.nx * mw, my = m.ny * mh;
      const found = saveData.discoveredMuras.includes(m.id);
      if (mState === 'ruin' && !found) continue;
      if (mState === 'omen') {
        if (Math.floor(sec * 3) % 2 === 0) {
          mctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
          mctx.beginPath(); mctx.arc(mx, my, 2.0 * rScale, 0, Math.PI * 2); mctx.fill();
        }
        continue;
      }
      mctx.fillStyle = found ? '#38bdf8' : (mState === 'ruin' ? '#78716c' : '#fbbf24');
      mctx.beginPath(); mctx.arc(mx, my, (found ? 2.6 : 2.2) * rScale, 0, Math.PI * 2); mctx.fill();
    }

    if (isBig && Array.isArray(REGION_BOSS_DEFS)) {
      mctx.save();
      mctx.font = 'bold 11px sans-serif';
      mctx.textAlign = 'center';
      mctx.textBaseline = 'middle';
      for (const rb of REGION_BOSS_DEFS) {
        if (sec < rb.appearSec || sec >= rb.endSec) continue;
        if (state.defeatedRegionBosses && state.defeatedRegionBosses.has(rb.id)) continue;
        const rx = rb.nx * mw, ry = rb.ny * mh;
        mctx.fillStyle = rb.clearsAkahoya ? '#fb923c' : (rb.clearsPlagueMiasma ? '#c084fc' : '#facc15');
        mctx.fillText('★', rx, ry);
        mctx.font = '9px sans-serif';
        mctx.fillStyle = '#fef08a';
        mctx.fillText(rb.name.split('（')[0], rx, ry - 9);
        mctx.font = 'bold 11px sans-serif';
      }
      mctx.restore();
    }

    if (state.activeBoss) {
      mctx.fillStyle = '#ef4444';
      mctx.beginPath(); mctx.arc((state.activeBoss.x / WORLD_SIZE) * mw, (state.activeBoss.y / WORLD_SIZE) * mh, 4 * rScale, 0, Math.PI * 2); mctx.fill();
    }

    const px = (p.x / WORLD_SIZE) * mw, py = (p.y / WORLD_SIZE) * mh;
    const boxHalf = isBig ? 24 : 10;
    mctx.strokeStyle = 'rgba(255,255,255,0.5)';
    mctx.lineWidth = isBig ? 1.5 : 1;
    mctx.strokeRect(px - boxHalf, py - boxHalf, boxHalf * 2, boxHalf * 2);
    mctx.fillStyle = '#ffffff';
    mctx.beginPath(); mctx.arc(px, py, 3.2 * rScale, 0, Math.PI * 2); mctx.fill();
  }

  function renderMinimap(state) {
    renderMapCanvas(document.getElementById('minimap'), state, false);
  }

  function renderBigMinimap(state) {
    renderMapCanvas(document.getElementById('bigMinimap'), state, true);
  }

  function closeModalSafe(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.add('hidden');
    clearKbChoices();
  }

  function initUI(onStartGame, onTogglePause) {
    document.getElementById('charBoyCard').onclick = () => { Audio.init(); selectChar('boy'); };
    document.getElementById('charGirlCard').onclick = () => { Audio.init(); selectChar('girl'); };
    document.getElementById('startBtn').onclick = () => { Audio.init(); lastEquipSig = ''; onStartGame(); };

    const spdToggle = document.getElementById('speedToggleBtn');
    if (spdToggle) spdToggle.onclick = () => toggleGameSpeed();
    syncSpeedButtons();

    const pauseBtn = document.getElementById('hudPauseBtn');
    if (pauseBtn) {
      pauseBtn.onclick = () => {
        if (typeof onTogglePause === 'function') onTogglePause();
      };
    }

    // 祭壇モーダル
    const shopScreen = document.getElementById('shopScreen');
    document.getElementById('openShopBtn').onclick = () => {
      Audio.init(); clearKbChoices(); renderShop(); shopScreen.classList.remove('hidden');
    };
    document.getElementById('closeShopBtn').onclick = () => closeModalSafe('shopScreen');
    shopScreen.addEventListener('click', (e) => { if (e.target === shopScreen) closeModalSafe('shopScreen'); });

    // 図鑑モーダル
    const muraScreen = document.getElementById('muraScreen');
    document.getElementById('openMuraBtn').onclick = () => {
      Audio.init(); clearKbChoices(); renderMuraBook('muras'); muraScreen.classList.remove('hidden');
    };
    const muraBookTabs = document.getElementById('muraBookTabs');
    if (muraBookTabs) {
      muraBookTabs.querySelectorAll('[data-book-tab]').forEach(btn => {
        btn.onclick = () => {
          Audio.init();
          renderMuraBook(btn.getAttribute('data-book-tab'));
        };
      });
    }
    const closeMuraTopBtn = document.getElementById('closeMuraTopBtn');
    if (closeMuraTopBtn) closeMuraTopBtn.onclick = () => closeModalSafe('muraScreen');
    document.getElementById('closeMuraBtn').onclick = () => closeModalSafe('muraScreen');
    muraScreen.addEventListener('click', (e) => { if (e.target === muraScreen) closeModalSafe('muraScreen'); });

    // 遊び方モーダル
    const howToScreen = document.getElementById('howToScreen');
    document.getElementById('openHowToBtn').onclick = () => {
      Audio.init(); clearKbChoices(); howToScreen.classList.remove('hidden');
    };
    document.getElementById('closeHowToBtn').onclick = () => closeModalSafe('howToScreen');
    howToScreen.addEventListener('click', (e) => { if (e.target === howToScreen) closeModalSafe('howToScreen'); });

    // ランキングモーダル（総合・難易度別）
    const rankingScreen = document.getElementById('rankingScreen');
    let currentRankTab = 'all';
    const diffLabelMap = { 0: '平穏', 1: '荒ぶる大地', 2: '修羅', 3: '神話' };
    async function renderRankingModal(tab = currentRankTab) {
      currentRankTab = String(tab || 'all');
      const tabsEl = document.getElementById('rankingTabs');
      if (tabsEl) {
        tabsEl.querySelectorAll('[data-rank-tab]').forEach(b => {
          b.classList.toggle('active-mode', b.getAttribute('data-rank-tab') === currentRankTab);
        });
      }
      const listEl = document.getElementById('rankingList');
      const noteEl = document.getElementById('rankingModeNote');
      if (!listEl) return;
      listEl.innerHTML = '<div style="font-size:12px;color:#a8a29e;text-align:center;padding:18px 0;">ランキングを読み込み中...</div>';
      const res = window.JomonRanking
        ? await window.JomonRanking.fetchRanking(currentRankTab)
        : { mode: 'local', entries: [] };
      if (noteEl) {
        noteEl.textContent = res.mode === 'online'
          ? '🌐 オンラインランキング（上位30件・1プレイ獲得貝殻数）'
          : '💾 ローカル自己ベスト表示中（Vercel公開時にオンラインランキングへ自動切替）';
      }
      listEl.innerHTML = '';
      if (!res.entries || res.entries.length === 0) {
        listEl.innerHTML = '<div style="font-size:12px;color:#78716c;text-align:center;padding:24px 0;">まだ記録がありません。プレイ終了後にリザルト画面から登録できます！</div>';
        return;
      }
      res.entries.forEach((en, idx) => {
        const rankNo = idx + 1;
        const medal = rankNo === 1 ? '🥇' : (rankNo === 2 ? '🥈' : (rankNo === 3 ? '🥉' : `${rankNo}位`));
        const charLabel = en.char === 'girl' ? 'ナミ' : 'ナギ';
        const dLabel = diffLabelMap[en.diff] || '平穏';
        const row = document.createElement('div');
        row.className = 'mura-card';
        row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;margin:0;' +
          (rankNo <= 3 ? 'border-color:rgba(251,191,36,0.55);' : '');
        const left = document.createElement('div');
        left.style.cssText = 'display:flex;align-items:center;gap:8px;min-width:0;';
        const rankSpan = document.createElement('span');
        rankSpan.style.cssText = 'font-weight:bold;font-size:13px;color:#fde68a;min-width:34px;';
        rankSpan.textContent = medal;
        const infoDiv = document.createElement('div');
        infoDiv.style.cssText = 'min-width:0;';
        const nameDiv = document.createElement('div');
        nameDiv.style.cssText = 'font-size:13px;font-weight:bold;color:#fef3c7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
        nameDiv.textContent = en.name || '名無しの縄文人';
        const metaDiv = document.createElement('div');
        metaDiv.style.cssText = 'font-size:10.5px;color:#a8a29e;';
        metaDiv.textContent = `${charLabel} / ${dLabel} / ${en.sec || 0}秒${en.ending ? ' / ' + en.ending : ''}`;
        infoDiv.appendChild(nameDiv);
        infoDiv.appendChild(metaDiv);
        left.appendChild(rankSpan);
        left.appendChild(infoDiv);

        const scoreDiv = document.createElement('div');
        scoreDiv.style.cssText = 'font-size:14px;font-weight:bold;color:#fbbf24;white-space:nowrap;';
        scoreDiv.textContent = `🐚 ${Number(en.shells || 0).toLocaleString()}枚`;
        row.appendChild(left);
        row.appendChild(scoreDiv);
        listEl.appendChild(row);
      });
    }
    const openRankingBtn = document.getElementById('openRankingBtn');
    if (openRankingBtn && rankingScreen) {
      openRankingBtn.onclick = () => {
        Audio.init(); clearKbChoices();
        rankingScreen.classList.remove('hidden');
        renderRankingModal('all');
      };
      const rTabs = document.getElementById('rankingTabs');
      if (rTabs) {
        rTabs.querySelectorAll('[data-rank-tab]').forEach(btn => {
          btn.onclick = () => { Audio.init(); renderRankingModal(btn.getAttribute('data-rank-tab')); };
        });
      }
      const closeRTop = document.getElementById('closeRankingTopBtn');
      const closeRBot = document.getElementById('closeRankingBtn');
      if (closeRTop) closeRTop.onclick = () => closeModalSafe('rankingScreen');
      if (closeRBot) closeRBot.onclick = () => closeModalSafe('rankingScreen');
      rankingScreen.addEventListener('click', (e) => { if (e.target === rankingScreen) closeModalSafe('rankingScreen'); });
    }

    // データ管理モーダル（セーブコード発行・復元・データ初期化）
    const dataMgrScreen = document.getElementById('dataMgrScreen');
    const openDataMgrBtn = document.getElementById('openDataMgrBtn');
    const refreshExportCode = () => {
      const area = document.getElementById('exportCodeArea');
      if (area && typeof exportSaveCode === 'function') area.value = exportSaveCode();
    };
    if (openDataMgrBtn && dataMgrScreen) {
      openDataMgrBtn.onclick = () => {
        Audio.init(); clearKbChoices();
        refreshExportCode();
        const copyMsg = document.getElementById('copySaveCodeMsg');
        const impMsg = document.getElementById('importSaveCodeMsg');
        const impArea = document.getElementById('importCodeArea');
        if (copyMsg) copyMsg.textContent = '';
        if (impMsg) impMsg.textContent = '';
        if (impArea) impArea.value = '';
        dataMgrScreen.classList.remove('hidden');
      };
      const copyBtn = document.getElementById('copySaveCodeBtn');
      if (copyBtn) {
        copyBtn.onclick = async () => {
          const area = document.getElementById('exportCodeArea');
          const msg = document.getElementById('copySaveCodeMsg');
          if (!area) return;
          area.select();
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(area.value);
            } else {
              document.execCommand('copy');
            }
            if (msg) msg.textContent = '✓ コピーしました！';
          } catch (_) {
            if (msg) msg.textContent = '選択済み（Ctrl+Cでコピーしてください）';
          }
        };
      }
      const impBtn = document.getElementById('importSaveCodeBtn');
      if (impBtn) {
        impBtn.onclick = () => {
          const area = document.getElementById('importCodeArea');
          const msg = document.getElementById('importSaveCodeMsg');
          if (!area || typeof importSaveCode !== 'function') return;
          const res = importSaveCode(area.value);
          if (res.ok) {
            renderTitle();
            refreshExportCode();
            if (msg) { msg.style.color = '#4ade80'; msg.textContent = '✓ データを復元しました！'; }
            showBanner('セーブコードからデータを復元しました！', 3200);
          } else {
            if (msg) { msg.style.color = '#f87171'; msg.textContent = `✕ ${res.error}`; }
          }
        };
      }
      const closeDTop = document.getElementById('closeDataMgrTopBtn');
      const closeDBot = document.getElementById('closeDataMgrBtn');
      if (closeDTop) closeDTop.onclick = () => closeModalSafe('dataMgrScreen');
      if (closeDBot) closeDBot.onclick = () => closeModalSafe('dataMgrScreen');
      dataMgrScreen.addEventListener('click', (e) => { if (e.target === dataMgrScreen) closeModalSafe('dataMgrScreen'); });
    }

    document.getElementById('resetSaveBtn').onclick = () => {
      Audio.init();
      if (confirm('貝殻・発見ムラ・地方制覇・守護土偶・永続強化をすべて初期化しますか？')) {
        resetAllSaveData();
        renderTitle();
        refreshExportCode();
        showBanner('進行データを初期化しました。', 2600);
      }
    };

    document.getElementById('backTitleBtn').onclick = () => {
      if (typeof window.JomonOnogoroTwistHook === 'function' && window.JomonOnogoroTwistHook()) {
        return;
      }
      document.getElementById('resultScreen').classList.add('hidden');
      document.getElementById('titleScreen').classList.remove('hidden');
      Audio.setMode('title');
      Audio.startBgm();
      renderTitle();
    };

    const hudEl = document.getElementById('hud');

    window.addEventListener('keydown', e => {
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      keys[k] = true;

      if (k === 'escape') {
        if (!muraScreen.classList.contains('hidden')) { closeModalSafe('muraScreen'); return; }
        if (!shopScreen.classList.contains('hidden')) { closeModalSafe('shopScreen'); return; }
        if (!howToScreen.classList.contains('hidden')) { closeModalSafe('howToScreen'); return; }
        if (rankingScreen && !rankingScreen.classList.contains('hidden')) { closeModalSafe('rankingScreen'); return; }
        if (dataMgrScreen && !dataMgrScreen.classList.contains('hidden')) { closeModalSafe('dataMgrScreen'); return; }
        if (hudEl && !hudEl.classList.contains('hidden') && typeof onTogglePause === 'function') {
          onTogglePause();
          return;
        }
      }

      if (kbChoiceEls.length > 0) {
        if (k === 'arrowdown' || k === 's') {
          e.preventDefault();
          kbChoiceIndex = (kbChoiceIndex + 1) % kbChoiceEls.length;
          updateKbHighlight();
          return;
        }
        if (k === 'arrowup' || k === 'w') {
          e.preventDefault();
          kbChoiceIndex = (kbChoiceIndex - 1 + kbChoiceEls.length) % kbChoiceEls.length;
          updateKbHighlight();
          return;
        }
        if (k === 'enter' || k === ' ') {
          e.preventDefault();
          const target = kbChoiceEls[kbChoiceIndex];
          if (target) target.click();
          return;
        }
      }
    });
    window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

    Audio.setMode('title');
    renderOpening();
    renderTitle();
  }

  return {
    keys,
    REGIONAL_HUB_IDS,
    getSelectedChar,
    getGameSpeed,
    clearMoveKeys,
    syncSpeedButtons,
    setGameSpeed,
    clearKbChoices,
    registerKbChoices,
    showBanner,
    showEraToast,
    showMajorCutin,
    openRegionConquestModal,
    refreshPreviewIcons,
    renderTitle,
    renderOpening,
    renderMuraBook,
    updateHud,
    renderBigMinimap,
    initUI
  };
})();
