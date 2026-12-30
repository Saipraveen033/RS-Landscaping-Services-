import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  Boxes,
  Briefcase,
  CalendarCheck,
  ExternalLink,
  FileText,
  Globe,
  HardHat,
  Image as ImageIcon,
  LayoutDashboard,
  Leaf,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Package,
  Settings,
  ShoppingBag,
  Star,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  fetchActivities,
  fetchAdmins,
  fetchEnquiries,
  fetchOrders,
  fetchPlants,
  fetchProducts,
  fetchProjects,
  fetchPurchaseRecords,
  fetchQuotations,
  fetchServices,
  fetchSiteContent,
  fetchSiteVisits,
  fetchSiteVisitSettings,
  fetchTestimonials,
  seedStarterCatalog,
} from '../../lib/dataService';
import {
  ActivityLog,
  AdminUser,
  CustomerOrder,
  DEFAULT_SITE_CONTENT,
  Enquiry,
  Plant,
  Product,
  ProjectItem,
  PurchaseRecord,
  Quotation,
  ServiceItem,
  SiteContent,
  SiteVisitBooking,
  SiteVisitSettings,
  Testimonial,
} from '../../types/crm';
import { cn } from '../../lib/utils';
import { useToast } from '../Toast';
import { AdminPortalDownload } from './AdminPortalDownload';
import { DashboardOverview } from './DashboardOverview';
import { PlantsModule } from './PlantsModule';
import { ProductsModule } from './ProductsModule';
import { ServicesModule } from './ServicesModule';
import { ProjectsModule } from './ProjectsModule';
import { EnquiriesModule } from './EnquiriesModule';
import { QuotationsModule } from './QuotationsModule';
import { InventoryModule } from './InventoryModule';
import { OrdersModule } from './OrdersModule';
import { SiteVisitsModule } from './SiteVisitsModule';
import { ContentModule } from './ContentModule';
import { ReportsModule, SettingsModule } from './ReportsSettingsModule';
import { ServiceBookingsModule } from './ServiceBookingsModule';
import { WorkersModule } from './WorkersModule';
import { ReviewsModule } from './ReviewsModule';
import { WorkforceAdminModule } from './workforce/WorkforceAdminModule';
import {
  fetchAllServiceBookings,
  fetchServiceReviews,
  fetchWorkers,
} from '../../lib/serviceBookingService';
import {
  ServiceBooking,
  ServiceReview,
  WorkerProfile,
} from '../../types/serviceBooking';

interface AdminShellProps {
  onBackToSite: () => void;
  onPublicDataChanged: () => Promise<void>;
  onPreviewPlant: (plant: Plant) => void;
}

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'workforce', label: 'Workforce CRM', icon: HardHat },
  { id: 'service_bookings', label: 'Service Bookings', icon: CalendarCheck },
  { id: 'workers', label: 'Workers Team', icon: Users },
  { id: 'orders', label: 'Plant Orders', icon: ShoppingBag },
  { id: 'plants', label: 'Plant Management', icon: Leaf },
  { id: 'products', label: 'Product Management', icon: Package },
  { id: 'services', label: 'Service Management', icon: Briefcase },
  { id: 'projects', label: 'Project Gallery', icon: ImageIcon },
  { id: 'enquiries', label: 'Customer Enquiries', icon: MessageSquare },
  { id: 'site_visits', label: 'Site Visits', icon: MapPin },
  { id: 'reviews', label: 'Customer Reviews', icon: Star },
  { id: 'quotations', label: 'Quotations', icon: FileText },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'content', label: 'Website Content', icon: Globe },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
] as const;

