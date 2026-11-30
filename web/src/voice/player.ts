import { api } from '../api';
import { SPEECH_LANG } from '../i18n/ui-strings';
import type { Lang } from '../types';

let current: HTMLAudioElement | null = null;
let stopCurrent: (() => void) | null = null;

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!('speechSynthesis' in window)) return Promise.resolve([]);
  const voices = speechSynthesis.getVoices();
  if (voices.length) return Promise.resolve(voices);
  return new Promise((resolve) => {
    const done = () => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, 1000);
  });
}

/** Profile language voice, else Hindi, else null (caption only). */
async function pickVoice(lang: Lang): Promise<SpeechSynthesisVoice | null> {
  const voices = await loadVoices();
  const norm = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase();
  return voices.find((v) => norm(v).startsWith(lang)) ?? voices.find((v) => norm(v).startsWith('hi')) ?? null;
}

export async function speakWithBrowser(text: string, lang: Lang): Promise<void> {
  if (!('speechSynthesis' in window) || !text) return;
  const voice = await pickVoice(lang);
  if (!voice) return;
  speechSynthesis.cancel();
  await new Promise<void>((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang || SPEECH_LANG[lang];
    u.rate = 0.95;
    const timer = setTimeout(resolve, Math.max(4000, text.length * 120));
    const end = () => {
      clearTimeout(timer);
      resolve();
    };
    u.onend = end;
    u.onerror = end;
    stopCurrent = () => {
      speechSynthesis.cancel();
      end();
    };
    speechSynthesis.speak(u);
  });
  stopCurrent = null;
}

function playBase64Wav(b64: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const audio = new Audio(`data:audio/wav;base64,${b64}`);
    current = audio;
    const end = () => {
      current = null;
      stopCurrent = null;
      resolve();
    };
    audio.onended = end;
    audio.onerror = () => reject(new Error('audio_error'));
    stopCurrent = () => {
      audio.pause();
      end();
    };
    audio.play().catch(reject);
  });
}

/** Plays the server's Bulbul audio, else speaks the text with speechSynthesis. */
export async function playReply(text: string, audioB64: string | null, lang: Lang): Promise<void> {
  stopPlayback();
  if (audioB64) {
    try {
      await playBase64Wav(audioB64);
      return;
    } catch {
      /* fall back to the browser voice */
    }
  }
  await speakWithBrowser(text, lang);
}

/** Speaks a short line in the given language (language-picker samples): server voice, else the browser's. */
export async function speakSample(text: string, lang: Lang): Promise<void> {
  stopPlayback();
  try {
    const blob = await api.tts(text, lang);
    const url = URL.createObjectURL(blob);
    await new Promise<void>((resolve, reject) => {
      const audio = new Audio(url);
      current = audio;
      const end = () => {
        current = null;
        stopCurrent = null;
        URL.revokeObjectURL(url);
        resolve();
      };
      audio.onended = end;
      audio.onerror = () => reject(new Error('audio_error'));
      stopCurrent = () => {
        audio.pause();
        end();
      };
      audio.play().catch(reject);
    });
  } catch {
    await speakWithBrowser(text, lang);
  }
}

export function stopPlayback(): void {
  if (stopCurrent) stopCurrent();
  if (current) current.pause();
  current = null;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
