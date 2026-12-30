import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { z } from 'zod';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  ActivityLog,
  AdminUser,
  CustomerOrder,
  DEFAULT_SITE_CONTENT,
  ENQUIRY_STATUSES,
  Enquiry,
  INITIAL_STARTER_PLANTS,
  INITIAL_STARTER_PRODUCTS,
  INITIAL_STARTER_PROJECTS,
  INITIAL_STARTER_SERVICES,
  INITIAL_STARTER_TESTIMONIALS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PLANT_CATEGORIES,
  Plant,
  PRODUCT_CATEGORIES,
  Product,
  ProjectItem,
  PurchaseRecord,
  QUOTATION_STATUSES,
  Quotation,
  ServiceItem,
  SITE_VISIT_STATUSES,
  SiteContent,
  SiteVisitBooking,
  SiteVisitSettings,
  SiteVisitStatus,
  Testimonial,
} from '../types/crm';
import { isSafeUrl, todayIsoDate } from './utils';
import { PDF_CATALOGUE_PRODUCTS } from '../data/pdfCatalogue';

const safeUrlSchema = z
  .string()
  .max(600)
  .refine((val) => isSafeUrl(val), 'Enter a valid http(s) URL or leave empty.');

export const plantSchema = z
  .object({
    name: z.string().trim().min(2, 'Plant name is required (min 2 chars).').max(120),
    scientificName: z.string().trim().max(120).default(''),
    category: z.enum(PLANT_CATEGORIES),
    description: z.string().trim().max(2500).default(''),
    regularPrice: z.number().min(0, 'Price cannot be negative.').max(10000000),
    discountPrice: z.number().min(0).max(10000000),
    stockQuantity: z.number().int().min(0).max(1000000),
    size: z.string().trim().max(60).default(''),
    careInstructions: z.string().trim().max(1500).default(''),
    sunlight: z.string().trim().max(120).default(''),
    watering: z.string().trim().max(120).default(''),
    images: z.array(safeUrlSchema).max(8),
    featured: z.boolean(),
    availability: z.enum(['Available', 'Out of Stock']),
  })
  .refine((data) => data.discountPrice <= data.regularPrice, {
    message: 'Discount price cannot exceed regular price.',
    path: ['discountPrice'],
  });

export const productSchema = z
  .object({
    name: z.string().trim().min(2, 'Product name is required.').max(120),
    sku: z.string().trim().max(60).default(''),
    category: z.enum(PRODUCT_CATEGORIES),
    description: z.string().trim().max(2000).default(''),
    regularPrice: z.number().min(0).max(10000000),
    discountPrice: z.number().min(0).max(10000000),
    stockQuantity: z.number().int().min(0).max(1000000),
    unit: z.string().trim().max(40).default('Unit'),
    images: z.array(safeUrlSchema).max(6),
    featured: z.boolean(),
    availability: z.enum(['Available', 'Out of Stock']),
  })
  .refine((data) => data.discountPrice <= data.regularPrice, {
    message: 'Discount price cannot exceed regular price.',
    path: ['discountPrice'],
  });

export const serviceSchema = z.object({
  title: z.string().trim().min(2, 'Service title is required.').max(120),
  description: z.string().trim().max(2000).default(''),
  startingPrice: z.number().min(0).max(100000000),
  pricingUnit: z.string().trim().max(60).default('per project'),
  packages: z.array(z.string().trim().min(1).max(120)).max(6),
  imageUrl: safeUrlSchema,
  videoUrl: safeUrlSchema,
  enabled: z.boolean(),
  featured: z.boolean(),
  sortOrder: z.number().int().min(0).max(1000),
});

export const projectSchema = z.object({
  title: z.string().trim().min(2, 'Project title is required.').max(140),
  description: z.string().trim().max(2000).default(''),
  category: z.string().trim().min(1, 'Category is required.').max(80),
  location: z.string().trim().max(120).default(''),
  imageUrl: safeUrlSchema,
  beforeImageUrl: safeUrlSchema,
  afterImageUrl: safeUrlSchema,
  videoUrl: safeUrlSchema,
  published: z.boolean(),
  completedDate: z.string().trim().max(40).default(''),
});

export const enquirySchema = z.object({
  customerName: z.string().trim().min(2, 'Please enter your full name.').max(120),
  phone: z
    .string()
    .trim()
    .min(7, 'Please enter a valid phone number.')
    .max(24)
    .regex(/^[0-9+()\-\s]+$/, 'Phone number contains invalid characters.'),
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  location: z.string().trim().max(160).default(''),
  requiredService: z.string().trim().max(140).default('General Landscaping'),
  projectDescription: z.string().trim().max(2000).default(''),
});

export const quotationSchema = z.object({
  quoteNumber: z.string().trim().min(1).max(40),
  customerName: z.string().trim().min(2, 'Customer name is required.').max(120),
  customerPhone: z
    .string()
    .trim()
    .min(7, 'Valid phone number is required.')
    .max(24)
    .regex(/^[0-9+()\-\s]+$/, 'Phone contains invalid characters.'),
  customerEmail: z.string().trim().max(160).refine((v) => v === '' || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), 'Invalid email.'),
  customerLocation: z.string().trim().max(160).default(''),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        type: z.enum(['Plant', 'Product', 'Service']),
        quantity: z.number().min(1).max(10000),
        unitPrice: z.number().min(0).max(10000000),
        total: z.number().min(0),
      })
    )
    .max(30),
  labourCharges: z.number().min(0),
  transportationCharges: z.number().min(0),
  additionalCosts: z.number().min(0),
  gstPercent: z.number().min(0).max(50),
  status: z.enum(QUOTATION_STATUSES),
  notes: z.string().trim().max(1500).default(''),
  validUntil: z.string().trim().max(40).default(''),
});

