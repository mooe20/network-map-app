import { pool } from '../db/pool.js';
import { findFlightDeals } from '../utils/flightDeals.js';
import { sendFlightDealsEmail } from '../utils/email.js';

export async function sendFlightDealsToSubscribers(dealsText) {
  const subscribers = await pool.query(`
    SELECT u.email FROM flight_deal_subscriptions s
    JOIN users u ON u.id = s.user_id
    WHERE u.email_verified = TRUE
  `);

  let sent = 0;
  for (const { email } of subscribers.rows) {
    try {
      await sendFlightDealsEmail(email, dealsText);
      sent++;
    } catch (err) {
      console.error(`Failed to send flight deals email to ${email}:`, err);
    }
  }
  return { subscriberCount: subscribers.rows.length, sent };
}

// Anthropic APIキーが設定されている場合のみ使う、自動リサーチ+配信パス（従量課金あり）
export async function runFlightDealsJob() {
  const dealsText = await findFlightDeals();
  await sendFlightDealsToSubscribers(dealsText);
}
