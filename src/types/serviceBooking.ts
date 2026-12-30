import { Timestamp } from 'firebase/firestore';

export const SERVICE_BOOKING_STAGES = [
  'Booking Requested',
  'Booking Confirmed',
  'Worker Assigned',
  'Worker on the Way',
  'Work Started',
  'Work in Progress',
  'Work Completed',
  'Payment Completed',
] as const;

export type ServiceBookingStage = (typeof SERVICE_BOOKING_STAGES)[number];
export type ServiceBookingStatus = ServiceBookingStage | 'Cancelled';

export const ALL_SERVICE_BOOKING_STATUSES: ServiceBookingStatus[] = [
  ...SERVICE_BOOKING_STAGES,
  'Cancelled',
];

export const WORKER_ROLES = [
  'Grass Cutting Worker',
  'Garden Cleaning Worker',
  'Garden Maintenance Pro',
  'Plant Trimming Specialist',
  'Lawn Maintenance Worker',
  'Irrigation Technician',
  'Pest Control Expert',
] as const;

export type WorkerRole = (typeof WORKER_ROLES)[number];

export const BOOKING_DURATIONS = ['Hourly', 'Half-Day', 'Full-Day', 'Package'] as const;
export type BookingDuration = (typeof BOOKING_DURATIONS)[number];

export const BOOKING_FREQUENCIES = ['One-time', 'Weekly', 'Monthly'] as const;
export type BookingFrequency = (typeof BOOKING_FREQUENCIES)[number];

export const BOOKING_PAYMENT_STATUSES = ['Pending', 'Paid', 'Quote Required'] as const;
export type BookingPaymentStatus = (typeof BOOKING_PAYMENT_STATUSES)[number];

export const BOOKING_TIME_SLOTS = [
  '7:00 AM – 9:00 AM',
  '9:00 AM – 11:00 AM',
  '11:00 AM – 1:00 PM',
  '2:00 PM – 4:00 PM',
  '4:00 PM – 6:00 PM',
] as const;

export const SERVICE_IMAGES = {
  gardenMaintenance: '/src/assets/images/service_garden_maintenance_1798394707441.jpg',
  grassCutting: '/src/assets/images/service_grass_cutting_1798394707545.jpg',
  greenWall: '/src/assets/images/service_green_wall_1798104241728.jpg',
  dripIrrigation: '/src/assets/images/service_drip_irrigation_1798104241476.jpg',
  pestControl: '/src/assets/images/service_pest_control_1798394711319.jpg',
} as const;

export interface ServiceCatalogCategory {
  id: string;
  title: string;
  shortTitle: string;
  tagline: string;
  description: string;
  imageUrl: string;
  startingPrice: number;
  pricingUnit: string;
  subServices: string[];
  recommendedWorkerRole: WorkerRole;
  supportsRecurring: boolean;
  supportsWorkers: boolean;
}

export const CORE_SERVICE_CATEGORIES: ServiceCatalogCategory[] = [
  {
    id: 'garden-maintenance',
    title: 'Garden Maintenance',
    shortTitle: 'Maintenance',
    tagline: 'Keep your garden lush, tidy & thriving year-round.',
    description:
      'Scheduled care by trained horticulturists covering cleaning, pruning, soil nourishment, watering, and seasonal redesign.',
    imageUrl: SERVICE_IMAGES.gardenMaintenance,
    startingPrice: 1200,
    pricingUnit: 'per visit',
    subServices: [
      'Regular garden maintenance',
      'Garden cleaning',
      'Plant trimming and pruning',
      'Removal of dry leaves',
      'Plant watering',
      'Soil maintenance',
      'Garden redesign and maintenance',
    ],
    recommendedWorkerRole: 'Garden Maintenance Pro',
    supportsRecurring: true,
    supportsWorkers: true,
  },
  {
    id: 'grass-cutting',
    title: 'Grass Cutting & Lawn Maintenance',
    shortTitle: 'Lawn & Grass',
    tagline: 'Precision mowing, edging, levelling & weed care.',
    description:
      'Book skilled lawn crews for crisp striped cuts, clean borders, weed control, turf levelling, or full lawn replacement.',
    imageUrl: SERVICE_IMAGES.grassCutting,
    startingPrice: 699,
    pricingUnit: 'per session',
    subServices: [
      'Lawn grass cutting',
      'Grass trimming',
      'Lawn cleaning',
      'Weed removal',
      'Lawn levelling',
      'Grass replacement',
      'Complete lawn maintenance',
    ],
    recommendedWorkerRole: 'Grass Cutting Worker',
    supportsRecurring: true,
    supportsWorkers: true,
  },
  {
    id: 'green-wall',
    title: 'Green Wall Installation',
    shortTitle: 'Green Walls',
    tagline: 'Living & artificial vertical gardens for walls.',
    description:
      'Architectural indoor and outdoor vertical gardens engineered with rust-free frames, moisture barriers, and modular pockets.',
    imageUrl: SERVICE_IMAGES.greenWall,
    startingPrice: 950,
    pricingUnit: 'per sq. ft.',
    subServices: [
      'Vertical garden installation',
      'Indoor green walls',
      'Outdoor green walls',
      'Artificial green walls',
      'Living plant wall installation',
      'Green wall maintenance',
    ],
    recommendedWorkerRole: 'Garden Maintenance Pro',
    supportsRecurring: true,
    supportsWorkers: false,
  },
  {
    id: 'drip-irrigation',
    title: 'Drip Irrigation',
    shortTitle: 'Irrigation',
    tagline: 'Smart water-saving automatic watering systems.',
    description:
      'Zoned drip lines, emitters, timers, and clean pipe routing that cut water use while keeping every bed evenly hydrated.',
    imageUrl: SERVICE_IMAGES.dripIrrigation,
    startingPrice: 4500,
    pricingUnit: 'per zone',
    subServices: [
      'Drip irrigation installation',
      'Automatic watering systems',
      'Garden irrigation setup',
      'Pipe installation',
      'Water-saving irrigation solutions',
      'Irrigation system maintenance',
    ],
    recommendedWorkerRole: 'Irrigation Technician',
    supportsRecurring: true,
    supportsWorkers: false,
  },
  {
    id: 'pest-control',
    title: 'Pest Control',
    shortTitle: 'Pest Control',
    tagline: 'Eco-safe insect removal & plant disease care.',
    description:
      'Targeted botanical protection against mealybugs, aphids, mites, termites, and fungal infections for healthy foliage.',
    imageUrl: SERVICE_IMAGES.pestControl,
    startingPrice: 1499,
    pricingUnit: 'per visit',
    subServices: [
      'Garden pest control',
      'Plant disease management',
      'Insect removal',
      'Plant protection treatments',
      'Preventive garden pest management',
    ],
    recommendedWorkerRole: 'Pest Control Expert',
    supportsRecurring: true,
    supportsWorkers: false,
  },
];

