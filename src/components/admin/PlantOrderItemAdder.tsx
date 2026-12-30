import React, { useMemo, useState } from 'react';
import { Link as LinkIcon, Loader2, Plus, Search } from 'lucide-react';
import {
  OrderLineItem,
  PLANT_CATEGORIES,
  Plant,
  PlantCategory,
  Product,
} from '../../types/crm';
import { savePlant } from '../../lib/dataService';
import { formatCurrency, isSafeUrl, normalizeImageLink } from '../../lib/utils';
import { MediaImage } from '../MediaImage';
import { useToast } from '../Toast';

interface PlantOrderItemAdderProps {
  plants: Plant[];
  products: Product[];
  currencySymbol: string;
  onAddItem: (item: OrderLineItem) => void;
  onCatalogChanged?: () => Promise<void>;
}

export function PlantOrderItemAdder({
  plants,
  products,
  currencySymbol,
  onAddItem,
  onCatalogChanged,
}: PlantOrderItemAdderProps) {
  const { notify } = useToast();
  const [mode, setMode] = useState<'catalog' | 'custom'>('custom');
  const [search, setSearch] = useState('');

  // Custom plant form state
  const [name, setName] = useState('');
  const [itemType, setItemType] = useState<'Plant' | 'Product'>('Plant');
  const [category, setCategory] = useState<PlantCategory>('Indoor Plants');
  const [unit, setUnit] = useState('Pot');
  const [qty, setQty] = useState(1);
  const [unitPrice, setUnitPrice] = useState(0);
  const [imageLinkInput, setImageLinkInput] = useState('');
  const [resolvedImageUrl, setResolvedImageUrl] = useState('');
  const [verifyingImg, setVerifyingImg] = useState(false);
  const [saveToCatalog, setSaveToCatalog] = useState(true);
  const [adding, setAdding] = useState(false);

  const catalogList = useMemo(() => {
    const q = search.trim().toLowerCase();
    const plantRows = plants.map((p) => ({
      id: p.id,
      itemType: 'Plant' as const,
      name: p.name,
      category: p.category,
      unit: p.size || 'Pot',
      imageUrl: p.images?.[0] || '',
      regularPrice: p.regularPrice || 0,
      unitPrice:
        p.regularPrice > 0
          ? p.discountPrice > 0 && p.discountPrice < p.regularPrice
            ? p.discountPrice
            : p.regularPrice
          : 0,
    }));
    const productRows = products.map((p) => ({
      id: p.id,
      itemType: 'Product' as const,
      name: p.name,
      category: p.category,
      unit: p.unit || 'Unit',
      imageUrl: p.images?.[0] || '',
      regularPrice: p.regularPrice || 0,
      unitPrice:
        p.regularPrice > 0
          ? p.discountPrice > 0 && p.discountPrice < p.regularPrice
            ? p.discountPrice
            : p.regularPrice
          : 0,
    }));
    const all = [...plantRows, ...productRows];
    if (!q) return all;
    return all.filter(
      (r) => r.name.toLowerCase().includes(q) || r.category.toLowerCase().includes(q)
    );
  }, [plants, products, search]);

  const autoLoadImageLink = async (raw: string) => {
    const normalized = normalizeImageLink(raw);
    if (!normalized) {
      setResolvedImageUrl('');
      return;
    }
    if (!isSafeUrl(normalized) || normalized.length > 600) {
      notify('Enter a valid http:// or https:// image link (max 600 chars).', 'error');
      return;
    }
    setVerifyingImg(true);
    try {
      const ok = await new Promise<boolean>((resolve) => {
        const img = new Image();
        img.referrerPolicy = 'no-referrer';
        const timer = window.setTimeout(() => resolve(true), 4500);
        img.onload = () => {
          window.clearTimeout(timer);
          resolve(true);
        };
        img.onerror = () => {
          window.clearTimeout(timer);
          resolve(false);
        };
        img.src = normalized;
      });
      setResolvedImageUrl(normalized);
      notify(
        ok
          ? 'Plant image automatically uploaded from link!'
          : 'Image link attached (verify it is a direct public image URL).',
        ok ? 'success' : 'info'
      );
    } finally {
      setVerifyingImg(false);
    }
  };

  const handleAddCustom = async () => {
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      notify('Enter a plant or item name (min 2 characters).', 'error');
      return;
    }
    const safeQty = Math.max(1, Math.round(Number(qty) || 1));
    const safePrice = Math.max(0, Math.round((Number(unitPrice) || 0) * 100) / 100);
    const finalImageUrl = resolvedImageUrl || normalizeImageLink(imageLinkInput);
    if (finalImageUrl && (!isSafeUrl(finalImageUrl) || finalImageUrl.length > 600)) {
      notify('Invalid image link. Use a valid http:// or https:// URL.', 'error');
      return;
    }

    setAdding(true);
    try {
      let itemId = `custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

      if (saveToCatalog && itemType === 'Plant') {
        try {
          itemId = await savePlant({
            name: cleanName,
            scientificName: '',
            category,
            description: `${cleanName} added via Plant Orders`,
            regularPrice: safePrice,
            discountPrice: 0,
            stockQuantity: Math.max(10, safeQty),
            size: unit.trim() || 'Pot',
            careInstructions: '',
            sunlight: '',
            watering: '',
            images: finalImageUrl ? [finalImageUrl] : [],
            featured: false,
            availability: 'Available',
          });
          notify(`Saved "${cleanName}" to Plant Management catalog.`, 'success');
          if (onCatalogChanged) await onCatalogChanged();
        } catch (err) {
          console.warn('Could not save plant to catalog, still adding to order:', err);
        }
      }

      onAddItem({
        itemId,
        itemType,
        name: cleanName,
        variantLabel: '',
        imageUrl: finalImageUrl,
        unit: unit.trim() || (itemType === 'Plant' ? 'Pot' : 'Unit'),
        quantity: safeQty,
        unitPrice: safePrice,
        regularPrice: safePrice,
        total: Math.round(safePrice * safeQty * 100) / 100,
        priceOnRequest: safePrice === 0,
      });

      setName('');
      setUnitPrice(0);
      setQty(1);
      setImageLinkInput('');
      setResolvedImageUrl('');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="bg-[#F6FAF7] border border-[#CFE0D2] rounded-xl p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#143A28]">
          Add Plant to Order
        </p>
        <div className="inline-flex p-0.5 rounded-lg bg-white border border-[#D8E2DB]">
          <button
            type="button"
            onClick={() => setMode('custom')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
              mode === 'custom' ? 'bg-[#143A28] text-white' : 'text-[#52665A]'
            }`}
          >
            New Plant + Image Link
          </button>
          <button
            type="button"
            onClick={() => setMode('catalog')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
              mode === 'catalog' ? 'bg-[#143A28] text-white' : 'text-[#52665A]'
            }`}
          >
            From Catalog ({plants.length + products.length})
          </button>
        </div>
      </div>

      {mode === 'custom' ? (
        <div className="space-y-3">
          {/* Auto-upload image URL */}
          <div className="flex items-start gap-3">
            <div className="w-16 h-16 rounded-lg overflow-hidden border border-[#C2D1C6] bg-white shrink-0">
              <MediaImage
                src={resolvedImageUrl}
                alt={name || 'Plant preview'}
                fallbackLabel="Preview"
                className="w-full h-full"
              />
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <span className="text-[11px] font-medium text-[#142019] block">
                Plant Image Link (auto-uploads on paste)
              </span>
              <div className="flex gap-1.5">
                <div className="relative flex-1">
                  {verifyingImg ? (
                    <Loader2 className="w-3.5 h-3.5 text-[#143A28] animate-spin absolute left-2.5 top-1/2 -translate-y-1/2" />
                  ) : (
                    <LinkIcon className="w-3.5 h-3.5 text-[#5A6B60] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  )}
                  <input
                    type="url"
                    value={imageLinkInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setImageLinkInput(val);
                      if (/^https?:\/\/.+\..+/i.test(val.trim())) {
                        setResolvedImageUrl(normalizeImageLink(val));
                      }
                    }}
                    onPaste={(e) => {
                      const pasted = e.clipboardData.getData('text').trim();
                      if (pasted) {
                        e.preventDefault();
                        setImageLinkInput(pasted);
                        void autoLoadImageLink(pasted);
                      }
                    }}
                    placeholder="Paste https://... or Google Drive image link"
                    className="w-full pl-8 pr-2.5 py-2 text-xs border border-[#D8E2DB] rounded-lg bg-white"
                  />
                </div>
                <button
                  type="button"
                  disabled={verifyingImg || !imageLinkInput.trim()}
                  onClick={() => void autoLoadImageLink(imageLinkInput)}
                  className="px-3 py-2 text-[11px] font-semibold rounded-lg border border-[#D8E2DB] bg-white text-[#143A28] hover:bg-[#EDF3EE] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  Load
                </button>
              </div>
              <p className="text-[10px] text-[#5A6B60]">
                Direct image URLs, Google Drive & Dropbox links auto-preview immediately.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Plant / Item Name *"
              className="px-3 py-2 text-xs border border-[#D8E2DB] rounded-lg bg-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={itemType}
                onChange={(e) => setItemType(e.target.value as 'Plant' | 'Product')}
                className="px-2.5 py-2 text-xs border border-[#D8E2DB] rounded-lg bg-white"
              >
                <option value="Plant">Plant</option>
                <option value="Product">Product</option>
              </select>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="Pot / Unit"
                className="px-2.5 py-2 text-xs border border-[#D8E2DB] rounded-lg bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <select
              value={category}
              disabled={itemType !== 'Plant'}
              onChange={(e) => setCategory(e.target.value as PlantCategory)}
              className="px-2.5 py-2 text-xs border border-[#D8E2DB] rounded-lg bg-white disabled:opacity-50"
            >
              {PLANT_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={qty}
              onChange={(e) => setQty(Number(e.target.value))}
              placeholder="Qty"
              aria-label="Plant quantity"
              className="px-2.5 py-2 text-xs font-mono border border-[#D8E2DB] rounded-lg bg-white"
            />
            <input
              type="number"
              min={0}
              step="0.01"
              value={unitPrice}
              onChange={(e) => setUnitPrice(Number(e.target.value))}
              placeholder={`Price (${currencySymbol})`}
              aria-label="Unit price"
              className="px-2.5 py-2 text-xs font-mono border border-[#D8E2DB] rounded-lg bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {itemType === 'Plant' ? (
              <label className="inline-flex items-center gap-2 text-[11px] text-[#384A3F] cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveToCatalog}
                  onChange={(e) => setSaveToCatalog(e.target.checked)}
                  className="accent-[#143A28]"
                />
                Also save plant to Plant Management catalog
              </label>
            ) : (
              <span />
            )}
            <button
              type="button"
              disabled={adding || !name.trim()}
              onClick={() => void handleAddCustom()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#143A28] text-white text-xs font-semibold hover:bg-[#1B4D36] disabled:opacity-50 cursor-pointer"
            >
              {adding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Add Plant
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#5A6B60] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search nursery plants or products..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#D8E2DB] rounded-lg bg-white"
            />
          </div>
          <div className="max-h-48 overflow-y-auto divide-y divide-[#E7F0EA] bg-white rounded-lg border border-[#D8E2DB]">
            {catalogList.length === 0 ? (
              <p className="p-4 text-center text-xs text-[#5A6B60]">
                No catalog items found. Switch to &ldquo;New Plant + Image Link&rdquo; to add one directly.
              </p>
            ) : (
              catalogList.map((row) => (
                <div
                  key={`${row.itemType}-${row.id}`}
                  className="px-3 py-2 flex items-center gap-2.5 hover:bg-[#F8FAF8]"
                >
                  <div className="w-9 h-9 rounded-md overflow-hidden border border-[#D8E2DB] shrink-0">
                    <MediaImage src={row.imageUrl} alt={row.name} className="w-full h-full" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[#142019] truncate">{row.name}</p>
                    <p className="text-[10px] text-[#5A6B60] truncate">
                      {row.itemType} · {row.category} ·{' '}
                      {row.unitPrice > 0 ? formatCurrency(row.unitPrice, currencySymbol) : 'Quote'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onAddItem({
                        itemId: row.id,
                        itemType: row.itemType,
                        name: row.name,
                        variantLabel: '',
                        imageUrl: row.imageUrl,
                        unit: row.unit,
                        quantity: 1,
                        unitPrice: row.unitPrice,
                        regularPrice: row.regularPrice || row.unitPrice,
                        total: row.unitPrice,
                        priceOnRequest: row.unitPrice === 0,
                      });
                      notify(`Added ${row.name} to order.`, 'success');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#143A28] text-white text-[11px] font-semibold hover:bg-[#1B4D36] cursor-pointer shrink-0"
                  >
                    <Plus className="w-3 h-3" />
                    Add
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
