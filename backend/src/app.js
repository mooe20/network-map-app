import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import cron from 'node-cron';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync } from 'fs';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import connectionRoutes from './routes/connections.js';
import flightDealsRoutes from './routes/flightDeals.js';
import { runFlightDealsJob } from './jobs/flightDealsJob.js';

dotenv.config();

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/connections', connectionRoutes);
app.use('/api/flight-deals', flightDealsRoutes);

// 毎朝7時(日本時間)に航空券セール情報を購読者へメール送信
// ANTHROPIC_API_KEY未設定の場合はスキップ(その場合は /api/flight-deals/publish 経由での配信を利用する)
if (process.env.ANTHROPIC_API_KEY) {
  cron.schedule('0 7 * * *', () => {
    runFlightDealsJob().catch((err) => console.error('Flight deals job failed:', err));
  }, { timezone: 'Asia/Tokyo' });
}

// 本番環境: ビルド済みフロントエンドを配信
const frontendDist = join(__dirname, '../../frontend/dist');
if (existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (req, res) => {
    res.sendFile(join(frontendDist, 'index.html'));
  });
}

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
