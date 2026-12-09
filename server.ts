import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  explainMistakeOnServer,
  extractNotesFromImageOnServer,
  generateQuizOnServer,
  isGeminiConfigured,
} from './server/aiService.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      data: {
        geminiAvailable: isGeminiConfigured(),
      },
      error: null,
    });
  });

  app.post('/api/ai/generate-quiz', async (req, res) => {
    try {
      const { notes, topic, count, mockMode } = req.body ?? {};
      const result = await generateQuizOnServer({
        notes,
        topic,
        count,
        mockMode: Boolean(mockMode),
      });
      res.status(result.ok ? 200 : 400).json(result);
    } catch (err) {
      console.error('[POST /api/ai/generate-quiz] Unexpected error:', err);
      res.status(500).json({
        ok: false,
        data: null,
        error: 'An unexpected server error occurred while generating the quiz.',
      });
    }
  });

  app.post('/api/ai/explain-mistake', async (req, res) => {
    try {
      const { question, selectedIndex, sourceText, mockMode } = req.body ?? {};
      const result = await explainMistakeOnServer({
        question,
        selectedIndex,
        sourceText,
        mockMode: Boolean(mockMode),
      });
      res.status(result.ok ? 200 : 400).json(result);
    } catch (err) {
      console.error('[POST /api/ai/explain-mistake] Unexpected error:', err);
      res.status(500).json({
        ok: false,
        data: null,
        error: 'An unexpected server error occurred while explaining the mistake.',
      });
    }
  });

  app.post('/api/ai/extract-notes', express.json({ limit: '6mb' }), async (req, res) => {
    try {
      const { imageBase64, mimeType, mockMode } = req.body ?? {};
      const result = await extractNotesFromImageOnServer({
        imageBase64,
        mimeType,
        mockMode: Boolean(mockMode),
      });
      res.status(result.ok ? 200 : 400).json(result);
    } catch (err) {
      console.error('[POST /api/ai/extract-notes] Unexpected error:', err);
      res.status(500).json({
        ok: false,
        data: null,
        error: 'An unexpected server error occurred while reading the notes photo.',
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('/{*splat}', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Quiz Generator server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