export interface WorkerProfile {
  id: string;
  name: string;
  role: WorkerRole;
  experienceYears: number;
  hourlyRate: number;
  halfDayRate: number;
  fullDayRate: number;
  rating: number;
  completedJobs: number;
  available: boolean;
  skills: string[];
  avatarUrl: string;
  locationArea: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const INITIAL_STARTER_WORKERS: Omit<WorkerProfile, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    name: 'Ramesh Kumar',
    role: 'Grass Cutting Worker',
    experienceYears: 7,
    hourlyRate: 249,
    halfDayRate: 699,
    fullDayRate: 1199,
    rating: 4.9,
    completedJobs: 184,
    available: true,
    skills: ['Cordless Lawn Mowing', 'Edge Trimming', 'Weed Removal'],
    avatarUrl: SERVICE_IMAGES.grassCutting,
    locationArea: 'Jubilee Hills & Banjara Hills',
  },
  {
    name: 'Suresh Nayak',
    role: 'Garden Maintenance Pro',
    experienceYears: 9,
    hourlyRate: 299,
    halfDayRate: 849,
    fullDayRate: 1499,
    rating: 4.8,
    completedJobs: 226,
    available: true,
    skills: ['Pruning & Shaping', 'Soil Conditioning', 'Seasonal Planting'],
    avatarUrl: SERVICE_IMAGES.gardenMaintenance,
    locationArea: 'Gachibowli & Madhapur',
  },
  {
    name: 'Mahesh Reddy',
    role: 'Garden Cleaning Worker',
    experienceYears: 5,
    hourlyRate: 199,
    halfDayRate: 599,
    fullDayRate: 999,
    rating: 4.8,
    completedJobs: 132,
    available: true,
    skills: ['Dry Leaf Clearing', 'Bed Cleanup', 'Pot Repotting'],
    avatarUrl: SERVICE_IMAGES.gardenMaintenance,
    locationArea: 'Kondapur & Kukatpally',
  },
  {
    name: 'Kavitha Devi',
    role: 'Plant Trimming Specialist',
    experienceYears: 6,
    hourlyRate: 279,
    halfDayRate: 799,
    fullDayRate: 1349,
    rating: 4.9,
    completedJobs: 158,
    available: true,
    skills: ['Hedge Sculpting', 'Rose & Shrub Pruning', 'Bonsai Care'],
    avatarUrl: SERVICE_IMAGES.pestControl,
    locationArea: 'Jubilee Hills & Film Nagar',
  },
  {
    name: 'Prakash Rao',
    role: 'Lawn Maintenance Worker',
    experienceYears: 8,
    hourlyRate: 269,
    halfDayRate: 749,
    fullDayRate: 1299,
    rating: 4.7,
    completedJobs: 169,
    available: true,
    skills: ['Lawn Levelling', 'Turf Replacement', 'Fertilization'],
    avatarUrl: SERVICE_IMAGES.grassCutting,
    locationArea: 'Financial District & Manikonda',
  },
  {
    name: 'Venkatesh Goud',
    role: 'Irrigation Technician',
    experienceYears: 10,
    hourlyRate: 349,
    halfDayRate: 999,
    fullDayRate: 1799,
    rating: 4.9,
    completedJobs: 112,
    available: true,
    skills: ['Drip Line Setup', 'Auto Timers', 'Leak Repairs'],
    avatarUrl: SERVICE_IMAGES.dripIrrigation,
    locationArea: 'All Hyderabad Zones',
  },
];

