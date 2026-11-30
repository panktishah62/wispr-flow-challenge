import { config, spendSarvam } from '../config';
import { LANG_CODE, type Lang } from '../types';

const KEYTERMS = ['Ola', 'Uber', 'Rapido', 'CNG', 'UPI', 'PhonePe', 'GPay', 'aloo', 'pav', 'besan', 'plate'];

export { LANG_CODE };

export async function transcribeSarvam(wav: Buffer, lang: Lang, signal: AbortSignal): Promise<string> {
  const send = (withKeyterms: boolean) => {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(wav)], { type: 'audio/wav' }), 'audio.wav');
    form.append('model', 'saaras:v4');
    form.append('mode', 'codemix');
    form.append('language_code', LANG_CODE[lang]);
    if (withKeyterms) form.append('keyterms', JSON.stringify(KEYTERMS));
    spendSarvam();
    return fetch('https://api.sarvam.ai/speech-to-text', {
      method: 'POST',
      signal,
      headers: { 'api-subscription-key': config.sarvamKey },
      body: form,
    });
  };

  let res = await send(true);
  if (res.status === 400 || res.status === 422) {
    // Retry without the optional keyterms in case this API version rejects them.
    res = await send(false);
  }
  if (!res.ok) throw new Error(`sarvam stt ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = (await res.json()) as { transcript?: string };
  return (json.transcript ?? '').trim();
}
