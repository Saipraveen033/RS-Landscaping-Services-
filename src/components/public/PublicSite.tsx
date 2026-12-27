import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Headphones,
  Leaf,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Minus,
  Navigation,
  Package,
  Pause,
  Phone,
  Play,
  Plus,
  Search,
  ShoppingCart,
  User,
  UserCheck,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  PLANT_CATEGORIES,
  PRODUCT_CATEGORIES,
  Plant,
  Product,
  ProjectItem,
  ServiceItem,
  SiteContent,
  SiteVisitSettings,
  Testimonial,
} from '../../types/crm';
import { submitPublicEnquiry } from '../../lib/dataService';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useCustomerProfile } from '../../context/CustomerProfileContext';
import { buildWhatsAppUrl, cn, formatCurrency, isSafeUrl } from '../../lib/utils';
import { MediaImage } from '../MediaImage';
import { useToast } from '../Toast';
import { PlantDetailView } from './PlantDetailView';
import { SiteVisitSection } from './SiteVisitSection';
import { ProductDetailView } from '../shop/ProductDetailView';
import { CartDrawer } from '../shop/CartDrawer';
import { CheckoutModal } from '../shop/CheckoutModal';
import { PWAInstallButton } from '../PWAInstallButton';
import { MobileBottomNav } from './MobileBottomNav';
import { GlassTiltCard, ISOMETRIC_ASSETS } from '../ui/LiquidGlass';
import { ServicesBookingShowcase } from './ServicesBookingShowcase';
import { WorkerProfile, WorkerRole } from '../../types/serviceBooking';
import { QuickLoginModal } from '../customer/QuickLoginModal';

interface PublicSiteProps {
  content: SiteContent;
  siteVisitSettings: SiteVisitSettings;
  plants: Plant[];
  products: Product[];
  services: ServiceItem[];
  projects: ProjectItem[];
  testimonials: Testimonial[];
  loading: boolean;
  onOpenAdmin: () => void;
  onOpenStore: () => void;
  onOpenServices: () => void;
  onOpenAccount: () => void;
  onBookService: (serviceId?: string) => void;
  onBookWorker: (role?: WorkerRole) => void;
  workers: WorkerProfile[];
  previewPlant?: Plant | null;
  onClearPreviewPlant?: () => void;
}

