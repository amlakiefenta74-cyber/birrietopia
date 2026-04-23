import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  ChevronLeft,
  History,
  Home,
  Package,
  Pencil,
  Plus,
  Search,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { useApp, type InventoryCategory, type InventoryCategoryRecord, type InventoryItem, type InventoryUnit } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { useSubscription } from '@/context/SubscriptionContext';
import { canUserCreateInventoryItem } from '@/services/inventoryService';
import { useToast } from '@/hooks/use-toast';
import { DestructiveActionDialog } from '@/components/DestructiveActionDialog';

const unitOptions: InventoryUnit[] = ['pcs', 'kg', 'liter', 'box', 'bag', 'meter'];
const categoryColors = ['#16A34A', '#F59E0B', '#0EA5E9', '#8B5CF6', '#EC4899', '#EF4444', '#64748B'];

export default function Inventory() {
  const {
    t,
    inventory,
    inventoryCategories,
    addInventoryItem,
    editInventoryItem,
    deleteInventoryItem,
    addStockMovement,
    addInventoryCategory,
    editInventoryCategory,
    deleteInventoryCategory,
    formatCurrency,
    language,
    diftarPeople,
    getInventoryCategoryName,
  } = useApp();
  const { hasPermission, user } = useAuth();
  const { canUseFeature, isWithinLimit } = useSubscription();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [showProductSheet, setShowProductSheet] = useState(false);
  const [showCategorySheet, setShowCategorySheet] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [editingCategory, setEditingCategory] = useState<InventoryCategoryRecord | null>(null);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState<string | 'all'>('all');
  const [showStockModal, setShowStockModal] = useState<{ item: InventoryItem; type: 'in' | 'out' } | null>(null);
  const [showMovements, setShowMovements] = useState<string | null>(null);
  const [stockForm, setStockForm] = useState({ quantity: '', note: '' });
  const [pendingDeleteInventoryId, setPendingDeleteInventoryId] = useState<string | null>(null);
  const [pendingDeleteCategoryId, setPendingDeleteCategoryId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    nameAm: '',
    quantity: '',
    unitPrice: '',
    sellingPrice: '',
    lowStockThreshold: '',
    unit: 'pcs' as InventoryUnit,
    category: inventoryCategories[0]?.id ?? 'other',
    supplier: '',
    notes: '',
  });
  const [categoryForm, setCategoryForm] = useState({ name: '', nameAm: '', color: '#16A34A' });

  const suppliers = diftarPeople.filter((person) => person.type === 'supplier');
  const lowStockItems = inventory.filter((item) => item.quantity <= item.lowStockThreshold);
  const totalValue = inventory.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const createAccess = canUserCreateInventoryItem({
    role: user?.role ?? 'owner',
    hasPermission,
    canUseFeature,
    isWithinLimit,
  });
  const canManageInventory = hasPermission('inventory.manage') && canUseFeature('inventory');

  const filtered = useMemo(() => inventory.filter((item) => {
    const term = search.toLowerCase();
    const matchSearch = item.name.toLowerCase().includes(term) || item.nameAm.toLowerCase().includes(term);
    const matchCategory = filterCategory === 'all' || item.category === filterCategory;
    return matchSearch && matchCategory;
  }), [filterCategory, inventory, search]);

  const getUnitLabel = (unit: InventoryUnit) => t(`unit${unit.charAt(0).toUpperCase() + unit.slice(1)}`);

  const resetProductForm = () => {
    setForm({
      name: '',
      nameAm: '',
      quantity: '',
      unitPrice: '',
      sellingPrice: '',
      lowStockThreshold: '',
      unit: 'pcs',
      category: inventoryCategories[0]?.id ?? 'other',
      supplier: '',
      notes: '',
    });
  };

  const resetCategoryForm = () => {
    setCategoryForm({ name: '', nameAm: '', color: '#16A34A' });
    setEditingCategory(null);
  };

  const closeProductSheet = () => {
    setShowProductSheet(false);
    setEditing(null);
    resetProductForm();
  };

  const handleAdd = () => {
    if (!createAccess.allowed) {
      toast({
        variant: 'destructive',
        title: t('accessRestricted'),
        description: t(createAccess.reasonKey ?? 'inventoryCreateDenied'),
      });
      return;
    }
    if (!form.name || !form.quantity) return;
    addInventoryItem({
      name: form.name,
      nameAm: form.nameAm || form.name,
      quantity: Number(form.quantity),
      unitPrice: Number(form.unitPrice) || 0,
      sellingPrice: Number(form.sellingPrice) || 0,
      lowStockThreshold: Number(form.lowStockThreshold) || 0,
      unit: form.unit,
      category: form.category,
      supplier: form.supplier,
      notes: form.notes,
    });
    closeProductSheet();
  };

  const handleEdit = () => {
    if (!editing || !form.name) return;
    editInventoryItem(editing.id, {
      name: form.name,
      nameAm: form.nameAm || form.name,
      quantity: Number(form.quantity),
      unitPrice: Number(form.unitPrice) || 0,
      sellingPrice: Number(form.sellingPrice) || 0,
      lowStockThreshold: Number(form.lowStockThreshold) || 0,
      unit: form.unit,
      category: form.category,
      supplier: form.supplier,
      notes: form.notes,
    });
    closeProductSheet();
  };

  const handleSaveCategory = () => {
    if (!categoryForm.name.trim()) return;
    if (editingCategory) {
      editInventoryCategory(editingCategory.id, categoryForm);
    } else {
      addInventoryCategory(categoryForm);
    }
    resetCategoryForm();
  };

  const handleStockMovement = () => {
    if (!showStockModal || !stockForm.quantity || Number(stockForm.quantity) <= 0) return;
    addStockMovement(showStockModal.item.id, {
      type: showStockModal.type,
      quantity: Number(stockForm.quantity),
      date: new Date().toISOString().split('T')[0],
      note: stockForm.note,
    });
    setStockForm({ quantity: '', note: '' });
    setShowStockModal(null);
  };

  const startEdit = (item: InventoryItem) => {
    setEditing(item);
    setShowProductSheet(true);
    setForm({
      name: item.name,
      nameAm: item.nameAm,
      quantity: String(item.quantity),
      unitPrice: String(item.unitPrice),
      sellingPrice: String(item.sellingPrice || 0),
      lowStockThreshold: String(item.lowStockThreshold || 0),
      unit: item.unit || 'pcs',
      category: item.category || (inventoryCategories[0]?.id ?? 'other'),
      supplier: item.supplier || '',
      notes: item.notes || '',
    });
  };

  const startEditCategory = (category: InventoryCategoryRecord) => {
    setEditingCategory(category);
    setCategoryForm({ name: category.name, nameAm: category.nameAm, color: category.color ?? '#16A34A' });
  };

  const confirmDeleteInventoryItem = () => {
    if (!pendingDeleteInventoryId) return;
    deleteInventoryItem(pendingDeleteInventoryId);
    setPendingDeleteInventoryId(null);
  };

  const confirmDeleteCategory = () => {
    if (!pendingDeleteCategoryId) return;
    deleteInventoryCategory(pendingDeleteCategoryId);
    setPendingDeleteCategoryId(null);
  };

  return (
    <div className="pb-4">
      <div className="sticky top-0 z-30 overflow-hidden bg-primary px-4 pb-4 pt-11">
        <div className="absolute right-0 top-0 h-40 w-40 translate-x-10 -translate-y-10 rounded-full bg-primary-foreground/5" />
        <div className="relative z-10">
          <div className="mb-2 flex items-center gap-3">
            <button onClick={() => navigate(-1)} className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-foreground/15">
              <ChevronLeft size={18} className="text-primary-foreground" />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="text-lg font-semibold text-primary-foreground">{t('inventory')}</h1>
              <p className="mt-0.5 text-[11px] text-primary-foreground/75">{t('inventoryManagement')}</p>
            </div>
            {canManageInventory && (
              <button
                onClick={() => setShowProductSheet(true)}
                className="inline-flex items-center gap-2 rounded-2xl bg-primary-foreground px-3 py-2 text-xs font-semibold text-primary shadow-sm transition hover:bg-primary-foreground/90"
                aria-label={t('addProduct')}
                title={t('addProduct')}
              >
                <Package size={18} />
                <span className="hidden sm:inline">{t('addProduct')}</span>
              </button>
            )}
            <button onClick={() => navigate('/')} className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-foreground/15">
              <Home size={16} className="text-primary-foreground" />
            </button>
          </div>

          <div className="mb-3 flex flex-wrap justify-end gap-2">
            {canManageInventory && (
              <>
                <button
                  onClick={() => { resetCategoryForm(); setShowCategorySheet(true); }}
                  className="flex items-center gap-1.5 rounded-2xl bg-primary-foreground/12 px-3 py-2 text-xs font-medium text-primary-foreground"
                >
                  <Settings2 size={14} /> {t('manageCategories')}
                </button>
              </>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <SummaryCard label={t('totalProducts')} value={String(inventory.length)} />
            <SummaryCard label={t('inventoryValue')} value={formatCurrency(totalValue)} />
            <SummaryCard label={t('lowStock')} value={String(lowStockItems.length)} danger={lowStockItems.length > 0} />
            <SummaryCard label={t('categoriesCount')} value={String(inventoryCategories.length)} />
          </div>
        </div>
      </div>

      <div className="mt-3 space-y-3 px-4">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('searchProducts')}
            className="w-full rounded-2xl border border-border bg-card py-2.5 pl-9 pr-4 text-sm outline-none"
          />
        </div>

        <div className="scrollbar-none flex gap-1.5 overflow-x-auto pb-1">
          <FilterChip active={filterCategory === 'all'} onClick={() => setFilterCategory('all')} label={t('all')} />
          {inventoryCategories.map((category) => (
            <FilterChip
              key={category.id}
              active={filterCategory === category.id}
              onClick={() => setFilterCategory(category.id)}
              label={language === 'am' ? category.nameAm : category.name}
            />
          ))}
        </div>

        {lowStockItems.length > 0 && (
          <div className="rounded-3xl border border-destructive/20 bg-danger-soft p-4">
            <div className="mb-2 flex items-center gap-2">
              <AlertTriangle size={14} className="text-destructive" />
              <span className="text-xs font-medium text-danger-foreground">{t('lowStockAlert')}</span>
            </div>
            <div className="space-y-1">
              {lowStockItems.slice(0, 3).map((item) => (
                <div key={item.id} className="flex items-center justify-between text-xs">
                  <span className="text-foreground">{language === 'am' ? item.nameAm : item.name}</span>
                  <span className="font-medium text-danger-foreground">{item.quantity} {getUnitLabel(item.unit || 'pcs')} {t('remaining')}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-border bg-card py-12 text-center">
            <Package size={40} className="mx-auto mb-3 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">{t('noProducts')}</p>
            {canManageInventory && (
              <button
                onClick={() => setShowProductSheet(true)}
                className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground"
              >
                <Package size={16} /> {t('addProduct')}
              </button>
            )}
          </div>
        ) : filtered.map((item) => {
          const isLow = item.quantity <= item.lowStockThreshold;
          const profit = (item.sellingPrice || 0) - item.unitPrice;
          return (
            <div key={item.id} className={`rounded-3xl border bg-card p-4 shadow-sm ${isLow ? 'border-destructive/20' : 'border-border'}`}>
              <div className="flex items-start gap-3">
                <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${isLow ? 'bg-danger-soft' : 'bg-primary/10'}`}>
                  <Package size={18} className={isLow ? 'text-danger-foreground' : 'text-primary'} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">{language === 'am' ? item.nameAm : item.name}</p>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px]"
                      style={{
                        backgroundColor: `${inventoryCategories.find((category) => category.id === item.category)?.color ?? '#64748B'}20`,
                        color: inventoryCategories.find((category) => category.id === item.category)?.color ?? '#64748B',
                      }}
                    >
                      {getInventoryCategoryName(item.category)}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                    <span className={isLow ? 'font-medium text-danger-foreground' : 'text-muted-foreground'}>
                      {item.quantity} {getUnitLabel(item.unit || 'pcs')}
                    </span>
                    <span className="text-muted-foreground">• {formatCurrency(item.unitPrice)}/{getUnitLabel(item.unit || 'pcs')}</span>
                    <span className="text-success-foreground">{t('profitPerUnit')}: {formatCurrency(profit)}</span>
                  </div>
                  {item.supplier && (
                    <p className="mt-1 text-[10px] text-muted-foreground">{t('supplierName')}: {item.supplier}</p>
                  )}
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2 border-t border-border pt-3">
                {canManageInventory && (
                  <ActionChip
                    onClick={() => { setShowStockModal({ item, type: 'in' }); setStockForm({ quantity: '', note: '' }); }}
                    className="bg-success-soft text-success-foreground"
                    icon={<ArrowUpCircle size={12} />}
                    label={t('addStock')}
                  />
                )}
                {canManageInventory && (
                  <ActionChip
                    onClick={() => { setShowStockModal({ item, type: 'out' }); setStockForm({ quantity: '', note: '' }); }}
                    className="bg-danger-soft text-danger-foreground"
                    icon={<ArrowDownCircle size={12} />}
                    label={t('removeStock')}
                  />
                )}
                {item.movements.length > 0 && (
                  <ActionChip
                    onClick={() => setShowMovements(showMovements === item.id ? null : item.id)}
                    className="bg-info-soft text-info-foreground"
                    icon={<History size={12} />}
                    label={String(item.movements.length)}
                  />
                )}
                <div className="flex-1" />
                {canManageInventory && (
                  <button onClick={() => startEdit(item)} className="rounded-xl bg-muted p-2 text-muted-foreground">
                    <Pencil size={13} />
                  </button>
                )}
                {canManageInventory && (
                  <button onClick={() => setPendingDeleteInventoryId(item.id)} className="rounded-xl bg-danger-soft p-2 text-danger-foreground">
                    <Trash2 size={13} />
                  </button>
                )}
              </div>

              {showMovements === item.id && item.movements.length > 0 && (
                <div className="mt-3 rounded-2xl border border-border bg-muted p-3">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('movementHistory')}</p>
                  <div className="space-y-2">
                    {item.movements.slice(-5).reverse().map((movement) => (
                      <div key={movement.id} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          {movement.type === 'in'
                            ? <ArrowUpCircle size={12} className="text-success-foreground" />
                            : <ArrowDownCircle size={12} className="text-danger-foreground" />}
                          <span className={movement.type === 'in' ? 'font-medium text-success-foreground' : 'font-medium text-danger-foreground'}>
                            {movement.type === 'in' ? '+' : '-'}{movement.quantity} {getUnitLabel(item.unit || 'pcs')}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-muted-foreground">{movement.date}</span>
                          {movement.note && <p className="text-[10px] text-muted-foreground">{movement.note}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {showStockModal && (
        <BottomSheet onClose={() => setShowStockModal(null)} title={`${showStockModal.type === 'in' ? t('addStock') : t('removeStock')} — ${language === 'am' ? showStockModal.item.nameAm : showStockModal.item.name}`}>
          <div className="space-y-3">
            <div className="rounded-2xl bg-muted p-3 text-center">
              <p className="text-xs text-muted-foreground">{t('qty')}</p>
              <p className="text-lg font-bold text-foreground">{showStockModal.item.quantity} {getUnitLabel(showStockModal.item.unit || 'pcs')}</p>
            </div>
            <input
              type="number"
              placeholder={t('qty')}
              value={stockForm.quantity}
              onChange={(event) => setStockForm((prev) => ({ ...prev, quantity: event.target.value }))}
              className="w-full rounded-2xl border border-border bg-muted px-4 py-3 text-sm outline-none"
            />
            <input
              placeholder={t('note')}
              value={stockForm.note}
              onChange={(event) => setStockForm((prev) => ({ ...prev, note: event.target.value }))}
              className="w-full rounded-2xl border border-border bg-muted px-4 py-3 text-sm outline-none"
            />
            <button
              onClick={handleStockMovement}
              className={`w-full rounded-2xl py-3 font-medium text-primary-foreground ${showStockModal.type === 'in' ? 'bg-emerald-600' : 'bg-destructive'}`}
            >
              {showStockModal.type === 'in' ? t('addStock') : t('removeStock')}
            </button>
          </div>
        </BottomSheet>
      )}

      {showProductSheet && (
        <BottomSheet onClose={closeProductSheet} title={editing ? t('editProduct') : t('addProduct')}>
          <div className="space-y-3">
            <Field label={t('productName')}>
              <input
                placeholder={t('exampleCoffee')}
                value={form.name}
                onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                className="mt-1 w-full rounded-2xl border border-border bg-muted px-4 py-3 text-sm outline-none"
              />
            </Field>
            <Field label={t('productNameAm')}>
              <input
                value={form.nameAm}
                onChange={(event) => setForm((prev) => ({ ...prev, nameAm: event.target.value }))}
                className="mt-1 w-full rounded-2xl border border-border bg-muted px-4 py-3 text-sm outline-none"
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label={t('productCategory')}>
                <div className="mt-1 flex gap-2">
                  <select
                    value={form.category}
                    onChange={(event) => setForm((prev) => ({ ...prev, category: event.target.value as InventoryCategory }))}
                    className="w-full rounded-2xl border border-border bg-muted px-3 py-3 text-sm outline-none"
                  >
                    {inventoryCategories.map((category) => (
                      <option key={category.id} value={category.id}>{language === 'am' ? category.nameAm : category.name}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => { resetCategoryForm(); setShowCategorySheet(true); }}
                    className="rounded-2xl bg-secondary px-3 text-sm font-medium text-secondary-foreground"
                    aria-label={t('quickAddCategory')}
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </Field>
              <Field label={t('productUnit')}>
                <select
                  value={form.unit}
                  onChange={(event) => setForm((prev) => ({ ...prev, unit: event.target.value as InventoryUnit }))}
                  className="mt-1 w-full rounded-2xl border border-border bg-muted px-3 py-3 text-sm outline-none"
                >
                  {unitOptions.map((unit) => (
                    <option key={unit} value={unit}>{getUnitLabel(unit)}</option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label={t('qty')}>
              <input
                type="number"
                value={form.quantity}
                onChange={(event) => setForm((prev) => ({ ...prev, quantity: event.target.value }))}
                className="mt-1 w-full rounded-2xl border border-border bg-muted px-4 py-3 text-sm outline-none"
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label={t('purchasePrice')}>
                <input
                  type="number"
                  value={form.unitPrice}
                  onChange={(event) => setForm((prev) => ({ ...prev, unitPrice: event.target.value }))}
                  className="mt-1 w-full rounded-2xl border border-border bg-muted px-4 py-3 text-sm outline-none"
                />
              </Field>
              <Field label={t('sellingPrice')}>
                <input
                  type="number"
                  value={form.sellingPrice}
                  onChange={(event) => setForm((prev) => ({ ...prev, sellingPrice: event.target.value }))}
                  className="mt-1 w-full rounded-2xl border border-border bg-muted px-4 py-3 text-sm outline-none"
                />
              </Field>
            </div>

            <Field label={t('lowStockThreshold')}>
              <input
                type="number"
                value={form.lowStockThreshold}
                onChange={(event) => setForm((prev) => ({ ...prev, lowStockThreshold: event.target.value }))}
                className="mt-1 w-full rounded-2xl border border-border bg-muted px-4 py-3 text-sm outline-none"
              />
            </Field>

            <Field label={`${t('supplierName')} (${t('optional')})`}>
              {suppliers.length > 0 ? (
                <select
                  value={form.supplier}
                  onChange={(event) => setForm((prev) => ({ ...prev, supplier: event.target.value }))}
                  className="mt-1 w-full rounded-2xl border border-border bg-muted px-3 py-3 text-sm outline-none"
                >
                  <option value="">{t('selectPerson')}</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.id} value={supplier.name}>{supplier.name}</option>
                  ))}
                </select>
              ) : (
                <input
                  value={form.supplier}
                  onChange={(event) => setForm((prev) => ({ ...prev, supplier: event.target.value }))}
                  className="mt-1 w-full rounded-2xl border border-border bg-muted px-4 py-3 text-sm outline-none"
                />
              )}
            </Field>

            <Field label={`${t('productDescription')} (${t('optional')})`}>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))}
                className="mt-1 w-full resize-none rounded-2xl border border-border bg-muted px-4 py-3 text-sm outline-none"
              />
            </Field>

            <button onClick={editing ? handleEdit : handleAdd} className="w-full rounded-2xl bg-primary py-3 font-medium text-primary-foreground">
              {t('save')}
            </button>
          </div>
        </BottomSheet>
      )}

      {showCategorySheet && (
        <BottomSheet onClose={() => { setShowCategorySheet(false); resetCategoryForm(); }} title={t('manageCategories')}>
          <div className="space-y-4">
            <div className="rounded-2xl border border-border bg-muted p-3 text-xs text-muted-foreground">
              {t('categoryFallbackInfo')}
            </div>
            <Field label={editingCategory ? t('editCategory') : t('addCategory')}>
              <input
                value={categoryForm.name}
                onChange={(event) => setCategoryForm((prev) => ({ ...prev, name: event.target.value }))}
                placeholder={t('categoryName')}
                className="mt-1 w-full rounded-2xl border border-border bg-muted px-4 py-3 text-sm outline-none"
              />
            </Field>
            <Field label={t('categoryNameAm')}>
              <input
                value={categoryForm.nameAm}
                onChange={(event) => setCategoryForm((prev) => ({ ...prev, nameAm: event.target.value }))}
                className="mt-1 w-full rounded-2xl border border-border bg-muted px-4 py-3 text-sm outline-none"
              />
            </Field>
            <Field label={t('categoryColor')}>
              <div className="mt-2 flex flex-wrap gap-2">
                {categoryColors.map((color) => (
                  <button
                    key={color}
                    onClick={() => setCategoryForm((prev) => ({ ...prev, color }))}
                    className={`h-8 w-8 rounded-full border-2 ${categoryForm.color === color ? 'border-foreground scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </Field>
            <button onClick={handleSaveCategory} className="w-full rounded-2xl bg-primary py-3 font-medium text-primary-foreground">
              {editingCategory ? t('update') : t('addCategory')}
            </button>

            <div className="space-y-2">
              {inventoryCategories.map((category) => (
                <div key={category.id} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
                  <div className="h-4 w-4 rounded-full" style={{ backgroundColor: category.color ?? '#64748B' }} />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-foreground">{language === 'am' ? category.nameAm : category.name}</p>
                    <p className="text-xs text-muted-foreground">{category.name}</p>
                  </div>
                  <button onClick={() => startEditCategory(category)} className="rounded-xl bg-muted p-2 text-muted-foreground">
                    <Pencil size={13} />
                  </button>
                  <button
                    onClick={() => setPendingDeleteCategoryId(category.id)}
                    disabled={category.id === 'other'}
                    className="rounded-xl bg-danger-soft p-2 text-danger-foreground disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </BottomSheet>
      )}

      <DestructiveActionDialog
        open={pendingDeleteInventoryId !== null}
        onOpenChange={(open) => { if (!open) setPendingDeleteInventoryId(null); }}
        title={t('deleteWarningTitle')}
        description={t('deleteWarningMessage')}
        confirmLabel={t('confirmDelete')}
        cancelLabel={t('cancel')}
        onConfirm={confirmDeleteInventoryItem}
      />

      <DestructiveActionDialog
        open={pendingDeleteCategoryId !== null}
        onOpenChange={(open) => { if (!open) setPendingDeleteCategoryId(null); }}
        title={t('deleteWarningTitle')}
        description={t('categoryFallbackInfo')}
        confirmLabel={t('confirmDelete')}
        cancelLabel={t('cancel')}
        onConfirm={confirmDeleteCategory}
      />
    </div>
  );
}

function SummaryCard({ label, value, danger = false }: { label: string; value: string; danger?: boolean }) {
  return (
    <div className={`rounded-2xl p-3 ${danger ? 'bg-danger-soft' : 'bg-primary-foreground/10'}`}>
      <p className={`mb-1 text-[11px] ${danger ? 'text-danger-foreground' : 'text-primary-foreground/75'}`}>{label}</p>
      <p className={`text-sm font-semibold ${danger ? 'text-danger-foreground' : 'text-primary-foreground'}`}>{value}</p>
    </div>
  );
}

function FilterChip({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex-none rounded-full px-3 py-1.5 text-xs font-medium transition-all ${active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
    >
      {label}
    </button>
  );
}

function ActionChip({ onClick, className, icon, label }: { onClick: () => void; className: string; icon: React.ReactNode; label: string }) {
  return (
    <button onClick={onClick} className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium ${className}`}>
      {icon} {label}
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

function BottomSheet({ children, onClose, title }: { children: React.ReactNode; onClose: () => void; title: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 bg-foreground/40" onClick={onClose} />
      <div className="relative max-h-[88vh] w-full max-w-[430px] overflow-y-auto rounded-t-3xl bg-card p-5 pb-8">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-semibold text-foreground">{title}</h3>
          <button onClick={onClose}>
            <X size={20} className="text-muted-foreground" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
