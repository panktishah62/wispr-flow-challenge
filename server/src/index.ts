import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { config, providers } from './config';
import { getDb } from './db';
import { configRouter } from './routes/config';
import { demoRouter } from './routes/demo';
import { entriesRouter } from './routes/entries';
import { PROVIDER_PATHS, rateLimiter } from './routes/limits';
import { profileRouter } from './routes/profile';
import { reportRouter } from './routes/report';
import { summaryRouter } from './routes/summary';
import { textRouter } from './routes/text';
import { ttsRouter } from './routes/tts';
import { requireDevice } from './routes/util';
import { voiceRouter } from './routes/voice';
import { prewarmTts } from './tts/sarvam';

export function createApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.use(express.json({ limit: '256kb' }));

  const api = express.Router();
  api.use(configRouter); // /health and /config: no device id needed
  api.use(requireDevice);
  api.use(PROVIDER_PATHS, rateLimiter({ max: config.rateLimitPerMin }));
  api.use(voiceRouter);
  api.use(textRouter);
  api.use(entriesRouter);
  api.use(profileRouter);
  api.use(summaryRouter);
  api.use(reportRouter);
  api.use(ttsRouter);
  api.use(demoRouter);
  api.use((_req, res) => {
    res.status(404).json({ error: 'not_found' });
  });
  app.use('/api', api);

  const webDist = path.resolve(__dirname, '../../web/dist');
  if (fs.existsSync(webDist)) {
    app.use(
      express.static(webDist, {
        setHeaders: (res, file) => {
          if (file.endsWith('sw.js') || file.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache');
        },
      }),
    );
    app.get('*', (_req, res) => res.sendFile(path.join(webDist, 'index.html')));
  } else {
    app.get('/', (_req, res) =>
      res.type('text').send('Kamai Khata API is running. Build the web app (npm run build -w web) or use the Vite dev server.'),
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: Error & { code?: string; status?: number }, _req: Request, res: Response, _next: NextFunction) => {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: 'audio_too_large' });
      return;
    }
    if (err.status && err.status < 500) {
      res.status(err.status).json({ error: 'bad_request', message: err.message });
      return;
    }
    console.error('[error]', err);
    res.status(500).json({ error: 'internal_error' });
  });

  return app;
}

if (require.main === module) {
  getDb();
  const app = createApp();
  app.listen(config.port, () => {
    const p = providers();
    console.log(`Kamai Khata listening on http://localhost:${config.port}`);
    const stt = [p.stt.wispr && 'Wispr', p.stt.sarvam && 'Sarvam'].filter(Boolean).join(' + ') || 'browser (no keys)';
    console.log(`Providers → STT: ${stt} | LLM: ${p.llm ? 'Sarvam' : 'off (rules only)'} | TTS: ${p.tts ? 'Sarvam' : 'browser'}`);
    prewarmTts().catch((err) => console.warn('[tts] prewarm failed', err));
  });
}
