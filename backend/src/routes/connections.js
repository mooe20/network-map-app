import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// 自分の繋がり一覧（accepted）
router.get('/list', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        c.id as connection_id,
        c.met_count,
        CASE WHEN c.requester_id = $1 THEN c.receiver_id ELSE c.requester_id END as user_id,
        CASE WHEN c.requester_id = $1 THEN u2.name ELSE u1.name END as name,
        CASE WHEN c.requester_id = $1 THEN u2.company ELSE u1.company END as company,
        CASE WHEN c.requester_id = $1 THEN u2.title ELSE u1.title END as title,
        CASE WHEN c.requester_id = $1 THEN u2.avatar_url ELSE u1.avatar_url END as avatar_url,
        CASE WHEN c.requester_id = $1 THEN u2.node_color ELSE u1.node_color END as node_color,
        c.relationship_type, c.created_at
      FROM connections c
      JOIN users u1 ON u1.id = c.requester_id
      JOIN users u2 ON u2.id = c.receiver_id
      WHERE c.status = 'accepted' AND (c.requester_id = $1 OR c.receiver_id = $1)
      ORDER BY c.met_count DESC, c.created_at DESC
    `, [req.user.id]);
    res.json(result.rows);
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

router.get('/pending', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT c.id, c.relationship_type, c.created_at,
             u.id as user_id, u.name, u.company, u.title
      FROM connections c
      JOIN users u ON u.id = c.requester_id
      WHERE c.receiver_id = $1 AND c.status = 'pending'
    `, [req.user.id]);
    res.json(result.rows);
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

router.get('/status/:targetId', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT status FROM connections
      WHERE (requester_id = $1 AND receiver_id = $2)
         OR (requester_id = $2 AND receiver_id = $1)
    `, [req.user.id, req.params.targetId]);
    res.json({ status: result.rows[0]?.status ?? null });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

router.get('/network/:userId', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT c.id, c.requester_id, c.receiver_id, c.relationship_type, c.met_count,
             u1.name as requester_name, u1.company as requester_company, u1.node_color as requester_node_color,
             u2.name as receiver_name, u2.company as receiver_company, u2.node_color as receiver_node_color
      FROM connections c
      JOIN users u1 ON u1.id = c.requester_id
      JOIN users u2 ON u2.id = c.receiver_id
      WHERE c.status = 'accepted'
        AND (c.requester_id = $1 OR c.receiver_id = $1)
    `, [req.params.userId]);
    res.json(result.rows);
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// 自分からtargetIdまでの最短経路をBFSで探す
router.get('/path/:targetId', requireAuth, async (req, res) => {
  const startId = req.user.id;
  const endId = parseInt(req.params.targetId);
  if (startId === endId) return res.json({ path: [] });

  const MAX_DEPTH = 6;
  const visited = new Set([startId]);
  const queue = [[startId]]; // 経路の配列

  while (queue.length > 0) {
    const path = queue.shift();
    if (path.length >= MAX_DEPTH) continue;

    const current = path[path.length - 1];
    const result = await pool.query(`
      SELECT CASE WHEN requester_id = $1 THEN receiver_id ELSE requester_id END as neighbor_id
      FROM connections
      WHERE (requester_id = $1 OR receiver_id = $1) AND status = 'accepted'
    `, [current]);

    for (const row of result.rows) {
      const neighborId = row.neighbor_id;
      if (neighborId === endId) {
        const fullPath = [...path, neighborId];
        const userDetails = await pool.query(
          'SELECT id, name, company, avatar_url, node_color FROM users WHERE id = ANY($1)',
          [fullPath]
        );
        const userMap = {};
        userDetails.rows.forEach(u => { userMap[u.id] = u; });
        return res.json({ path: fullPath.map(id => userMap[id]).filter(Boolean) });
      }
      if (!visited.has(neighborId)) {
        visited.add(neighborId);
        queue.push([...path, neighborId]);
      }
    }
  }
  return res.json({ path: null }); // 経路なし
});

router.get('/heart-taken', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id FROM connections
       WHERE requester_id = $1 AND relationship_type = '♡'
         AND status IN ('pending', 'accepted')`,
      [req.user.id]
    );
    res.json({ taken: result.rows.length > 0 });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/', requireAuth, async (req, res) => {
  const { receiver_id, relationship_type } = req.body;
  if (receiver_id === req.user.id) {
    return res.status(400).json({ error: '自分自身には申請できません' });
  }
  try {
    // ♡は1人にしか送れない
    if (relationship_type === '♡') {
      const existing = await pool.query(
        `SELECT id FROM connections WHERE requester_id = $1 AND relationship_type = '♡' AND status IN ('pending', 'accepted')`,
        [req.user.id]
      );
      if (existing.rows.length > 0) {
        return res.status(409).json({ error: '♡ は1人にしか送れません' });
      }
    }
    const result = await pool.query(
      'INSERT INTO connections (requester_id, receiver_id, relationship_type) VALUES ($1, $2, $3) RETURNING *',
      [req.user.id, receiver_id, relationship_type || 'その他']
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: '既に申請済みです' });
    res.status(500).json({ error: 'Server error' });
  }
});

router.put('/:id/met', requireAuth, async (req, res) => {
  const { delta } = req.body;
  if (delta !== 1 && delta !== -1) return res.status(400).json({ error: 'delta must be 1 or -1' });
  try {
    const result = await pool.query(
      `UPDATE connections
       SET met_count = GREATEST(0, COALESCE(met_count, 0) + $1)
       WHERE id = $2 AND status = 'accepted'
         AND (requester_id = $3 OR receiver_id = $3)
       RETURNING met_count`,
      [delta, req.params.id, req.user.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: '繋がりが見つかりません' });
    res.json({ met_count: result.rows[0].met_count });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

router.put('/:id', requireAuth, async (req, res) => {
  const { status } = req.body;
  if (!['accepted', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  try {
    const result = await pool.query(
      'UPDATE connections SET status=$1 WHERE id=$2 AND receiver_id=$3 RETURNING *',
      [status, req.params.id, req.user.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: '申請が見つかりません' });
    res.json(result.rows[0]);
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
