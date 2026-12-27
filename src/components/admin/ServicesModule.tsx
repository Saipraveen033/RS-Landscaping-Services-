import React, { useMemo, useState } from 'react';
import { Loader2, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { ServiceItem } from '../../types/crm';
import { CORE_SERVICE_CATEGORIES, doesServiceMatchCategory } from '../../types/serviceBooking';
import { deleteService, saveService, syncCoreServicesToCRM } from '../../lib/dataService';
import { formatCurrency } from '../../lib/utils';
import { ImageUploader } from '../ImageUploader';
import { MediaImage } from '../MediaImage';
import { useToast } from '../Toast';

interface ServicesModuleProps {
  services: ServiceItem[];
  currencySymbol: string;
  onRefresh: () => Promise<void>;
}

const emptyForm = {
  title: '',
  description: '',
  startingPrice: 0,
  pricingUnit: 'per project',
  packagesText: '',
  imageUrl: '',
  videoUrl: '',
  enabled: true,
  featured: false,
  sortOrder: 1,
};

export function ServicesModule({ services, currencySymbol, onRefresh }: ServicesModuleProps) {
  const { notify } = useToast();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const missingCoreCategories = useMemo(() => {
    return CORE_SERVICE_CATEGORIES.filter(
      (cat) => !services.some((s) => doesServiceMatchCategory(s.title, cat.id))
    );
  }, [services]);

  const handleSyncCoreServices = async () => {
    setSyncing(true);
    try {
      const { added, updated } = await syncCoreServicesToCRM(services);
      if (added === 0 && updated === 0) {
        notify('All 5 website services are already synced in CRM.', 'info');
      } else {
        notify(
          `Synced website services (+${added} added${updated > 0 ? `, ${updated} updated` : ''}).`,
          'success'
        );
      }
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to sync website services.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const openNew = () => {
    setEditingId(null);
    setForm({ ...emptyForm, sortOrder: services.length + 1 });
    setEditorOpen(true);
  };

  const openEdit = (s: ServiceItem) => {
    setEditingId(s.id);
    setForm({
      title: s.title || '',
      description: s.description || '',
      startingPrice: Number(s.startingPrice) || 0,
      pricingUnit: s.pricingUnit || 'per project',
      packagesText: (s.packages || []).join('\n'),
      imageUrl: s.imageUrl || '',
      videoUrl: s.videoUrl || '',
      enabled: s.enabled !== false,
      featured: Boolean(s.featured),
      sortOrder: s.sortOrder || 1,
    });
    setEditorOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const packages = form.packagesText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 6);
      await saveService(
        {
          title: form.title,
          description: form.description,
          startingPrice: Number(form.startingPrice) || 0,
          pricingUnit: form.pricingUnit,
          packages,
          imageUrl: form.imageUrl,
          videoUrl: form.videoUrl,
          enabled: form.enabled,
          featured: form.featured,
          sortOrder: Number(form.sortOrder) || 1,
        },
        editingId || undefined
      );
      notify(editingId ? 'Service updated.' : 'New service added.', 'success');
      await onRefresh();
      setEditorOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save service.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleEnabled = async (s: ServiceItem) => {
    try {
      await saveService(
        {
          title: s.title,
          description: s.description,
          startingPrice: s.startingPrice,
          pricingUnit: s.pricingUnit,
          packages: s.packages || [],
          imageUrl: s.imageUrl || '',
          videoUrl: s.videoUrl || '',
          enabled: !s.enabled,
          featured: s.featured,
          sortOrder: s.sortOrder || 1,
        },
        s.id
      );
      notify(`${s.title} ${!s.enabled ? 'enabled' : 'disabled'}.`, 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update service.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl text-[#142019]">Service Management</h2>
          <p className="text-sm text-[#5A6B60]">
            Manage Garden Maintenance, Grass Cutting, Green Walls, Drip Irrigation, Pest Control, and add new services anytime. Edits sync live to the website.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSyncCoreServices()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#143A28]/25 bg-white text-[#143A28] text-sm font-medium hover:bg-[#EDF3EE] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing…' : 'Sync Website Services'}
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Service
          </button>
        </div>
      </div>

      {missingCoreCategories.length > 0 && (
        <div className="rounded-xl border border-[#72B879]/50 bg-[#DDF2E2]/55 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-[#174D35]">
            <span className="font-semibold">
              {missingCoreCategories.length} website service{missingCoreCategories.length > 1 ? 's' : ''} not yet in CRM:
            </span>{' '}
            {missingCoreCategories.map((c) => c.title).join(', ')}.
          </div>
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSyncCoreServices()}
            className="px-3.5 py-2 rounded-lg bg-[#174D35] text-white text-xs font-semibold hover:bg-[#258653] disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            Import Missing Services
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {services.length === 0 ? (
          <div className="md:col-span-2 xl:col-span-3 bg-white border border-[#D8E2DB] rounded-xl p-12 text-center text-sm text-[#5A6B60]">
            No services saved yet. Add a service or load the starter catalog from Dashboard.
          </div>
        ) : (
          services.map((s) => (
            <div key={s.id} className="bg-white border border-[#D8E2DB] rounded-xl overflow-hidden flex flex-col">
              <div className="aspect-[16/9] bg-[#EDF3EE] overflow-hidden">
                <MediaImage src={s.imageUrl} alt={s.title} className="w-full h-full" />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#5A6B60]">
                    <span>
                      Order #{s.sortOrder} ·{' '}
                      <span className={s.enabled ? 'text-[#1B4D36] font-medium' : 'text-[#76877C]'}>
                        {s.enabled ? 'Enabled' : 'Disabled'}
                      </span>
                      {s.featured && ' · Featured'}
                    </span>
                    <span className="font-mono text-[#143A28] tabular-nums">
                      {formatCurrency(s.startingPrice, currencySymbol)} {s.pricingUnit}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-[#142019]">{s.title}</h3>
                  <p className="text-sm text-[#45564C] line-clamp-2">{s.description}</p>
                  {s.packages?.length > 0 && (
                    <p className="text-xs text-[#5A6B60]">Packages: {s.packages.join(' · ')}</p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-[#E7F0EA]">
                  <button
                    type="button"
                    onClick={() => void toggleEnabled(s)}
                    className="text-xs font-medium text-[#143A28] hover:underline cursor-pointer"
                  >
                    {s.enabled ? 'Disable Service' : 'Enable Service'}
                  </button>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => openEdit(s)} className="p-1.5 rounded-md hover:bg-[#E7F0EA] text-[#143A28] cursor-pointer">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteService(s.id, s.title);
                          notify(`Deleted "${s.title}".`, 'success');
                          await onRefresh();
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Failed to delete service.', 'error');
                        }
                      }}
                      className="p-1.5 rounded-md hover:bg-red-50 text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
          <div className="w-full max-w-xl bg-white h-[100dvh] overflow-y-auto scroll-y-touch safe-top safe-bottom p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between border-b border-[#D8E2DB] pb-4">
              <h3 className="font-display text-2xl">{editingId ? 'Edit Service' : 'Add Service'}</h3>
              <button type="button" onClick={() => setEditorOpen(false)} className="p-2 rounded-lg hover:bg-[#F2F7F3] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-xs font-medium">Service Title *</span>
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium">Description</span>
                <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
              </label>
              <div className="grid grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Starting Price</span>
                  <input type="number" min={0} value={form.startingPrice} onChange={(e) => setForm({ ...form, startingPrice: Number(e.target.value) })} className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Pricing Unit</span>
                  <input value={form.pricingUnit} onChange={(e) => setForm({ ...form, pricingUnit: e.target.value })} placeholder="per sq. ft." className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Display Order</span>
                  <input type="number" min={0} value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })} className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg" />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-medium">Service Packages (one per line, max 6)</span>
                <textarea rows={3} value={form.packagesText} onChange={(e) => setForm({ ...form, packagesText: e.target.value })} placeholder={'Basic Balcony Setup\nFull Villa Automation'} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
              </label>
              <ImageUploader
                folder="services"
                images={form.imageUrl ? [form.imageUrl] : []}
                onChange={(imgs) => setForm({ ...form, imageUrl: imgs[0] || '' })}
                maxImages={1}
                label="Service Photograph"
              />
              <label className="block space-y-1">
                <span className="text-xs font-medium">Project Video URL (optional)</span>
                <input type="url" value={form.videoUrl} onChange={(e) => setForm({ ...form, videoUrl: e.target.value })} placeholder="https://youtube.com/..." className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
              </label>
              <div className="flex gap-6 pt-1">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} className="accent-[#143A28]" />
                  Enabled on Website
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} className="accent-[#143A28]" />
                  Featured Service
                </label>
              </div>
              <div className="pt-4 border-t border-[#D8E2DB]">
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] disabled:opacity-60 cursor-pointer">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingId ? 'Update Service' : 'Save Service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
