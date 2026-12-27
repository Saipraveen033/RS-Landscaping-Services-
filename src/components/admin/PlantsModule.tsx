import React, { useMemo, useState } from 'react';
import { Eye, Loader2, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { PLANT_CATEGORIES, Plant, PlantCategory } from '../../types/crm';
import { deletePlant, savePlant } from '../../lib/dataService';
import { formatCurrency } from '../../lib/utils';
import { ImageUploader } from '../ImageUploader';
import { MediaImage } from '../MediaImage';
import { useToast } from '../Toast';

interface PlantsModuleProps {
  plants: Plant[];
  currencySymbol: string;
  onRefresh: () => Promise<void>;
  onPreviewPlant: (plant: Plant) => void;
}

const emptyForm = {
  name: '',
  scientificName: '',
  category: 'Indoor Plants' as PlantCategory,
  description: '',
  regularPrice: 0,
  discountPrice: 0,
  stockQuantity: 10,
  size: '',
  careInstructions: '',
  sunlight: '',
  watering: '',
  images: [] as string[],
  featured: false,
  availability: 'Available' as 'Available' | 'Out of Stock',
};

export function PlantsModule({ plants, currencySymbol, onRefresh, onPreviewPlant }: PlantsModuleProps) {
  const { notify } = useToast();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plants.filter((p) => {
      const catOk = catFilter === 'All' || p.category === catFilter;
      const qOk = !q || p.name.toLowerCase().includes(q) || p.scientificName.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [plants, search, catFilter]);

  const openNew = () => {
    setEditingId(null);
    setForm(emptyForm);
    setEditorOpen(true);
  };

  const openEdit = (plant: Plant) => {
    setEditingId(plant.id);
    setForm({
      name: plant.name,
      scientificName: plant.scientificName,
      category: plant.category,
      description: plant.description,
      regularPrice: plant.regularPrice,
      discountPrice: plant.discountPrice,
      stockQuantity: plant.stockQuantity,
      size: plant.size,
      careInstructions: plant.careInstructions,
      sunlight: plant.sunlight,
      watering: plant.watering,
      images: plant.images || [],
      featured: plant.featured,
      availability: plant.availability,
    });
    setEditorOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await savePlant(
        {
          ...form,
          regularPrice: Number(form.regularPrice) || 0,
          discountPrice: Number(form.discountPrice) || 0,
          stockQuantity: Number(form.stockQuantity) || 0,
        },
        editingId || undefined
      );
      notify(editingId ? 'Plant updated and synced to website.' : 'Plant added to live catalogue.', 'success');
      await onRefresh();
      setEditorOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save plant.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (plant: Plant) => {
    try {
      await deletePlant(plant.id, plant.name);
      notify(`Deleted "${plant.name}" from catalogue.`, 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete plant.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl text-[#142019]">Plant Management</h2>
          <p className="text-sm text-[#5A6B60]">
            Add, edit, price, and manage nursery stock across all 10 plant categories. Changes reflect live on the public website.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add New Plant
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#5A6B60] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search plant or scientific name..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="px-3.5 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
        >
          <option value="All">All Categories</option>
          {PLANT_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#D8E2DB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F2F7F3] text-xs font-medium text-[#45564C] border-b border-[#D8E2DB]">
              <tr>
                <th className="px-4 py-3">Plant</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Regular Price</th>
                <th className="px-4 py-3 text-right">Discount Price</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7F0EA]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-[#5A6B60]">
                    No plants found. Click “Add New Plant” to create your first nursery listing.
                  </td>
                </tr>
              ) : (
                filtered.map((plant) => (
                  <tr key={plant.id} className="hover:bg-[#F8FAF8]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div className="w-12 h-10 rounded-md overflow-hidden border border-[#D8E2DB] shrink-0">
                          <MediaImage src={plant.images?.[0]} alt={plant.name} className="w-full h-full" />
                        </div>
                        <div>
                          <p className="font-medium text-[#142019]">{plant.name}</p>
                          <p className="text-xs italic text-[#5A6B60]">{plant.scientificName || plant.size}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#45564C] whitespace-nowrap">{plant.category}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrency(plant.regularPrice, currencySymbol)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#1B4D36]">
                      {plant.discountPrice > 0 && plant.discountPrice < plant.regularPrice
                        ? formatCurrency(plant.discountPrice, currencySymbol)
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{plant.stockQuantity}</td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      <span className={plant.availability === 'Available' && plant.stockQuantity > 0 ? 'text-[#1B4D36] font-medium' : 'text-red-700 font-medium'}>
                        {plant.availability === 'Available' && plant.stockQuantity > 0 ? 'Available' : 'Out of Stock'}
                      </span>
                      {plant.featured && <span className="text-[#5A6B60]"> · Featured</span>}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onPreviewPlant(plant)}
                          title="Preview Product"
                          className="p-1.5 rounded-md hover:bg-[#E7F0EA] text-[#143A28] cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(plant)}
                          title="Update Plant"
                          className="p-1.5 rounded-md hover:bg-[#E7F0EA] text-[#143A28] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(plant)}
                          title="Delete Plant"
                          className="p-1.5 rounded-md hover:bg-red-50 text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Plant Upload / Edit Drawer */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
          <div className="w-full max-w-2xl bg-white h-[100dvh] overflow-y-auto scroll-y-touch safe-top safe-bottom p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-[#D8E2DB] pb-4">
              <h3 className="font-display text-2xl text-[#142019]">
                {editingId ? 'Update Plant' : 'Add New Plant'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-2 rounded-lg hover:bg-[#F2F7F3] cursor-pointer"
                aria-label="Close plant form"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#142019]">Plant Name *</span>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#142019]">Scientific Name</span>
                  <input
                    value={form.scientificName}
                    onChange={(e) => setForm({ ...form, scientificName: e.target.value })}
                    placeholder="e.g. Ficus lyrata"
                    className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#142019]">Plant Category *</span>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as PlantCategory })}
                    className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
                  >
                    {PLANT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#142019]">Plant Size</span>
                  <input
                    value={form.size}
                    onChange={(e) => setForm({ ...form, size: e.target.value })}
                    placeholder="e.g. 4 ft potted"
                    className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#142019]">Plant Description</span>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#142019]">Regular Price ({currencySymbol}) *</span>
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
                  <span className="text-xs font-medium text-[#142019]">Discount Price ({currencySymbol})</span>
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
                  <span className="text-xs font-medium text-[#142019]">Available Quantity *</span>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#142019]">Sunlight Requirements</span>
                  <input
                    value={form.sunlight}
                    onChange={(e) => setForm({ ...form, sunlight: e.target.value })}
                    placeholder="e.g. Bright indirect light"
                    className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#142019]">Watering Requirements</span>
                  <input
                    value={form.watering}
                    onChange={(e) => setForm({ ...form, watering: e.target.value })}
                    placeholder="e.g. Twice weekly"
                    className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#142019]">Care Instructions</span>
                <textarea
                  rows={2}
                  value={form.careInstructions}
                  onChange={(e) => setForm({ ...form, careInstructions: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
                />
              </label>

              <ImageUploader
                folder="plants"
                images={form.images}
                onChange={(images) => setForm({ ...form, images })}
                maxImages={8}
                label="Plant Images"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#142019]">Availability</span>
                  <select
                    value={form.availability}
                    onChange={(e) => setForm({ ...form, availability: e.target.value as 'Available' | 'Out of Stock' })}
                    className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
                  >
                    <option value="Available">Available</option>
                    <option value="Out of Stock">Out of Stock</option>
                  </select>
                </label>
                <label className="flex items-center gap-2.5 pt-6 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                    className="w-4 h-4 accent-[#143A28]"
                  />
                  <span className="text-sm text-[#142019]">Featured Product</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-[#D8E2DB]">
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] disabled:opacity-60 cursor-pointer"
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    {editingId ? 'Update Plant' : 'Save Plant'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onPreviewPlant({
                        id: editingId || 'preview',
                        ...form,
                        views: 0,
                      })
                    }
                    className="px-4 py-2.5 rounded-lg border border-[#D8E2DB] text-sm font-medium text-[#142019] hover:bg-[#F2F7F3] cursor-pointer"
                  >
                    Preview Product
                  </button>
                </div>
                {editingId && (
                  <button
                    type="button"
                    onClick={async () => {
                      await deletePlant(editingId, form.name);
                      await onRefresh();
                      setEditorOpen(false);
                    }}
                    className="px-4 py-2.5 rounded-lg text-sm font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    Delete Plant
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