export function AdminShell({ onBackToSite, onPublicDataChanged, onPreviewPlant }: AdminShellProps) {
  const { user, adminRole, logout } = useAuth();
  const { notify } = useToast();

  const [tab, setTab] = useState<string>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seedEnquiryForQuote, setSeedEnquiryForQuote] = useState<Enquiry | null>(null);

  const [plants, setPlants] = useState<Plant[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [siteVisits, setSiteVisits] = useState<SiteVisitBooking[]>([]);
  const [siteVisitSettings, setSiteVisitSettings] = useState<SiteVisitSettings | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [content, setContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);
  const [serviceBookings, setServiceBookings] = useState<ServiceBooking[]>([]);
  const [workers, setWorkers] = useState<WorkerProfile[]>([]);
  const [serviceReviews, setServiceReviews] = useState<ServiceReview[]>([]);

  const loadInFlightRef = React.useRef(false);
  const loadAll = useCallback(async () => {
    if (loadInFlightRef.current) return;
    loadInFlightRef.current = true;
    try {
      const [pl, pr, ord, svb, svs, sv, pj, enq, qt, pu, ac, tm, ad, sc, sbk, wk, sr] = await Promise.all([
        fetchPlants(),
        fetchProducts(),
        fetchOrders().catch(() => [] as CustomerOrder[]),
        fetchSiteVisits().catch(() => [] as SiteVisitBooking[]),
        fetchSiteVisitSettings().catch(() => null),
        fetchServices(),
        fetchProjects(true),
        fetchEnquiries(),
        fetchQuotations(),
        fetchPurchaseRecords(),
        fetchActivities(),
        fetchTestimonials(),
        fetchAdmins(),
        fetchSiteContent(),
        fetchAllServiceBookings().catch(() => [] as ServiceBooking[]),
        fetchWorkers().catch(() => [] as WorkerProfile[]),
        fetchServiceReviews(true).catch(() => [] as ServiceReview[]),
      ]);
      setPlants(pl);
      setProducts(pr);
      setOrders(ord);
      setSiteVisits(svb);
      setSiteVisitSettings(svs);
      setServices(sv);
      setProjects(pj);
      setEnquiries(enq);
      setQuotations(qt);
      setPurchases(pu);
      setActivities(ac);
      setTestimonials(tm);
      setAdmins(ad);
      setServiceBookings(sbk);
      setWorkers(wk);
      setServiceReviews(sr);
      if (sc) setContent(sc);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to sync CRM data.', 'error');
    } finally {
      loadInFlightRef.current = false;
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleRefresh = async () => {
    await loadAll();
    await onPublicDataChanged();
  };

  const handleSeedPack = async (pack: 'plants' | 'products' | 'services' | 'projects' | 'content') => {
    setSeeding(true);
    try {
      const count = await seedStarterCatalog(pack);
      notify(`Loaded ${count} starter ${pack} records into database.`, 'success');
      await handleRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : `Failed to load ${pack}.`, 'error');
    } finally {
      setSeeding(false);
    }
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === tab);

  return (
    <div className="min-h-screen bg-transparent flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#174D35] text-white border-r border-white/10 shadow-[4px_0_32px_rgba(23,77,53,0.12)] no-print">
        <div className="px-4 py-3 border-b border-white/10">
          <div className="bg-white rounded-lg px-3 py-1.5 flex items-center justify-center">
            <img
              src="/assets/aistudio/Premium_RS_Landscaping_Logo_e2586ade.png"
              alt="RS Landscaping Services"
              className="h-11 w-auto object-contain"
            />
          </div>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto scroll-y-touch py-4 px-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap',
                  active ? 'bg-white text-[#143A28]' : 'text-white/80 hover:bg-white/10 hover:text-white'
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
                {item.id === 'orders' && orders.filter((o) => o.status === 'Pending').length > 0 && (
                  <span className={cn('ml-auto text-xs font-mono tabular-nums', active ? 'text-[#143A28]' : 'text-[#A3CBB0]')}>
                    {orders.filter((o) => o.status === 'Pending').length}
                  </span>
                )}
                {item.id === 'enquiries' && enquiries.filter((e) => e.status === 'New').length > 0 && (
                  <span className={cn('ml-auto text-xs font-mono tabular-nums', active ? 'text-[#143A28]' : 'text-[#A3CBB0]')}>
                    {enquiries.filter((e) => e.status === 'New').length}
                  </span>
                )}
                {item.id === 'site_visits' && siteVisits.filter((v) => v.status === 'Pending').length > 0 && (
                  <span className={cn('ml-auto text-xs font-mono tabular-nums', active ? 'text-[#143A28]' : 'text-[#A3CBB0]')}>
                    {siteVisits.filter((v) => v.status === 'Pending').length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2">
          <a
            href="#worker"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold text-[#A5D66D] bg-white/5 hover:bg-white/15 border border-white/10 transition-colors"
          >
            <HardHat className="w-4 h-4 shrink-0" />
            <span className="truncate">Open Worker Portal</span>
            <ExternalLink className="w-3.5 h-3.5 ml-auto shrink-0" />
          </a>
          <AdminPortalDownload
            compact
            label="Download CRM Portal"
            className="w-full bg-[#A5D66D] text-[#143A28] hover:bg-[#b5e085] border border-[#8fbe59]"
          />
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-[#143A28] text-white flex flex-col h-[100dvh] safe-top safe-bottom">
            <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-white/10 shrink-0">
              <div className="bg-white rounded-lg px-2.5 py-1 flex items-center">
                <img
                  src="/assets/aistudio/Premium_RS_Landscaping_Logo_e2586ade.png"
                  alt="RS Landscaping Services"
                  className="h-9 w-auto object-contain"
                />
              </div>
              <button type="button" onClick={() => setSidebarOpen(false)} className="p-1 text-white/80 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 min-h-0 overflow-y-auto scroll-y-touch py-3 px-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setSidebarOpen(false);
                    }}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer',
                      tab === item.id ? 'bg-white text-[#143A28]' : 'text-white/85 hover:bg-white/10'
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
              <div className="pt-2 mt-2 border-t border-white/10">
                <AdminPortalDownload
                  compact
                  label="Download CRM Portal"
                  className="w-full bg-[#A5D66D] text-[#143A28] hover:bg-[#b5e085] border border-[#8fbe59]"
                />
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-white/85 hover:bg-white/10 mt-1 cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Logout</span>
              </button>
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 min-h-16 glass-nav px-4 sm:px-8 flex items-center justify-between gap-3 safe-top no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-[#F2F7F3] cursor-pointer"
              aria-label="Open sidebar menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm font-medium text-[#142019] truncate">
              CRM <span className="text-[#76877C] mx-1.5">/</span> {activeNav?.label || 'Dashboard'}
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline text-xs text-[#5A6B60] truncate max-w-[200px]">
              {user?.email} · {adminRole || 'Owner'}
            </span>
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8E2DB] text-xs font-medium text-[#143A28] hover:bg-[#F2F7F3] whitespace-nowrap cursor-pointer"
            >
              View Website
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1400px] w-full mx-auto pb-12 safe-bottom overflow-x-clip">
          {loading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-28 rounded-2xl glass-panel animate-pulse" />
              ))}
            </div>
          ) : (
            <motion.div
              key={tab}
              initial={{ opacity: 0.25 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
            >
              {tab === 'dashboard' && (
                <DashboardOverview
                  plants={plants}
                  products={products}
                  services={services}
                  projects={projects}
                  enquiries={enquiries}
                  quotations={quotations}
                  activities={activities}
                  currencySymbol={content.currencySymbol || '₹'}
                  onNavigate={setTab}
                  onSeedPack={handleSeedPack}
                  seeding={seeding}
                />
              )}
              {tab === 'workforce' && (
                <WorkforceAdminModule
                  bookings={serviceBookings}
                  whatsappNumber={content.whatsappNumber}
                  currencySymbol={content.currencySymbol || '₹'}
                />
              )}
              {tab === 'service_bookings' && (
                <ServiceBookingsModule
                  bookings={serviceBookings}
                  workers={workers}
                  content={content}
                  currencySymbol={content.currencySymbol || '₹'}
                  onRefresh={handleRefresh}
                />
              )}
              {tab === 'workers' && (
                <WorkersModule
                  workers={workers}
                  currencySymbol={content.currencySymbol || '₹'}
                  onRefresh={handleRefresh}
                />
              )}
              {tab === 'reviews' && (
                <ReviewsModule
                  reviews={serviceReviews}
                  onRefresh={handleRefresh}
                />
              )}
              {tab === 'orders' && (
                <OrdersModule
                  orders={orders}
                  plants={plants}
                  products={products}
                  content={content}
                  currencySymbol={content.currencySymbol || '₹'}
                  onRefresh={handleRefresh}
                />
              )}
              {tab === 'plants' && (
                <PlantsModule
                  plants={plants}
                  currencySymbol={content.currencySymbol || '₹'}
                  onRefresh={handleRefresh}
                  onPreviewPlant={onPreviewPlant}
                />
              )}
              {tab === 'products' && (
                <ProductsModule
                  products={products}
                  currencySymbol={content.currencySymbol || '₹'}
                  onRefresh={handleRefresh}
                />
              )}
              {tab === 'services' && (
                <ServicesModule
                  services={services}
                  currencySymbol={content.currencySymbol || '₹'}
                  onRefresh={handleRefresh}
                />
              )}
              {tab === 'projects' && (
                <ProjectsModule projects={projects} onRefresh={handleRefresh} />
              )}
              {tab === 'enquiries' && (
                <EnquiriesModule
                  enquiries={enquiries}
                  onRefresh={handleRefresh}
                  onCreateQuoteFromEnquiry={(enq) => {
                    setSeedEnquiryForQuote(enq);
                    setTab('quotations');
                  }}
                />
              )}
              {tab === 'site_visits' && (
                <SiteVisitsModule
                  bookings={siteVisits}
                  settings={siteVisitSettings}
                  content={content}
                  currencySymbol={content.currencySymbol || '₹'}
                  onRefresh={handleRefresh}
                />
              )}
              {tab === 'quotations' && (
                <QuotationsModule
                  quotations={quotations}
                  plants={plants}
                  products={products}
                  services={services}
                  content={content}
                  seedEnquiry={seedEnquiryForQuote}
                  onClearSeedEnquiry={() => setSeedEnquiryForQuote(null)}
                  onRefresh={handleRefresh}
                />
              )}
              {tab === 'inventory' && (
                <InventoryModule
                  plants={plants}
                  products={products}
                  purchaseRecords={purchases}
                  currencySymbol={content.currencySymbol || '₹'}
                  onRefresh={handleRefresh}
                />
              )}
              {tab === 'content' && (
                <ContentModule
                  content={content}
                  testimonials={testimonials}
                  onRefresh={handleRefresh}
                />
              )}
              {tab === 'reports' && (
                <ReportsModule
                  plants={plants}
                  products={products}
                  enquiries={enquiries}
                  quotations={quotations}
                  currencySymbol={content.currencySymbol || '₹'}
                />
              )}
              {tab === 'settings' && (
                <SettingsModule
                  content={content}
                  admins={admins}
                  onRefresh={handleRefresh}
                  onSeedPack={handleSeedPack}
                  seeding={seeding}
                />
              )}
            </motion.div>
          )}
        </main>
      </div>
    </div>
  );
}
