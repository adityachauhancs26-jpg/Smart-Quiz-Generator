import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  explainMistakeOnServer,
  extractNotesFromImageOnServer,
  generateExamMockOnServer,
  generateQuizOnServer,
  isGeminiConfigured,
} from './server/aiService.ts';
import {
  getTeacherGateStatus,
  setupTeacherPasscode,
  unlockTeacherWithPasscode,
  verifyTeacherToken,
} from './server/teacherAuth.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  const smallJsonParser = express.json({ limit: '100kb' });
  const mediaJsonParser = express.json({ limit: '15mb' });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      data: {
        geminiAvailable: isGeminiConfigured(),
      },
      error: null,
    });
  });

  app.get('/api/teacher/status', (_req, res) => {
    res.json({
      ok: true,
      data: getTeacherGateStatus(),
      error: null,
    });
  });

  app.post('/api/teacher/setup', smallJsonParser, (req, res) => {
    const { passcode } = req.body ?? {};
    const result = setupTeacherPasscode(passcode);
    if (!result.ok) {
      res.status(result.status).json({
        ok: false,
        data: null,
        error: result.error,
      });
      return;
    }
    res.json({
      ok: true,
      data: {
        token: result.token,
        expiresAt: result.expiresAt,
        configured: true,
        envManaged: false,
      },
      error: null,
    });
  });

  app.post('/api/teacher/unlock', smallJsonParser, (req, res) => {
    const { passcode } = req.body ?? {};
    const result = unlockTeacherWithPasscode(passcode);
    if (!result.ok) {
      res.status(result.status).json({
        ok: false,
        data: null,
        error: result.error,
      });
      return;
    }
    res.json({
      ok: true,
      data: {
        token: result.token,
        expiresAt: result.expiresAt,
      },
      error: null,
    });
  });

  app.get('/api/teacher/verify', (req, res) => {
    const authHeader = req.headers.authorization;
    const token =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';
    res.json({
      ok: true,
      data: {
        valid: verifyTeacherToken(token),
      },
      error: null,
    });
  });

  function sendServerResult<T>(res: express.Response, result: { ok: boolean; data: T | null; error: string | null; httpStatus?: number }) {
    const status = result.ok ? 200 : (result.httpStatus ?? 400);
    res.status(status).json({
      ok: result.ok,
      data: result.data,
      error: result.error,
    });
  }

  app.post('/api/ai/generate-quiz', smallJsonParser, async (req, res) => {
    try {
      const { notes, topic, count, mockMode, questionStyle } = req.body ?? {};
      const result = await generateQuizOnServer({
        notes,
        topic,
        count,
        mockMode: Boolean(mockMode),
        questionStyle,
      });
      sendServerResult(res, result);
    } catch (err) {
      console.error('[POST /api/ai/generate-quiz] Unexpected error:', err);
      res.status(500).json({
        ok: false,
        data: null,
        error: 'An unexpected server error occurred while generating the quiz.',
      });
    }
  });

  app.post('/api/ai/generate-exam-mock', smallJsonParser, async (req, res) => {
    try {
      const { exam, subject, topicFocus, count, difficulty, questionStyle, mockMode } =
        req.body ?? {};
      const result = await generateExamMockOnServer({
        exam,
        subject,
        topicFocus,
        count,
        difficulty,
        questionStyle,
        mockMode: Boolean(mockMode),
      });
      sendServerResult(res, result);
    } catch (err) {
      console.error('[POST /api/ai/generate-exam-mock] Unexpected error:', err);
      res.status(500).json({
        ok: false,
        data: null,
        error: 'An unexpected server error occurred while generating the exam mock test.',
      });
    }
  });

  app.post('/api/ai/explain-mistake', smallJsonParser, async (req, res) => {
    try {
      const { question, selectedIndex, selectedIndices, sourceText, mockMode } = req.body ?? {};
      const result = await explainMistakeOnServer({
        question,
        selectedIndex,
        selectedIndices,
        sourceText,
        mockMode: Boolean(mockMode),
      });
      sendServerResult(res, result);
    } catch (err) {
      console.error('[POST /api/ai/explain-mistake] Unexpected error:', err);
      res.status(500).json({
        ok: false,
        data: null,
        error: 'An unexpected server error occurred while explaining the mistake.',
      });
    }
  });

  app.post('/api/ai/extract-notes', mediaJsonParser, async (req, res) => {
    try {
      const { imageBase64, mimeType, mockMode } = req.body ?? {};
      const result = await extractNotesFromImageOnServer({
        imageBase64,
        mimeType,
        mockMode: Boolean(mockMode),
      });
      sendServerResult(res, result);
    } catch (err) {
      console.error('[POST /api/ai/extract-notes] Unexpected error:', err);
      res.status(500).json({
        ok: false,
        data: null,
        error: 'An unexpected server error occurred while reading the notes file.',
      });
    }
  });

  // Never allow unmatched /api/* routes to fall through to Vite/static SPA HTML (200).
  app.use('/api', (_req, res) => {
    res.status(404).json({
      ok: false,
      data: null,
      error: 'API endpoint not found.',
    });
  });

  // Ensure /api routes always respond with structured JSON rather than Express's default HTML error page.
  app.use(
    '/api',
    (
      err: { type?: string; status?: number; statusCode?: number; message?: string },
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (err?.type === 'entity.too.large' || err?.status === 413 || err?.statusCode === 413) {
        res.status(413).json({
          ok: false,
          data: null,
          error: 'The uploaded file is too large to process. Please upload a smaller photo or PDF.',
        });
        return;
      }
      if (err instanceof SyntaxError || err?.type === 'entity.parse.failed') {
        res.status(400).json({
          ok: false,
          data: null,
          error: 'Invalid JSON request payload.',
        });
        return;
      }
      console.error('[/api] Middleware error:', err);
      res.status(err?.statusCode || err?.status || 500).json({
        ok: false,
        data: null,
        error: 'An unexpected server error occurred.',
      });
    }
  );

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
