import { validateCategoryInput, type Category, type CategoryInput } from '@/domain/categories';
import { createId } from '@/lib/id';
import type { SqlExecutor } from '@/lib/db/types';

import { NotFoundError, ValidationError } from './errors';
import { mapCategory, type CategoryRow } from './rows';

export async function listCategories(db: SqlExecutor): Promise<Category[]> {
  const rows = await db.all<CategoryRow>('SELECT * FROM categories ORDER BY position ASC, name ASC');
  return rows.map(mapCategory);
}

export async function createCategory(db: SqlExecutor, input: CategoryInput, now: number = Date.now()): Promise<Category> {
  const existing = await listCategories(db);
  const result = validateCategoryInput(input, existing);
  if (!result.ok) throw new ValidationError(result.errors);
  const id = createId('cat');
  const position = existing.reduce((max, c) => Math.max(max, c.position), -1) + 1;
  await db.run('INSERT INTO categories (id, name, color, position, created_at) VALUES (?, ?, ?, ?, ?)', [
    id,
    result.value.name,
    result.value.color,
    position,
    now,
  ]);
  return { id, ...result.value, position, createdAt: now };
}

export async function updateCategory(db: SqlExecutor, id: string, input: CategoryInput): Promise<void> {
  const existing = await listCategories(db);
  const result = validateCategoryInput(input, existing, id);
  if (!result.ok) throw new ValidationError(result.errors);
  const { changes } = await db.run('UPDATE categories SET name = ?, color = ? WHERE id = ?', [
    result.value.name,
    result.value.color,
    id,
  ]);
  if (changes === 0) throw new NotFoundError('Category', id);
}

/** Deletes a category; its tasks become uncategorized (ON DELETE SET NULL). */
export async function deleteCategory(db: SqlExecutor, id: string): Promise<void> {
  await db.run('DELETE FROM categories WHERE id = ?', [id]);
}