export const orderSchema = z.object({
  orderType: z.enum(['Retail', 'Bulk / Corporate']).default('Retail'),
  companyName: z.string().trim().max(160).default(''),
  gstNumber: z.string().trim().max(40).default(''),
  customerName: z.string().trim().min(2, 'Please enter your full name.').max(120),
  customerPhone: z
    .string()
    .trim()
    .min(7, 'Please enter a valid phone number.')
    .max(24)
    .regex(/^[0-9+()\-\s]+$/, 'Phone number contains invalid characters.'),
  customerEmail: z
    .string()
    .trim()
    .max(160)
    .refine((v) => v === '' || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), 'Enter a valid email address.'),
  deliveryAddress: z.string().trim().min(5, 'Please enter your delivery address.').max(400),
  city: z.string().trim().min(2, 'Please enter your city.').max(80),
  pincode: z
    .string()
    .trim()
    .min(4, 'Enter a valid pincode.')
    .max(12)
    .regex(/^[a-zA-Z0-9\s\-]+$/, 'Pincode contains invalid characters.'),
  paymentMethod: z.enum(PAYMENT_METHODS),
  items: z
    .array(
      z.object({
        itemId: z.string().min(1).max(128),
        itemType: z.enum(['Plant', 'Product']),
        name: z.string().trim().min(1).max(140),
        variantLabel: z.string().trim().max(120).optional().default(''),
        imageUrl: safeUrlSchema,
        unit: z.string().trim().max(40),
        quantity: z.number().int().min(1).max(9999),
        unitPrice: z.number().min(0).max(10000000),
        regularPrice: z.number().min(0).max(10000000),
        priceOnRequest: z.boolean(),
      })
    )
    .min(1, 'Your cart is empty.')
    .max(30, 'Maximum 30 unique items per order.'),
});

export const siteVisitSettingsSchema = z.object({
  enabled: z.boolean(),
  baseLocationAddress: z.string().trim().min(5, 'Enter the business base address.').max(300),
  baseLocationLat: z.number().min(-90).max(90),
  baseLocationLng: z.number().min(-180).max(180),
  freeRadiusKm: z.number().min(0, 'Free radius cannot be negative.').max(500),
  chargeMode: z.enum(['per_km', 'fixed']),
  chargeRate: z.number().min(0, 'Charge rate cannot be negative.').max(1000000),
  allowManualOverride: z.boolean(),
  policyNote: z.string().trim().max(500).default(''),
});

export const siteVisitBookingSchema = z.object({
  customerName: z.string().trim().min(2, 'Please enter your full name.').max(120),
  phone: z
    .string()
    .trim()
    .min(7, 'Please enter a valid mobile number.')
    .max(24)
    .regex(/^[0-9+()\-\s]+$/, 'Mobile number contains invalid characters.'),
  siteAddress: z.string().trim().min(5, 'Please enter the site address.').max(400),
  mapLocationLabel: z.string().trim().max(300).default(''),
  mapLat: z.number().min(-90).max(90),
  mapLng: z.number().min(-180).max(180),
  pincode: z
    .string()
    .trim()
    .min(4, 'Please enter a valid pincode.')
    .max(12)
    .regex(/^[a-zA-Z0-9\s\-]+$/, 'Pincode contains invalid characters.'),
  requiredService: z.string().trim().min(2, 'Select a required service.').max(140),
  preferredDate: z.string().trim().min(4, 'Choose a preferred visit date.').max(40),
  preferredTime: z.string().trim().min(2, 'Choose a preferred visit time.').max(60),
  baseAddressUsed: z.string().trim().min(1).max(300),
  distanceKm: z.number().min(0).max(5000),
  durationText: z.string().trim().max(80).default(''),
  freeRadiusKm: z.number().min(0).max(500),
  isFreeVisit: z.boolean(),
  chargeMode: z.enum(['per_km', 'fixed']),
  chargeRate: z.number().min(0).max(1000000),
  calculatedCharge: z.number().min(0).max(10000000),
  finalCharge: z.number().min(0).max(10000000),
});

