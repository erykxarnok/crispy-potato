import type { ValidationResult } from './tasks';

export interface Category {
  id: string;
  name: string;
  color: string;
  position: number;
  createdAt: number;
}

export interface CategoryInput {
  name: string;
  color: string;
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function validateCategoryInput(
  input: CategoryInput,
  existing: readonly Pick<Category, 'id' | 'name'>[] = [],
  ignoreId?: string,
): ValidationResult<CategoryInput, Partial<Record<keyof CategoryInput, string>>> {
  const errors: Partial<Record<keyof CategoryInput, string>> = {};
  const name = input.name.trim().replace(/\s+/g, ' ');
  if (!name) errors.name = 'Name the category.';
  else if (name.length > 40) errors.name = 'Keep the name under 40 characters.';
  else if (existing.some((c) => c.id !== ignoreId && c.name.toLowerCase() === name.toLowerCase())) {
    errors.name = 'A category with this name already exists.';
  }
  if (!HEX_RE.test(input.color)) errors.color = 'Choose a colour.';
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { name, color: input.color.toUpperCase() } };
}
