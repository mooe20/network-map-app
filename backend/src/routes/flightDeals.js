import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/subscription', requireAuth, async (req, res) => {
  try {
    const result = await pool.query('SELECT 1 FROM flight_deal_subscriptions WHERE user_id = $1', [req.user.id]);
    res.json({ subscribed: result.rows.length > 0 });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/subscription', requireAuth, async (req, res) => {
  try {
    await pool.query(
      'INSERT INTO flight_deal_subscriptions (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING',
      [req.user.id]
    );
    res.json({ subscribed: true });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

router.delete('/subscription', requireAuth, async (req, res) => {
  try {
    await pool.query('DELETE FROM flight_deal_subscriptions WHERE user_id = $1', [req.user.id]);
    res.json({ subscribed: false });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
