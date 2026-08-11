import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { sendFlightDealsToSubscribers } from '../jobs/flightDealsJob.js';

const router = Router();

// 合言葉(FLIGHT_DEALS_PUBLISH_SECRET)で認証する無料配信用エンドポイント。
// Anthropic APIを使わず、外部で作成済みの本文をそのまま購読者へメール送信する。
router.post('/publish', async (req, res) => {
  const secret = process.env.FLIGHT_DEALS_PUBLISH_SECRET;
  if (!secret || req.headers['x-publish-secret'] !== secret) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const { text } = req.body;
  if (!text || typeof text !== 'string') {
    return res.status(400).json({ error: 'text is required' });
  }
  try {
    const result = await sendFlightDealsToSubscribers(text);
    res.json(result);
  } catch (err) {
    console.error('Publish flight deals error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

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
