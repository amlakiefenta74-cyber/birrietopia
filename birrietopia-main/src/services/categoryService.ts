/**
 * Category Service — Pure business logic for category lookups.
 * UI → Context → Service → Storage
 */

import type { Language } from '@/lib/translations';
import { defaultCategories } from '@/context/AppContext';

/**
 * Get a category or subcategory name by ID.
 */
export function getCategoryNameById(id: string, language: Language): string {
  for (const cat of defaultCategories) {
    if (cat.id === id) return language === 'am' ? cat.nameAm : cat.name;
    const sub = cat.subcategories.find(s => s.id === id);
    if (sub) return language === 'am' ? sub.nameAm : sub.name;
  }
  return id;
}

/**
 * Get a category icon by ID.
 */
export function getCategoryIconById(id: string): string {
  for (const cat of defaultCategories) {
    if (cat.id === id) return cat.icon;
    if (cat.subcategories.find(s => s.id === id)) return cat.icon;
  }
  return '📋';
}

/**
 * Get parent category ID for a subcategory.
 */
export function getParentCategoryId(subcategoryId: string): string | null {
  for (const cat of defaultCategories) {
    if (cat.subcategories.some(sc => sc.id === subcategoryId)) {
      return cat.id;
    }
  }
  return null;
}
