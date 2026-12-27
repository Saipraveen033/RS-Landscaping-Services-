import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Database, Loader2 } from 'lucide-react';
import {
  ActivityLog,
  Enquiry,
  Plant,
  Product,
  ProjectItem,
  Quotation,
  ServiceItem,
} from '../../types/crm';
import { formatCurrency, formatShortDate } from '../../lib/utils';

interface DashboardOverviewProps {
  plants: Plant[];
  products: Product[];
  services: ServiceItem[];
  projects: ProjectItem[];
  enquiries: Enquiry[];
  quotations: Quotation[];
  activities: ActivityLog[];
  currencySymbol: string;
  onNavigate: (tab: string) => void;
  onSeedPack: (pack: 'plants' | 'products' | 'services' | 'projects' | 'content') => Promise<void>;
  seeding: boolean;
}

export function DashboardOverview({
  plants,
  products,
  services,
  projects,
  enquiries,
  quotations,
  activities,
  currencySymbol,
  onNavigate,
  onSeedPack,
  seeding,
}: DashboardOverviewProps) {
  const newEnquiries = enquiries.filter((e) => e.status === 'New').length;
  const pendingQuotes = quotations.filter((q) => q.status === 'Draft' || q.status === 'Sent').length;
  const approvedRevenue = quotations
    .filter((q) => q.status === 'Approved' || q.status === 'Converted')
    .reduce((sum, q) => sum + (q.finalAmount || 0), 0);
  const lowStockCount =
    plants.filter((p) => p.stockQuantity <= 10).length +
    products.filter((p) => p.stockQuantity <= 10).length;

  // Monthly Enquiries Chart Data (grouped from real Firestore enquiries)
  const monthlyEnquiries = useMemo(() => {
    const map = new Map<string, number>();
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleDateString('en-IN', { month: 'short' });
      map.set(label, 0);
    }
    enquiries.forEach((enq) => {
      const d = enq.enquiryDate ? new Date(enq.enquiryDate) : enq.createdAt?.toDate?.();
      if (!d || Number.isNaN(d.getTime())) return;
      const label = d.toLocaleDateString('en-IN', { month: 'short' });
      if (map.has(label)) map.set(label, (map.get(label) || 0) + 1);
    });
    return Array.from(map.entries()).map(([month, count]) => ({ month, enquiries: count }));
  }, [enquiries]);

  // Popular Plants (by stock/views)
  const popularPlants = useMemo(
    () =>
      [...plants]
        .sort((a, b) => (b.views || 0) - (a.views || 0))
        .slice(0, 6)
        .map((p) => ({ name: p.name.length > 14 ? `${p.name.slice(0, 14)}…` : p.name, views: p.views || 0 })),
    [plants]
  );

  // Most Viewed Services
  const serviceStats = useMemo(
    () =>
      services
        .slice(0, 6)
        .map((s) => ({ name: s.title.split(' ').slice(0, 2).join(' '), views: s.views || 0 })),
    [services]
  );

  const quotationPipeline = useMemo(() => {
    const buckets: Record<string, number> = { Draft: 0, Sent: 0, Approved: 0, Converted: 0 };
    quotations.forEach((q) => {
      if (q.status in buckets) buckets[q.status] += q.finalAmount || 0;
    });
    return Object.entries(buckets).map(([status, value]) => ({ status, value: Math.round(value) }));
  }, [quotations]);

  const isEmptyCatalog = plants.length === 0 && products.length === 0 && services.length === 0;

  return (
    <div className="space-y-8">
      {/* Empty Database One-Click Starter Setup */}
      {isEmptyCatalog && (
        <div className="rounded-xl border border-[#B6D4BE] bg-[#F2F7F3] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#143A28] font-sans flex items-center gap-2">
              <Database className="w-4 h-4" />
              Initialize your live database catalog
            </h2>
            <p className="text-sm text-[#384A3F]">
              Your Firestore database is ready. Load the starter plants, products, services, projects, and website content with one click — then edit or delete any record anytime.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              disabled={seeding}
              onClick={async () => {
                await onSeedPack('content');
                await onSeedPack('services');
                await onSeedPack('plants');
                await onSeedPack('products');
                await onSeedPack('projects');
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {seeding && <Loader2 className="w-4 h-4 animate-spin" />}
              Load Starter Catalog
            </button>
          </div>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Plants Available', value: plants.length, sub: `${plants.reduce((s, p) => s + p.stockQuantity, 0)} units in stock`, tab: 'plants' },
          { label: 'Total Products', value: products.length, sub: `${lowStockCount} low-stock items`, tab: 'products' },
          { label: 'Total Services', value: services.length, sub: `${services.filter((s) => s.enabled).length} enabled live`, tab: 'services' },
          { label: 'Total Projects', value: projects.length, sub: `${projects.filter((p) => p.published).length} published`, tab: 'projects' },
          { label: 'Total Enquiries', value: enquiries.length, sub: `${newEnquiries} new awaiting reply`, tab: 'enquiries' },
          { label: 'New Enquiries', value: newEnquiries, sub: 'Pipeline status: New', tab: 'enquiries' },
          { label: 'Pending Quotations', value: pendingQuotes, sub: 'Draft or sent quotes', tab: 'quotations' },
          { label: 'Approved Value', value: formatCurrency(approvedRevenue, currencySymbol), sub: 'Approved & converted quotes', tab: 'quotations' },
        ].map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={() => onNavigate(kpi.tab)}
            className="text-left bg-white border border-[#D8E2DB] rounded-xl p-5 hover:border-[#8AA391] transition-colors cursor-pointer"
          >
            <p className="text-xs text-[#5A6B60] mb-2">{kpi.label}</p>
            <p className="font-mono text-2xl font-medium text-[#142019] tabular-nums">{kpi.value}</p>
            <p className="text-xs text-[#76877C] mt-1">{kpi.sub}</p>
          </button>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#D8E2DB] rounded-xl p-6">
          <h3 className="text-sm font-semibold text-[#142019] mb-1">Monthly Enquiries</h3>
          <p className="text-xs text-[#5A6B60] mb-5">Customer enquiries saved over the past 6 months</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyEnquiries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7F0EA" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#5A6B60' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#5A6B60' }} />
                <Tooltip />
                <Bar dataKey="enquiries" fill="#143A28" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#D8E2DB] rounded-xl p-6">
          <h3 className="text-sm font-semibold text-[#142019] mb-1">Popular Plants</h3>
          <p className="text-xs text-[#5A6B60] mb-5">Top nursery specimens by catalog interest</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={popularPlants} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7F0EA" />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#5A6B60' }} />
                <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 11, fill: '#45564C' }} />
                <Tooltip />
                <Bar dataKey="views" fill="#246346" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#D8E2DB] rounded-xl p-6">
          <h3 className="text-sm font-semibold text-[#142019] mb-1">Most Viewed Services</h3>
          <p className="text-xs text-[#5A6B60] mb-5">Interest across active landscaping services</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={serviceStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7F0EA" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#5A6B60' }} />
                <YAxis tick={{ fontSize: 12, fill: '#5A6B60' }} />
                <Tooltip />
                <Bar dataKey="views" fill="#2E7A56" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#D8E2DB] rounded-xl p-6">
          <h3 className="text-sm font-semibold text-[#142019] mb-1">Quotation Value Pipeline</h3>
          <p className="text-xs text-[#5A6B60] mb-5">Total quoted value ({currencySymbol}) grouped by status</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={quotationPipeline}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7F0EA" />
                <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#5A6B60' }} />
                <YAxis tick={{ fontSize: 12, fill: '#5A6B60' }} />
                <Tooltip formatter={(val) => formatCurrency(Number(val), currencySymbol)} />
                <Bar dataKey="value" fill="#1B4D36" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Activities */}
      <div className="bg-white border border-[#D8E2DB] rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-[#142019]">Recent Activities</h3>
          <span className="text-xs text-[#5A6B60] tabular-nums">{activities.length} logged</span>
        </div>
        {activities.length === 0 ? (
          <p className="text-sm text-[#5A6B60] py-6 text-center">
            Admin updates to plants, products, enquiries, and quotations will appear here.
          </p>
        ) : (
          <div className="divide-y divide-[#E7F0EA]">
            {activities.slice(0, 10).map((act) => (
              <div key={act.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm">
                <div>
                  <span className="font-medium text-[#142019]">{act.action}</span>
                  <span className="text-xs text-[#5A6B60] ml-2">· {act.module}</span>
                </div>
                <span className="text-xs text-[#76877C] tabular-nums">
                  {formatShortDate(act.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
