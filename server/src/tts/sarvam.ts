import { config, sarvamKey, spendSarvam } from '../config';
import { LANG_CODE } from '../stt/sarvam';
import { profileLangs } from '../db';
import { STATIC_KEYS, templateText } from '../replies/templates';
import type { Lang } from '../types';
import { cacheKey, readCache, writeCache } from './cache';

const TIMEOUT_MS = 5000;

/** Returns base64 WAV, or null when there is no key or the call fails (client falls back to speechSynthesis). */
export async function synthesize(text: string, lang: Lang, timeoutMs = TIMEOUT_MS): Promise<string | null> {
  const apiKey = sarvamKey();
  if (!apiKey || !text.trim()) return null;
  const key = cacheKey(lang, config.ttsSpeaker, config.ttsPace, text);
  const cached = readCache(key);
  if (cached) return cached;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    spendSarvam();
    const res = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'api-subscription-key': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        language_code: LANG_CODE[lang],
        model: 'bulbul:v3',
        speaker: config.ttsSpeaker,
        pace: config.ttsPace,
        speech_sample_rate: 22050,
        output_audio_codec: 'wav',
        enable_preprocessing: true,
      }),
    });
    if (!res.ok) {
      console.warn('[tts] http', res.status, (await res.text()).slice(0, 200));
      return null;
    }
    const json = (await res.json()) as { audios?: string[] };
    const audio = json.audios?.[0] ?? null;
    if (audio) writeCache(key, audio);
    return audio;
  } catch (err) {
    console.warn('[tts] failed', (err as Error).message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fill the cache with every variable-free template, in the background. Only for Hindi and the
 * languages users have picked; other languages are cached the first time each phrase is spoken.
 */
export async function prewarmTts(): Promise<void> {
  if (!sarvamKey() || !config.ttsPrewarm) return;
  const langs = [...new Set<Lang>(['hi', ...profileLangs()])];
  for (const key of STATIC_KEYS) {
    for (const lang of langs) {
      await synthesize(templateText(lang, key), lang, 15000);
    }
  }
  console.log(`[tts] pre-warmed ${STATIC_KEYS.length * langs.length} phrases`);
}
