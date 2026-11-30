import { config } from '../config';
import type { Lang } from '../types';

const DICTIONARY = ['Ola', 'Uber', 'Rapido', 'CNG', 'petrol', 'toll', 'parking', 'UPI', 'PhonePe', 'GPay', 'cash', 'aloo', 'tel', 'pav', 'besan', 'chai', 'plate', 'udhaar'];

export async function transcribeWispr(wav: Buffer, lang: Lang, name: string | null, signal: AbortSignal): Promise<string> {
  const body: Record<string, unknown> = {
    audio: wav.toString('base64'),
    language: [lang],
    context: {
      app: { name: 'Kamai Khata', type: 'other' },
      dictionary_context: DICTIONARY,
      user_first_name: name ?? '',
    },
  };
  const send = () =>
    fetch('https://platform-api.wisprflow.ai/api/v1/dash/api', {
      method: 'POST',
      signal,
      headers: { Authorization: `Bearer ${config.wisprKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  let res = await send();
  if (res.status === 400 || res.status === 422) {
    const detail = await res.text();
    // The OpenAPI spec still lists the deprecated `properties` field as required.
    if (/properties/i.test(detail)) {
      body.properties = {};
      res = await send();
    } else {
      throw new Error(`wispr ${res.status}: ${detail.slice(0, 200)}`);
    }
  }
  if (!res.ok) throw new Error(`wispr ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = (await res.json()) as { text?: string; detected_language?: string };
  return (json.text ?? '').trim();
}