export function PublicSite({
  content,
  siteVisitSettings,
  plants,
  products,
  services,
  projects,
  testimonials,
  loading,
  onOpenAdmin,
  onOpenStore,
  onOpenServices,
  onOpenAccount,
  onBookService,
  onBookWorker,
  workers,
  previewPlant,
  onClearPreviewPlant,
}: PublicSiteProps) {
  const { notify } = useToast();
  const { user } = useAuth();
  const { profile, extras, defaultAddress, effectiveName, hasCustomerDetails } =
    useCustomerProfile();
  const [quickLoginOpen, setQuickLoginOpen] = useState(false);
  const firstName = (effectiveName || profile?.displayName || user?.displayName || '')
    .trim()
    .split(/\s+/)[0];
  const openAccountTab = (targetTab: 'bookings' | 'orders' | 'support' | 'profile') => {
    try {
      sessionStorage.setItem('rs_account_tab', targetTab);
    } catch {
      // ignore
    }
    onOpenAccount();
  };
  const {
    itemCount,
    openCart,
    openCheckout,
    addPlant,
    addProduct,
    updateQuantity,
    getItemQuantity,
  } = useCart();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedPlant, setSelectedPlant] = useState<Plant | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [plantCategory, setPlantCategory] = useState<string>('All');
  const [plantSearch, setPlantSearch] = useState('');
  const [plantSort, setPlantSort] = useState<'featured' | 'price-asc' | 'price-desc' | 'name'>('featured');
  const [productCategory, setProductCategory] = useState<string>('All');
  const [productSearch, setProductSearch] = useState('');
  const [productSort, setProductSort] = useState<'featured' | 'price-asc' | 'price-desc' | 'name'>('featured');
  const [showAllProducts, setShowAllProducts] = useState(false);
  const [projectCategory, setProjectCategory] = useState<string>('All');
  const [compareProjectId, setCompareProjectId] = useState<string | null>(null);
  const [compareView, setCompareView] = useState<'after' | 'before'>('after');
  const [videoPlaying, setVideoPlaying] = useState(true);
  const [videoMuted, setVideoMuted] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const bgVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const toggleVideoPlay = () => {
    const next = !videoPlaying;
    setVideoPlaying(next);
    if (!bgVideoRef.current) return;
    if (next) void bgVideoRef.current.play().catch(() => undefined);
    else bgVideoRef.current.pause();
  };

  const toggleVideoMute = () => {
    const next = !videoMuted;
    setVideoMuted(next);
    if (bgVideoRef.current) bgVideoRef.current.muted = next;
  };

  // Enquiry Form
  const [enqForm, setEnqForm] = useState({
    customerName: '',
    phone: '',
    email: '',
    location: '',
    requiredService: services[0]?.title || 'Green Wall Installation',
    projectDescription: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const activePlant = previewPlant || selectedPlant;
  const currency = content.currencySymbol || '₹';

  const enabledServices = useMemo(() => services.filter((s) => s.enabled !== false), [services]);

  const getEffectivePrice = (reg: number, disc: number) =>
    reg > 0 ? (disc > 0 && disc < reg ? disc : reg) : 0;

  const filteredPlants = useMemo(() => {
    const q = plantSearch.trim().toLowerCase();
    const list = plants.filter((p) => {
      const catOk = plantCategory === 'All' || p.category === plantCategory;
      const qOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.scientificName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
    return [...list].sort((a, b) => {
      if (plantSort === 'price-asc') return getEffectivePrice(a.regularPrice, a.discountPrice) - getEffectivePrice(b.regularPrice, b.discountPrice);
      if (plantSort === 'price-desc') return getEffectivePrice(b.regularPrice, b.discountPrice) - getEffectivePrice(a.regularPrice, a.discountPrice);
      if (plantSort === 'name') return a.name.localeCompare(b.name);
      return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    });
  }, [plants, plantCategory, plantSearch, plantSort]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const list = products.filter((p) => {
      const catOk = productCategory === 'All' || p.category === productCategory;
      const qOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q);
      return catOk && qOk;
    });
    return [...list].sort((a, b) => {
      const pa = getEffectivePrice(a.regularPrice, a.discountPrice);
      const pb = getEffectivePrice(b.regularPrice, b.discountPrice);
      if (productSort === 'price-asc') {
        if (pa === 0 && pb > 0) return 1;
        if (pb === 0 && pa > 0) return -1;
        return pa - pb;
      }
      if (productSort === 'price-desc') return pb - pa;
      if (productSort === 'name') return a.name.localeCompare(b.name);
      return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    });
  }, [products, productCategory, productSearch, productSort]);

  const visibleProducts = useMemo(() => {
    if (showAllProducts || productSearch.trim() !== '') return filteredProducts;
    return filteredProducts.slice(0, 12);
  }, [filteredProducts, showAllProducts, productSearch]);

  const projectCategories = useMemo(() => {
    const cats = new Set<string>(['All']);
    projects.forEach((p) => {
      if (p.category) cats.add(p.category);
    });
    return Array.from(cats);
  }, [projects]);

  const filteredProjects = useMemo(
    () => projects.filter((p) => projectCategory === 'All' || p.category === projectCategory),
    [projects, projectCategory]
  );

  const handleEnquireShortcut = (subject: string) => {
    setSelectedPlant(null);
    onClearPreviewPlant?.();
    setEnqForm((prev) => ({
      ...prev,
      requiredService: subject,
      projectDescription: prev.projectDescription || `Interested in ${subject}. Please share pricing and availability.`,
    }));
    const el = document.getElementById('contact');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSubmitEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await submitPublicEnquiry(enqForm);
      setSubmitted(true);
      notify('Enquiry received. Our team will contact you shortly.', 'success');
      setEnqForm({
        customerName: '',
        phone: '',
        email: '',
        location: '',
        requiredService: enabledServices[0]?.title || 'Green Wall Installation',
        projectDescription: '',
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message.includes('{')
            ? 'Unable to save enquiry right now. Please check your details and try again.'
            : err.message
          : 'Failed to submit enquiry.';
      notify(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent text-[#14221A] pb-24 md:pb-0">
      {/* Top Bar — Morphing Liquid Glass Header */}
      <header
        className={cn(
          'sticky top-0 z-40 transition-all duration-300 safe-top',
          scrolled ? 'glass-nav-scrolled' : 'glass-nav'
        )}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6">
          {/* Zone 1: Brand logo */}
          <a
            href="#top"
            className="flex items-center shrink-0"
            aria-label={content.businessName}
          >
            <img
              src="/assets/aistudio/Premium_RS_Landscaping_Logo_e2586ade.png"
              alt={content.businessName}
              className="h-11 w-auto object-contain mix-blend-multiply"
            />
          </a>

          {/* Zone 2: Clean zero-hassle nav links */}
          <nav className="hidden md:flex items-center gap-4 lg:gap-5 text-sm font-medium text-[#45564C]">
            <button
              type="button"
              onClick={onOpenServices}
              className="text-[#143A28] font-semibold hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Services
            </button>
            <button
              type="button"
              onClick={onOpenStore}
              className="hover:text-[#143A28] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Plants Store
            </button>
            <button
              type="button"
              onClick={() => openAccountTab('orders')}
              className="hover:text-[#143A28] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              My Orders
            </button>
            <button
              type="button"
              onClick={() => openAccountTab('bookings')}
              className="hover:text-[#143A28] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Track Service
            </button>
            <button
              type="button"
              onClick={() => openAccountTab('support')}
              className="hover:text-[#143A28] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Support
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="text-[#6B7F72] hover:text-[#143A28] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Admin
            </button>
          </nav>

          {/* Zone 3: User Icon + Cart + Book Service + Menu */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact className="hidden xl:inline-flex" />
            <button
              type="button"
              onClick={() => {
                if (user) {
                  openAccountTab('profile');
                } else {
                  setQuickLoginOpen(true);
                }
              }}
              aria-label={
                user || hasCustomerDetails
                  ? `Open profile (${firstName || 'Account'})`
                  : 'Quick sign in'
              }
              title={user || hasCustomerDetails ? firstName || 'My Account' : 'Quick Sign In'}
              className="liquid-btn relative inline-flex items-center justify-center w-9 h-9 rounded-xl border border-white/80 bg-white/75 text-[#174D35] hover:bg-white/95 shadow-xs transition-colors shrink-0 cursor-pointer"
            >
              {extras.photoUrl || user?.photoURL ? (
                <img
                  src={extras.photoUrl || user?.photoURL || ''}
                  alt={firstName || 'Profile'}
                  className="w-6 h-6 rounded-full object-cover"
                />
              ) : user || hasCustomerDetails ? (
                <UserCheck className="w-4 h-4 text-[#258653]" />
              ) : (
                <User className="w-4 h-4 text-[#174D35]" />
              )}
              {!user && hasCustomerDetails && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#258653] ring-2 ring-white" />
              )}
            </button>
            <button
              type="button"
              onClick={openCart}
              aria-label={`Open shopping cart with ${itemCount} items`}
              className="liquid-btn relative inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/80 bg-white/75 text-[#14221A] text-sm font-medium hover:bg-white/95 shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4 text-[#174D35]" />
              <span className="hidden lg:inline">Cart</span>
              {itemCount > 0 && (
                <motion.span
                  key={itemCount}
                  initial={{ scale: 0.55 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 22 }}
                  className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#174D35] text-white text-[11px] font-mono font-semibold tabular-nums"
                >
                  {itemCount}
                </motion.span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onBookService()}
              className="liquid-btn hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#174D35] text-white text-sm font-semibold hover:bg-[#1E6344] shadow-[0_8px_20px_-8px_rgba(23,77,53,0.55)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Book a Service
            </button>
            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-[#142019] hover:bg-[#F2F7F3] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Glass Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="md:hidden border-t border-white/75 bg-white/88 backdrop-blur-xl px-6 py-4 space-y-3 text-sm font-medium shadow-lg"
            >
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenServices();
                }}
                className="block w-full text-left py-1 text-[#174D35] font-semibold cursor-pointer"
              >
                Services (All Packages)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAccount();
                }}
                className="block w-full text-left py-1 text-[#14221A] cursor-pointer"
              >
                My Bookings
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenStore();
                }}
                className="block w-full text-left py-1 text-[#174D35] font-semibold cursor-pointer"
              >
                RS Landscaping Plants (Shop)
              </button>
              <a href="#plants" onClick={() => setMobileMenuOpen(false)} className="block py-1 text-[#14221A]">Plants</a>
              <a href="#products" onClick={() => setMobileMenuOpen(false)} className="block py-1 text-[#14221A]">Products</a>
              <a href="#projects" onClick={() => setMobileMenuOpen(false)} className="block py-1 text-[#14221A]">Projects</a>
              <a href="#site-visit" onClick={() => setMobileMenuOpen(false)} className="block py-1 text-[#14221A]">Book a Free Site Visit</a>
              <a href="#contact" onClick={() => setMobileMenuOpen(false)} className="block py-1 text-[#14221A]">Contact & Quote</a>
              <div className="pt-2 border-t border-[#DDF2E2]">
                <PWAInstallButton className="w-full" label="Install RS Landscaping App" />
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAdmin();
                }}
                className="block w-full text-left py-2 text-[#174D35] font-semibold cursor-pointer"
              >
                Open Admin CRM
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main id="top">
        {/* Hero Section with Full-Bleed Widescreen Background Video */}
        <section className="relative overflow-hidden bg-[#0C2218] text-white min-h-[520px] lg:min-h-[600px] flex items-center">
          <video
            ref={bgVideoRef}
            src="/assets/aistudio/gemini_generated_video_3c031833_7f057cbc.mp4"
            poster={content.heroBannerUrl}
            autoPlay
            loop
            muted={videoMuted}
            playsInline
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
          />
          {/* Measured Contrast Scrim */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0C2218]/90 via-[#0C2218]/58 to-[#0C2218]/20 pointer-events-none"
          />

          <div className="relative w-full max-w-7xl mx-auto px-6 py-20 md:py-28">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="max-w-2xl flex flex-col justify-center space-y-6"
            >
              <p className="text-xs font-medium text-[#CBE4D3] tracking-wide">
                Nursery & Landscape Studio · Hyderabad
              </p>
              <h1 className="font-display text-[clamp(2.25rem,4.5vw,3.75rem)] leading-[1.08] tracking-tight text-white">
                {!content.heroHeading ||
                content.heroHeading === 'Living architecture shaped for quiet everyday sanctuaries.'
                  ? 'Bringing nature closer to your home.'
                  : content.heroHeading}
              </h1>
              <p className="text-[15px] leading-relaxed text-white/90 max-w-[52ch]">
                {content.heroSubheading}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={onOpenStore}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#F5C52C] text-[#142019] text-sm font-semibold hover:bg-[#E7B61E] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Shop RS Landscaping Plants
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#site-visit"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white text-[#143A28] text-sm font-semibold hover:bg-[#E7F0EA] transition-colors whitespace-nowrap"
                >
                  Book Free Site Visit
                </a>
              </div>
            </motion.div>
          </div>

          {/* Background Video Controls */}
          <div className="absolute bottom-4 right-4 sm:bottom-6 sm:right-6 flex items-center gap-2 z-10">
            <button
              type="button"
              onClick={toggleVideoMute}
              aria-label={videoMuted ? 'Unmute background video' : 'Mute background video'}
              className="p-2 rounded-lg bg-[#0C2218]/75 border border-white/20 text-white hover:bg-[#0C2218] backdrop-blur-sm transition-colors cursor-pointer"
            >
              {videoMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={toggleVideoPlay}
              aria-label={videoPlaying ? 'Pause background video' : 'Play background video'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0C2218]/75 border border-white/20 text-white text-xs font-medium hover:bg-[#0C2218] backdrop-blur-sm transition-colors cursor-pointer"
            >
              {videoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{videoPlaying ? 'Pause' : 'Play'}</span>
            </button>
          </div>
        </section>

        {/* Full-Width Glass Benchmark Strip */}
        <section className="relative -mt-6 z-10 max-w-7xl mx-auto px-4 sm:px-6">
          <div className="glass-panel-strong px-6 py-7 grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            <div>
              <p className="font-mono text-2xl font-medium text-[#174D35] tabular-nums">
                {content.completedGardens || '280+ Gardens'}
              </p>
              <p className="text-xs text-[#52665A] mt-1">Completed residential & commercial sites</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-medium text-[#174D35] tabular-nums">
                {plants.length} Varieties
              </p>
              <p className="text-xs text-[#52665A] mt-1">Live acclimatized nursery plants</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-medium text-[#174D35] tabular-nums">
                {enabledServices.length} Services
              </p>
              <p className="text-xs text-[#52665A] mt-1">Green walls, irrigation & upkeep</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-medium text-[#174D35] tabular-nums">
                {content.yearsExperience || '12+ Years'}
              </p>
              <p className="text-xs text-[#52665A] mt-1">Landscape design & execution experience</p>
            </div>
          </div>
        </section>

        {/* Zero-Hassle Customer Quick Hub */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-4">
          <div className="glass-panel p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#174D35]">
                  {firstName ? `Welcome back, ${firstName}` : 'Quick Customer Actions'}
                </h2>
                <p className="text-xs sm:text-sm text-[#52665A]">
                  {defaultAddress
                    ? `Saved location: ${defaultAddress.address.slice(0, 65)}${defaultAddress.address.length > 65 ? '…' : ''}`
                    : 'Everything you need — one tap away.'}
                </p>
              </div>
              {user && (
                <button
                  type="button"
                  onClick={() => openAccountTab('profile')}
                  className="text-xs font-semibold text-[#258653] hover:underline cursor-pointer w-fit"
                >
                  Edit saved details
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
              {[
                {
                  label: 'Explore Services',
                  desc: 'Browse packages',
                  icon: Leaf,
                  onClick: onOpenServices,
                  accent: false,
                },
                {
                  label: 'Book a Service',
                  desc: '1-minute booking',
                  icon: CalendarCheck,
                  onClick: () => onBookService(),
                  accent: true,
                },
                {
                  label: 'My Orders',
                  desc: 'Plant orders',
                  icon: Package,
                  onClick: () => openAccountTab('orders'),
                  accent: false,
                },
                {
                  label: 'Track My Service',
                  desc: 'Live progress',
                  icon: Navigation,
                  onClick: () => openAccountTab('bookings'),
                  accent: false,
                },
                {
                  label: 'Customer Support',
                  desc: 'Call / WhatsApp',
                  icon: Headphones,
                  onClick: () => openAccountTab('support'),
                  accent: false,
                },
              ].map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.label}
                    type="button"
                    onClick={action.onClick}
                    className={cn(
                      'rounded-2xl p-3.5 sm:p-4 text-left flex flex-col gap-2 transition-all active:scale-[0.98] cursor-pointer border',
                      action.accent
                        ? 'bg-[#174D35] border-[#174D35] text-white shadow-md hover:bg-[#258653]'
                        : 'bg-white/90 border-[#D8E2DB] text-[#174D35] hover:border-[#72B879] hover:bg-[#F5F8F4]'
                    )}
                  >
                    <div
                      className={cn(
                        'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
                        action.accent ? 'bg-white/15 text-white' : 'bg-[#DDF2E2] text-[#174D35]'
                      )}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs sm:text-sm font-bold leading-snug">{action.label}</p>
                      <p
                        className={cn(
                          'text-[10px] sm:text-xs',
                          action.accent ? 'text-[#DDF2E2]' : 'text-[#52665A]'
                        )}
                      >
                        {action.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Isometric 3D Signature Experience Showcase */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 md:py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-9">
            <div>
              <p className="text-xs font-medium text-[#258653] mb-1.5">RS Studio Experience</p>
              <h2 className="font-display text-3xl sm:text-4xl text-[#14221A] tracking-tight">
                Designed, packed & delivered with care
              </h2>
            </div>
            <p className="text-sm text-[#52665A] max-w-md">
              From custom architectural gardens to live potted plant dispatch across Hyderabad.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <GlassTiltCard className="p-4" onClick={() => document.getElementById('site-visit')?.scrollIntoView({ behavior: 'smooth' })}>
              <div className="aspect-[4/3] rounded-[16px] overflow-hidden bg-[#F5F8F4] cursor-pointer">
                <img
                  src={ISOMETRIC_ASSETS.gardenScene}
                  alt="Isometric 3D modern terrace garden design"
                  className="w-full h-full object-cover iso-float"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className="pt-4 px-1 space-y-1.5 cursor-pointer flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="text-base font-semibold text-[#174D35]">01. Terrace & Villa Gardens</h3>
                  <p className="text-xs text-[#52665A] leading-relaxed mt-1">
                    Custom architectural layouts, green walls, water features, and automatic drip irrigation.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#258653] pt-2">
                  Book Site Visit <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </GlassTiltCard>

            <GlassTiltCard className="p-4" onClick={onOpenStore}>
              <div className="aspect-[4/3] rounded-[16px] overflow-hidden bg-[#F5F8F4] cursor-pointer">
                <img
                  src={ISOMETRIC_ASSETS.plantPack}
                  alt="Isometric 3D ceramic planter and kraft packaging box"
                  className="w-full h-full object-cover iso-float-delayed"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className="pt-4 px-1 space-y-1.5 cursor-pointer flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="text-base font-semibold text-[#174D35]">02. Live Plant Packaging</h3>
                  <p className="text-xs text-[#52665A] leading-relaxed mt-1">
                    Fresh nursery specimens safely potted, wrapped in eco kraft sleeves, with care guidance.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#258653] pt-2">
                  Order Plants <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </GlassTiltCard>

            <GlassTiltCard className="p-4" onClick={onOpenStore}>
              <div className="aspect-[4/3] rounded-[16px] overflow-hidden bg-[#F5F8F4] cursor-pointer">
                <img
                  src={ISOMETRIC_ASSETS.deliveryTruck}
                  alt="Isometric 3D RS Landscaping delivery truck loaded with potted plants"
                  className="w-full h-full object-cover iso-float"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className="pt-4 px-1 space-y-1.5 cursor-pointer flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="text-base font-semibold text-[#174D35]">03. Direct Nursery Dispatch</h3>
                  <p className="text-xs text-[#52665A] leading-relaxed mt-1">
                    Retail, bulk, and corporate orders delivered with Cashfree online payment or COD.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#258653] pt-2">
                  Explore Store <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </GlassTiltCard>
          </div>
        </section>

        {/* On-Demand Services, Gardening Professionals & Booking Workflow */}
        <ServicesBookingShowcase
          services={services}
          workers={workers}
          currencySymbol={currency}
          onBookService={(id) => onBookService(id)}
          onBookWorker={(role) => onBookWorker(role)}
          onOpenAccount={onOpenAccount}
          onOpenServices={onOpenServices}
        />

        {/* Services Section */}
        <section id="featured-services" className="bg-white border-y border-[#D8E2DB] py-16 md:py-20">
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs font-medium text-[#1B4D36] mb-2">Services</p>
                <h2 className="font-display text-3xl sm:text-4xl text-[#142019] tracking-tight">
                  Design, installation & year-round care
                </h2>
              </div>
              <p className="text-sm text-[#5A6B60] max-w-md">
                Transparent starting rates with custom site quotations covering plants, materials, irrigation hardware, and labour.
              </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
              {enabledServices.map((service, idx) => (
                <article
                  key={service.id}
                  className="group flex flex-col rounded-xl overflow-hidden border border-[#D8E2DB] bg-[#F8FAF8]"
                >
                  <div className="aspect-[4/3] w-full bg-white overflow-hidden">
                    <MediaImage
                      src={service.imageUrl}
                      alt={service.title}
                      fallbackLabel={service.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-3 sm:p-5 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5 sm:space-y-2">
                      <p className="text-[10px] sm:text-xs text-[#5A6B60] tabular-nums truncate">
                        {String(idx + 1).padStart(2, '0')}. Landscaping Service
                        {service.featured && ' · Featured'}
                      </p>
                      <h3 className="text-sm sm:text-lg font-semibold text-[#142019] leading-snug line-clamp-2">
                        {service.title}
                      </h3>
                      <p className="text-[11px] sm:text-sm text-[#45564C] leading-relaxed line-clamp-2 sm:line-clamp-3">
                        {service.description}
                      </p>
                      {service.packages && service.packages.length > 0 && (
                        <p className="hidden sm:block text-xs text-[#5A6B60]">
                          {service.packages.slice(0, 3).join(' · ')}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2.5 sm:pt-3 border-t border-[#D8E2DB]">
                      <div className="min-w-0">
                        <span className="font-mono text-xs sm:text-sm font-medium text-[#143A28] tabular-nums">
                          From {formatCurrency(service.startingPrice, currency)}
                        </span>
                        <span className="text-[10px] sm:text-xs text-[#5A6B60] ml-1">{service.pricingUnit}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleEnquireShortcut(service.title)}
                        className="text-[11px] sm:text-xs font-semibold text-[#143A28] hover:underline whitespace-nowrap cursor-pointer text-left sm:text-right"
                      >
                        Enquire
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Plant Catalogue Section */}
        <section id="plants" className="max-w-7xl mx-auto px-6 py-16 md:py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <p className="text-xs font-medium text-[#1B4D36] mb-2">Nursery Catalogue</p>
              <h2 className="font-display text-3xl sm:text-4xl text-[#142019] tracking-tight">
                Plants grown for lasting performance
              </h2>
              <button
                type="button"
                onClick={onOpenStore}
                className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#143A28] hover:underline cursor-pointer"
              >
                Open RS Landscaping Plants Store (Full Ordering Page)
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[#5A6B60] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={plantSearch}
                  onChange={(e) => setPlantSearch(e.target.value)}
                  placeholder="Search plant or botanical name..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
                />
              </div>
              <select
                value={plantSort}
                onChange={(e) => setPlantSort(e.target.value as typeof plantSort)}
                aria-label="Sort plants"
                className="px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name">Name: A to Z</option>
              </select>
            </div>
          </div>

          {/* Interactive Category Filter Bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-3 mb-8">
            {['All', ...PLANT_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setPlantCategory(cat)}
                className={cn(
                  'px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                  plantCategory === cat
                    ? 'bg-[#143A28] text-white'
                    : 'bg-white border border-[#D8E2DB] text-[#45564C] hover:text-[#142019] hover:border-[#8AA391]'
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-80 rounded-xl bg-white border border-[#D8E2DB] animate-pulse" />
              ))}
            </div>
          ) : filteredPlants.length === 0 ? (
            <div className="py-16 text-center bg-white rounded-xl border border-[#D8E2DB]">
              <p className="text-sm text-[#5A6B60]">No plants match this filter right now.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
              {filteredPlants.map((plant) => {
                const hasPrice = (plant.regularPrice || 0) > 0;
                const hasDiscount = hasPrice && plant.discountPrice > 0 && plant.discountPrice < plant.regularPrice;
                const displayPrice = hasDiscount ? plant.discountPrice : plant.regularPrice;
                const pctOff = hasDiscount
                  ? Math.round(((plant.regularPrice - plant.discountPrice) / plant.regularPrice) * 100)
                  : 0;
                const inStock = plant.availability === 'Available' && plant.stockQuantity > 0;
                const cartQty = getItemQuantity('Plant', plant.id);
                return (
                  <article
                    key={plant.id}
                    className="group bg-white rounded-xl overflow-hidden border border-[#D8E2DB] hover:border-[#8AA391] transition-colors flex flex-col"
                  >
                    <div
                      onClick={() => setSelectedPlant(plant)}
                      className="aspect-[4/3] overflow-hidden bg-[#EDF3EE] cursor-pointer"
                    >
                      <MediaImage
                        src={plant.images?.[0]}
                        alt={plant.name}
                        fallbackLabel={plant.name}
                        className="w-full h-full group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-5 flex flex-col flex-1 justify-between gap-4">
                      <div onClick={() => setSelectedPlant(plant)} className="cursor-pointer">
                        <p className="text-xs text-[#5A6B60] mb-1">
                          {plant.category}
                          <span aria-hidden="true" className="mx-1.5">·</span>
                          <span className={inStock ? 'text-[#1B4D36]' : 'text-red-700'}>
                            {inStock ? 'In Stock' : 'Out of Stock'}
                          </span>
                        </p>
                        <h3 className="text-base font-semibold text-[#142019] group-hover:text-[#143A28]">
                          {plant.name}
                        </h3>
                        {plant.scientificName && (
                          <p className="text-xs italic text-[#5A6B60] mt-0.5">{plant.scientificName}</p>
                        )}
                      </div>

                      <div className="space-y-3 pt-3 border-t border-[#E7F0EA]">
                        <div className="flex items-baseline gap-2 flex-wrap">
                          {hasPrice ? (
                            <>
                              <span className="font-mono text-base font-semibold text-[#143A28] tabular-nums">
                                {formatCurrency(displayPrice, currency)}
                              </span>
                              {hasDiscount && (
                                <>
                                  <span className="font-mono text-xs text-[#76877C] line-through tabular-nums">
                                    {formatCurrency(plant.regularPrice, currency)}
                                  </span>
                                  <span className="text-xs font-semibold text-[#1B4D36]">
                                    {pctOff}% off
                                  </span>
                                </>
                              )}
                            </>
                          ) : (
                            <span className="text-xs font-medium text-[#5A6B60]">Price on Request</span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          {cartQty > 0 ? (
                            <div className="inline-flex items-center justify-between border border-[#143A28] rounded-lg bg-[#EDF5EF] px-1">
                              <button
                                type="button"
                                onClick={() => updateQuantity(`Plant:${plant.id}`, cartQty - 1)}
                                aria-label={`Decrease ${plant.name} quantity`}
                                className="p-1.5 text-[#143A28] hover:bg-white rounded cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="text-xs font-mono font-semibold text-[#143A28] tabular-nums">
                                {cartQty} in cart
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(`Plant:${plant.id}`, cartQty + 1)}
                                aria-label={`Increase ${plant.name} quantity`}
                                className="p-1.5 text-[#143A28] hover:bg-white rounded cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={!inStock}
                              onClick={() => {
                                addPlant(plant, 1);
                                notify(`Added ${plant.name} to cart.`, 'success');
                              }}
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#143A28] bg-white text-[#143A28] text-xs font-semibold hover:bg-[#F2F7F3] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                            >
                              <ShoppingCart className="w-3.5 h-3.5" />
                              Add to Cart
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={!inStock}
                            onClick={() => {
                              addPlant(plant, 1);
                              openCheckout();
                            }}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#143A28] text-white text-xs font-semibold hover:bg-[#1B4D36] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                          >
                            <Zap className="w-3.5 h-3.5" />
                            Buy Now
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Products & Supplies Section */}
        <section id="products" className="bg-white border-y border-[#D8E2DB] py-16 md:py-20">
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
              <div>
                <p className="text-xs font-medium text-[#1B4D36] mb-2">
                  Catalogue & Supplies · {products.length} items
                </p>
                <h2 className="font-display text-3xl sm:text-4xl text-[#142019] tracking-tight">
                  Plants, planters, soil & care essentials
                </h2>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-[#5A6B60] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Search product, SKU, or variety..."
                    className="w-full pl-9 pr-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-[#F8FAF8] focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
                  />
                </div>
                <select
                  value={productSort}
                  onChange={(e) => setProductSort(e.target.value as typeof productSort)}
                  aria-label="Sort products"
                  className="px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-[#F8FAF8]"
                >
                  <option value="featured">Sort: Featured</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="name">Name: A to Z</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-3 mb-8">
              {['All', ...PRODUCT_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setProductCategory(cat);
                    setShowAllProducts(false);
                  }}
                  className={cn(
                    'px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                    productCategory === cat
                      ? 'bg-[#143A28] text-white'
                      : 'bg-[#F8FAF8] border border-[#D8E2DB] text-[#45564C] hover:text-[#142019]'
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>

            {filteredProducts.length === 0 ? (
              <div className="py-14 text-center bg-[#F8FAF8] rounded-xl border border-[#D8E2DB]">
                <p className="text-sm text-[#5A6B60]">No products match your search right now.</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {visibleProducts.map((prod) => {
                    const hasPrice = (prod.regularPrice || 0) > 0;
                    const hasDiscount = hasPrice && prod.discountPrice > 0 && prod.discountPrice < prod.regularPrice;
                    const price = hasDiscount ? prod.discountPrice : prod.regularPrice;
                    const pctOff = hasDiscount
                      ? Math.round(((prod.regularPrice - prod.discountPrice) / prod.regularPrice) * 100)
                      : 0;
                    const inStock = prod.availability === 'Available' && prod.stockQuantity > 0;
                    const cartQty = getItemQuantity('Product', prod.id);
                    return (
                      <article
                        key={prod.id}
                        className="group rounded-xl overflow-hidden border border-[#D8E2DB] hover:border-[#8AA391] bg-[#F8FAF8] flex flex-col transition-colors"
                      >
                        <div
                          onClick={() => setSelectedProduct(prod)}
                          className="aspect-[4/3] bg-white overflow-hidden cursor-pointer"
                        >
                          <MediaImage
                            src={prod.images?.[0]}
                            alt={prod.name}
                            fallbackLabel={prod.name}
                            className="w-full h-full group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        </div>
                        <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                          <div onClick={() => setSelectedProduct(prod)} className="cursor-pointer">
                            <p className="text-[11px] text-[#5A6B60] mb-1">
                              {prod.category} ·{' '}
                              <span className={inStock ? 'text-[#1B4D36]' : 'text-red-700'}>
                                {inStock ? 'Available' : 'Out of Stock'}
                              </span>
                            </p>
                            <h3 className="text-sm font-semibold text-[#142019] leading-snug group-hover:text-[#143A28]">
                              {prod.name}
                            </h3>
                            <p className="text-xs text-[#5A6B60] mt-1 line-clamp-2">{prod.description}</p>
                          </div>

                          <div className="space-y-2.5 pt-3 border-t border-[#D8E2DB]">
                            {hasPrice ? (
                              <div className="flex items-baseline gap-1.5 flex-wrap">
                                <span className="font-mono text-sm font-semibold text-[#143A28] tabular-nums">
                                  {formatCurrency(price, currency)}
                                </span>
                                {hasDiscount && (
                                  <>
                                    <span className="font-mono text-[11px] text-[#76877C] line-through tabular-nums">
                                      {formatCurrency(prod.regularPrice, currency)}
                                    </span>
                                    <span className="text-[11px] font-semibold text-[#1B4D36]">
                                      {pctOff}% off
                                    </span>
                                  </>
                                )}
                                <span className="text-[11px] text-[#5A6B60]">/ {prod.unit}</span>
                              </div>
                            ) : (
                              <span className="block text-xs font-medium text-[#5A6B60]">
                                Price on Request
                              </span>
                            )}

                            <div className="grid grid-cols-2 gap-1.5">
                              {cartQty > 0 ? (
                                <div className="inline-flex items-center justify-between border border-[#143A28] rounded-lg bg-[#EDF5EF] px-0.5">
                                  <button
                                    type="button"
                                    onClick={() => updateQuantity(`Product:${prod.id}`, cartQty - 1)}
                                    aria-label={`Decrease ${prod.name} quantity`}
                                    className="p-1 text-[#143A28] hover:bg-white rounded cursor-pointer"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="text-xs font-mono font-semibold text-[#143A28] tabular-nums">
                                    {cartQty}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => updateQuantity(`Product:${prod.id}`, cartQty + 1)}
                                    aria-label={`Increase ${prod.name} quantity`}
                                    className="p-1 text-[#143A28] hover:bg-white rounded cursor-pointer"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!inStock}
                                  onClick={() => {
                                    addProduct(prod, 1);
                                    notify(`Added ${prod.name} to cart.`, 'success');
                                  }}
                                  className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#143A28] bg-white text-[#143A28] text-[11px] font-semibold hover:bg-[#F2F7F3] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                                >
                                  <ShoppingCart className="w-3 h-3" />
                                  Add
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={!inStock}
                                onClick={() => {
                                  addProduct(prod, 1);
                                  openCheckout();
                                }}
                                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-[#143A28] text-white text-[11px] font-semibold hover:bg-[#1B4D36] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                              >
                                <Zap className="w-3 h-3" />
                                {hasPrice ? 'Buy Now' : 'Order'}
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {productSearch.trim() === '' && filteredProducts.length > 12 && (
                  <div className="mt-8 text-center">
                    <button
                      type="button"
                      onClick={() => setShowAllProducts((v) => !v)}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg border border-[#D8E2DB] bg-[#F8FAF8] text-sm font-medium text-[#143A28] hover:bg-[#E7F0EA] transition-colors cursor-pointer"
                    >
                      {showAllProducts
                        ? 'Show fewer products'
                        : `Show all ${filteredProducts.length} products`}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* Completed Projects Gallery */}
        <section id="projects" className="max-w-7xl mx-auto px-6 py-16 md:py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <p className="text-xs font-medium text-[#1B4D36] mb-2">Completed Work</p>
              <h2 className="font-display text-3xl sm:text-4xl text-[#142019] tracking-tight">
                Recent landscape installations
              </h2>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {projectCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setProjectCategory(cat)}
                  className={cn(
                    'px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors',
                    projectCategory === cat
                      ? 'bg-[#143A28] text-white'
                      : 'bg-white border border-[#D8E2DB] text-[#45564C]'
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {filteredProjects.map((project) => {
              const isComparing = compareProjectId === project.id;
              const showingBefore = isComparing && compareView === 'before' && project.beforeImageUrl;
              const displayImg = showingBefore
                ? project.beforeImageUrl
                : project.afterImageUrl || project.imageUrl;

              return (
                <article
                  key={project.id}
                  className="bg-white rounded-xl overflow-hidden border border-[#D8E2DB] flex flex-col"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-[#EDF3EE]">
                    <MediaImage
                      src={displayImg}
                      alt={project.title}
                      fallbackLabel={project.title}
                      className="w-full h-full"
                    />
                    {project.beforeImageUrl && (
                      <div className="absolute bottom-3 left-3 flex gap-1 bg-white/95 rounded-md p-0.5 border border-[#D8E2DB]">
                        <button
                          type="button"
                          onClick={() => {
                            setCompareProjectId(project.id);
                            setCompareView('before');
                          }}
                          className={cn(
                            'px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer',
                            showingBefore ? 'bg-[#143A28] text-white' : 'text-[#45564C]'
                          )}
                        >
                          Before
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCompareProjectId(project.id);
                            setCompareView('after');
                          }}
                          className={cn(
                            'px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer',
                            !showingBefore ? 'bg-[#143A28] text-white' : 'text-[#45564C]'
                          )}
                        >
                          After
                        </button>
                      </div>
                    )}
                    {project.videoUrl && isSafeUrl(project.videoUrl) && (
                      <a
                        href={project.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-black/70 text-white text-[11px] font-medium hover:bg-black"
                      >
                        <Play className="w-3 h-3" /> Video
                      </a>
                    )}
                  </div>
                  <div className="p-5 flex-1 flex flex-col gap-2">
                    <p className="text-xs text-[#5A6B60]">
                      {project.category} · {project.location}
                    </p>
                    <h3 className="text-base font-semibold text-[#142019]">{project.title}</h3>
                    <p className="text-sm text-[#45564C] leading-relaxed line-clamp-3">
                      {project.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* About & Testimonials */}
        <section className="bg-[#F2F7F3] border-y border-[#D8E2DB] py-16 md:py-20">
          <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs font-medium text-[#1B4D36]">About {content.businessName}</p>
              <h2 className="font-display text-3xl text-[#142019] tracking-tight">
                {content.aboutTitle}
              </h2>
              <p className="text-[15px] leading-relaxed text-[#384A3F] max-w-[60ch]">
                {content.aboutBody}
              </p>
              <p className="text-sm text-[#5A6B60]">{content.companyDescription}</p>
            </div>

            <div className="lg:col-span-6 space-y-6">
              {testimonials.slice(0, 3).map((t) => (
                <blockquote
                  key={t.id}
                  className="bg-white rounded-xl border border-[#D8E2DB] p-6 space-y-3"
                >
                  <p className="text-sm leading-relaxed text-[#142019]">“{t.quote}”</p>
                  <footer className="text-xs text-[#5A6B60]">
                    <span className="font-semibold text-[#142019]">{t.clientName}</span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span>{t.clientRole}</span>
                    {t.projectType && (
                      <>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span>{t.projectType}</span>
                      </>
                    )}
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>

        {/* Dynamic Distance-Based Site Visit Booking Section */}
        <SiteVisitSection
          content={content}
          settings={siteVisitSettings}
          services={services}
        />

        {/* Customer Enquiry Section */}
        <section id="contact" className="max-w-7xl mx-auto px-6 py-16 md:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <p className="text-xs font-medium text-[#1B4D36] mb-2">Start a Project</p>
                <h2 className="font-display text-3xl sm:text-4xl text-[#142019] tracking-tight">
                  Book a site visit or request pricing
                </h2>
                <p className="text-sm text-[#45564C] mt-3 leading-relaxed">
                  Share your space dimensions, service requirements, or plant shortlist. Every enquiry goes directly into our team queue for rapid follow-up.
                </p>
              </div>

              <div className="space-y-4 pt-2 border-t border-[#D8E2DB] text-sm">
                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-[#143A28] mt-0.5 shrink-0" />
                  <span>{content.contactPhone}</span>
                </div>
                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[#143A28] mt-0.5 shrink-0" />
                  <span>{content.contactEmail}</span>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#143A28] mt-0.5 shrink-0" />
                  <span>{content.businessAddress}</span>
                </div>
              </div>

              <a
                href={buildWhatsAppUrl(
                  content.whatsappNumber,
                  'Hello RS Landscaping Services, I would like to discuss a landscaping project.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#D8E2DB] bg-white text-sm font-medium text-[#143A28] hover:bg-[#F2F7F3] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Chat on WhatsApp
              </a>
            </div>

            <div className="lg:col-span-7 bg-white border border-[#D8E2DB] rounded-xl p-6 sm:p-8">
              {submitted ? (
                <div className="py-10 text-center space-y-4">
                  <div className="mx-auto w-12 h-12 rounded-full bg-[#E7F0EA] flex items-center justify-center text-[#143A28]">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h3 className="font-display text-2xl text-[#142019]">Enquiry saved successfully</h3>
                  <p className="text-sm text-[#5A6B60] max-w-md mx-auto">
                    Thank you for contacting {content.businessName}. Our coordinator will review your requirements and reach out with pricing.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="px-5 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] cursor-pointer"
                  >
                    Submit Another Enquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitEnquiry} className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-[#142019]">Full Name *</span>
                      <input
                        required
                        type="text"
                        value={enqForm.customerName}
                        onChange={(e) => setEnqForm({ ...enqForm, customerName: e.target.value })}
                        placeholder="e.g. Rajesh Kumar"
                        className="w-full px-3.5 py-2.5 text-sm border border-[#D8E2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-[#142019]">Phone Number *</span>
                      <input
                        required
                        type="tel"
                        value={enqForm.phone}
                        onChange={(e) => setEnqForm({ ...enqForm, phone: e.target.value })}
                        placeholder="+91 98765 43210"
                        className="w-full px-3.5 py-2.5 text-sm border border-[#D8E2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-[#142019]">Email Address *</span>
                      <input
                        required
                        type="email"
                        value={enqForm.email}
                        onChange={(e) => setEnqForm({ ...enqForm, email: e.target.value })}
                        placeholder="you@example.com"
                        className="w-full px-3.5 py-2.5 text-sm border border-[#D8E2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-[#142019]">Project Location</span>
                      <input
                        type="text"
                        value={enqForm.location}
                        onChange={(e) => setEnqForm({ ...enqForm, location: e.target.value })}
                        placeholder="Area / City"
                        className="w-full px-3.5 py-2.5 text-sm border border-[#D8E2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#142019]">Required Service or Item</span>
                    <select
                      value={enqForm.requiredService}
                      onChange={(e) => setEnqForm({ ...enqForm, requiredService: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D8E2DB] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
                    >
                      {enabledServices.map((s) => (
                        <option key={s.id} value={s.title}>
                          {s.title}
                        </option>
                      ))}
                      <option value="Plant Supply / Nursery Order">Plant Supply / Nursery Order</option>
                      <option value="Garden Products & Irrigation Kit">Garden Products & Irrigation Kit</option>
                      <option value="Custom Landscape Design">Custom Landscape Design</option>
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#142019]">Project Description</span>
                    <textarea
                      rows={4}
                      value={enqForm.projectDescription}
                      onChange={(e) => setEnqForm({ ...enqForm, projectDescription: e.target.value })}
                      placeholder="Tell us approximate garden area, terrace size, or plant quantities needed..."
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D8E2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full sm:w-auto px-7 py-3 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Submitting Enquiry...' : 'Submit Enquiry'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#D8E2DB] bg-white">
        <div className="max-w-7xl mx-auto px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-xs text-[#5A6B60]">
          <div className="space-y-2">
            <img
              src="/assets/aistudio/Premium_RS_Landscaping_Logo_e2586ade.png"
              alt={content.businessName}
              className="h-16 w-auto object-contain mix-blend-multiply"
            />
            <p>{content.businessAddress}</p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            {content.instagramUrl && isSafeUrl(content.instagramUrl) && (
              <a href={content.instagramUrl} target="_blank" rel="noopener noreferrer" className="hover:text-[#143A28]">
                Instagram
              </a>
            )}
            {content.facebookUrl && isSafeUrl(content.facebookUrl) && (
              <a href={content.facebookUrl} target="_blank" rel="noopener noreferrer" className="hover:text-[#143A28]">
                Facebook
              </a>
            )}
            {content.youtubeUrl && isSafeUrl(content.youtubeUrl) && (
              <a href={content.youtubeUrl} target="_blank" rel="noopener noreferrer" className="hover:text-[#143A28]">
                YouTube
              </a>
            )}
            <button
              type="button"
              onClick={onOpenAdmin}
              className="font-medium text-[#143A28] hover:underline cursor-pointer"
            >
              Admin CRM Login
            </button>
          </div>
        </div>
      </footer>

      {/* Dedicated Plant Detail View */}
      <AnimatePresence>
        {activePlant && (
          <PlantDetailView
            plant={activePlant}
            currencySymbol={currency}
            whatsappNumber={content.whatsappNumber}
            onClose={() => {
              setSelectedPlant(null);
              onClearPreviewPlant?.();
            }}
            onEnquire={handleEnquireShortcut}
          />
        )}
      </AnimatePresence>

      {/* Dedicated Product Detail View */}
      <AnimatePresence>
        {selectedProduct && (
          <ProductDetailView
            product={selectedProduct}
            currencySymbol={currency}
            whatsappNumber={content.whatsappNumber}
            onClose={() => setSelectedProduct(null)}
          />
        )}
      </AnimatePresence>

      {/* Shopping Cart Drawer & Checkout Modal */}
      <CartDrawer currencySymbol={currency} />
      <CheckoutModal
        currencySymbol={currency}
        whatsappNumber={content.whatsappNumber}
        siteContent={content}
      />

      <MobileBottomNav
        active="home"
        cartCount={itemCount}
        onGoHome={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onGoServices={onOpenServices}
        onGoPlants={onOpenStore}
        onGoSiteVisit={() => document.getElementById('site-visit')?.scrollIntoView({ behavior: 'smooth' })}
        onOpenCart={openCart}
        onOpenAdmin={onOpenAdmin}
      />

      {quickLoginOpen && <QuickLoginModal onClose={() => setQuickLoginOpen(false)} />}
    </div>
  );
}
