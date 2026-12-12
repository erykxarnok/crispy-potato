import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { exportAllData } from '@/data/backupRepo';
import type { Database } from '@/lib/db/types';

export type ExportResult = 'shared' | 'downloaded' | 'saved';

function fileName(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `dofirst-export-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

/**
 * Writes every task, category, block, session and setting to a JSON file and hands it to the
 * system share sheet (native) or downloads it (web). Nothing leaves the device unless the user
 * chooses a destination.
 */
export async function exportData(db: Database): Promise<ExportResult> {
  const now = new Date();
  const json = JSON.stringify(await exportAllData(db, now.getTime()), null, 2);
  const name = fileName(now);

  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
    return 'downloaded';
  }

  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  await file.write(json);
  if (!(await Sharing.isAvailableAsync())) {
    // Fall back to the app's documents folder so the export is never lost.
    const kept = new File(Paths.document, name);
    if (kept.exists) kept.delete();
    await kept.write(json);
    return 'saved';
  }
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Export doFirst data' });
  return 'shared';
}