export async function logActivity(action: string, module: string): Promise<void> {
  const email = auth.currentUser?.email;
  if (!email) return;
  try {
    await addDoc(collection(db, 'activities'), {
      action: action.slice(0, 160),
      module: module.slice(0, 60),
      actorEmail: email,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Activity log skipped:', err);
  }
}

// ---------- Public & Admin Reads (bounded with limit) ----------

export async function fetchPlants(maxItems = 100): Promise<Plant[]> {
  try {
    const q = query(collection(db, 'plants'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Plant, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'plants');
  }
}

export async function fetchProducts(maxItems = 200): Promise<Product[]> {
  try {
    const q = query(collection(db, 'products'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function fetchServices(maxItems = 50): Promise<ServiceItem[]> {
  try {
    const q = query(collection(db, 'services'), orderBy('sortOrder', 'asc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceItem, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'services');
  }
}

export async function fetchProjects(includeUnpublished = false, maxItems = 60): Promise<ProjectItem[]> {
  try {
    const q = includeUnpublished
      ? query(collection(db, 'projects'), orderBy('createdAt', 'desc'), limit(maxItems))
      : query(collection(db, 'projects'), where('published', '==', true), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectItem, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'projects');
  }
}

export async function fetchSiteContent(): Promise<SiteContent | null> {
  try {
    const snap = await getDoc(doc(db, 'site_content', 'main'));
    if (!snap.exists()) return null;
    return snap.data() as SiteContent;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'site_content/main');
  }
}

export async function fetchTestimonials(maxItems = 20): Promise<Testimonial[]> {
  try {
    const q = query(collection(db, 'testimonials'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Testimonial, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'testimonials');
  }
}

export async function fetchEnquiries(maxItems = 100): Promise<Enquiry[]> {
  try {
    const q = query(collection(db, 'enquiries'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Enquiry, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'enquiries');
  }
}

export async function fetchQuotations(maxItems = 100): Promise<Quotation[]> {
  try {
    const q = query(collection(db, 'quotations'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Quotation, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quotations');
  }
}

export async function fetchPurchaseRecords(maxItems = 100): Promise<PurchaseRecord[]> {
  try {
    const q = query(collection(db, 'purchase_records'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PurchaseRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'purchase_records');
  }
}

export async function fetchActivities(maxItems = 30): Promise<ActivityLog[]> {
  try {
    const q = query(collection(db, 'activities'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityLog, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'activities');
  }
}

export async function fetchAdmins(maxItems = 30): Promise<AdminUser[]> {
  try {
    const q = query(collection(db, 'admins'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminUser, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function fetchOrders(maxItems = 150): Promise<CustomerOrder[]> {
  try {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CustomerOrder, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchSiteVisitSettings(): Promise<SiteVisitSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'site_visit_settings', 'main'));
    if (!snap.exists()) return null;
    return snap.data() as SiteVisitSettings;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'site_visit_settings/main');
  }
}

export async function fetchSiteVisits(maxItems = 150): Promise<SiteVisitBooking[]> {
  try {
    const q = query(collection(db, 'site_visits'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SiteVisitBooking, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'site_visits');
  }
}

export interface PublicCatalogHandlers {
  onSiteContent: (sc: SiteContent | null) => void;
  onSiteVisitSettings: (svs: SiteVisitSettings | null) => void;
  onPlants: (plants: Plant[]) => void;
  onProducts: (products: Product[]) => void;
  onServices: (services: ServiceItem[]) => void;
  onProjects: (projects: ProjectItem[]) => void;
  onTestimonials: (testimonials: Testimonial[]) => void;
  onFirstSync?: () => void;
}

/**
 * Subscribes to public storefront collections with bounded limits so changes
 * saved in the Admin CRM Portal on another phone appear live on customer devices.
 */
export function subscribePublicCatalog(handlers: PublicCatalogHandlers): () => void {
  let settledCount = 0;
  let notifiedFirst = false;
  const totalSources = 7;

  const markSettled = () => {
    settledCount += 1;
    if (!notifiedFirst && settledCount >= totalSources) {
      notifiedFirst = true;
      handlers.onFirstSync?.();
    }
  };

  const unsubs: Array<() => void> = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'site_content', 'main'),
      (snap) => {
        handlers.onSiteContent(snap.exists() ? (snap.data() as SiteContent) : null);
        markSettled();
      },
      (err) => {
        console.warn('Live site_content sync paused:', err);
        markSettled();
      }
    )
  );

  unsubs.push(
    onSnapshot(
      doc(db, 'site_visit_settings', 'main'),
      (snap) => {
        handlers.onSiteVisitSettings(snap.exists() ? (snap.data() as SiteVisitSettings) : null);
        markSettled();
      },
      (err) => {
        console.warn('Live site_visit_settings sync paused:', err);
        markSettled();
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'plants'), orderBy('createdAt', 'desc'), limit(100)),
      (snap) => {
        handlers.onPlants(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Plant, 'id'>) })));
        markSettled();
      },
      (err) => {
        console.warn('Live plants sync paused:', err);
        markSettled();
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'products'), orderBy('createdAt', 'desc'), limit(200)),
      (snap) => {
        handlers.onProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
        markSettled();
      },
      (err) => {
        console.warn('Live products sync paused:', err);
        markSettled();
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'services'), orderBy('sortOrder', 'asc'), limit(50)),
      (snap) => {
        handlers.onServices(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceItem, 'id'>) })));
        markSettled();
      },
      (err) => {
        console.warn('Live services sync paused:', err);
        markSettled();
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'projects'), where('published', '==', true), limit(60)),
      (snap) => {
        handlers.onProjects(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectItem, 'id'>) })));
        markSettled();
      },
      (err) => {
        console.warn('Live projects sync paused:', err);
        markSettled();
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'testimonials'), orderBy('createdAt', 'desc'), limit(20)),
      (snap) => {
        handlers.onTestimonials(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Testimonial, 'id'>) })));
        markSettled();
      },
      (err) => {
        console.warn('Live testimonials sync paused:', err);
        markSettled();
      }
    )
  );

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

// ---------- Mutations ----------

export async function savePlant(
  input: z.input<typeof plantSchema>,
  existingId?: string
): Promise<string> {
  const valid = plantSchema.parse(input);
  try {
    if (existingId) {
      await updateDoc(doc(db, 'plants', existingId), {
        name: valid.name,
        scientificName: valid.scientificName,
        category: valid.category,
        description: valid.description,
        regularPrice: valid.regularPrice,
        discountPrice: valid.discountPrice,
        stockQuantity: valid.stockQuantity,
        size: valid.size,
        careInstructions: valid.careInstructions,
        sunlight: valid.sunlight,
        watering: valid.watering,
        images: valid.images,
        featured: valid.featured,
        availability: valid.availability,
        updatedAt: serverTimestamp(),
      });
      void logActivity(`Updated plant "${valid.name}"`, 'Plants');
      return existingId;
    } else {
      const ref = await addDoc(collection(db, 'plants'), {
        name: valid.name,
        scientificName: valid.scientificName,
        category: valid.category,
        description: valid.description,
        regularPrice: valid.regularPrice,
        discountPrice: valid.discountPrice,
        stockQuantity: valid.stockQuantity,
        size: valid.size,
        careInstructions: valid.careInstructions,
        sunlight: valid.sunlight,
        watering: valid.watering,
        images: valid.images,
        featured: valid.featured,
        availability: valid.availability,
        views: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity(`Added plant "${valid.name}"`, 'Plants');
      return ref.id;
    }
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, existingId ? `plants/${existingId}` : 'plants');
  }
}

export async function deletePlant(id: string, name: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'plants', id));
    void logActivity(`Deleted plant "${name}"`, 'Plants');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `plants/${id}`);
  }
}

