// =========================================================================
// assets.js : アセット管理・事前ティントキャッシュ・スプライト・紙芝居描画
// =========================================================================
window.JomonAssets = (() => {
  const PAL = {
    '.': null, 'k': '#181412', 'w': '#f8fafc', 's': '#f2c19c', 'd': '#c98e67',
    'h': '#291d18', 'b': '#8b5a2b', 't': '#b45309', 'o': '#ea580c', 'y': '#facc15',
    'g': '#3f6212', 'l': '#84cc16', 'c': '#94a3b8', 'a': '#334155', 'r': '#dc2626',
    'p': '#a855f7', 'v': '#e9d5ff', 'u': '#38bdf8', 'n': '#0284c7', 'm': '#d6a27e'
  };

  const FALLBACK_PIXELS = {
    boy: ['....kkkkkk......','...khhhhhhk.....','..krrrrrrrrk....','..khsssssshk....','..khkssssksk....','...kssssssk.....','....kddddk......','..kkbbbbbbkk....','.ksbbbbbbbbsk...','.ksbbyyyybbsk...','.kkbbbbbbbbkk...','...kbbbbbbk.....','...ksskkssk.....','...ksskkssk.....','..kddk..kddk....','..kkk....kkk....'],
    girl: ['....kkkkkk......','...khhhhhhk.....','..khhhhhhhhk....','.khhsssssshhk...','.khhksssskhhk...','.khhsssssshhk...','..kk.kddk.kk....','..kkttttttkk....','.ksttwwwwttsk...','.ksttttttttsk...','.kkttttttttkk...','..kttttttttk....','...ksskkssk.....','...ksskkssk.....','..kddk..kddk....','..kkk....kkk....'],
    raider_boy: ['....kkkkkk......','...khhhhhhk.....','..kppppppppk....','..khsssssshk....','..khkssssksk....','...kssssssk.....','....kddddk......','..kkaaaaaakk....','.ksaaaaaaaask...','.ksaaooooaask...','.kkaaaaaaaakk...','...kaaaaaak.....','...ksskkssk.....','...ksskkssk.....','..kddk..kddk....','..kkk....kkk....'],
    raider_girl: ['....kkkkkk......','...khhhhhhk.....','..khhhhhhhhk....','.khhsssssshhk...','.khhksssskhhk...','.khhsssssshhk...','..kk.kddk.kk....','..kkrrrrrrkk....','.ksrryyyyrsk....','.ksrrrrrrrrsk...','.kkrrrrrrrrkk...','..krrrrrrrrk....','...ksskkssk.....','...ksskkssk.....','..kddk..kddk....','..kkk....kkk....'],
    boar: ['.....kkkkk......','...kkbbbbbkk....','..kbbbbbbbbbk...','.kbbbrbbbbbbbk..','wkbbbbbbbbbbbbk.','wkkbbbbbbbbbbbk.','.kbbbbbbbbbbbbk.','..kbbkk..kkbbk..','..kddk....kddk..','..kkk......kkk..'],
    wolf: ['..kk....kk......','.kcck..kcck.....','.kcccccccck.....','kccrcccckcck....','kccccccccaaak...','.kkkcaaaaaaaak..','....kaaaaaaaakk.','....kcck..kcck..','....kcck..kcck..','...kkk....kkk...'],
    jomon_dog: ['..kk....kk......','.kbbk..kbbk.....','.kbbbbbbbbk.....','kbbrbbbbkbbk....','kbbbbbbbbsssk...','.kkkBssssssssk..','....kssssssskk..','....kbbk..kbbk..','....kbbk..kbbk..','...kkk....kkk...'],
    bear: ['..kk......kk....','.kaak....kaak...','.kaaaaaaaaaak...','kaaraaaaaaraak..','kaaaassssaaaak..','kaaaaaaaaaaaak..','kaaawwwwwwaaak..','kaaaawwwwaaaak..','kaaaaaaaaaaaak..','.kaaaakkkaaak...','.kaaak...kaaak..','.kkkk.....kkkk..'],
    brown_bear: ['..kkk......kkk..','.kbbbk....kbbbk.','.kbbbbbbbbbbbbk.','kbbrbbbbbbbbrbbk','kbbbbssssssbbbbk','kbbbbbbbbbbbbbbk','kbbbbttttttbbbbk','kbbbbttttttbbbbk','kbbbbbbbbbbbbbbk','.kbbbbkkkbbbbbk.','.kbbbbk..kbbbbk.','.kkkkk....kkkkk.'],
    deer: ['..k..k..........','.kk..kk.........','..kkkk.....kkkk.','..kmmk...kkmmmmk','..kmmkkkkmmmmmmk','...kmmmmmmmmmmmk','....kmmmmmmmmmmk','....kmmkk..kkmmk','....kmmk....kmmk','....kkk......kkk'],
    orca: ['.......kk.......','......kaak......','....kkaaaakk....','..kkaaawwwaaakk.','kkaaawwwwwwaaaak','kwwaaaaaaaaaaaak','.kkwwwwwwwwwwkk.','...kkkkkkkkkk...'],
    whale: ['.........kk...........','........kuuk..........','.....kkkaaaakkk.......','...kkaaaaaaaaaaakk....','.kkaaaaaaaaaaaaaaaakk.','kaawaaaaaaaaaaaaaaaaak','kaaaaaaaaaaaaaaaaaaaak','.kkcccccccccccccccckk.','...kkkkkkkkkkkkkkkk...'],
    sea_lion: ['....kkkk........','...kbbbbk.......','..kbbssbbk......','..kbbbbbbbk.....','..kbbbbbbbbkk...','.kbbbbbbbbbbbkk.','kbbbbbbbbbbbbbbk','kbbkkbbbbbbkkbbk','.kk..kkkkkk..kk.'],
    jellyfish: ['....kkkkkk......','..kkvvvvvvkk....','.kvvppppppvvvk..','kvppvvppvvppvvk.','kvppppppppppvvk.','.kkkkkkkkkkkkk..','..kp.kv.kp.kv...','.kp..kv..kp..kv..','..kp.kv.kp.kv...','.p...v...p...v..'],
    shark: ['.......kk.......','......kaak......','....kkaaaakk....','..kkaaaaaaaakk..','kkaaaaaaaaaaaakk','kwwaccccccccaaak','.kkwwwwwwwwwwkk.','...kkkkkkkkkk...'],
    dolphin: ['......kkk.......','.....kccck......','...kkccccckk....','.kkccccccccckk..','kccwccccccccckkk','kccwwwwwwwwcck..','.kkwwwwwwwwkk...','...kkkkkkkk.....'],
    mamushi: ['......kkkk......','.....kbbbbk.....','....kbtbbtbk....','...kbbbbbbbbk...','..kbtbbtbk......','.kbbbbbbk.......','kbtbbtbk........','.kkkkkk.........'],
    habu: ['.......kkkk.....','......kyyyyk....','.....kykkykyk...','....kyyyyyyyk...','...kykkyk.......','..kyyyyyk.......','.kykkyk.........','kyyyyk..........','.kkkk...........'],
    byorei: ['.....kkkkk......','...kkvvvvvkk....','..kvvvvvvvvvk...','.kvvrrvvvrrvvk..','.kvvvvvvvvvvvk..','.kvvpvvvvvpvvk..','..kvvvppvvvvk...','..kpppppppppk...','...kpppppppk....','....kppkppk.....','.....kp.pk......','......p.........'],
    boss_boar: ['......kkkkkk........','....kkooooookk......','..kkoooooooooook....','.kooyyoooooooyyook..','wkoooroooooooooook..','wwkkoooooooooooook..','wkkkoooooooooooookk.','.kkooooooooooooookkk','..kkoookkk..kkookk..','..ktttk......ktttk..','..kkkk........kkkk..'],
    boss_heart: ['....kkkk....kkkk....','..kkllllkkkkllllkk..','.kllllllllllllllllk.','.klllyyllllllyylllk.','.kllllllllllllllllk.','..kllllggggggllllk..','...klllgggggglllk...','....kllllllllllk....','.....kllllllllk.....','......kllllllk......','.......kllllk.......','........kkkk........'],
    boss_shell: ['........kkkk........','......kknnnnkk......','....kknnnnnnnnkk....','..kknnuuwwwwuunnkk..','.kknnuuwwwwwwuunnkk.','kknnnwwwwwwwwwwnnnkk','.kknnnnnnnnnnnnnnkk.','..kknnnk....knnkk...','...kkk........kkk...'],
    boss_flame: ['....kk...kk...kk....','...kook.kook.kook...','..koooookooookoook..','.kooyyyoooooyyyoook.','.kooyrryoooyrryoook.','.kooooooooooooooook.','..kooottttttttoook..','...kttttttttttttk...','....kttttttttttk....','.....kkkkkkkkkk.....'],
    boss_shakoki: ['.....kkkkkkkkkk.....','...kkvvvvvvvvvvkk...','..kvvvppppppppvvvk..','.kvvuuuuukkuuuuuvvk.','.kvvuuuuukkuuuuuvvk.','..kvvvppppppppvvvk..','...kkvvvkkkkvvvkk...','..kppppppppppppppk..','.kppvvppppppppvvppk.','.kppk.kppppppk.kppk.','......kppkkppk......','.....kkkk..kkkk.....'],
    dogu_boar: ['....kkkkkk......','..kkttttttkk....','.ktttttttttttk..','wkttotttttttttk.','wkktttttttttttk.','.kttttttttttttk.','..kttk....kttk..','..kkk......kkk..'],
    dogu_heart: ['...kkkk..kkkk...','..kttttkkttttk..','.kttttttttttttk.','.kttottttttottrk','.kttttttttttttk.','..kttttttttttk..','...kttttttttk...','....kttttttk....','.....kttttk.....','......kkkk......'],
    dogu_shell: ['.....kkkkkk.....','...kkwwwwwwkk...','..kwwuuuuuuwwk..','.kwuuwwwwwwuuwk.','.kwuwwttttwwuwk.','.kwuuwwwwwwuuwk.','..kwwuuuuuuwwk..','...kkwwwwwwkk...','.....kkkkkk.....'],
    dogu_flame: ['..kk...kk...kk..','.kook.kook.kook.','koooookooookoook','.kttttttttttttk.','.kttottttttottrk','..kttttttttttk..','...kttttttttk...','....kkkkkkkk....'],
    dogu_shakoki: ['....kkkkkkkk....','..kkttttttttkk..','.kttuuuuuuuuutk.','.kttuuukkuuuttk.','..kttttttttttk..','.kttttttttttttk.','kttbttttttttbttk','kttk.kttttk.kttk','.....kttttk.....','....kkk..kkk....'],
    hut: ['.......kk.......','......kmmk......','.....kmmmmk.....','....kmmmmmmk....','...kmmmmmmmmk...','..kmmmmmmmmmmk..','.kmmmmmmmmmmmmk.','kmmmmmmmmmmmmmmk','.kbbbbkkkkbbbbk.','.kbbbbkkkkbbbbk.','.kkkkkkkkkkkkkk.'],
    fire: ['.......o........','......oyo.......','.....ooyoo......','....ooyyyoo.....','....ooyyyoo.....','.....ooooo......','..kkkbbbbbk.....','.kbbbbbbbbbbk...'],
    doki: ['.kk..kk..kk..kk.','kookkookkookkook','.kttttttttttttk.','.kttottttttottrk','..kttttttttttk..','...kttttttttk...','...kttttttttk...','....kkkkkkkk....'],
    old_pot: ['....kkkkkkkk....','..kkttttttttkk..','.kttbttttttbttk.','.kttttttttttttk.','..kttbtttttbttk.','...ktttttttttk..','....kttbtttbk...','.....ktttttk....','......ktttk.....','.......kk.......'],
    shell: ['....kkkkkk......','..kkwwwwwwkk....','.kwwyyyyyywwk...','kwyywwwwwwyywk..','kwwwwwwwwwwwwk..','.kwwwwwwwwwwk...','..kkwwwwwwkk....','....kkkkkk......'],
    acorn: ['......kk........','....kkbbkk......','...kbbbbbbk.....','...kkkkkkkk.....','...kttttttk.....','...kttotttk.....','....kttttk......','.....kkkk.......'],
    smoke: ['.....kk.........','....kwwk........','.....kwwk.......','....kwwk........','.....kwwk.......','......kk........'],
    chestnut_full: ['.....kkkkkk.....','...kkllllllkk...','..kllllllllllk..','.kllttllllttllk.','.kllotllllotllk.','.kggggggggggggk.','.kggttggggttggk.','..kggggggggggk..','...kkbbbbbbkk...','.....kbbbbk.....','.....kbbbbk.....','....kkbbbbkk....','...kkkkkkkkkk...'],
    chestnut_empty: ['.....kkkkkk.....','...kkllllllkk...','..kllllllllllk..','.kllllllllllllk.','.kllllllllllllk.','.kggggggggggggk.','.kggggggggggggk.','..kggggggggggk..','...kkbbbbbbkk...','.....kbbbbk.....','.....kbbbbk.....','....kkbbbbkk....','...kkkkkkkkkk...'],
    obsidian: ['.......kk.......','.....kkaakk.....','....kaccaaakk...','...kacccaaaakk..','..kaccaaaaccakk.','.kacccaaaccccakk','kaaaaaaaaaaaaaak','kbbbbbbbbbbbbbbk','kkkkkkkkkkkkkkkk'],
    canoe_dock: ['....kk....kk....','...kbbk..kbbk...','..kbbbbkkbbbbk..','.kbbbbbbbbbbbbk.','kbbbbmmmmmmbbbbk','.kbbbbbbbbbbbbk.','..kkkkkkkkkkkk..','uuunnuuuunnuuuun','nnuuuunnuuuunnuu'],
    canoe_hull: ['................','................','................','................','................','................','................','................','k..............k','kbbbbbbbbbbbbbbk','.kbbbbmmmmbbbbk.','..kkkkkkkkkkkk..','uuunnuuuunnuuuun']
  };

  const ASSETS = {};
  const TILE_PATTERNS = {};
  const TINT_CACHE = new Map();
  const MAX_TINT_CACHE = 64;

  function releaseCanvas(c) {
    if (c) { c.width = 0; c.height = 0; }
  }

  function getTintedSource(key, tintColor, alpha = 0.45) {
    const asset = ASSETS[key];
    if (!asset) return null;
    const cacheKey = `${key}|${tintColor}|${alpha}`;
    if (TINT_CACHE.has(cacheKey)) return TINT_CACHE.get(cacheKey);

    if (TINT_CACHE.size >= MAX_TINT_CACHE) {
      const oldestKey = TINT_CACHE.keys().next().value;
      releaseCanvas(TINT_CACHE.get(oldestKey));
      TINT_CACHE.delete(oldestKey);
    }

    const c = document.createElement('canvas');
    c.width = asset.w;
    c.height = asset.h;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = asset.isExternal;
    x.drawImage(asset.source, 0, 0, asset.w, asset.h);
    x.globalCompositeOperation = 'source-atop';
    x.globalAlpha = alpha;
    x.fillStyle = tintColor;
    x.fillRect(0, 0, asset.w, asset.h);
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';

    TINT_CACHE.set(cacheKey, c);
    return c;
  }

  function buildMirroredPattern(key, img) {
    const trim = Math.min(4, Math.floor(img.naturalWidth * 0.02));
    const sw = img.naturalWidth - trim * 2, sh = img.naturalHeight - trim * 2;
    const cell = 256;
    const mc = document.createElement('canvas');
    mc.width = cell * 2; mc.height = cell * 2;
    const mctx = mc.getContext('2d');
    mctx.imageSmoothingEnabled = true;
    mctx.drawImage(img, trim, trim, sw, sh, 0, 0, cell, cell);
    mctx.save(); mctx.translate(cell * 2, 0); mctx.scale(-1, 1); mctx.drawImage(img, trim, trim, sw, sh, 0, 0, cell, cell); mctx.restore();
    mctx.save(); mctx.translate(0, cell * 2); mctx.scale(1, -1); mctx.drawImage(img, trim, trim, sw, sh, 0, 0, cell, cell); mctx.restore();
    mctx.save(); mctx.translate(cell * 2, cell * 2); mctx.scale(-1, -1); mctx.drawImage(img, trim, trim, sw, sh, 0, 0, cell, cell); mctx.restore();

    const tempCtx = document.createElement('canvas').getContext('2d');
    TILE_PATTERNS[key] = tempCtx.createPattern(mc, 'repeat');
  }

  function loadImageWithFallback(key, candidates, idx, onReady) {
    if (idx >= candidates.length) return;
    const img = new Image();
    const fileUrl = candidates[idx];
    img.onload = () => {
      if (img.naturalWidth > 0) {
        ASSETS[key] = { source: img, w: img.naturalWidth, h: img.naturalHeight, url: fileUrl, isExternal: true };
        for (const ck of TINT_CACHE.keys()) {
          if (ck.startsWith(`${key}|`)) {
            releaseCanvas(TINT_CACHE.get(ck));
            TINT_CACHE.delete(ck);
          }
        }
        if (key.startsWith('tile_')) buildMirroredPattern(key, img);
        if (onReady) onReady(key);
      }
    };
    img.onerror = () => {
      loadImageWithFallback(key, candidates, idx + 1, onReady);
    };
    img.src = fileUrl;
  }

  function initAssets(onReady) {
    for (const [key, rows] of Object.entries(FALLBACK_PIXELS)) {
      const h = rows.length, w = rows[0].length;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const x = c.getContext('2d');
      for (let r = 0; r < h; r++) {
        for (let col = 0; col < w; col++) {
          const color = PAL[rows[r][col]];
          if (color) { x.fillStyle = color; x.fillRect(col, r, 1, 1); }
        }
      }
      ASSETS[key] = { source: c, w, h, url: c.toDataURL(), isExternal: false };
    }

    const externalKeys = [
      'boy', 'girl', 'boy_canoe', 'girl_canoe', 'raider_boy', 'raider_girl',
      'boar', 'wolf', 'jomon_dog', 'bear', 'brown_bear', 'deer', 'orca', 'whale', 'sea_lion', 'jellyfish', 'shark', 'dolphin', 'mamushi', 'habu', 'byorei',
      'boss_boar', 'boss_heart', 'boss_shell', 'boss_flame', 'boss_shakoki',
      'dogu_boar', 'dogu_heart', 'dogu_shell', 'dogu_flame', 'dogu_shakoki',
      'proj_spear', 'proj_evo_spear', 'proj_stone', 'proj_arrow', 'proj_evo_bow', 'proj_stone_axe',
      'icon_spear', 'icon_sword', 'icon_sling', 'icon_bow', 'icon_canoe_gear',
      'icon_boots', 'icon_mask', 'icon_armor', 'icon_acorn_dango',
      'hut', 'fire', 'smoke', 'doki', 'old_pot', 'shell', 'acorn', 'chestnut_full', 'chestnut_empty', 'obsidian', 'canoe_dock',
      'tree_broadleaf', 'tree_conifer',
      'story_prologue', 'story_ending',
      'landmark_sannai', 'landmark_oyu', 'landmark_kasori', 'landmark_kamegaoka', 'landmark_togariishi',
      'landmark_kaizuka', 'landmark_wood_circle', 'landmark_earth_ring',
      'landmark_rock_shelter', 'landmark_shrine', 'landmark_rice_paddy',
      'landmark_kaen_doki', 'landmark_obsidian_mine', 'landmark_stone_circle',
      'landmark_jade_workshop', 'landmark_village',
      'tile_grass', 'tile_sea', 'tile_mountain', 'tile_snow'
    ];
    externalKeys.forEach(key => {
      const candidates = key.startsWith('story_')
        ? [`assets/${key}.png`, `assets/${key}.jpg`]
        : [`assets/${key}.png`];
      loadImageWithFallback(key, candidates, 0, onReady);
    });
  }

  function drawEntity(ctx, key, cx, cy, targetSize, opts = {}) {
    const asset = ASSETS[key];
    if (!asset) return;
    const {
      flip = false, flash = false, shadow = true, shadowY = 0.42, shadowScale = 1.0,
      bob = 0, rotation = 0, tint = null, tintAlpha = 0.45
    } = opts;
    const aspect = asset.w / asset.h;
    const dw = aspect >= 1 ? targetSize : targetSize * aspect;
    const dh = aspect >= 1 ? targetSize / aspect : targetSize;

    if (shadow) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + dh * shadowY, dw * 0.40 * shadowScale, dh * 0.14 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    let drawSrc = asset.source;
    if (flash) {
      drawSrc = getTintedSource(key, '#ffffff', 0.85) || asset.source;
    } else if (tint) {
      drawSrc = getTintedSource(key, tint, tintAlpha) || asset.source;
    }

    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy + bob));
    if (rotation) ctx.rotate(rotation);
    if (flip) ctx.scale(-1, 1);

    ctx.imageSmoothingEnabled = asset.isExternal;
    ctx.drawImage(drawSrc, Math.round(-dw / 2), Math.round(-dh / 2), Math.round(dw), Math.round(dh));
    ctx.restore();
  }

  const MURA_LANDMARK_TYPE = {
    sannai: 'tower', oyu: 'stone_circle', kasori: 'kasori_kaizuka',
    kamegaoka: 'dogu_statue', togariishi: 'dogu_statue',
    omori: 'kaizuka', mizuko: 'kaizuka', ubayama: 'kaizuka', ogushi: 'kaizuka',
    natsushima: 'kaizuka', satohama: 'kaizuka', daigigakoi: 'kaizuka', shijimizuka: 'kaizuka',
    kadota: 'kaizuka', higashimyo: 'kaizuka', sobata: 'kaizuka', higashikushiro: 'kaizuka',
    obora: 'kaizuka', kaitori: 'kaizuka', terawaki: 'kaizuka', kurohama: 'kaizuka', okadaira: 'kaizuka',
    ikawazu: 'kaizuka', hobi: 'kaizuka', kozanji: 'kaizuka', satakobu: 'kaizuka', sukumo: 'kaizuka',
    yamaga: 'kaizuka', omonawa: 'kaizuka', murokawa: 'kaizuka', noguni: 'kaizuka',
    torihama: 'kaizuka', awazu: 'kaizuka',
    asanebana: 'kaizuka', tsukumo: 'kaizuka', hirajo: 'kaizuka', yoshigo: 'kaizuka',
    sobata_kyushu: 'kaizuka', iha_okinawa: 'kaizuka',
    mawaki: 'wood_circle', chikamori: 'wood_circle', miyahata: 'wood_circle', teranohigashi: 'wood_circle',
    kiusu: 'earth_ring', shizukawa: 'earth_ring', motonobaru: 'earth_ring',
    akyu: 'earth_ring', umenoki: 'earth_ring', kinsei: 'earth_ring',
    taishakukyo: 'rock_shelter', kamikuroiwa: 'rock_shelter', odai: 'rock_shelter',
    senpukuji_kyushu: 'rock_shelter',
    isedotai: 'shrine', tenpaku: 'shrine', shakado: 'shrine', nishinomae: 'shrine',
    kitakogane: 'shrine', kayano: 'shrine',
    tanabatake: 'shrine', tenpaku_tokai: 'shrine', oishi_kyushu: 'shrine', usahama_okinawa: 'shrine',
    umataka: 'kaen_doki', sasayama: 'kaen_doki', hoshigato: 'obsidian_mine',
    tonai: 'kaen_doki',
    misakiyama: 'jade_workshop', nagatake: 'jade_workshop', sakai_a: 'jade_workshop',
    nabatake: 'rice_paddy', makimuku_pre: 'rice_paddy', oishi: 'rice_paddy',
    itazuke_kyushu: 'rice_paddy',
    shimizuyanagi: 'village', itoku: 'village', yano: 'village', nishikawatsu: 'village'
  };

  function getMuraLandmarkAssetUrl(m) {
    const lType = MURA_LANDMARK_TYPE[m.id] || 'village';
    const customKey = `landmark_${m.id}`;
    const genericKey = `landmark_${lType}`;
    if (ASSETS[customKey] && ASSETS[customKey].isExternal) return ASSETS[customKey].url;
    if (ASSETS[genericKey] && ASSETS[genericKey].isExternal) return ASSETS[genericKey].url;
    return ASSETS.hut ? ASSETS.hut.url : '';
  }

  function drawMuraLandmark(ctx, m, sx, sy, sec, found, visitedThisRun, isRuin = false, isOmen = false) {
    const hutOpt = { shadowY: 0.30, shadowScale: 1.06 };

    if (isOmen) {
      ctx.save();
      ctx.fillStyle = 'rgba(54, 41, 28, 0.32)';
      ctx.beginPath(); ctx.ellipse(sx, sy + 8, 86, 56, 0, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
      ctx.lineWidth = 1.5; ctx.setLineDash([5, 6]);
      ctx.beginPath(); ctx.ellipse(sx, sy + 8, 92, 62, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);

      drawEntity(ctx, 'hut', sx, sy - 24, 52, hutOpt);
      drawEntity(ctx, 'fire', sx, sy + 14, 24, { bob: Math.sin(sec * 16) * 1.0, shadow: false });

      const settlerBob1 = Math.abs(Math.sin(sec * 4.5)) * -2.2;
      const settlerBob2 = Math.abs(Math.sin(sec * 4.5 + 1.8)) * -2.2;
      drawEntity(ctx, 'boy', sx - 38, sy + 4, 38, { flip: false, bob: settlerBob1, shadowY: 0.42 });
      drawEntity(ctx, 'girl', sx + 38, sy + 6, 38, { flip: true, bob: settlerBob2, shadowY: 0.42 });
      ctx.restore();

      const startSec = Math.max(0, (m.appearSec || 0) - 50);
      const remainSec = Math.max(1, Math.ceil(startSec - sec));
      const omenText = `開拓中の小集落（あと約${remainSec}秒）`;
      const labelW = Math.max(140, omenText.length * 11 + 20);
      ctx.fillStyle = 'rgba(18, 14, 10, 0.68)';
      ctx.fillRect(sx - labelW / 2, sy + 28, labelW, 18);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
      ctx.lineWidth = 1; ctx.strokeRect(sx - labelW / 2, sy + 28, labelW, 18);
      ctx.font = 'bold 11px sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(omenText, sx, sy + 37);
      return;
    }

    const lType = MURA_LANDMARK_TYPE[m.id] || 'village';

    ctx.save();
    if (isRuin) {
      ctx.globalAlpha = 0.56;
    }

    ctx.fillStyle = isRuin ? 'rgba(41, 37, 36, 0.36)' : 'rgba(54, 41, 28, 0.48)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 8, 134, 92, 0, 0, Math.PI * 2); ctx.fill();

    if (!isRuin) {
      ctx.strokeStyle = visitedThisRun ? 'rgba(56, 189, 248, 0.55)' : (found ? 'rgba(74, 222, 128, 0.45)' : 'rgba(250, 204, 21, 0.70)');
      ctx.lineWidth = 2.5; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.ellipse(sx, sy + 8, 144, 102, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(251, 146, 60, 0.14)';
      ctx.beginPath(); ctx.arc(sx, sy, 125, 0, Math.PI * 2); ctx.fill();
    }

    const ruinTint = isRuin ? { tint: '#57534e', tintAlpha: 0.65 } : {};
    const customKey = `landmark_${m.id}`;
    const genericKey = `landmark_${lType}`;
    const resolvedKey = (ASSETS[customKey] && ASSETS[customKey].isExternal) ? customKey
                      : (ASSETS[genericKey] && ASSETS[genericKey].isExternal) ? genericKey
                      : null;

    if (resolvedKey) {
      if (lType !== 'village') {
        drawEntity(ctx, 'hut', sx - 86, sy + 8, 44, { ...hutOpt, ...ruinTint });
        drawEntity(ctx, 'hut', sx + 86, sy + 8, 44, { ...hutOpt, ...ruinTint });
      }
      const lSize = (lType === 'village') ? 172
        : ((m.id === 'sannai' || m.id === 'kasori' || m.id === 'oyu') ? 156 : 142);
      drawEntity(ctx, resolvedKey, sx, sy - 26, lSize, { shadow: false, ...ruinTint });
    } else if (lType === 'kaizuka' || lType === 'kasori_kaizuka') {
      drawEntity(ctx, 'hut', sx - 64, sy - 24, 46, { ...hutOpt, ...ruinTint });
      drawEntity(ctx, 'hut', sx + 64, sy - 24, 46, { ...hutOpt, ...ruinTint });
      ctx.fillStyle = '#e7e5e4'; ctx.strokeStyle = '#57534e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx - 52, sy - 10); ctx.quadraticCurveTo(sx, sy - 56, sx + 52, sy - 10); ctx.quadraticCurveTo(sx, sy - 2, sx - 52, sy - 10); ctx.fill(); ctx.stroke();
    } else if (lType === 'kaen_doki') {
      drawEntity(ctx, 'hut', sx - 56, sy - 16, 46, { ...hutOpt, ...ruinTint });
      drawEntity(ctx, 'hut', sx + 56, sy - 16, 46, { ...hutOpt, ...ruinTint });
      drawEntity(ctx, 'doki', sx, sy - 36, 64, { shadowY: 0.34, ...ruinTint });
    } else if (lType === 'obsidian_mine') {
      drawEntity(ctx, 'hut', sx - 58, sy - 16, 46, { ...hutOpt, ...ruinTint });
      drawEntity(ctx, 'obsidian', sx + 18, sy - 32, 62, { shadowY: 0.34, ...ruinTint });
    } else {
      drawEntity(ctx, 'hut', sx - 52, sy - 14, 54, { ...hutOpt, ...ruinTint });
      drawEntity(ctx, 'hut', sx + 52, sy - 14, 54, { ...hutOpt, ...ruinTint });
      drawEntity(ctx, 'hut', sx, sy - 46, 58, { ...hutOpt, ...ruinTint });
    }

    if (isRuin) {
      ctx.fillStyle = '#1c1917';
      ctx.beginPath(); ctx.ellipse(sx, sy + 18, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
    } else if (lType !== 'village') {
      const fireSize = (ASSETS.fire && ASSETS.fire.isExternal) ? 42 : 32;
      drawEntity(ctx, 'fire', sx, sy + 16, fireSize, { bob: Math.sin(sec * 18) * 1.2, shadow: false });
    }

    ctx.restore();

    const labelText = isRuin
      ? `${m.name.replace(/ムラ$/, '')}跡（廃村）`
      : m.name + (visitedThisRun ? ' (訪問済)' : '');
    const labelW = Math.max(134, labelText.length * 13 + 24);
    ctx.fillStyle = 'rgba(18, 14, 10, 0.78)';
    ctx.fillRect(sx - labelW / 2, sy + 34, labelW, 20);
    ctx.strokeStyle = isRuin ? '#78716c' : (visitedThisRun ? '#38bdf8' : (found ? '#4ade80' : '#facc15'));
    ctx.lineWidth = 1; ctx.strokeRect(sx - labelW / 2, sy + 34, labelW, 20);

    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = isRuin ? '#a8a29e' : (visitedThisRun ? '#bae6fd' : (found ? '#bbf7d0' : '#fde047'));
    ctx.fillText(labelText, sx, sy + 44);
  }

  function renderStoryIllustration(canvasId, type) {
    const c = document.getElementById(canvasId);
    if (!c) return;
    const x = c.getContext('2d');
    const W = c.width, H = c.height;
    const extKey = type === 'prologue' ? 'story_prologue' : 'story_ending';

    if (ASSETS[extKey] && ASSETS[extKey].isExternal) {
      const img = ASSETS[extKey].source;
      const iw = ASSETS[extKey].w, ih = ASSETS[extKey].h;
      const scale = Math.max(W / iw, H / ih);
      const dw = iw * scale, dh = ih * scale;
      x.clearRect(0, 0, W, H);
      x.imageSmoothingEnabled = true;
      x.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      return;
    }

    if (type === 'prologue') {
      // 夜明けの空と地平線の光
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0f172a');
      g.addColorStop(0.45, '#7c2d12');
      g.addColorStop(0.78, '#f59e0b');
      g.addColorStop(1, '#1c1917');
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);

      // 地平線から差し込む朝日の光筋
      x.save();
      const rayGrad = x.createRadialGradient(W * 0.5, H * 0.68, 8, W * 0.5, H * 0.68, W * 0.65);
      rayGrad.addColorStop(0, 'rgba(254, 249, 195, 0.55)');
      rayGrad.addColorStop(0.4, 'rgba(251, 146, 60, 0.22)');
      rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      x.fillStyle = rayGrad;
      x.fillRect(0, 0, W, H);

      for (let r = -3; r <= 3; r++) {
        x.fillStyle = 'rgba(254, 240, 138, 0.07)';
        x.beginPath();
        x.moveTo(W * 0.5, H * 0.68);
        x.lineTo(W * 0.5 + r * 52 - 18, 0);
        x.lineTo(W * 0.5 + r * 52 + 18, 0);
        x.closePath();
        x.fill();
      }
      x.restore();

      // 遠景の山並み
      x.fillStyle = '#292524';
      x.beginPath();
      x.moveTo(0, H * 0.72);
      x.lineTo(W * 0.22, H * 0.45);
      x.lineTo(W * 0.46, H * 0.64);
      x.lineTo(W * 0.72, H * 0.41);
      x.lineTo(W, H * 0.63);
      x.lineTo(W, H); x.lineTo(0, H);
      x.closePath(); x.fill();

      // 手前の大地と焚き火
      x.fillStyle = '#141210';
      x.fillRect(0, H * 0.74, W, H * 0.26);

      drawEntity(x, 'fire', W * 0.5, H * 0.74, 46, { shadow: false });
      drawEntity(x, 'boy', W * 0.34, H * 0.73, 98, { shadow: true });
      drawEntity(x, 'girl', W * 0.66, H * 0.73, 98, { flip: true, shadow: true });
    } else {
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0284c7'); g.addColorStop(0.5, '#fde047'); g.addColorStop(1, '#ca8a04');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      drawEntity(x, 'boy', W * 0.43, H * 0.65, 125);
      drawEntity(x, 'girl', W * 0.57, H * 0.65, 125, { flip: true });
    }
  }

  return {
    ASSETS,
    TILE_PATTERNS,
    getTintedSource,
    initAssets,
    drawEntity,
    getMuraLandmarkAssetUrl,
    drawMuraLandmark,
    renderStoryIllustration
  };
})();
