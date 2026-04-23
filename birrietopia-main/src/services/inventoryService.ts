/**
 * Inventory Service — Pure business logic for inventory operations.
 * UI → Context → Service → Storage
 */

import type { InventoryItem } from '@/context/AppContext';
import type { AccessPolicy } from '@/lib/accessControl';
import { combineAccess, requireFeature, requirePermission } from '@/lib/accessControl';

/**
 * Calculate total inventory value (quantity × unitPrice).
 */
export function calcInventoryValue(inventory: InventoryItem[]): number {
  return inventory.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
}

/**
 * Calculate potential revenue (quantity × sellingPrice).
 */
export function calcPotentialRevenue(inventory: InventoryItem[]): number {
  return inventory.reduce((sum, item) => sum + item.quantity * (item.sellingPrice || item.unitPrice), 0);
}

/**
 * Get items that are low in stock.
 */
export function getLowStockItems(inventory: InventoryItem[]): InventoryItem[] {
  return inventory.filter(i => i.quantity > 0 && i.quantity <= i.lowStockThreshold);
}

/**
 * Get items that are out of stock.
 */
export function getOutOfStockItems(inventory: InventoryItem[]): InventoryItem[] {
  return inventory.filter(i => i.quantity === 0);
}

/**
 * Enforce inventory creation permissions and Pro plan access.
 */
export function canUserCreateInventoryItem(policy: AccessPolicy) {
  return combineAccess(
    requireFeature(policy, 'inventory', 'inventoryFeatureLocked'),
    requirePermission(policy, 'inventory.manage', 'inventoryCreateDenied'),
  );
}
