import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CustomerProfileProvider } from './context/CustomerProfileContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  fetchPlants,
  fetchProducts,
  fetchProjects,
  fetchServices,
  fetchSiteContent,
  fetchSiteVisitSettings,
  fetchTestimonials,
  subscribePublicCatalog,
} from './lib/dataService';
import {
  DEFAULT_SITE_CONTENT,
  DEFAULT_SITE_VISIT_SETTINGS,
  INITIAL_STARTER_PLANTS,
  INITIAL_STARTER_PRODUCTS,
  INITIAL_STARTER_PROJECTS,
  INITIAL_STARTER_SERVICES,
  INITIAL_STARTER_TESTIMONIALS,
  Plant,
  Product,
  ProjectItem,
  ServiceItem,
  SiteContent,
  SiteVisitSettings,
  Testimonial,
} from './types/crm';
import { PublicSite } from './components/public/PublicSite';
import { AdminLogin } from './components/admin/AdminLogin';
import { AdminShell } from './components/admin/AdminShell';
import { PlantDetailView } from './components/public/PlantDetailView';
import { PlantsStorePage } from './components/shop/PlantsStorePage';
import { CustomerDashboard } from './components/customer/CustomerDashboard';
import { ServicesPage } from './components/services/ServicesPage';
import { ServiceBookingModal } from './components/booking/ServiceBookingModal';
import { WorkerPortal } from './components/worker/WorkerPortal';
import { CustomerFeedbackPage } from './components/workforce/CustomerFeedbackPage';
import { fetchWorkers } from './lib/serviceBookingService';
import { WorkerProfile, WorkerRole } from './types/serviceBooking';
import { PDF_CATALOGUE_PRODUCTS } from './data/pdfCatalogue';

const PREVIEW_PLANTS: Plant[] = INITIAL_STARTER_PLANTS.map((p, idx) => ({ ...p, id: `starter-plant-${idx}` }));
const PREVIEW_PRODUCTS: Product[] = [
  ...INITIAL_STARTER_PRODUCTS.map((p, idx) => ({ ...p, id: `starter-prod-${idx}` })),
  ...PDF_CATALOGUE_PRODUCTS.map((p, idx) => ({ ...p, id: `pdf-prod-${idx + 1}` })),
];
const PREVIEW_SERVICES: ServiceItem[] = INITIAL_STARTER_SERVICES.map((s, idx) => ({ ...s, id: `starter-srv-${idx}` }));
const PREVIEW_PROJECTS: ProjectItem[] = INITIAL_STARTER_PROJECTS.map((p, idx) => ({ ...p, id: `starter-proj-${idx}` }));
const PREVIEW_TESTIMONIALS: Testimonial[] = INITIAL_STARTER_TESTIMONIALS.map((t, idx) => ({ ...t, id: `starter-test-${idx}` }));