export interface BookingStatusHistoryEntry {
  status: string;
  timestamp: string;
  note: string;
}

export interface ServiceBooking {
  id: string;
  bookingNumber: string;
  customerUid: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  bookingType: 'service' | 'worker';
  serviceId: string;
  serviceTitle: string;
  selectedSubServices: string[];
  workerRole: string;
  workerCount: number;
  durationType: BookingDuration;
  frequency: BookingFrequency;
  scheduledDate: string;
  scheduledTime: string;
  address: string;
  pincode: string;
  mapLocationLabel: string;
  distanceKm: number;
  isFreeSiteVisit: boolean;
  siteVisitCharge: number;
  estimatedAmount: number;
  finalAmount: number;
  paymentStatus: BookingPaymentStatus;
  paymentMethod: string;
  requestQuotation: boolean;
  photoUrls: string[];
  notes: string;
  assignedWorkerIds: string[];
  assignedWorkerNames: string[];
  status: ServiceBookingStatus;
  statusHistory: BookingStatusHistoryEntry[];
  adminNotes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ServiceReview {
  id: string;
  bookingId: string;
  bookingNumber: string;
  customerUid: string;
  customerName: string;
  serviceTitle: string;
  rating: number;
  comment: string;
  approved: boolean;
  createdAt?: Timestamp;
}

export interface SavedAddress {
  label: string;
  address: string;
  pincode: string;
  mapLocationLabel: string;
}

export interface CustomerProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  savedAddresses: SavedAddress[];
  updatedAt?: Timestamp;
}

export interface AppNotification {
  id: string;
  recipientUid: string;
  bookingId: string;
  bookingNumber: string;
  title: string;
  message: string;
  read: boolean;
  createdAt?: Timestamp;
}

export function estimateBookingPrice(params: {
  basePrice: number;
  bookingType: 'service' | 'worker';
  workerCount: number;
  durationType: BookingDuration;
  frequency: BookingFrequency;
  subServiceCount: number;
  siteVisitCharge: number;
  workerRates?: { hourlyRate: number; halfDayRate: number; fullDayRate: number };
}): {
  serviceBase: number;
  frequencyMultiplier: number;
  discountPercent: number;
  siteVisitCharge: number;
  totalEstimate: number;
} {
  const count = Math.max(1, Math.min(10, Math.round(params.workerCount || 1)));
  let unitBase = Math.max(0, params.basePrice || 0);

  if (params.bookingType === 'worker') {
    const rates = params.workerRates || { hourlyRate: 249, halfDayRate: 699, fullDayRate: 1199 };
    if (params.durationType === 'Hourly') unitBase = rates.hourlyRate * 2; // 2-hr min booking
    else if (params.durationType === 'Half-Day') unitBase = rates.halfDayRate;
    else if (params.durationType === 'Full-Day') unitBase = rates.fullDayRate;
    else unitBase = rates.fullDayRate;
  } else {
    const extraSub = Math.max(0, params.subServiceCount - 1) * Math.round(unitBase * 0.18);
    unitBase = unitBase + extraSub;
  }

  const serviceBase = Math.round(unitBase * count);
  let frequencyMultiplier = 1;
  let discountPercent = 0;
  if (params.frequency === 'Weekly') {
    frequencyMultiplier = 4;
    discountPercent = 10;
  } else if (params.frequency === 'Monthly') {
    frequencyMultiplier = 1;
    discountPercent = 15;
  }
  const discounted = Math.round(serviceBase * frequencyMultiplier * (1 - discountPercent / 100));
  const visitFee = Math.max(0, Math.round(params.siteVisitCharge || 0));
  return {
    serviceBase,
    frequencyMultiplier,
    discountPercent,
    siteVisitCharge: visitFee,
    totalEstimate: discounted + visitFee,
  };
}

export function doesServiceMatchCategory(serviceTitle: string, categoryId: string): boolean {
  const title = (serviceTitle || '').toLowerCase();
  const cat = (categoryId || '').toLowerCase();
  if (!title || !cat) return false;
  if (cat === 'garden-maintenance') {
    return title.includes('maintenance') || title.includes('garden cleaning') || title.includes('pruning');
  }
  if (cat === 'grass-cutting') {
    return title.includes('grass') || title.includes('lawn') || title.includes('mowing') || title.includes('turf');
  }
  if (cat === 'green-wall') {
    return title.includes('green wall') || title.includes('vertical garden');
  }
  if (cat === 'drip-irrigation') {
    return title.includes('drip') || title.includes('irrigation') || title.includes('watering');
  }
  if (cat === 'pest-control') {
    return title.includes('pest') || title.includes('disease') || title.includes('insect');
  }
  return title.includes(cat.replace(/-/g, ' '));
}

