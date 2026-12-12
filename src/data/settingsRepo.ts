import { normalizeSettings, serializeSettings, type Settings } from '@/domain/settings';
import type { SqlExecutor } from '@/lib/db/types';

export async function loadSettings(db: SqlExecutor): Promise<Settings> {
  const rows = await db.all<{ key: string; value: string }>('SELECT key, value FROM app_settings');
  return normalizeSettings(Object.fromEntries(rows.map((r) => [r.key, r.value])));
}

export async function saveSettings(db: SqlExecutor, patch: Partial<Settings>, now: number = Date.now()): Promise<void> {
  for (const [key, value] of serializeSettings(patch)) {
    await db.run(
      `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [key, value, now],
    );
  }
}
