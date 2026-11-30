import { get, set } from 'idb-keyval';
import type { Lang } from '../types';

export interface QueuedVoice {
  id: string;
  wav: Blob;
  lang: Lang;
  rmsDb: number;
  durationMs: number;
  clientTs: string;
}

const KEY = 'kk.voiceQueue';

export async function listQueue(): Promise<QueuedVoice[]> {
  try {
    return (await get<QueuedVoice[]>(KEY)) ?? [];
  } catch {
    return [];
  }
}

export async function enqueue(item: QueuedVoice): Promise<void> {
  const q = await listQueue();
  q.push(item);
  await set(KEY, q);
}

export async function removeFromQueue(id: string): Promise<void> {
  const q = await listQueue();
  await set(
    KEY,
    q.filter((x) => x.id !== id),
  );
}
