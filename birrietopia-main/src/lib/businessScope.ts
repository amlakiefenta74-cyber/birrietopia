import type { AppSettingsRecord } from '@/lib/db';

type BusinessProfileLike = NonNullable<AppSettingsRecord['businesses']>[number];
type BusinessScopedEntity = { businessId?: string; deletedAt?: string | null };

export function filterBusinessItems<T extends BusinessScopedEntity>(items: T[], businessId: string, includeDeleted = false): T[] {
  return items.filter((item) => {
    const belongsToBusiness = (item.businessId ?? businessId) === businessId;
    const isActive = includeDeleted ? true : item.deletedAt === null || item.deletedAt === undefined;
    return belongsToBusiness && isActive;
  });
}

export function buildBusinessScopedSettingsRecord(record: AppSettingsRecord, businessId?: string): AppSettingsRecord {
  if (!businessId) return record;

  const businesses = record.businesses?.filter((business) => business.id === businessId) ?? [];
  const activeBusiness = businesses[0];

  return {
    ...record,
    currentBusinessId: businessId,
    businesses,
    businessName: activeBusiness?.name ?? record.businessName,
    ownerName: activeBusiness?.ownerName ?? record.ownerName,
    phoneNumber: activeBusiness?.phoneNumber ?? record.phoneNumber,
    address: activeBusiness?.address ?? record.address,
    businessType: activeBusiness?.businessType ?? record.businessType,
    businessLogo: activeBusiness?.logoDataUrl ?? record.businessLogo,
    currency: activeBusiness?.currency ?? record.currency,
    inventoryCategories: activeBusiness?.inventoryCategories ?? record.inventoryCategories,
  };
}

export function mergeBusinessProfiles(existing: BusinessProfileLike[] = [], incoming: BusinessProfileLike[] = []): BusinessProfileLike[] {
  const merged = new Map(existing.map((business) => [business.id, business]));
  incoming.forEach((business) => merged.set(business.id, business));
  return Array.from(merged.values());
}

export function mergeBusinessScopedSettings(existing: AppSettingsRecord, incoming: AppSettingsRecord, businessIds: string[]): AppSettingsRecord {
  const incomingBusinesses = incoming.businesses?.filter((business) => businessIds.includes(business.id)) ?? [];
  const businesses = mergeBusinessProfiles(existing.businesses, incomingBusinesses);
  const activeBusiness = businesses.find((business) => business.id === incoming.currentBusinessId)
    ?? businesses.find((business) => business.id === existing.currentBusinessId)
    ?? businesses[0];

  return {
    ...existing,
    ...incoming,
    currentBusinessId: activeBusiness?.id ?? incoming.currentBusinessId ?? existing.currentBusinessId,
    businesses,
    businessName: activeBusiness?.name ?? incoming.businessName,
    ownerName: activeBusiness?.ownerName ?? incoming.ownerName,
    phoneNumber: activeBusiness?.phoneNumber ?? incoming.phoneNumber,
    address: activeBusiness?.address ?? incoming.address,
    businessType: activeBusiness?.businessType ?? incoming.businessType,
    businessLogo: activeBusiness?.logoDataUrl ?? incoming.businessLogo,
    currency: activeBusiness?.currency ?? incoming.currency,
    inventoryCategories: activeBusiness?.inventoryCategories ?? incoming.inventoryCategories,
    updatedAt: new Date().toISOString(),
  };
}
