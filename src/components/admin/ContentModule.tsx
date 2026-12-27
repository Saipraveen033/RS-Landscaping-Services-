import React, { useState } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { SiteContent, Testimonial } from '../../types/crm';
import { deleteTestimonial, saveSiteContent, saveTestimonial } from '../../lib/dataService';
import { ImageUploader } from '../ImageUploader';
import { useToast } from '../Toast';

interface ContentModuleProps {
  content: SiteContent;
  testimonials: Testimonial[];
  onRefresh: () => Promise<void>;
}

export function ContentModule({ content, testimonials, onRefresh }: ContentModuleProps) {
  const { notify } = useToast();
  const [form, setForm] = useState<SiteContent>(content);
  const [saving, setSaving] = useState(false);

  const [newTestimonial, setNewTestimonial] = useState({
    clientName: '',
    clientRole: '',
    quote: '',
    projectType: '',
  });
  const [addingTest, setAddingTest] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSiteContent(form);
      notify('Website content updated live.', 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save website content.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingTest(true);
    try {
      await saveTestimonial(newTestimonial);
      setNewTestimonial({ clientName: '', clientRole: '', quote: '', projectType: '' });
      notify('Testimonial added to website.', 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add testimonial.', 'error');
    } finally {
      setAddingTest(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl text-[#142019]">Website Content (CMS)</h2>
        <p className="text-sm text-[#5A6B60]">
          Update homepage banners, headings, About Us copy, contact info, social links, and client testimonials with zero code.
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#D8E2DB] rounded-xl p-6 space-y-6">
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-[#143A28] border-b border-[#E7F0EA] pb-2">Homepage Hero</h3>
          <label className="block space-y-1">
            <span className="text-xs font-medium">Homepage Heading</span>
            <input required value={form.heroHeading} onChange={(e) => setForm({ ...form, heroHeading: e.target.value })} className="w-full px-3.5 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium">Homepage Subheading</span>
            <textarea rows={2} value={form.heroSubheading} onChange={(e) => setForm({ ...form, heroSubheading: e.target.value })} className="w-full px-3.5 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
          </label>
          <ImageUploader
            folder="banners"
            images={form.heroBannerUrl ? [form.heroBannerUrl] : []}
            onChange={(imgs) => setForm({ ...form, heroBannerUrl: imgs[0] || '' })}
            maxImages={1}
            label="Homepage Hero Banner Image"
          />
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-[#143A28] border-b border-[#E7F0EA] pb-2">Company & About Us</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium">Business Name</span>
              <input value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">Completed Gardens Stat</span>
              <input value={form.completedGardens} onChange={(e) => setForm({ ...form, completedGardens: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">Experience Stat</span>
              <input value={form.yearsExperience} onChange={(e) => setForm({ ...form, yearsExperience: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-medium">Short Company Description</span>
            <textarea rows={2} value={form.companyDescription} onChange={(e) => setForm({ ...form, companyDescription: e.target.value })} className="w-full px-3.5 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium">About Section Title</span>
            <input value={form.aboutTitle} onChange={(e) => setForm({ ...form, aboutTitle: e.target.value })} className="w-full px-3.5 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium">About Us Body Copy</span>
            <textarea rows={4} value={form.aboutBody} onChange={(e) => setForm({ ...form, aboutBody: e.target.value })} className="w-full px-3.5 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
          </label>
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-[#143A28] border-b border-[#E7F0EA] pb-2">Contact & Social Links</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium">Contact Phone</span>
              <input value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">WhatsApp Number (digits)</span>
              <input value={form.whatsappNumber} onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">Contact Email</span>
              <input type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-medium">Business Address</span>
            <input value={form.businessAddress} onChange={(e) => setForm({ ...form, businessAddress: e.target.value })} className="w-full px-3.5 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium">Instagram URL</span>
              <input type="url" value={form.instagramUrl} onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">Facebook URL</span>
              <input type="url" value={form.facebookUrl} onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">YouTube URL</span>
              <input type="url" value={form.youtubeUrl} onChange={(e) => setForm({ ...form, youtubeUrl: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
            </label>
          </div>
        </div>

        <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] disabled:opacity-60 cursor-pointer">
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          Publish Website Content
        </button>
      </form>

      {/* Testimonials Manager */}
      <div className="bg-white border border-[#D8E2DB] rounded-xl p-6 space-y-5">
        <h3 className="text-sm font-semibold text-[#143A28] border-b border-[#E7F0EA] pb-2">Client Testimonials</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {testimonials.map((t) => (
            <div key={t.id} className="p-4 rounded-lg bg-[#F8FAF8] border border-[#D8E2DB] flex flex-col justify-between gap-3">
              <p className="text-sm text-[#142019]">“{t.quote}”</p>
              <div className="flex items-center justify-between text-xs text-[#5A6B60]">
                <span><strong className="text-[#142019]">{t.clientName}</strong> · {t.clientRole}</span>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteTestimonial(t.id);
                    notify('Testimonial removed.', 'success');
                    await onRefresh();
                  }}
                  className="text-red-700 p-1 hover:bg-red-50 rounded cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddTestimonial} className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-[#E7F0EA]">
          <input required value={newTestimonial.clientName} onChange={(e) => setNewTestimonial({ ...newTestimonial, clientName: e.target.value })} placeholder="Client Name *" className="px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
          <input value={newTestimonial.clientRole} onChange={(e) => setNewTestimonial({ ...newTestimonial, clientRole: e.target.value })} placeholder="Role / Property" className="px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
          <input value={newTestimonial.projectType} onChange={(e) => setNewTestimonial({ ...newTestimonial, projectType: e.target.value })} placeholder="Project Type" className="px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
          <textarea required rows={2} value={newTestimonial.quote} onChange={(e) => setNewTestimonial({ ...newTestimonial, quote: e.target.value })} placeholder="Client feedback quote *" className="sm:col-span-2 px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
          <button type="submit" disabled={addingTest} className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#143A28] text-white text-sm font-medium cursor-pointer">
            <Plus className="w-4 h-4" />
            Add Testimonial
          </button>
        </form>
      </div>
    </div>
  );
}