export async function saveProduct(
  input: z.input<typeof productSchema>,
  existingId?: string
): Promise<string> {
  const valid = productSchema.parse(input);
  try {
    if (existingId) {
      await updateDoc(doc(db, 'products', existingId), {
        name: valid.name,
        sku: valid.sku,
        category: valid.category,
        description: valid.description,
        regularPrice: valid.regularPrice,
        discountPrice: valid.discountPrice,
        stockQuantity: valid.stockQuantity,
        unit: valid.unit,
        images: valid.images,
        featured: valid.featured,
        availability: valid.availability,
        updatedAt: serverTimestamp(),
      });
      void logActivity(`Updated product "${valid.name}"`, 'Products');
      return existingId;
    } else {
      const ref = await addDoc(collection(db, 'products'), {
        name: valid.name,
        sku: valid.sku,
        category: valid.category,
        description: valid.description,
        regularPrice: valid.regularPrice,
        discountPrice: valid.discountPrice,
        stockQuantity: valid.stockQuantity,
        unit: valid.unit,
        images: valid.images,
        featured: valid.featured,
        availability: valid.availability,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity(`Added product "${valid.name}"`, 'Products');
      return ref.id;
    }
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, existingId ? `products/${existingId}` : 'products');
  }
}

export async function deleteProduct(id: string, name: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', id));
    void logActivity(`Deleted product "${name}"`, 'Products');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${id}`);
  }
}

export async function updateProductPricing(
  id: string,
  name: string,
  updates: {
    regularPrice: number;
    discountPrice: number;
    stockQuantity?: number;
    availability?: 'Available' | 'Out of Stock';
  }
): Promise<void> {
  const regularPrice = Math.max(0, Math.round((Number(updates.regularPrice) || 0) * 100) / 100);
  const rawDiscount = Math.max(0, Math.round((Number(updates.discountPrice) || 0) * 100) / 100);
  if (rawDiscount > regularPrice) {
    throw new Error('Discount price cannot exceed regular price.');
  }
  const payload: Record<string, unknown> = {
    regularPrice,
    discountPrice: rawDiscount,
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.stockQuantity === 'number' && Number.isFinite(updates.stockQuantity)) {
    const safeStock = Math.max(0, Math.round(updates.stockQuantity));
    payload.stockQuantity = safeStock;
    payload.availability = updates.availability ?? (safeStock > 0 ? 'Available' : 'Out of Stock');
  } else if (updates.availability) {
    payload.availability = updates.availability;
  }
  try {
    await updateDoc(doc(db, 'products', id), payload);
    void logActivity(`Updated price for "${name}" (${regularPrice})`, 'Products');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${id}`);
  }
}

