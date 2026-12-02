// =========================================================================
// ranking.js : 1プレイ獲得貝殻ランキング（Vercel API ＋ ローカルフォールバック）
// =========================================================================
window.JomonRanking = (() => {
  const LOCAL_RANK_KEY = 'jomon_survivor_local_ranking_v1';
  const NAME_KEY = 'jomon_survivor_player_name_v1';

  function getSavedPlayerName() {
    try { return localStorage.getItem(NAME_KEY) || ''; } catch (_) { return ''; }
  }

  function setSavedPlayerName(name) {
    try { localStorage.setItem(NAME_KEY, String(name || '').trim().slice(0, 12)); } catch (_) {}
  }

  function loadLocalEntries() {
    try {
      const raw = JSON.parse(localStorage.getItem(LOCAL_RANK_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalEntry(entry) {
    const list = loadLocalEntries();
    list.push(entry);
    list.sort((a, b) => (b.shells - a.shells) || (b.sec - a.sec));
    const trimmed = list.slice(0, 60);
    try { localStorage.setItem(LOCAL_RANK_KEY, JSON.stringify(trimmed)); } catch (_) {}
    return trimmed;
  }

  async function fetchRanking(diff = 'all') {
    const diffParam = String(diff || 'all');
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 3500);
      const res = await fetch(`/api/ranking?diff=${encodeURIComponent(diffParam)}`, {
        method: 'GET',
        signal: ctrl.signal
      });
      clearTimeout(t);
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok && Array.isArray(data.entries)) {
          return { mode: 'online', entries: data.entries };
        }
      }
    } catch (_) {
      // GitHub Pages やローカル環境ではローカル自己ベストにフォールバック
    }

    const allLocal = loadLocalEntries();
    const filtered = diffParam === 'all'
      ? allLocal
      : allLocal.filter(e => String(e.diff) === diffParam);
    filtered.sort((a, b) => (b.shells - a.shells) || (b.sec - a.sec));
    return { mode: 'local', entries: filtered.slice(0, 30) };
  }

  async function submitRanking({ name, shells, diff, char, sec, ending }) {
    const cleanName = String(name || '').trim().slice(0, 12);
    if (!cleanName) return { ok: false, error: '名前を入力してください（1〜12文字）' };
    const cleanShells = Math.max(0, Math.floor(Number(shells) || 0));
    if (cleanShells <= 0) return { ok: false, error: '貝殻を1枚以上獲得した記録のみ登録できます' };

    setSavedPlayerName(cleanName);
    const entry = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      shells: cleanShells,
      diff: Number(diff) || 0,
      char: char === 'girl' ? 'girl' : 'boy',
      sec: Math.max(0, Math.min(1000, Math.floor(Number(sec) || 0))),
      ending: String(ending || '').slice(0, 24),
      at: Date.now()
    };

    saveLocalEntry(entry);

    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      const res = await fetch('/api/ranking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
        signal: ctrl.signal
      });
      clearTimeout(t);
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok) {
          return { ok: true, mode: 'online', entry };
        }
      }
    } catch (_) {
      // ローカル保存済みなのでフォールバック成功扱い
    }

    return { ok: true, mode: 'local', entry };
  }

  return {
    getSavedPlayerName,
    setSavedPlayerName,
    fetchRanking,
    submitRanking
  };
})();
