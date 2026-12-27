import React, { useState } from 'react';
import { Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { ProjectItem } from '../../types/crm';
import { deleteProject, saveProject } from '../../lib/dataService';
import { ImageUploader } from '../ImageUploader';
import { MediaImage } from '../MediaImage';
import { useToast } from '../Toast';

interface ProjectsModuleProps {
  projects: ProjectItem[];
  onRefresh: () => Promise<void>;
}

const emptyForm = {
  title: '',
  description: '',
  category: 'Residential Courtyard',
  location: '',
  imageUrl: '',
  beforeImageUrl: '',
  afterImageUrl: '',
  videoUrl: '',
  published: true,
  completedDate: new Date().toISOString().slice(0, 7),
};

export function ProjectsModule({ projects, onRefresh }: ProjectsModuleProps) {
  const { notify } = useToast();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const openNew = () => {
    setEditingId(null);
    setForm(emptyForm);
    setEditorOpen(true);
  };

  const openEdit = (p: ProjectItem) => {
    setEditingId(p.id);
    setForm({
      title: p.title,
      description: p.description,
      category: p.category,
      location: p.location,
      imageUrl: p.imageUrl,
      beforeImageUrl: p.beforeImageUrl,
      afterImageUrl: p.afterImageUrl,
      videoUrl: p.videoUrl,
      published: p.published,
      completedDate: p.completedDate,
    });
    setEditorOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const primary = form.imageUrl || form.afterImageUrl || form.beforeImageUrl;
      await saveProject({ ...form, imageUrl: primary }, editingId || undefined);
      notify(editingId ? 'Project updated.' : 'Project added to gallery.', 'success');
      await onRefresh();
      setEditorOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save project.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl text-[#142019]">Project & Gallery Management</h2>
          <p className="text-sm text-[#5A6B60]">
            Upload completed photos, before-and-after images, and video links. Published items update the public gallery automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Add Project
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {projects.length === 0 ? (
          <div className="md:col-span-3 bg-white border border-[#D8E2DB] rounded-xl p-12 text-center text-sm text-[#5A6B60]">
            No projects added yet.
          </div>
        ) : (
          projects.map((p) => (
            <div key={p.id} className="bg-white border border-[#D8E2DB] rounded-xl overflow-hidden flex flex-col">
              <div className="aspect-[16/10] bg-[#EDF3EE]">
                <MediaImage src={p.afterImageUrl || p.imageUrl} alt={p.title} className="w-full h-full" />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-xs text-[#5A6B60] mb-1">
                    {p.category} ·{' '}
                    <span className={p.published ? 'text-[#1B4D36] font-medium' : 'text-amber-700 font-medium'}>
                      {p.published ? 'Published' : 'Unpublished'}
                    </span>
                  </p>
                  <h3 className="text-sm font-semibold text-[#142019]">{p.title}</h3>
                  <p className="text-xs text-[#5A6B60] mt-0.5">{p.location}</p>
                </div>
                <div className="flex items-center justify-end gap-1 pt-3 border-t border-[#E7F0EA]">
                  <button type="button" onClick={() => openEdit(p)} className="p-1.5 rounded-md hover:bg-[#E7F0EA] text-[#143A28] cursor-pointer">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteProject(p.id, p.title);
                      notify(`Deleted "${p.title}".`, 'success');
                      await onRefresh();
                    }}
                    className="p-1.5 rounded-md hover:bg-red-50 text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
          <div className="w-full max-w-2xl bg-white h-[100dvh] overflow-y-auto scroll-y-touch safe-top safe-bottom p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between border-b border-[#D8E2DB] pb-4">
              <h3 className="font-display text-2xl">{editingId ? 'Edit Project' : 'Add Project'}</h3>
              <button type="button" onClick={() => setEditorOpen(false)} className="p-2 rounded-lg hover:bg-[#F2F7F3] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-xs font-medium">Project Title *</span>
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Category *</span>
                  <input required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Terrace Garden" className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Location</span>
                  <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Banjara Hills" className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Completed Month</span>
                  <input type="month" value={form.completedDate} onChange={(e) => setForm({ ...form, completedDate: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-medium">Description</span>
                <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
              </label>
              <ImageUploader folder="projects" images={form.imageUrl ? [form.imageUrl] : []} onChange={(imgs) => setForm({ ...form, imageUrl: imgs[0] || '' })} maxImages={1} label="Primary Cover Photograph" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <ImageUploader folder="projects" images={form.beforeImageUrl ? [form.beforeImageUrl] : []} onChange={(imgs) => setForm({ ...form, beforeImageUrl: imgs[0] || '' })} maxImages={1} label="Before Image" />
                <ImageUploader folder="projects" images={form.afterImageUrl ? [form.afterImageUrl] : []} onChange={(imgs) => setForm({ ...form, afterImageUrl: imgs[0] || '' })} maxImages={1} label="After Image" />
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-medium">Project Video URL (optional)</span>
                <input type="url" value={form.videoUrl} onChange={(e) => setForm({ ...form, videoUrl: e.target.value })} placeholder="https://youtube.com/..." className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} className="accent-[#143A28]" />
                Publish on Public Gallery
              </label>
              <div className="pt-4 border-t border-[#D8E2DB]">
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] disabled:opacity-60 cursor-pointer">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingId ? 'Update Project' : 'Save Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
