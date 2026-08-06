import { pool } from '../db/pool.js';
import { findFlightDeals } from '../utils/flightDeals.js';
import { sendFlightDealsEmail } from '../utils/email.js';

export async function runFlightDealsJob() {
  const subscribers = await pool.query(`
    SELECT u.email FROM flight_deal_subscriptions s
    JOIN users u ON u.id = s.user_id
    WHERE u.email_verified = TRUE
  `);
  if (subscribers.rows.length === 0) return;

  const dealsText = await findFlightDeals();

  for (const { email } of subscribers.rows) {
    try {
      await sendFlightDealsEmail(email, dealsText);
    } catch (err) {
      console.error(`Failed to send flight deals email to ${email}:`, err);
    }
  }
}
