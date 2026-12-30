import React, { useState } from 'react';
import { Download, Loader2, Lock } from 'lucide-react';
import {
  ADMIN_ALLOWED_EMAILS,
  AdminUser,
  Enquiry,
  Plant,
  Product,
  Quotation,
  SiteContent,
} from '../../types/crm';
import { saveSiteContent } from '../../lib/dataService';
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

export function SettingsModule({ content, onRefresh, onSeedPack, seeding }: SettingsModuleProps) {
  const { notify } = useToast();
  const [gstNumber, setGstNumber] = useState(content.gstNumber);
  const [defaultGstPercent, setDefaultGstPercent] = useState(content.defaultGstPercent);
  const [currencySymbol, setCurrencySymbol] = useState(content.currencySymbol || '₹');
  const [saving, setSaving] = useState(false);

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

      {/* Locked Admin Allowlist */}
      <div className="bg-white border border-[#D8E2DB] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-[#E7F0EA] pb-2">
          <Lock className="w-4 h-4 text-[#143A28]" />
          <h3 className="text-sm font-semibold text-[#143A28]">Authorized Admin CRM Accounts</h3>
        </div>
        <p className="text-xs text-[#5A6B60]">
          Access to the Admin CRM Portal is strictly locked in both the app and Firestore Security Rules to only these two verified Google accounts. No other accounts can operate the Admin CRM Portal.
        </p>

        <div className="divide-y divide-[#E7F0EA] rounded-xl border border-[#D8E2DB] bg-[#F8FAF8]">
          {ADMIN_ALLOWED_EMAILS.map((email, idx) => (
            <div key={email} className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
              <span className="font-mono text-xs sm:text-sm text-[#142019] break-all">{email}</span>
              <span className="text-[11px] font-semibold text-[#143A28] bg-[#E7F0EA] px-2.5 py-1 rounded-md shrink-0">
                {idx === 0 ? 'Primary Owner' : 'Admin'}
              </span>
            </div>
          ))}
        </div>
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
