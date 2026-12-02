// =========================================================================
// api/ranking.js : Vercel Serverless Function (1プレイ獲得貝殻ランキング)
// Upstash Redis / Vercel KV REST API を使用（外部パッケージ不要）
// 環境変数: UPSTASH_REDIS_REST_URL & UPSTASH_REDIS_REST_TOKEN
//        (または KV_REST_API_URL & KV_REST_API_TOKEN)
// =========================================================================

function getRedisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
  return { url: url.replace(/\/+$/, ''), token };
}

async function redisCmd(cfg, args) {
  const res = await fetch(cfg.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(args)
  });
  if (!res.ok) throw new Error(`Redis HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.result;
}

function getBoardKey(diffParam) {
  if (diffParam === '0' || diffParam === '1' || diffParam === '2' || diffParam === '3') {
    return `jomon:rank:d:${diffParam}`;
  }
  return 'jomon:rank:all';
}

function sanitizeText(str, maxLen) {
  return String(str || '')
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const cfg = getRedisConfig();
  if (!cfg.url || !cfg.token) {
    return res.status(503).json({ ok: false, error: 'REDIS_NOT_CONFIGURED' });
  }

  try {
    if (req.method === 'GET') {
      const diff = (req.query && req.query.diff) ? String(req.query.diff) : 'all';
      const key = getBoardKey(diff);
      const raw = await redisCmd(cfg, ['ZREVRANGE', key, '0', '29']);
      const entries = (Array.isArray(raw) ? raw : []).map(item => {
        try { return JSON.parse(item); } catch (_) { return null; }
      }).filter(Boolean);
      return res.status(200).json({ ok: true, mode: 'online', diff, entries });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const name = sanitizeText(body.name, 12);
      const shells = Math.floor(Number(body.shells) || 0);
      const diff = Number(body.diff);
      const char = body.char === 'girl' ? 'girl' : 'boy';
      const sec = Math.max(0, Math.min(1000, Math.floor(Number(body.sec) || 0)));
      const ending = sanitizeText(body.ending, 24);

      if (!name) return res.status(400).json({ ok: false, error: 'INVALID_NAME' });
      if (shells <= 0 || shells > 500000) return res.status(400).json({ ok: false, error: 'INVALID_SHELLS' });
      if (![0, 1, 2, 3].includes(diff)) return res.status(400).json({ ok: false, error: 'INVALID_DIFF' });

      const entry = {
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        name,
        shells,
        diff,
        char,
        sec,
        ending,
        at: Date.now()
      };
      const payload = JSON.stringify(entry);

      // 総合（無差別級）＆難易度別の両方に登録
      await redisCmd(cfg, ['ZADD', 'jomon:rank:all', String(shells), payload]);
      await redisCmd(cfg, ['ZREMRANGEBYRANK', 'jomon:rank:all', '0', '-101']);

      const diffKey = getBoardKey(String(diff));
      await redisCmd(cfg, ['ZADD', diffKey, String(shells), payload]);
      await redisCmd(cfg, ['ZREMRANGEBYRANK', diffKey, '0', '-101']);

      return res.status(200).json({ ok: true, mode: 'online', entry });
    }

    return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'SERVER_ERROR' });
  }
};
