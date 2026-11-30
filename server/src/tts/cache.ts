import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config';

function dir(): string {
  return path.join(config.dataDir, 'tts-cache');
}

export function cacheKey(lang: string, speaker: string, pace: number, text: string): string {
  return crypto.createHash('sha1').update(`${lang}|${speaker}|${pace}|${text}`).digest('hex');
}

export function readCache(key: string): string | null {
  try {
    return fs.readFileSync(path.join(dir(), `${key}.wav`)).toString('base64');
  } catch {
    return null;
  }
}

export function writeCache(key: string, base64: string): void {
  try {
    fs.mkdirSync(dir(), { recursive: true });
    fs.writeFileSync(path.join(dir(), `${key}.wav`), Buffer.from(base64, 'base64'));
  } catch (err) {
    console.warn('[tts-cache] write failed', (err as Error).message);
  }
}