export async function bulkUpdateProductPrices(
  items: Product[],
  updates: {
    regularPrice?: number;
    discountPrice?: number;
    stockQuantity?: number;
  }
): Promise<number> {
  if (items.length === 0) return 0;
  const hasReg = typeof updates.regularPrice === 'number' && Number.isFinite(updates.regularPrice);
  const hasDisc = typeof updates.discountPrice === 'number' && Number.isFinite(updates.discountPrice);
  const hasStock = typeof updates.stockQuantity === 'number' && Number.isFinite(updates.stockQuantity);
  if (!hasReg && !hasDisc && !hasStock) {
    throw new Error('Enter at least one price or stock value to apply.');
  }
  const safeReg = hasReg ? Math.max(0, Math.round(updates.regularPrice! * 100) / 100) : undefined;
  const safeDisc = hasDisc ? Math.max(0, Math.round(updates.discountPrice! * 100) / 100) : undefined;
  const safeStock = hasStock ? Math.max(0, Math.round(updates.stockQuantity!)) : undefined;

  try {
    const CHUNK = 50;
    for (let i = 0; i < items.length; i += CHUNK) {
      const batch = writeBatch(db);
      for (const item of items.slice(i, i + CHUNK)) {
        const effReg = safeReg !== undefined ? safeReg : Math.max(0, item.regularPrice || 0);
        const effDisc =
          safeDisc !== undefined
            ? Math.min(safeDisc, effReg)
            : Math.min(Math.max(0, item.discountPrice || 0), effReg);
        const patch: Record<string, unknown> = {
          regularPrice: effReg,
          discountPrice: effDisc,
          updatedAt: serverTimestamp(),
        };
        if (safeStock !== undefined) {
          patch.stockQuantity = safeStock;
          patch.availability = safeStock > 0 ? 'Available' : 'Out of Stock';
        }
        batch.update(doc(db, 'products', item.id), patch);
      }
      await batch.commit();
    }
    void logActivity(`Bulk updated pricing for ${items.length} products`, 'Products');
    return items.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function importPdfCatalogueProducts(
  existingProducts: Product[]
): Promise<{ added: number; skipped: number }> {
  const existingSkus = new Set(
    existingProducts
      .map((p) => (p.sku || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const toInsert = PDF_CATALOGUE_PRODUCTS.filter(
    (p) => !existingSkus.has(p.sku.trim().toLowerCase())
  );
  const skipped = PDF_CATALOGUE_PRODUCTS.length - toInsert.length;
  if (toInsert.length === 0) {
    return { added: 0, skipped };
  }

  try {
    const CHUNK = 25;
    for (let i = 0; i < toInsert.length; i += CHUNK) {
      const batch = writeBatch(db);
      for (const item of toInsert.slice(i, i + CHUNK)) {
        const valid = productSchema.parse(item);
        const ref = doc(collection(db, 'products'));
        batch.set(ref, {
          name: valid.name,
          sku: valid.sku,
          category: valid.category,
          description: valid.description,
          regularPrice: valid.regularPrice,
          discountPrice: valid.discountPrice,
          stockQuantity: valid.stockQuantity,
          unit: valid.unit,
          images: valid.images,
          featured: valid.featured,
          availability: valid.availability,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    void logActivity(`Imported ${toInsert.length} PDF catalogue products`, 'Products');
    return { added: toInsert.length, skipped };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function adjustInventoryStock(
  itemType: 'Plant' | 'Product',
  itemId: string,
  itemName: string,
  newQuantity: number
): Promise<void> {
  const col = itemType === 'Plant' ? 'plants' : 'products';
  const safeQty = Math.max(0, Math.round(newQuantity));
  try {
    await updateDoc(doc(db, col, itemId), {
      stockQuantity: safeQty,
      availability: safeQty > 0 ? 'Available' : 'Out of Stock',
      updatedAt: serverTimestamp(),
    });
    void logActivity(`Set stock for "${itemName}" to ${safeQty}`, 'Inventory');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${col}/${itemId}`);
  }
}

export async function recordPurchaseAndRestock(params: {
  itemType: 'Plant' | 'Product';
  itemId: string;
  itemName: string;
  currentStock: number;
  supplier: string;
  quantity: number;
  unitCost: number;
  purchaseDate: string;
  notes: string;
}): Promise<void> {
  const qty = Math.max(1, Math.round(params.quantity));
  const totalCost = Math.round(qty * params.unitCost * 100) / 100;
  const col = params.itemType === 'Plant' ? 'plants' : 'products';
  try {
    const batch = writeBatch(db);
    const recRef = doc(collection(db, 'purchase_records'));
    batch.set(recRef, {
      itemType: params.itemType,
      itemId: params.itemId,
      itemName: params.itemName.slice(0, 140),
      supplier: params.supplier.slice(0, 120),
      quantity: qty,
      unitCost: params.unitCost,
      totalCost,
      purchaseDate: params.purchaseDate || todayIsoDate(),
      notes: params.notes.slice(0, 500),
      createdAt: serverTimestamp(),
    });
    const newStock = params.currentStock + qty;
    batch.update(doc(db, col, params.itemId), {
      stockQuantity: newStock,
      availability: 'Available',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    void logActivity(`Restocked +${qty} ${params.itemName}`, 'Inventory');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'purchase_records');
  }
}

export async function saveService(
  input: z.input<typeof serviceSchema>,
  existingId?: string
): Promise<string> {
  const valid = serviceSchema.parse(input);
  try {
    if (existingId) {
      await updateDoc(doc(db, 'services', existingId), {
        title: valid.title,
        description: valid.description,
        startingPrice: valid.startingPrice,
        pricingUnit: valid.pricingUnit,
        packages: valid.packages,
        imageUrl: valid.imageUrl,
        videoUrl: valid.videoUrl,
        enabled: valid.enabled,
        featured: valid.featured,
        sortOrder: valid.sortOrder,
        updatedAt: serverTimestamp(),
      });
      void logActivity(`Updated service "${valid.title}"`, 'Services');
      return existingId;
    } else {
      const ref = await addDoc(collection(db, 'services'), {
        title: valid.title,
        description: valid.description,
        startingPrice: valid.startingPrice,
        pricingUnit: valid.pricingUnit,
        packages: valid.packages,
        imageUrl: valid.imageUrl,
        videoUrl: valid.videoUrl,
        enabled: valid.enabled,
        featured: valid.featured,
        views: 0,
        sortOrder: valid.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity(`Added service "${valid.title}"`, 'Services');
      return ref.id;
    }
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, existingId ? `services/${existingId}` : 'services');
  }
}

export async function deleteService(id: string, title: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'services', id));
    void logActivity(`Deleted service "${title}"`, 'Services');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `services/${id}`);
  }
}

export async function saveProject(
  input: z.input<typeof projectSchema>,
  existingId?: string
): Promise<string> {
  const valid = projectSchema.parse(input);
  try {
    if (existingId) {
      await updateDoc(doc(db, 'projects', existingId), {
        title: valid.title,
        description: valid.description,
        category: valid.category,
        location: valid.location,
        imageUrl: valid.imageUrl,
        beforeImageUrl: valid.beforeImageUrl,
        afterImageUrl: valid.afterImageUrl,
        videoUrl: valid.videoUrl,
        published: valid.published,
        completedDate: valid.completedDate,
        updatedAt: serverTimestamp(),
      });
      void logActivity(`Updated project "${valid.title}"`, 'Gallery');
      return existingId;
    } else {
      const ref = await addDoc(collection(db, 'projects'), {
        title: valid.title,
        description: valid.description,
        category: valid.category,
        location: valid.location,
        imageUrl: valid.imageUrl,
        beforeImageUrl: valid.beforeImageUrl,
        afterImageUrl: valid.afterImageUrl,
        videoUrl: valid.videoUrl,
        published: valid.published,
        completedDate: valid.completedDate,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity(`Added project "${valid.title}"`, 'Gallery');
      return ref.id;
    }
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, existingId ? `projects/${existingId}` : 'projects');
  }
}

export async function deleteProject(id: string, title: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projects', id));
    void logActivity(`Deleted project "${title}"`, 'Gallery');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `projects/${id}`);
  }
}

export async function submitPublicEnquiry(input: z.input<typeof enquirySchema>): Promise<string> {
  const valid = enquirySchema.parse(input);
  try {
    const ref = await addDoc(collection(db, 'enquiries'), {
      customerName: valid.customerName,
      phone: valid.phone,
      email: valid.email,
      location: valid.location,
      requiredService: valid.requiredService,
      projectDescription: valid.projectDescription,
      status: 'New',
      notes: '',
      assignedTo: '',
      enquiryDate: todayIsoDate(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'enquiries');
  }
}

export async function updateEnquiry(
  id: string,
  updates: {
    status: (typeof ENQUIRY_STATUSES)[number];
    notes: string;
    assignedTo: string;
  },
  customerName: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'enquiries', id), {
      status: updates.status,
      notes: updates.notes.slice(0, 2000),
      assignedTo: updates.assignedTo.slice(0, 120),
      updatedAt: serverTimestamp(),
    });
    void logActivity(`Updated enquiry for ${customerName} (${updates.status})`, 'Enquiries');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `enquiries/${id}`);
  }
}

export async function deleteEnquiry(id: string, customerName: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'enquiries', id));
    void logActivity(`Deleted enquiry for ${customerName}`, 'Enquiries');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `enquiries/${id}`);
  }
}

export async function placeCustomerOrder(
  input: z.input<typeof orderSchema>
): Promise<{
  id: string;
  orderNumber: string;
  subtotal: number;
  discountSavings: number;
  deliveryFee: number;
  totalAmount: number;
  hasQuoteItems: boolean;
  orderDate: string;
}> {
  const valid = orderSchema.parse(input);
  const items = valid.items.map((it) => {
    const safeUnitPrice = it.priceOnRequest ? 0 : Math.max(0, Math.round(it.unitPrice * 100) / 100);
    const safeRegPrice = it.priceOnRequest
      ? 0
      : Math.max(safeUnitPrice, Math.round(it.regularPrice * 100) / 100);
    return {
      itemId: it.itemId,
      itemType: it.itemType,
      name: it.name,
      variantLabel: it.variantLabel || '',
      imageUrl: it.imageUrl,
      unit: it.unit || 'Unit',
      quantity: it.quantity,
      unitPrice: safeUnitPrice,
      regularPrice: safeRegPrice,
      total: Math.round(safeUnitPrice * it.quantity * 100) / 100,
      priceOnRequest: it.priceOnRequest,
    };
  });

  const subtotal = Math.round(items.reduce((sum, it) => sum + it.total, 0) * 100) / 100;
  const mrpTotal = Math.round(items.reduce((sum, it) => sum + it.regularPrice * it.quantity, 0) * 100) / 100;
  const discountSavings = Math.max(0, Math.round((mrpTotal - subtotal) * 100) / 100);
  const hasQuoteItems = items.some((it) => it.priceOnRequest);
  const deliveryFee = subtotal === 0 || subtotal >= 1500 ? 0 : 149;
  const totalAmount = Math.round((subtotal + deliveryFee) * 100) / 100;
  const suffix = String(Math.floor(100000 + Math.random() * 900000));
  const orderNumber = `${valid.orderType === 'Bulk / Corporate' ? 'RS-CORP' : 'RS-ORD'}-${suffix}`;
  const orderDate = todayIsoDate();

  try {
    const ref = await addDoc(collection(db, 'orders'), {
      orderNumber,
      orderType: valid.orderType,
      companyName: valid.companyName,
      gstNumber: valid.gstNumber,
      customerName: valid.customerName,
      customerPhone: valid.customerPhone,
      customerEmail: valid.customerEmail,
      deliveryAddress: valid.deliveryAddress,
      city: valid.city,
      pincode: valid.pincode,
      items,
      paymentMethod: valid.paymentMethod,
      subtotal,
      discountSavings,
      deliveryFee,
      totalAmount,
      hasQuoteItems,
      status: 'Pending',
      notes: '',
      orderDate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: ref.id,
      orderNumber,
      subtotal,
      discountSavings,
      deliveryFee,
      totalAmount,
      hasQuoteItems,
      orderDate,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'orders');
  }
}

export async function updateOrderStatus(
  id: string,
  orderNumber: string,
  status: (typeof ORDER_STATUSES)[number],
  notes: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', id), {
      status,
      notes: notes.slice(0, 1500),
      updatedAt: serverTimestamp(),
    });
    void logActivity(`Updated order ${orderNumber} to ${status}`, 'Orders');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${id}`);
  }
}

export async function updateOrderItems(
  id: string,
  orderNumber: string,
  rawItems: z.input<typeof orderSchema>['items']
): Promise<{
  items: CustomerOrder['items'];
  subtotal: number;
  discountSavings: number;
  deliveryFee: number;
  totalAmount: number;
  hasQuoteItems: boolean;
}> {
  const validItems = orderSchema.shape.items.parse(rawItems);
  const items = validItems.map((it) => {
    const safeUnitPrice = it.priceOnRequest ? 0 : Math.max(0, Math.round(it.unitPrice * 100) / 100);
    const safeRegPrice = it.priceOnRequest
      ? 0
      : Math.max(safeUnitPrice, Math.round(it.regularPrice * 100) / 100);
    return {
      itemId: it.itemId,
      itemType: it.itemType,
      name: it.name,
      variantLabel: it.variantLabel || '',
      imageUrl: it.imageUrl || '',
      unit: it.unit || 'Plant',
      quantity: it.quantity,
      unitPrice: safeUnitPrice,
      regularPrice: safeRegPrice,
      total: Math.round(safeUnitPrice * it.quantity * 100) / 100,
      priceOnRequest: it.priceOnRequest,
    };
  });

  const subtotal = Math.round(items.reduce((sum, it) => sum + it.total, 0) * 100) / 100;
  const mrpTotal = Math.round(items.reduce((sum, it) => sum + it.regularPrice * it.quantity, 0) * 100) / 100;
  const discountSavings = Math.max(0, Math.round((mrpTotal - subtotal) * 100) / 100);
  const hasQuoteItems = items.some((it) => it.priceOnRequest);
  const deliveryFee = subtotal === 0 || subtotal >= 1500 ? 0 : 149;
  const totalAmount = Math.round((subtotal + deliveryFee) * 100) / 100;

  try {
    await updateDoc(doc(db, 'orders', id), {
      items,
      subtotal,
      discountSavings,
      deliveryFee,
      totalAmount,
      hasQuoteItems,
      updatedAt: serverTimestamp(),
    });
    void logActivity(`Updated plants/items in order ${orderNumber}`, 'Orders');
    return { items, subtotal, discountSavings, deliveryFee, totalAmount, hasQuoteItems };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${id}`);
  }
}

export async function deleteOrder(id: string, orderNumber: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'orders', id));
    void logActivity(`Deleted order ${orderNumber}`, 'Orders');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `orders/${id}`);
  }
}

export async function saveSiteVisitSettings(
  input: z.input<typeof siteVisitSettingsSchema>
): Promise<void> {
  const valid = siteVisitSettingsSchema.parse(input);
  try {
    await setDoc(doc(db, 'site_visit_settings', 'main'), {
      enabled: valid.enabled,
      baseLocationAddress: valid.baseLocationAddress,
      baseLocationLat: Math.round(valid.baseLocationLat * 1000000) / 1000000,
      baseLocationLng: Math.round(valid.baseLocationLng * 1000000) / 1000000,
      freeRadiusKm: Math.round(valid.freeRadiusKm * 100) / 100,
      chargeMode: valid.chargeMode,
      chargeRate: Math.round(valid.chargeRate * 100) / 100,
      allowManualOverride: valid.allowManualOverride,
      policyNote: valid.policyNote,
      updatedAt: serverTimestamp(),
    });
    void logActivity('Updated site visit pricing & radius settings', 'Site Visits');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'site_visit_settings/main');
  }
}

export async function submitSiteVisitBooking(
  input: z.input<typeof siteVisitBookingSchema>
): Promise<{ id: string; bookingNumber: string }> {
  const valid = siteVisitBookingSchema.parse(input);
  const bookingNumber = `RS-SV-${String(Math.floor(100000 + Math.random() * 900000))}`;
  try {
    const ref = await addDoc(collection(db, 'site_visits'), {
      bookingNumber,
      customerName: valid.customerName,
      phone: valid.phone,
      siteAddress: valid.siteAddress,
      mapLocationLabel: valid.mapLocationLabel,
      mapLat: Math.round(valid.mapLat * 1000000) / 1000000,
      mapLng: Math.round(valid.mapLng * 1000000) / 1000000,
      pincode: valid.pincode,
      requiredService: valid.requiredService,
      preferredDate: valid.preferredDate,
      preferredTime: valid.preferredTime,
      baseAddressUsed: valid.baseAddressUsed,
      distanceKm: Math.round(valid.distanceKm * 100) / 100,
      durationText: valid.durationText,
      freeRadiusKm: Math.round(valid.freeRadiusKm * 100) / 100,
      isFreeVisit: valid.isFreeVisit,
      chargeMode: valid.chargeMode,
      chargeRate: Math.round(valid.chargeRate * 100) / 100,
      calculatedCharge: Math.round(valid.calculatedCharge * 100) / 100,
      finalCharge: Math.round(valid.finalCharge * 100) / 100,
      manualOverride: false,
      chargeApproved: false,
      status: 'Pending',
      adminNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: ref.id, bookingNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'site_visits');
  }
}

export async function updateSiteVisitBooking(
  id: string,
  bookingNumber: string,
  updates: {
    finalCharge: number;
    manualOverride: boolean;
    chargeApproved: boolean;
    status: SiteVisitStatus;
    adminNotes: string;
    preferredDate: string;
    preferredTime: string;
  }
): Promise<void> {
  if (!SITE_VISIT_STATUSES.includes(updates.status)) {
    throw new Error('Invalid site visit status.');
  }
  const safeFinalCharge = Math.max(0, Math.round((Number(updates.finalCharge) || 0) * 100) / 100);
  try {
    await updateDoc(doc(db, 'site_visits', id), {
      finalCharge: safeFinalCharge,
      manualOverride: Boolean(updates.manualOverride),
      chargeApproved: Boolean(updates.chargeApproved),
      status: updates.status,
      adminNotes: updates.adminNotes.slice(0, 1500),
      preferredDate: updates.preferredDate.slice(0, 40),
      preferredTime: updates.preferredTime.slice(0, 60),
      updatedAt: serverTimestamp(),
    });
    void logActivity(`Updated site visit ${bookingNumber} (${updates.status})`, 'Site Visits');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `site_visits/${id}`);
  }
}

export async function deleteSiteVisitBooking(id: string, bookingNumber: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'site_visits', id));
    void logActivity(`Deleted site visit ${bookingNumber}`, 'Site Visits');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `site_visits/${id}`);
  }
}

export async function saveQuotation(
  input: z.input<typeof quotationSchema>,
  existingId?: string
): Promise<string> {
  const valid = quotationSchema.parse(input);
  const itemsTotal = valid.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const subtotal = Math.round((itemsTotal + valid.labourCharges + valid.transportationCharges + valid.additionalCosts) * 100) / 100;
  const gstAmount = Math.round(((subtotal * valid.gstPercent) / 100) * 100) / 100;
  const finalAmount = Math.round((subtotal + gstAmount) * 100) / 100;

  const payload = {
    quoteNumber: valid.quoteNumber,
    customerName: valid.customerName,
    customerPhone: valid.customerPhone,
    customerEmail: valid.customerEmail,
    customerLocation: valid.customerLocation,
    items: valid.items.map((it) => ({
      name: it.name,
      type: it.type,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      total: Math.round(it.quantity * it.unitPrice * 100) / 100,
    })),
    labourCharges: valid.labourCharges,
    transportationCharges: valid.transportationCharges,
    additionalCosts: valid.additionalCosts,
    gstPercent: valid.gstPercent,
    subtotal,
    gstAmount,
    finalAmount,
    status: valid.status,
    notes: valid.notes,
    validUntil: valid.validUntil,
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'quotations', existingId), payload);
      void logActivity(`Updated quotation ${valid.quoteNumber}`, 'Quotations');
      return existingId;
    } else {
      const ref = await addDoc(collection(db, 'quotations'), {
        ...payload,
        createdAt: serverTimestamp(),
      });
      void logActivity(`Created quotation ${valid.quoteNumber}`, 'Quotations');
      return ref.id;
    }
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, existingId ? `quotations/${existingId}` : 'quotations');
  }
}

export async function deleteQuotation(id: string, quoteNumber: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'quotations', id));
    void logActivity(`Deleted quotation ${quoteNumber}`, 'Quotations');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `quotations/${id}`);
  }
}

export async function saveSiteContent(content: Omit<SiteContent, 'updatedAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'site_content', 'main'), {
      heroHeading: content.heroHeading.slice(0, 180),
      heroSubheading: content.heroSubheading.slice(0, 400),
      heroBannerUrl: isSafeUrl(content.heroBannerUrl) ? content.heroBannerUrl.slice(0, 600) : '',
      companyDescription: content.companyDescription.slice(0, 1500),
      aboutTitle: content.aboutTitle.slice(0, 160),
      aboutBody: content.aboutBody.slice(0, 3000),
      contactPhone: content.contactPhone.slice(0, 30),
      whatsappNumber: content.whatsappNumber.slice(0, 30),
      contactEmail: content.contactEmail.slice(0, 160),
      businessAddress: content.businessAddress.slice(0, 300),
      instagramUrl: isSafeUrl(content.instagramUrl) ? content.instagramUrl.slice(0, 300) : '',
      facebookUrl: isSafeUrl(content.facebookUrl) ? content.facebookUrl.slice(0, 300) : '',
      youtubeUrl: isSafeUrl(content.youtubeUrl) ? content.youtubeUrl.slice(0, 300) : '',
      businessName: content.businessName.slice(0, 120),
      gstNumber: content.gstNumber.slice(0, 40),
      defaultGstPercent: Math.min(50, Math.max(0, Number(content.defaultGstPercent) || 0)),
      currencySymbol: (content.currencySymbol || '₹').slice(0, 8),
      yearsExperience: content.yearsExperience.slice(0, 20),
      completedGardens: content.completedGardens.slice(0, 20),
      updatedAt: serverTimestamp(),
    });
    void logActivity('Updated website content & settings', 'Content');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'site_content/main');
  }
}

export async function saveTestimonial(input: {
  clientName: string;
  clientRole: string;
  quote: string;
  projectType: string;
}): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'testimonials'), {
      clientName: input.clientName.trim().slice(0, 100),
      clientRole: input.clientRole.trim().slice(0, 120),
      quote: input.quote.trim().slice(0, 800),
      projectType: input.projectType.trim().slice(0, 100),
      createdAt: serverTimestamp(),
    });
    void logActivity(`Added testimonial from ${input.clientName}`, 'Content');
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'testimonials');
  }
}

export async function deleteTestimonial(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'testimonials', id));
    void logActivity('Deleted testimonial', 'Content');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `testimonials/${id}`);
  }
}

export async function addAdminStaff(input: {
  uid: string;
  email: string;
  name: string;
  role: 'Owner' | 'Manager' | 'Staff';
}): Promise<void> {
  try {
    await setDoc(doc(db, 'admins', input.uid.trim()), {
      uid: input.uid.trim(),
      email: input.email.trim(),
      name: input.name.trim(),
      role: input.role,
      createdAt: serverTimestamp(),
    });
    void logActivity(`Added admin user ${input.email}`, 'Settings');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins/${input.uid}`);
  }
}

export async function removeAdminStaff(uid: string, email: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admins', uid));
    void logActivity(`Removed admin user ${email}`, 'Settings');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
  }
}

// ---------- Explicit Admin-Triggered Starter Seeding (<= 10 docs per pack) ----------

export async function seedStarterCatalog(pack: 'plants' | 'products' | 'services' | 'projects' | 'content'): Promise<number> {
  try {
    const batch = writeBatch(db);
    let count = 0;

    if (pack === 'plants') {
      for (const p of INITIAL_STARTER_PLANTS) {
        const ref = doc(collection(db, 'plants'));
        batch.set(ref, { ...p, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        count++;
      }
    } else if (pack === 'products') {
      for (const p of INITIAL_STARTER_PRODUCTS) {
        const ref = doc(collection(db, 'products'));
        batch.set(ref, { ...p, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        count++;
      }
    } else if (pack === 'services') {
      for (const s of INITIAL_STARTER_SERVICES) {
        const ref = doc(collection(db, 'services'));
        batch.set(ref, { ...s, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        count++;
      }
    } else if (pack === 'projects') {
      for (const pr of INITIAL_STARTER_PROJECTS) {
        const ref = doc(collection(db, 'projects'));
        batch.set(ref, { ...pr, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        count++;
      }
    } else if (pack === 'content') {
      batch.set(doc(db, 'site_content', 'main'), {
        ...DEFAULT_SITE_CONTENT,
        updatedAt: serverTimestamp(),
      });
      count++;
      for (const t of INITIAL_STARTER_TESTIMONIALS) {
        const ref = doc(collection(db, 'testimonials'));
        batch.set(ref, { ...t, createdAt: serverTimestamp() });
        count++;
      }
    }

    await batch.commit();
    void logActivity(`Loaded starter ${pack} (${count} records)`, 'Settings');
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, pack);
  }
}
