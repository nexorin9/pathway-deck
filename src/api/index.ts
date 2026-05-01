import express from 'express';
import cors from 'cors';
import path from 'path';
import { errorHandler } from './middleware/error-handler';
import { loadItems } from '@/core/medical-item-store';
import cardsRouter from './routes/cards';
import decksRouter from './routes/decks';
import checkRouter from './routes/check';
import templatesRouter from './routes/templates';

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;

app.use(cors());
app.use(express.json());

const frontendPath = path.resolve(__dirname, '../../dist/frontend');
app.use(express.static(frontendPath));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/cards', cardsRouter);
app.use('/api/decks', decksRouter);
app.use('/api/check', checkRouter);
app.use('/api/templates', templatesRouter);

app.use(errorHandler);

if (process.env.NODE_ENV !== 'test') {
  // 启动时预加载诊疗项目数据
  const dataPath = path.resolve(process.cwd(), 'data/medical-items.json');
  try {
    const count = loadItems(dataPath).length;
    console.log(`[Pathway-Deck] Loaded ${count} medical items from ${dataPath}`);
  } catch (err) {
    console.error('[Pathway-Deck] Failed to load medical items:', err);
  }

  app.listen(PORT, () => {
    console.log(`[Pathway-Deck] Server is running on http://localhost:${PORT}`);
    console.log(`[Pathway-Deck] Health check: http://localhost:${PORT}/api/health`);
  });
}

export default app;