function AppContent() {
  const { authReady, isAdmin } = useAuth();
  const [route, setRoute] = useState<'public' | 'store' | 'services' | 'admin' | 'account' | 'worker' | 'feedback'>(() => {
    const h = window.location.hash;
    const p = window.location.pathname;
    if (h === '#admin' || p === '/admin') return 'admin';
    if (h === '#worker') return 'worker';
    if (h.startsWith('#feedback/')) return 'feedback';
    if (h === '#store') return 'store';
    if (h === '#services') return 'services';
    if (h === '#account') return 'account';
    return 'public';
  });
  const [feedbackToken, setFeedbackToken] = useState<string>(() => {
    const h = window.location.hash;
    return h.startsWith('#feedback/') ? decodeURIComponent(h.slice('#feedback/'.length)) : '';
  });
  const [loadingPublic, setLoadingPublic] = useState(true);
  const [previewPlant, setPreviewPlant] = useState<Plant | null>(null);
  const [bookingModal, setBookingModal] = useState<{
    open: boolean;
    mode: 'service' | 'worker';
    serviceId?: string;
    workerRole?: WorkerRole;
  }>({ open: false, mode: 'service' });

  const [content, setContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);
  const [siteVisitSettings, setSiteVisitSettings] = useState<SiteVisitSettings>(DEFAULT_SITE_VISIT_SETTINGS);
  const [plants, setPlants] = useState<Plant[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [workers, setWorkers] = useState<WorkerProfile[]>([]);
  const [hasLiveCatalog, setHasLiveCatalog] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const lastPublicLoadRef = useRef<number>(0);
  const publicInFlightRef = useRef<boolean>(false);

  const loadPublic = useCallback(async (force = false) => {
    const now = Date.now();
    if (publicInFlightRef.current) return;
    if (!force && lastPublicLoadRef.current > 0 && now - lastPublicLoadRef.current < 60_000) {
      return;
    }
    publicInFlightRef.current = true;
    try {
      const [sc, svs, pl, pr, sv, pj, tm, wk] = await Promise.all([
        fetchSiteContent().catch(() => null),
        fetchSiteVisitSettings().catch(() => null),
        fetchPlants().catch(() => [] as Plant[]),
        fetchProducts().catch(() => [] as Product[]),
        fetchServices().catch(() => [] as ServiceItem[]),
        fetchProjects(false).catch(() => [] as ProjectItem[]),
        fetchTestimonials().catch(() => [] as Testimonial[]),
        fetchWorkers().catch(() => [] as WorkerProfile[]),
      ]);
      if (sc) setContent(sc);
      if (svs) {
        setSiteVisitSettings(svs);
      } else if (sc?.businessAddress) {
        setSiteVisitSettings((prev) => ({
          ...prev,
          baseLocationAddress: sc.businessAddress,
        }));
      }
      const anyLive = Boolean(sc) || pl.length > 0 || pr.length > 0 || sv.length > 0 || pj.length > 0;
      setHasLiveCatalog(anyLive);
      setPlants(pl);
      setProducts(pr);
      setServices(sv);
      setProjects(pj);
      setTestimonials(tm);
      setWorkers(wk);
      lastPublicLoadRef.current = Date.now();
    } finally {
      publicInFlightRef.current = false;
      setLoadingPublic(false);
    }
  }, []);

  const isPublicRoute =
    route === 'public' || route === 'store' || route === 'services' || route === 'account';

  // Live Firestore sync so changes from the Admin CRM Portal on another phone update customer phones instantly.
  useEffect(() => {
    if (!isPublicRoute) return;

    let liveContent = false;
    let livePlants = false;
    let liveProducts = false;
    let liveServices = false;
    let liveProjects = false;

    const updateLiveFlag = () => {
      if (liveContent || livePlants || liveProducts || liveServices || liveProjects) {
        setHasLiveCatalog(true);
      }
    };

    const unsubscribe = subscribePublicCatalog({
      onSiteContent: (sc) => {
        if (sc) {
          liveContent = true;
          setContent(sc);
          setSiteVisitSettings((prev) =>
            prev.baseLocationAddress ? prev : { ...prev, baseLocationAddress: sc.businessAddress || '' }
          );
        }
        updateLiveFlag();
      },
      onSiteVisitSettings: (svs) => {
        if (svs) setSiteVisitSettings(svs);
      },
      onPlants: (pl) => {
        livePlants = pl.length > 0;
        setPlants(pl);
        updateLiveFlag();
      },
      onProducts: (pr) => {
        liveProducts = pr.length > 0;
        setProducts(pr);
        updateLiveFlag();
      },
      onServices: (sv) => {
        liveServices = sv.length > 0;
        setServices(sv);
        updateLiveFlag();
      },
      onProjects: (pj) => {
        liveProjects = pj.length > 0;
        setProjects(pj);
        updateLiveFlag();
      },
      onTestimonials: (tm) => {
        setTestimonials(tm);
      },
      onFirstSync: () => {
        setLoadingPublic(false);
      },
    });

    void fetchWorkers()
      .then((wk) => setWorkers(wk))
      .catch(() => {});

    return () => {
      unsubscribe();
    };
  }, [isPublicRoute]);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Dynamically swap Web App Manifest & title so the Admin CRM Portal installs as its own standalone app
  useEffect(() => {
    const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (route === 'admin') {
      document.title = 'RS Landscaping — Admin CRM';
      if (manifestLink) {
        if (!manifestLink.dataset.publicHref) {
          manifestLink.dataset.publicHref = manifestLink.getAttribute('href') || '/manifest.webmanifest';
        }
        manifestLink.setAttribute('href', '/admin-manifest.webmanifest');
      }
    } else if (route === 'worker') {
      document.title = 'RS Landscaping — Worker Portal';
      if (manifestLink) {
        if (!manifestLink.dataset.publicHref) {
          manifestLink.dataset.publicHref = manifestLink.getAttribute('href') || '/manifest.webmanifest';
        }
        manifestLink.setAttribute('href', '/worker-manifest.webmanifest');
      }
    } else {
      document.title = 'RS Landscaping Services — Nursery & Landscape Design';
      if (manifestLink && manifestLink.dataset.publicHref) {
        manifestLink.setAttribute('href', manifestLink.dataset.publicHref);
      }
    }
  }, [route]);

  useEffect(() => {
    const onHashChange = () => {
      const h = window.location.hash;
      if (h === '#admin') setRoute('admin');
      else if (h === '#worker') setRoute('worker');
      else if (h.startsWith('#feedback/')) {
        setFeedbackToken(decodeURIComponent(h.slice('#feedback/'.length)));
        setRoute('feedback');
      } else if (h === '#store') setRoute('store');
      else if (h === '#services') setRoute('services');
      else if (h === '#account') setRoute('account');
      else setRoute('public');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateStore = () => {
    window.location.hash = 'store';
    setRoute('store');
    window.scrollTo(0, 0);
  };

  const navigateServices = () => {
    window.location.hash = 'services';
    setRoute('services');
    window.scrollTo(0, 0);
  };

  const navigateAccount = () => {
    window.location.hash = 'account';
    setRoute('account');
    window.scrollTo(0, 0);
  };

  const navigatePublic = () => {
    if (window.location.pathname === '/admin') {
      window.history.replaceState(null, '', '/');
    }
    window.location.hash = '';
    setRoute('public');
    window.scrollTo(0, 0);
  };

  const openBookService = (serviceId?: string) => {
    setBookingModal({ open: true, mode: 'service', serviceId });
  };

  const openBookWorker = (workerRole?: WorkerRole) => {
    setBookingModal({ open: true, mode: 'worker', workerRole });
  };

  const shownPlants = hasLiveCatalog ? plants : PREVIEW_PLANTS;
  const shownProducts = hasLiveCatalog ? products : PREVIEW_PRODUCTS;
  const shownServices = hasLiveCatalog ? services : PREVIEW_SERVICES;
  const shownProjects = hasLiveCatalog ? projects : PREVIEW_PROJECTS;
  const shownTestimonials = hasLiveCatalog ? testimonials : PREVIEW_TESTIMONIALS;

  const quotaBanner = mapsQuotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  return (
    <>
      {quotaBanner}
      {route === 'admin' ? (
        <motion.div
          key={!authReady || !isAdmin ? 'admin-login' : 'admin-shell'}
          initial={{ opacity: 0.25 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          {!authReady || !isAdmin ? (
            <AdminLogin onBackToSite={navigatePublic} />
          ) : (
            <>
              <AdminShell
                onBackToSite={navigatePublic}
                onPublicDataChanged={() => loadPublic(true)}
                onPreviewPlant={(p) => setPreviewPlant(p)}
              />
              {previewPlant && (
                <PlantDetailView
                  plant={previewPlant}
                  currencySymbol={content.currencySymbol || '₹'}
                  whatsappNumber={content.whatsappNumber}
                  onClose={() => setPreviewPlant(null)}
                  onEnquire={() => {
                    setPreviewPlant(null);
                    navigatePublic();
                  }}
                />
              )}
            </>
          )}
        </motion.div>
      ) : route === 'worker' ? (
        <motion.div
          key="worker-portal"
          initial={{ opacity: 0.25 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          <WorkerPortal onBackHome={navigatePublic} />
        </motion.div>
      ) : route === 'feedback' ? (
        <motion.div
          key="customer-feedback"
          initial={{ opacity: 0.25 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          <CustomerFeedbackPage token={feedbackToken} onBackHome={navigatePublic} />
        </motion.div>
      ) : route === 'store' ? (
        <motion.div
          key="store"
          initial={{ opacity: 0.25 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          <PlantsStorePage
            content={content}
            plants={shownPlants}
            products={shownProducts}
            onBackHome={navigatePublic}
          />
        </motion.div>
      ) : route === 'services' ? (
        <motion.div
          key="services"
          initial={{ opacity: 0.25 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          <ServicesPage
            content={content}
            services={shownServices}
            workers={workers}
            onBackHome={navigatePublic}
            onOpenStore={navigateStore}
            onOpenAccount={navigateAccount}
            onBookService={openBookService}
            onBookWorker={openBookWorker}
          />
        </motion.div>
      ) : route === 'account' ? (
        <motion.div
          key="account"
          initial={{ opacity: 0.25 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          <CustomerDashboard
            content={content}
            onBackHome={navigatePublic}
            onOpenBooking={(m) => (m === 'worker' ? openBookWorker() : openBookService())}
            onOpenStore={navigateStore}
          />
        </motion.div>
      ) : (
        <motion.div
          key="public"
          initial={{ opacity: 0.25 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          <PublicSite
            content={content}
            siteVisitSettings={siteVisitSettings}
            plants={shownPlants}
            products={shownProducts}
            services={shownServices}
            projects={shownProjects}
            testimonials={shownTestimonials}
            loading={loadingPublic}
            onOpenStore={navigateStore}
            onOpenServices={navigateServices}
            onOpenAccount={navigateAccount}
            onBookService={openBookService}
            onBookWorker={openBookWorker}
            workers={workers}
            previewPlant={previewPlant}
            onClearPreviewPlant={() => setPreviewPlant(null)}
          />
        </motion.div>
      )}
      {bookingModal.open && (
        <ServiceBookingModal
          initialMode={bookingModal.mode}
          initialServiceId={bookingModal.serviceId}
          initialWorkerRole={bookingModal.workerRole}
          services={shownServices}
          workers={workers}
          siteVisitSettings={siteVisitSettings}
          currencySymbol={content.currencySymbol || '₹'}
          onClose={() => setBookingModal((prev) => ({ ...prev, open: false }))}
          onBooked={() => {
            setBookingModal((prev) => ({ ...prev, open: false }));
            navigateAccount();
          }}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <AuthProvider>
            <CustomerProfileProvider>
              <CartProvider>
                <AppContent />
                <OfflineIndicator />
              </CartProvider>
            </CustomerProfileProvider>
          </AuthProvider>
        </ToastProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
