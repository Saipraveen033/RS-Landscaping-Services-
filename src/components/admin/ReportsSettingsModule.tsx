import React, { useState } from 'react';
import { Download, Loader2, Trash2, UserPlus } from 'lucide-react';
import {
  ADMIN_OWNER_EMAIL,
  AdminUser,
  Enquiry,
  Plant,
  Product,
  Quotation,
  SiteContent,
} from '../../types/crm';
import { addAdminStaff, removeAdminStaff, saveSiteContent } from '../../lib/dataService';
import { exportToCsv, formatCurrency } from '../../lib/utils';
import { useToast } from '../Toast';

interface ReportsModuleProps {
  plants: Plant[];
  products: Product[];
  enquiries: Enquiry[];
  quotations: Quotation[];
  currencySymbol: string;
}

export function ReportsModule({ plants, products, enquiries, quotations, currencySymbol }: ReportsModuleProps) {
  const { notify } = useToast();

  const totalCatalogValue =
    plants.reduce((s, p) => s + (p.discountPrice || p.regularPrice) * p.stockQuantity, 0) +
    products.reduce((s, p) => s + (p.discountPrice || p.regularPrice) * p.stockQuantity, 0);

  const downloadPlants = () => {
    exportToCsv(
      'rs-landscaping-plants.csv',
      ['Name', 'Scientific Name', 'Category', 'Regular Price', 'Discount Price', 'Stock', 'Size', 'Availability'],
      plants.map((p) => [p.name, p.scientificName, p.category, p.regularPrice, p.discountPrice, p.stockQuantity, p.size, p.availability])
    );
    notify('Plant catalogue CSV exported.', 'success');
  };

  const downloadInventory = () => {
    exportToCsv(
      'rs-landscaping-inventory.csv',
      ['Type', 'Name', 'Category', 'Stock', 'Price', 'Status'],
      [
        ...plants.map((p) => ['Plant', p.name, p.category, p.stockQuantity, p.discountPrice || p.regularPrice, p.availability]),
        ...products.map((p) => ['Product', p.name, p.category, p.stockQuantity, p.discountPrice || p.regularPrice, p.availability]),
      ]
    );
    notify('Unified inventory CSV exported.', 'success');
  };

  const downloadEnquiries = () => {
    exportToCsv(
      'rs-landscaping-enquiries.csv',
      ['Date', 'Customer', 'Phone', 'Email', 'Location', 'Service', 'Status', 'Assigned'],
      enquiries.map((e) => [e.enquiryDate, e.customerName, e.phone, e.email, e.location, e.requiredService, e.status, e.assignedTo])
    );
    notify('Enquiries CSV exported.', 'success');
  };

  const downloadQuotations = () => {
    exportToCsv(
      'rs-landscaping-quotations.csv',
      ['Quote #', 'Customer', 'Phone', 'Status', 'Subtotal', 'GST', 'Final Amount', 'Valid Until'],
      quotations.map((q) => [q.quoteNumber, q.customerName, q.customerPhone, q.status, q.subtotal, q.gstAmount, q.finalAmount, q.validUntil])
    );
    notify('Quotations CSV exported.', 'success');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl text-[#142019]">Reports & Exports</h2>
        <p className="text-sm text-[#5A6B60]">
          Export spreadsheet-ready CSV reports from live CRM data.
        </p>
      </div>

      <div className="bg-white border border-[#D8E2DB] rounded-xl p-6">
        <p className="text-xs text-[#5A6B60]">Total Estimated Stock Value (Plants + Products)</p>
        <p className="font-mono text-3xl font-medium text-[#143A28] tabular-nums mt-1">
          {formatCurrency(totalCatalogValue, currencySymbol)}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          { title: 'Customer Enquiries Report', desc: `${enquiries.length} enquiry records with pipeline status`, action: downloadEnquiries },
          { title: 'Unified Inventory Report', desc: `${plants.length + products.length} plants and products with stock counts`, action: downloadInventory },
          { title: 'Plant Catalogue Pricing', desc: `${plants.length} varieties with regular and discounted prices`, action: downloadPlants },
          { title: 'Quotations & GST Ledger', desc: `${quotations.length} quotations with GST breakdowns`, action: downloadQuotations },
        ].map((rep) => (
          <div key={rep.title} className="bg-white border border-[#D8E2DB] rounded-xl p-5 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-[#142019]">{rep.title}</h3>
              <p className="text-xs text-[#5A6B60] mt-0.5">{rep.desc}</p>
            </div>
            <button
              type="button"
              onClick={rep.action}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#D8E2DB] bg-[#F8FAF8] text-xs font-medium text-[#143A28] hover:bg-[#E7F0EA] cursor-pointer shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

interface SettingsModuleProps {
  content: SiteContent;
  admins: AdminUser[];
  onRefresh: () => Promise<void>;
  onSeedPack: (pack: 'plants' | 'products' | 'services' | 'projects' | 'content') => Promise<void>;
  seeding: boolean;
}

export function SettingsModule({ content, admins, onRefresh, onSeedPack, seeding }: SettingsModuleProps) {
  const { notify } = useToast();
  const [gstNumber, setGstNumber] = useState(content.gstNumber);
  const [defaultGstPercent, setDefaultGstPercent] = useState(content.defaultGstPercent);
  const [currencySymbol, setCurrencySymbol] = useState(content.currencySymbol || '₹');
  const [saving, setSaving] = useState(false);

  const [newAdmin, setNewAdmin] = useState({ uid: '', email: '', name: '', role: 'Staff' as 'Owner' | 'Manager' | 'Staff' });
  const [addingAdmin, setAddingAdmin] = useState(false);

  const handleSaveBilling = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSiteContent({ ...content, gstNumber, defaultGstPercent: Number(defaultGstPercent) || 0, currencySymbol });
      notify('Business settings saved.', 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingAdmin(true);
    try {
      await addAdminStaff(newAdmin);
      setNewAdmin({ uid: '', email: '', name: '', role: 'Staff' });
      notify('Admin access granted.', 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add admin user.', 'error');
    } finally {
      setAddingAdmin(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl text-[#142019]">Settings</h2>
        <p className="text-sm text-[#5A6B60]">
          Configure quotation GST defaults, team role access, and starter data packs.
        </p>
      </div>

      <form onSubmit={handleSaveBilling} className="bg-white border border-[#D8E2DB] rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#143A28] border-b border-[#E7F0EA] pb-2">Billing & Quotation Defaults</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block space-y-1">
            <span className="text-xs font-medium">GST Number (GSTIN)</span>
            <input value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium">Default GST (%)</span>
            <input type="number" min={0} max={50} value={defaultGstPercent} onChange={(e) => setDefaultGstPercent(Number(e.target.value))} className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium">Currency Symbol</span>
            <input value={currencySymbol} onChange={(e) => setCurrencySymbol(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
          </label>
        </div>
        <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium cursor-pointer">
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          Save Settings
        </button>
      </form>

      {/* Role-Based Access */}
      <div className="bg-white border border-[#D8E2DB] rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#143A28] border-b border-[#E7F0EA] pb-2">Authorized Admin Team</h3>
        <p className="text-xs text-[#5A6B60]">
          Primary Owner: <span className="font-mono text-[#142019]">{ADMIN_OWNER_EMAIL}</span> (always authorized when email-verified).
        </p>

        {admins.length > 0 && (
          <div className="divide-y divide-[#E7F0EA]">
            {admins.map((a) => (
              <div key={a.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <p className="font-medium text-[#142019]">{a.name} · <span className="text-xs text-[#1B4D36]">{a.role}</span></p>
                  <p className="text-xs font-mono text-[#5A6B60]">{a.email} · {a.uid}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await removeAdminStaff(a.uid, a.email);
                    notify('Admin removed.', 'success');
                    await onRefresh();
                  }}
                  className="p-1.5 rounded hover:bg-red-50 text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleAddAdmin} className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-3 border-t border-[#E7F0EA]">
          <input required value={newAdmin.uid} onChange={(e) => setNewAdmin({ ...newAdmin, uid: e.target.value })} placeholder="Firebase Auth UID *" className="px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg" />
          <input required type="email" value={newAdmin.email} onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })} placeholder="Staff Email *" className="px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
          <input required value={newAdmin.name} onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })} placeholder="Full Name *" className="px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
          <div className="flex gap-2">
            <select value={newAdmin.role} onChange={(e) => setNewAdmin({ ...newAdmin, role: e.target.value as 'Owner' | 'Manager' | 'Staff' })} className="px-2 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white">
              <option value="Manager">Manager</option>
              <option value="Staff">Staff</option>
            </select>
            <button type="submit" disabled={addingAdmin} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#143A28] text-white text-xs font-medium cursor-pointer shrink-0">
              <UserPlus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </form>
      </div>

      {/* Starter Packs */}
      <div className="bg-white border border-[#D8E2DB] rounded-xl p-6 space-y-3">
        <h3 className="text-sm font-semibold text-[#143A28]">Load Starter Data Packs</h3>
        <p className="text-xs text-[#5A6B60]">Quickly populate sample records into Firestore to customize or test any module.</p>
        <div className="flex flex-wrap gap-2">
          {(['content', 'services', 'plants', 'products', 'projects'] as const).map((pack) => (
            <button
              key={pack}
              type="button"
              disabled={seeding}
              onClick={() => void onSeedPack(pack)}
              className="px-3.5 py-2 rounded-lg border border-[#D8E2DB] bg-[#F8FAF8] text-xs font-medium text-[#143A28] hover:bg-[#E7F0EA] capitalize cursor-pointer disabled:opacity-50"
            >
              Load {pack}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
