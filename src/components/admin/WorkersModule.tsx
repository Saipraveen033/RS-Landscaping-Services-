import React, { useState } from 'react';
import { Loader2, Pencil, Plus, Sparkles, Star, Trash2, X } from 'lucide-react';
import { SERVICE_IMAGES, WORKER_ROLES, WorkerProfile, WorkerRole } from '../../types/serviceBooking';
import { deleteWorker, saveWorker, seedStarterWorkers } from '../../lib/serviceBookingService';
import { cn, formatCurrency } from '../../lib/utils';
import { MediaImage } from '../MediaImage';
import { useToast } from '../Toast';

interface WorkersModuleProps {
  workers: WorkerProfile[];
  currencySymbol: string;
  onRefresh: () => Promise<void>;
}

const emptyForm = {
  name: '',
  role: 'Grass Cutting Worker' as WorkerRole,
  experienceYears: 4,
  hourlyRate: 249,
  halfDayRate: 699,
  fullDayRate: 1199,
  rating: 4.8,
  completedJobs: 0,
  available: true,
  skillsText: 'Lawn Mowing, Edge Trimming',
  avatarUrl: SERVICE_IMAGES.grassCutting as string,
  locationArea: 'Jubilee Hills & Banjara Hills',
};

export function WorkersModule({ workers, currencySymbol, onRefresh }: WorkersModuleProps) {
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const openNew = () => {
    setEditingId(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const openEdit = (w: WorkerProfile) => {
    setEditingId(w.id);
    setForm({
      name: w.name,
      role: w.role,
      experienceYears: w.experienceYears,
      hourlyRate: w.hourlyRate,
      halfDayRate: w.halfDayRate,
      fullDayRate: w.fullDayRate,
      rating: w.rating,
      completedJobs: w.completedJobs,
      available: w.available,
      skillsText: (w.skills || []).join(', '),
      avatarUrl: w.avatarUrl || SERVICE_IMAGES.gardenMaintenance,
      locationArea: w.locationArea || 'Hyderabad',
    });
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const skills = form.skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6);
      await saveWorker(
        {
          name: form.name,
          role: form.role,
          experienceYears: Number(form.experienceYears) || 0,
          hourlyRate: Number(form.hourlyRate) || 0,
          halfDayRate: Number(form.halfDayRate) || 0,
          fullDayRate: Number(form.fullDayRate) || 0,
          rating: Math.min(5, Math.max(0, Number(form.rating) || 4.8)),
          completedJobs: Math.max(0, Math.round(Number(form.completedJobs) || 0)),
          available: form.available,
          skills,
          avatarUrl: form.avatarUrl,
          locationArea: form.locationArea,
        },
        editingId || undefined
      );
      notify(editingId ? 'Worker profile updated.' : 'Worker added!', 'success');
      await onRefresh();
      setOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save worker.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleAvailability = async (w: WorkerProfile) => {
    try {
      await saveWorker(
        {
          name: w.name,
          role: w.role,
          experienceYears: w.experienceYears,
          hourlyRate: w.hourlyRate,
          halfDayRate: w.halfDayRate,
          fullDayRate: w.fullDayRate,
          rating: w.rating,
          completedJobs: w.completedJobs,
          available: !w.available,
          skills: w.skills || [],
          avatarUrl: w.avatarUrl || '',
          locationArea: w.locationArea || '',
        },
        w.id
      );
      notify(`${w.name} marked ${!w.available ? 'Available' : 'Busy'}.`, 'info');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const count = await seedStarterWorkers();
      notify(`Added ${count} starter gardening workers.`, 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not seed workers.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#174D35]">Gardening Workers Team</h2>
          <p className="text-xs text-[#52665A]">
            Add grass cutters, cleaners, trimmers & technicians, set shift rates, and toggle availability.
          </p>
        </div>
        <div className="flex gap-2">
          {workers.length === 0 && (
            <button
              type="button"
              onClick={() => void handleSeed()}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#72B879] text-[#174D35] text-xs font-semibold cursor-pointer"
            >
              {seeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Load 6 Starter Workers
            </button>
          )}
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#174D35] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Worker
          </button>
        </div>
      </div>

      {workers.length === 0 ? (
        <div className="glass-panel p-10 text-center text-sm text-[#52665A]">
          No workers added yet. Click "Load 6 Starter Workers" or "Add Worker" to populate your dispatch team.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {workers.map((w) => (
            <div key={w.id} className="glass-card p-4 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#EDF3EE] shrink-0">
                  <MediaImage src={w.avatarUrl} alt={w.name} className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#174D35] truncate">{w.name}</h3>
                    <span className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-600">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                      {w.rating.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#258653]">{w.role}</p>
                  <p className="text-[11px] text-[#52665A]">{w.experienceYears} yrs · {w.locationArea}</p>
                </div>
              </div>

              <div className="text-[11px] text-[#2E4C3B] flex justify-between bg-[#F5F8F4] rounded-lg px-3 py-2 tabular-nums">
                <span>Hr: {formatCurrency(w.hourlyRate, currencySymbol)}</span>
                <span>Half: {formatCurrency(w.halfDayRate, currencySymbol)}</span>
                <span>Full: {formatCurrency(w.fullDayRate, currencySymbol)}</span>
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => void toggleAvailability(w)}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer',
                    w.available
                      ? 'bg-[#DDF2E2] text-[#174D35]'
                      : 'bg-amber-100 text-amber-800'
                  )}
                >
                  {w.available ? '● Available' : '● Busy'}
                </button>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(w)}
                    className="p-1.5 rounded-lg bg-white border border-[#D8E2DB] text-[#174D35] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteWorker(w.id, w.name);
                      notify(`Deleted ${w.name}.`, 'info');
                      await onRefresh();
                    }}
                    className="p-1.5 rounded-lg bg-red-50 border border-red-200 text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0C2218]/45 backdrop-blur-xs">
          <form onSubmit={handleSave} className="w-full max-w-lg bg-white rounded-3xl p-6 space-y-4 shadow-2xl max-h-[90dvh] overflow-y-auto scroll-y-touch">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#174D35]">{editingId ? 'Edit Worker' : 'Add New Worker'}</h3>
              <button type="button" onClick={() => setOpen(false)} className="p-1 cursor-pointer">
                <X className="w-5 h-5 text-[#52665A]" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Full Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="rounded-xl border border-[#D8E2DB] px-3 py-2 text-sm"
              />
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as WorkerRole })}
                className="rounded-xl border border-[#D8E2DB] px-3 py-2 text-sm"
              >
                {WORKER_ROLES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                min={0}
                placeholder="Hourly ₹"
                value={form.hourlyRate}
                onChange={(e) => setForm({ ...form, hourlyRate: Number(e.target.value) })}
                className="rounded-xl border border-[#D8E2DB] px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={0}
                placeholder="Half-day ₹"
                value={form.halfDayRate}
                onChange={(e) => setForm({ ...form, halfDayRate: Number(e.target.value) })}
                className="rounded-xl border border-[#D8E2DB] px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={0}
                placeholder="Full-day ₹"
                value={form.fullDayRate}
                onChange={(e) => setForm({ ...form, fullDayRate: Number(e.target.value) })}
                className="rounded-xl border border-[#D8E2DB] px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min={0}
                max={60}
                placeholder="Experience (yrs)"
                value={form.experienceYears}
                onChange={(e) => setForm({ ...form, experienceYears: Number(e.target.value) })}
                className="rounded-xl border border-[#D8E2DB] px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Service Zone / Area"
                value={form.locationArea}
                onChange={(e) => setForm({ ...form, locationArea: e.target.value })}
                className="rounded-xl border border-[#D8E2DB] px-3 py-2 text-sm"
              />
            </div>

            <input
              type="text"
              placeholder="Skills (comma separated)"
              value={form.skillsText}
              onChange={(e) => setForm({ ...form, skillsText: e.target.value })}
              className="w-full rounded-xl border border-[#D8E2DB] px-3 py-2 text-sm"
            />

            <label className="flex items-center gap-2 text-xs font-semibold text-[#174D35]">
              <input
                type="checkbox"
                checked={form.available}
                onChange={(e) => setForm({ ...form, available: e.target.checked })}
                className="accent-[#174D35]"
              />
              Currently available for bookings
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#D8E2DB] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#174D35] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Worker
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
