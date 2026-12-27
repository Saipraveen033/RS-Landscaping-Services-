import React, { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  fetchPlants,
  fetchProducts,
  fetchProjects,
  fetchServices,
  fetchSiteContent,
  fetchTestimonials,
} from './lib/dataService';
import {
  DEFAULT_SITE_CONTENT,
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
  const [plants, setPlants] = useState<Plant[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [hasLiveCatalog, setHasLiveCatalog] = useState(false);

  const loadPublic = useCallback(async () => {
    try {
      const [sc, pl, pr, sv, pj, tm] = await Promise.all([
        fetchSiteContent().catch(() => null),
        fetchPlants().catch(() => [] as Plant[]),
        fetchProducts().catch(() => [] as Product[]),
        fetchServices().catch(() => [] as ServiceItem[]),
        fetchProjects(false).catch(() => [] as ProjectItem[]),
        fetchTestimonials().catch(() => [] as Testimonial[]),
      ]);
      if (sc) setContent(sc);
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

  if (route === 'admin') {
    if (!authReady || !isAdmin) {
      return <AdminLogin onBackToSite={navigatePublic} />;
    }
    return (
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
    );
  }

  if (route === 'store') {
    return (
      <PlantsStorePage
        content={content}
        plants={shownPlants}
        products={shownProducts}
        onBackHome={navigatePublic}
        onOpenAdmin={navigateAdmin}
      />
    );
  }

  return (
    <PublicSite
      content={content}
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
            </CartProvider>
          </AuthProvider>
        </ToastProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
