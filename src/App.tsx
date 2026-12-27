import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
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
  const [route, setRoute] = useState<'public' | 'store' | 'admin'>(() => {
    if (window.location.hash === '#admin') return 'admin';
    if (window.location.hash === '#store') return 'store';
    return 'public';
  });
  const [loadingPublic, setLoadingPublic] = useState(true);
  const [previewPlant, setPreviewPlant] = useState<Plant | null>(null);

  const [content, setContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);
  const [siteVisitSettings, setSiteVisitSettings] = useState<SiteVisitSettings>(DEFAULT_SITE_VISIT_SETTINGS);
  const [plants, setPlants] = useState<Plant[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [hasLiveCatalog, setHasLiveCatalog] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const loadPublic = useCallback(async () => {
    try {
      const [sc, svs, pl, pr, sv, pj, tm] = await Promise.all([
        fetchSiteContent().catch(() => null),
        fetchSiteVisitSettings().catch(() => null),
        fetchPlants().catch(() => [] as Plant[]),
        fetchProducts().catch(() => [] as Product[]),
        fetchServices().catch(() => [] as ServiceItem[]),
        fetchProjects(false).catch(() => [] as ProjectItem[]),
        fetchTestimonials().catch(() => [] as Testimonial[]),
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
    } finally {
      setLoadingPublic(false);
    }
  }, []);

  useEffect(() => {
    void loadPublic();
  }, [loadPublic]);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === '#admin') setRoute('admin');
      else if (window.location.hash === '#store') setRoute('store');
      else setRoute('public');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateAdmin = () => {
    window.location.hash = 'admin';
    setRoute('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateStore = () => {
    window.location.hash = 'store';
    setRoute('store');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigatePublic = () => {
    window.location.hash = '';
    setRoute('public');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    void loadPublic();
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
      <AnimatePresence mode="wait" initial={false}>
        {route === 'admin' ? (
          <motion.div
            key={!authReady || !isAdmin ? 'admin-login' : 'admin-shell'}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          >
            {!authReady || !isAdmin ? (
              <AdminLogin onBackToSite={navigatePublic} />
            ) : (
              <>
                <AdminShell
                  onBackToSite={navigatePublic}
                  onPublicDataChanged={loadPublic}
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
        ) : route === 'store' ? (
          <motion.div
            key="store"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          >
            <PlantsStorePage
              content={content}
              plants={shownPlants}
              products={shownProducts}
              onBackHome={navigatePublic}
              onOpenAdmin={navigateAdmin}
            />
          </motion.div>
        ) : (
          <motion.div
            key="public"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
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
              onOpenAdmin={navigateAdmin}
              onOpenStore={navigateStore}
              previewPlant={previewPlant}
              onClearPreviewPlant={() => setPreviewPlant(null)}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <AuthProvider>
            <CartProvider>
              <AppContent />
              <OfflineIndicator />
            </CartProvider>
          </AuthProvider>
        </ToastProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
