import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { PRODUCT_CATEGORIES, Product, ProductCategory } from '../../types/crm';
import {
  bulkUpdateProductPrices,
  deleteProduct,
  importPdfCatalogueProducts,
  saveProduct,
  updateProductPricing,
} from '../../lib/dataService';
import { PDF_CATALOGUE_PRODUCTS } from '../../data/pdfCatalogue';
import { cn } from '../../lib/utils';
import { ImageUploader } from '../ImageUploader';
import { MediaImage } from '../MediaImage';
import { useToast } from '../Toast';

interface ProductsModuleProps {
  products: Product[];
  currencySymbol: string;
  onRefresh: () => Promise<void>;
}

interface InlineDraft {
  regularPrice: string;
  discountPrice: string;
  stockQuantity: string;
}

const emptyForm = {
  name: '',
  sku: '',
  category: 'Plants' as ProductCategory,
  description: '',
  regularPrice: 0,
  discountPrice: 0,
  stockQuantity: 25,
  unit: 'Plant',
  images: [] as string[],
  featured: false,
  availability: 'Available' as 'Available' | 'Out of Stock',
};

export function ProductsModule({ products, currencySymbol, onRefresh }: ProductsModuleProps) {
  const { notify } = useToast();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [pricingFilter, setPricingFilter] = useState<'all' | 'unpriced' | 'priced'>('all');

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkRegular, setBulkRegular] = useState('');
  const [bulkDiscount, setBulkDiscount] = useState('');
  const [bulkStock, setBulkStock] = useState('');
  const [bulkSaving, setBulkSaving] = useState(false);

  const [drafts, setDrafts] = useState<Record<string, InlineDraft>>({});
  const [savingRowId, setSavingRowId] = useState<string | null>(null);
  const [importingPdf, setImportingPdf] = useState(false);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const existingSkuSet = useMemo(
    () => new Set(products.map((p) => (p.sku || '').trim().toLowerCase()).filter(Boolean)),
    [products]
  );

  const missingPdfCount = useMemo(
    () => PDF_CATALOGUE_PRODUCTS.filter((p) => !existingSkuSet.has(p.sku.trim().toLowerCase())).length,
    [existingSkuSet]
  );

  const unpricedCount = useMemo(
    () => products.filter((p) => (p.regularPrice || 0) <= 0).length,
    [products]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const catOk = catFilter === 'All' || p.category === catFilter;
      const priceOk =
        pricingFilter === 'all'
          ? true
          : pricingFilter === 'unpriced'
            ? (p.regularPrice || 0) <= 0
            : (p.regularPrice || 0) > 0;
      const qOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q);
      return catOk && priceOk && qOk;
    });
  }, [products, search, catFilter, pricingFilter]);

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((p) => selectedIds.has(p.id));

  const toggleSelectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        filtered.forEach((p) => next.delete(p.id));
      } else {
        filtered.forEach((p) => next.add(p.id));
      }
      return next;
    });
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const getDraft = (p: Product): InlineDraft =>
    drafts[p.id] ?? {
      regularPrice: String(p.regularPrice ?? 0),
      discountPrice: String(p.discountPrice ?? 0),
      stockQuantity: String(p.stockQuantity ?? 0),
    };

  const isRowDirty = (p: Product): boolean => {
    const d = drafts[p.id];
    if (!d) return false;
    return (
      Number(d.regularPrice) !== Number(p.regularPrice ?? 0) ||
      Number(d.discountPrice) !== Number(p.discountPrice ?? 0) ||
      Number(d.stockQuantity) !== Number(p.stockQuantity ?? 0)
    );
  };

  const updateDraftField = (p: Product, field: keyof InlineDraft, value: string) => {
    const current = getDraft(p);
    setDrafts((prev) => ({
      ...prev,
      [p.id]: { ...current, [field]: value },
    }));
  };

  const revertDraft = (id: string) => {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleInlineSave = async (p: Product) => {
    const d = getDraft(p);
    const regularPrice = Math.max(0, Number(d.regularPrice) || 0);
    const discountPrice = Math.max(0, Number(d.discountPrice) || 0);
    const stockQuantity = Math.max(0, Math.round(Number(d.stockQuantity) || 0));

    if (discountPrice > regularPrice) {
      notify('Discount price cannot exceed regular price.', 'error');
      return;
    }

    setSavingRowId(p.id);
    try {
      await updateProductPricing(p.id, p.name, {
        regularPrice,
        discountPrice,
        stockQuantity,
      });
      revertDraft(p.id);
      notify(`Updated price for "${p.name}".`, 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update price.', 'error');
    } finally {
      setSavingRowId(null);
    }
  };

  const handleBulkApply = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetItems = products.filter((p) => selectedIds.has(p.id));
    if (targetItems.length === 0) return;

    const regVal = bulkRegular.trim() === '' ? undefined : Number(bulkRegular);
    const discVal = bulkDiscount.trim() === '' ? undefined : Number(bulkDiscount);
    const stockVal = bulkStock.trim() === '' ? undefined : Number(bulkStock);

    if (regVal === undefined && discVal === undefined && stockVal === undefined) {
      notify('Enter a regular price, discount price, or stock value to apply.', 'error');
      return;
    }
    if (
      (regVal !== undefined && (!Number.isFinite(regVal) || regVal < 0)) ||
      (discVal !== undefined && (!Number.isFinite(discVal) || discVal < 0)) ||
      (stockVal !== undefined && (!Number.isFinite(stockVal) || stockVal < 0))
    ) {
      notify('Prices and stock must be valid non-negative numbers.', 'error');
      return;
    }

    setBulkSaving(true);
    try {
      const count = await bulkUpdateProductPrices(targetItems, {
        regularPrice: regVal,
        discountPrice: discVal,
        stockQuantity: stockVal,
      });
      setBulkRegular('');
      setBulkDiscount('');
      setBulkStock('');
      setSelectedIds(new Set());
      setDrafts((prev) => {
        const next = { ...prev };
        targetItems.forEach((item) => delete next[item.id]);
        return next;
      });
      notify(`Updated pricing for ${count} selected products.`, 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Bulk price update failed.', 'error');
    } finally {
      setBulkSaving(false);
    }
  };

  const handleImportPdf = async () => {
    setImportingPdf(true);
    try {
      const result = await importPdfCatalogueProducts(products);
      if (result.added > 0) {
        notify(`Imported ${result.added} PDF catalogue products. Set their prices below.`, 'success');
      } else {
        notify('All 73 PDF catalogue products are already imported.', 'success');
      }
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to import PDF products.', 'error');
    } finally {
      setImportingPdf(false);
    }
  };

  const openNew = () => {
    setEditingId(null);
    setForm(emptyForm);
    setEditorOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      sku: p.sku,
      category: p.category,
      description: p.description,
      regularPrice: p.regularPrice,
      discountPrice: p.discountPrice,
      stockQuantity: p.stockQuantity,
      unit: p.unit,
      images: p.images || [],
      featured: p.featured,
      availability: p.availability,
    });
    setEditorOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveProduct(
        {
          ...form,
          regularPrice: Number(form.regularPrice) || 0,
          discountPrice: Number(form.discountPrice) || 0,
          stockQuantity: Number(form.stockQuantity) || 0,
        },
        editingId || undefined
      );
      notify(editingId ? 'Product updated on website.' : 'Product added.', 'success');
      await onRefresh();
      setEditorOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save product.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: Product) => {
    try {
      await deleteProduct(p.id, p.name);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(p.id);
        return next;
      });
      revertDraft(p.id);
      notify(`Deleted "${p.name}".`, 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete product.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl text-[#142019]">Product & Price Management</h2>
          <p className="text-sm text-[#5A6B60] tabular-nums">
            {products.length} products
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span className={unpricedCount > 0 ? 'text-amber-700 font-medium' : ''}>
              {unpricedCount} price not set
            </span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>{products.length - unpricedCount} priced</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {missingPdfCount > 0 && (
            <button
              type="button"
              onClick={() => void handleImportPdf()}
              disabled={importingPdf}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#143A28] text-[#143A28] bg-white text-sm font-medium hover:bg-[#F2F7F3] disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
            >
              {importingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              {missingPdfCount === PDF_CATALOGUE_PRODUCTS.length
                ? 'Import 73 PDF Products'
                : `Import ${missingPdfCount} Remaining PDF`}
            </button>
          )}
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#5A6B60] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, SKU, or variety..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="px-3.5 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
        >
          <option value="All">All Categories</option>
          {PRODUCT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={pricingFilter}
          onChange={(e) => setPricingFilter(e.target.value as 'all' | 'unpriced' | 'priced')}
          className="px-3.5 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
        >
          <option value="all">All Pricing</option>
          <option value="unpriced">Price Not Set ({unpricedCount})</option>
          <option value="priced">Priced ({products.length - unpricedCount})</option>
        </select>
      </div>

      {/* Bulk Price Update Bar */}
      {selectedIds.size > 0 && (
        <form
          onSubmit={handleBulkApply}
          className="sticky top-16 z-20 bg-[#143A28] text-white rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm"
        >
          <div className="flex items-center gap-3 text-sm">
            <span className="font-semibold tabular-nums">
              {selectedIds.size} selected
            </span>
            <span className="text-[#CBE4D3] hidden sm:inline">
              Leave any field blank to keep its current value
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="number"
              min={0}
              step="0.01"
              value={bulkRegular}
              onChange={(e) => setBulkRegular(e.target.value)}
              placeholder={`Regular (${currencySymbol})`}
              aria-label="Bulk regular price"
              className="w-32 px-3 py-1.5 rounded-lg bg-white text-[#142019] text-sm font-mono tabular-nums placeholder:text-[#76877C]"
            />
            <input
              type="number"
              min={0}
              step="0.01"
              value={bulkDiscount}
              onChange={(e) => setBulkDiscount(e.target.value)}
              placeholder={`Discount (${currencySymbol})`}
              aria-label="Bulk discount price"
              className="w-32 px-3 py-1.5 rounded-lg bg-white text-[#142019] text-sm font-mono tabular-nums placeholder:text-[#76877C]"
            />
            <input
              type="number"
              min={0}
              step="1"
              value={bulkStock}
              onChange={(e) => setBulkStock(e.target.value)}
              placeholder="Stock qty"
              aria-label="Bulk stock quantity"
              className="w-24 px-3 py-1.5 rounded-lg bg-white text-[#142019] text-sm font-mono tabular-nums placeholder:text-[#76877C]"
            />
            <button
              type="submit"
              disabled={bulkSaving}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-white text-[#143A28] text-sm font-semibold hover:bg-[#E7F0EA] disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
            >
              {bulkSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Apply to {selectedIds.size} Selected
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="px-2.5 py-1.5 rounded-lg text-xs text-[#CBE4D3] hover:text-white hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
            >
              Clear
            </button>
          </div>
        </form>
      )}

      {/* Inline Pricing Table */}
      <div className="bg-white border border-[#D8E2DB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F2F7F3] text-xs font-medium text-[#45564C] border-b border-[#D8E2DB]">
              <tr>
                <th className="px-4 py-3 w-10">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    aria-label="Select all visible products"
                    className="w-4 h-4 accent-[#143A28] cursor-pointer"
                  />
                </th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Regular ({currencySymbol})</th>
                <th className="px-4 py-3 text-right">Discount ({currencySymbol})</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7F0EA]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-[#5A6B60]">
                    {products.length === 0 && missingPdfCount > 0
                      ? 'No products yet. Click "Import 73 PDF Products" above to load your full catalogue.'
                      : 'No products match your search or filter.'}
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const selected = selectedIds.has(p.id);
                  const draft = getDraft(p);
                  const dirty = isRowDirty(p);
                  const isUnpriced = (Number(draft.regularPrice) || 0) <= 0;
                  const isSavingThis = savingRowId === p.id;

                  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
                    if (e.key === 'Enter' && dirty) {
                      e.preventDefault();
                      void handleInlineSave(p);
                    } else if (e.key === 'Escape' && dirty) {
                      revertDraft(p.id);
                    }
                  };

                  return (
                    <tr
                      key={p.id}
                      className={cn(
                        'transition-colors',
                        selected
                          ? 'bg-[#EDF5EF]'
                          : dirty
                            ? 'bg-amber-50/50'
                            : 'hover:bg-[#F8FAF8]'
                      )}
                    >
                      <td className="px-4 py-2.5">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleSelectRow(p.id)}
                          aria-label={`Select ${p.name}`}
                          className="w-4 h-4 accent-[#143A28] cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <div className="w-12 h-10 rounded-md overflow-hidden border border-[#D8E2DB] shrink-0 bg-[#F2F7F3]">
                            <MediaImage src={p.images?.[0]} alt={p.name} className="w-full h-full" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-[#142019] truncate">{p.name}</p>
                            <p className="text-xs font-mono text-[#76877C] truncate">
                              {p.sku || 'No SKU'}
                              {p.unit ? ` · ${p.unit}` : ''}
                              {isUnpriced && (
                                <span className="text-amber-700 font-sans font-medium"> · Not set</span>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-[#45564C] whitespace-nowrap">{p.category}</td>
                      <td className="px-4 py-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={draft.regularPrice}
                          onChange={(e) => updateDraftField(p, 'regularPrice', e.target.value)}
                          onKeyDown={onKeyDown}
                          aria-label={`Regular price for ${p.name}`}
                          className={cn(
                            'w-24 px-2 py-1 text-right text-sm font-mono tabular-nums rounded-md border bg-white focus:outline-none focus:ring-2 focus:ring-[#143A28]/20',
                            isUnpriced ? 'border-amber-400 text-amber-800' : 'border-[#D8E2DB] text-[#142019]'
                          )}
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={draft.discountPrice}
                          onChange={(e) => updateDraftField(p, 'discountPrice', e.target.value)}
                          onKeyDown={onKeyDown}
                          aria-label={`Discount price for ${p.name}`}
                          className="w-24 px-2 py-1 text-right text-sm font-mono tabular-nums rounded-md border border-[#D8E2DB] bg-white text-[#1B4D36] focus:outline-none focus:ring-2 focus:ring-[#143A28]/20"
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          step="1"
                          value={draft.stockQuantity}
                          onChange={(e) => updateDraftField(p, 'stockQuantity', e.target.value)}
                          onKeyDown={onKeyDown}
                          aria-label={`Stock quantity for ${p.name}`}
                          className="w-16 px-2 py-1 text-right text-sm font-mono tabular-nums rounded-md border border-[#D8E2DB] bg-white text-[#142019] focus:outline-none focus:ring-2 focus:ring-[#143A28]/20"
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {dirty && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleInlineSave(p)}
                                disabled={isSavingThis}
                                title="Save price"
                                aria-label={`Save price for ${p.name}`}
                                className="p-1.5 rounded-md bg-[#143A28] text-white hover:bg-[#1B4D36] disabled:opacity-60 cursor-pointer"
                              >
                                {isSavingThis ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Check className="w-4 h-4" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => revertDraft(p.id)}
                                title="Revert changes"
                                aria-label={`Revert changes for ${p.name}`}
                                className="p-1.5 rounded-md hover:bg-[#E7F0EA] text-[#5A6B60] cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            title="Edit details & photo"
                            aria-label={`Edit ${p.name}`}
                            className="p-1.5 rounded-md hover:bg-[#E7F0EA] text-[#143A28] cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(p)}
                            title="Delete product"
                            aria-label={`Delete ${p.name}`}
                            className="p-1.5 rounded-md hover:bg-red-50 text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Side Drawer Editor */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
          <div className="w-full max-w-xl bg-white h-[100dvh] overflow-y-auto scroll-y-touch safe-top safe-bottom p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-[#D8E2DB] pb-4">
              <h3 className="font-display text-2xl text-[#142019]">
                {editingId ? 'Edit Product' : 'Add Product'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-2 rounded-lg hover:bg-[#F2F7F3] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Product Name *</span>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">SKU Code</span>
                  <input
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="RS-CAT-001"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Category *</span>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as ProductCategory })}
                    className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
                  >
                    {PRODUCT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Unit</span>
                  <input
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    placeholder="Plant / Piece / 25 kg bag"
                    className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium">Description</span>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
                />
              </label>

              <div className="grid grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Regular Price *</span>
                  <input
                    required
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.regularPrice}
                    onChange={(e) => setForm({ ...form, regularPrice: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Discount Price</span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.discountPrice}
                    onChange={(e) => setForm({ ...form, discountPrice: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Stock *</span>
                  <input
                    required
                    type="number"
                    min={0}
                    value={form.stockQuantity}
                    onChange={(e) => setForm({ ...form, stockQuantity: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg"
                  />
                </label>
              </div>

              <ImageUploader
                folder="products"
                images={form.images}
                onChange={(images) => setForm({ ...form, images })}
                maxImages={6}
                label="Product Images"
              />

              <div className="grid grid-cols-2 gap-4 pt-1">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Availability</span>
                  <select
                    value={form.availability}
                    onChange={(e) =>
                      setForm({ ...form, availability: e.target.value as 'Available' | 'Out of Stock' })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
                  >
                    <option value="Available">Available</option>
                    <option value="Out of Stock">Out of Stock</option>
                  </select>
                </label>
                <label className="flex items-center gap-2 pt-6 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                    className="w-4 h-4 accent-[#143A28]"
                  />
                  <span className="text-sm">Featured</span>
                </label>
              </div>

              <div className="flex gap-3 pt-4 border-t border-[#D8E2DB]">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingId ? 'Update Product' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
