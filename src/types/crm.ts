import { Timestamp } from 'firebase/firestore';

export const ADMIN_OWNER_EMAIL = 'chalamalasettisaipraveen07@gmail.com';

export const STUDIO_IMAGES = {
  heroVilla: '/src/assets/images/hero_landscape_villa_1798104242208.jpg',
  greenWall: '/src/assets/images/service_green_wall_1798104241728.jpg',
  dripIrrigation: '/src/assets/images/service_drip_irrigation_1798104241476.jpg',
  fiddleLeaf: '/src/assets/images/plant_fiddle_leaf_1798104240989.jpg',
  arecaPalm: '/src/assets/images/plant_areca_palm_1798104241104.jpg',
  terraceGarden: '/src/assets/images/project_terrace_garden_1798104241886.jpg',
  monsteraFoliage: '/src/assets/images/prod_monstera_foliage_1798361846567.jpg',
  floweringHibiscus: '/src/assets/images/prod_flowering_hibiscus_1798361847880.jpg',
  aglaonemaColor: '/src/assets/images/prod_aglaonema_color_1798361847646.jpg',
  succulentsAloe: '/src/assets/images/prod_succulents_aloe_1798361848965.jpg',
  herbsTulasi: '/src/assets/images/prod_herbs_tulasi_1798361847185.jpg',
  palmsTopiary: '/src/assets/images/prod_palms_topiary_1798361848282.jpg',
  gardenMaintenance: '/src/assets/images/service_garden_maintenance_1798394707441.jpg',
  grassCutting: '/src/assets/images/service_grass_cutting_1798394707545.jpg',
  pestControl: '/src/assets/images/service_pest_control_1798394711319.jpg',
} as const;

export const STUDIO_IMAGE_LIBRARY = [
  { label: 'Garden Maintenance Pro', url: STUDIO_IMAGES.gardenMaintenance },
  { label: 'Grass Cutting & Lawn Care', url: STUDIO_IMAGES.grassCutting },
  { label: 'Eco Pest Control Care', url: STUDIO_IMAGES.pestControl },
  { label: 'Monstera & Foliage', url: STUDIO_IMAGES.monsteraFoliage },
  { label: 'Hibiscus & Ixora', url: STUDIO_IMAGES.floweringHibiscus },
  { label: 'Aglaonema & Anthurium', url: STUDIO_IMAGES.aglaonemaColor },
  { label: 'Snake, Aloe & Jade', url: STUDIO_IMAGES.succulentsAloe },
  { label: 'Tulsi & Mint Herbs', url: STUDIO_IMAGES.herbsTulasi },
  { label: 'Topiary, Bamboo & Palm', url: STUDIO_IMAGES.palmsTopiary },
  { label: 'Villa Courtyard Hero', url: STUDIO_IMAGES.heroVilla },
  { label: 'Living Green Wall', url: STUDIO_IMAGES.greenWall },
  { label: 'Drip Irrigation System', url: STUDIO_IMAGES.dripIrrigation },
  { label: 'Fiddle Leaf Fig', url: STUDIO_IMAGES.fiddleLeaf },
  { label: 'Areca Palm Planter', url: STUDIO_IMAGES.arecaPalm },
  { label: 'Rooftop Terrace Project', url: STUDIO_IMAGES.terraceGarden },
];

export const PLANT_CATEGORIES = [
  'Indoor Plants',
  'Outdoor Plants',
  'Flowering Plants',
  'Decorative Plants',
  'Palm Trees',
  'Fruit Plants',
  'Medicinal Plants',
  'Succulents',
  'Garden Plants',
  'Vertical Garden Plants',
] as const;

export type PlantCategory = (typeof PLANT_CATEGORIES)[number];

export const PRODUCT_CATEGORIES = [
  'Plants',
  'Gardening Equipment',
  'Fertilizers',
  'Soil & Potting Mixtures',
  'Garden Pots',
  'Irrigation Equipment',
  'Landscaping Materials',
  'Decorative Garden Products',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const ENQUIRY_STATUSES = [
  'New',
  'Contacted',
  'Quotation Sent',
  'Negotiation',
  'Confirmed',
  'Completed',
  'Cancelled',
] as const;

export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const QUOTATION_STATUSES = [
  'Draft',
  'Sent',
  'Approved',
  'Rejected',
  'Converted',
] as const;

export type QuotationStatus = (typeof QUOTATION_STATUSES)[number];

export interface AdminUser {
  id: string;
  uid: string;
  email: string;
  name: string;
  role: 'Owner' | 'Manager' | 'Staff';
  createdAt?: Timestamp;
}

export interface Plant {
  id: string;
  name: string;
  scientificName: string;
  category: PlantCategory;
  description: string;
  regularPrice: number;
  discountPrice: number;
  stockQuantity: number;
  size: string;
  careInstructions: string;
  sunlight: string;
  watering: string;
  images: string[];
  featured: boolean;
  availability: 'Available' | 'Out of Stock';
  views: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: ProductCategory;
  description: string;
  regularPrice: number;
  discountPrice: number;
  stockQuantity: number;
  unit: string;
  images: string[];
  featured: boolean;
  availability: 'Available' | 'Out of Stock';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ServiceItem {
  id: string;
  title: string;
  description: string;
  startingPrice: number;
  pricingUnit: string;
  packages: string[];
  imageUrl: string;
  videoUrl: string;
  enabled: boolean;
  featured: boolean;
  views: number;
  sortOrder: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ProjectItem {
  id: string;
  title: string;
  description: string;
  category: string;
  location: string;
  imageUrl: string;
  beforeImageUrl: string;
  afterImageUrl: string;
  videoUrl: string;
  published: boolean;
  completedDate: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Enquiry {
  id: string;
  customerName: string;
  phone: string;
  email: string;
  location: string;
  requiredService: string;
  projectDescription: string;
  status: EnquiryStatus;
  notes: string;
  assignedTo: string;
  enquiryDate: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface QuotationLineItem {
  name: string;
  type: 'Plant' | 'Product' | 'Service';
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Quotation {
  id: string;
  quoteNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerLocation: string;
  items: QuotationLineItem[];
  labourCharges: number;
  transportationCharges: number;
  additionalCosts: number;
  gstPercent: number;
  subtotal: number;
  gstAmount: number;
  finalAmount: number;
  status: QuotationStatus;
  notes: string;
  validUntil: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PurchaseRecord {
  id: string;
  itemType: 'Plant' | 'Product';
  itemId: string;
  itemName: string;
  supplier: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  purchaseDate: string;
  notes: string;
  createdAt?: Timestamp;
}

export interface SiteContent {
  heroHeading: string;
  heroSubheading: string;
  heroBannerUrl: string;
  companyDescription: string;
  aboutTitle: string;
  aboutBody: string;
  contactPhone: string;
  whatsappNumber: string;
  contactEmail: string;
  businessAddress: string;
  instagramUrl: string;
  facebookUrl: string;
  youtubeUrl: string;
  businessName: string;
  gstNumber: string;
  defaultGstPercent: number;
  currencySymbol: string;
  yearsExperience: string;
  completedGardens: string;
  updatedAt?: Timestamp;
}

export interface Testimonial {
  id: string;
  clientName: string;
  clientRole: string;
  quote: string;
  projectType: string;
  createdAt?: Timestamp;
}

export interface ActivityLog {
  id: string;
  action: string;
  module: string;
  actorEmail: string;
  createdAt?: Timestamp;
}

export const ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Packed',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = [
  'Cashfree Online (UPI / Card / NetBanking)',
  'Cash on Delivery',
  'UPI on Delivery',
  'Corporate Invoice / Quote',
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface OrderLineItem {
  itemId: string;
  itemType: 'Plant' | 'Product';
  name: string;
  variantLabel?: string;
  imageUrl: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  regularPrice: number;
  total: number;
  priceOnRequest: boolean;
}

export interface CustomerOrder {
  id: string;
  orderNumber: string;
  orderType: 'Retail' | 'Bulk / Corporate';
  companyName: string;
  gstNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  deliveryAddress: string;
  city: string;
  pincode: string;
  items: OrderLineItem[];
  paymentMethod: PaymentMethod;
  subtotal: number;
  discountSavings: number;
  deliveryFee: number;
  totalAmount: number;
  hasQuoteItems: boolean;
  status: OrderStatus;
  notes: string;
  orderDate: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const SITE_VISIT_STATUSES = [
  'Pending',
  'Approved',
  'Scheduled',
  'Completed',
  'Cancelled',
] as const;

export type SiteVisitStatus = (typeof SITE_VISIT_STATUSES)[number];

export const SITE_VISIT_TIME_SLOTS = [
  '9:00 AM – 11:00 AM',
  '11:00 AM – 1:00 PM',
  '2:00 PM – 4:00 PM',
  '4:00 PM – 6:00 PM',
] as const;

export type SiteVisitChargeMode = 'per_km' | 'fixed';

export interface SiteVisitSettings {
  enabled: boolean;
  baseLocationAddress: string;
  baseLocationLat: number;
  baseLocationLng: number;
  freeRadiusKm: number;
  chargeMode: SiteVisitChargeMode;
  chargeRate: number;
  allowManualOverride: boolean;
  policyNote: string;
  updatedAt?: Timestamp;
}

export interface SiteVisitBooking {
  id: string;
  bookingNumber: string;
  customerName: string;
  phone: string;
  siteAddress: string;
  mapLocationLabel: string;
  mapLat: number;
  mapLng: number;
  pincode: string;
  requiredService: string;
  preferredDate: string;
  preferredTime: string;
  baseAddressUsed: string;
  distanceKm: number;
  durationText: string;
  freeRadiusKm: number;
  isFreeVisit: boolean;
  chargeMode: SiteVisitChargeMode;
  chargeRate: number;
  calculatedCharge: number;
  finalCharge: number;
  manualOverride: boolean;
  chargeApproved: boolean;
  status: SiteVisitStatus;
  adminNotes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const DEFAULT_SITE_VISIT_SETTINGS: SiteVisitSettings = {
  enabled: true,
  baseLocationAddress: 'Plot 42, Botanical Avenue, Jubilee Hills, Hyderabad 500033',
  baseLocationLat: 0,
  baseLocationLng: 0,
  freeRadiusKm: 5,
  chargeMode: 'per_km',
  chargeRate: 0,
  allowManualOverride: true,
  policyNote:
    'Site visits within 5 km of our nursery base location are FREE. Beyond 5 km, additional road-distance charges apply as configured by RS Landscaping Services.',
};

export const DEFAULT_SITE_CONTENT: SiteContent = {
  businessName: 'RS Landscaping Services',
  heroHeading: 'Bringing nature closer to your home.',
  heroSubheading:
    'Residential courtyards, vertical green walls, automated drip irrigation, and healthy nursery-grown plants installed and maintained by one dedicated team.',
  heroBannerUrl: STUDIO_IMAGES.heroVilla,
  companyDescription:
    'RS Landscaping Services designs, supplies, and maintains residential gardens, commercial green walls, and terrace landscapes using climate-adapted nursery specimens.',
  aboutTitle: 'Rooted in botanical craft and engineered irrigation.',
  aboutBody:
    'From soil preparation and structural vertical frames to seasonal pruning and organic pest management, every landscape is built to thrive with low water consumption and long-term care. Our nursery stocks indoor foliage, architectural palms, flowering shrubs, and complete garden inputs so homeowners and builders source directly from growers.',
  contactPhone: '+91 98480 45210',
  whatsappNumber: '919848045210',
  contactEmail: 'hello@rslandscaping.in',
  businessAddress: 'Plot 42, Botanical Avenue, Jubilee Hills, Hyderabad 500033',
  instagramUrl: 'https://instagram.com',
  facebookUrl: 'https://facebook.com',
  youtubeUrl: 'https://youtube.com',
  gstNumber: '36AABCR1234F1Z5',
  defaultGstPercent: 18,
  currencySymbol: '₹',
  yearsExperience: '12+ Years',
  completedGardens: '280+ Gardens',
};

export const INITIAL_STARTER_PLANTS: Omit<Plant, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    name: 'Fiddle Leaf Fig',
    scientificName: 'Ficus lyrata',
    category: 'Indoor Plants',
    description:
      'Architectural broad-leaf specimen selected for bright living rooms, double-height foyers, and executive lobbies. Acclimated in our shaded nursery beds.',
    regularPrice: 2450,
    discountPrice: 1990,
    stockQuantity: 18,
    size: '4 ft potted',
    careInstructions: 'Wipe glossy leaves monthly with a damp cloth. Rotate planter every two weeks for even vertical growth.',
    sunlight: 'Bright indirect light',
    watering: 'Once every 7 days',
    images: [STUDIO_IMAGES.fiddleLeaf],
    featured: true,
    availability: 'Available',
    views: 142,
  },
  {
    name: 'Areca Palm Cluster',
    scientificName: 'Dypsis lutescens',
    category: 'Palm Trees',
    description:
      'Multi-stem air-purifying feather palm ideal for sunlit balconies, shaded patios, and minimalist indoor corners.',
    regularPrice: 1850,
    discountPrice: 1550,
    stockQuantity: 32,
    size: '5 ft potted',
    careInstructions: 'Trim yellowing lower fronds close to the base. Feed diluted organic liquid fertilizer once every 6 weeks.',
    sunlight: 'Filtered sun to bright shade',
    watering: 'Twice weekly in summer',
    images: [STUDIO_IMAGES.arecaPalm],
    featured: true,
    availability: 'Available',
    views: 198,
  },
  {
    name: 'Boston Vertical Fern',
    scientificName: 'Nephrolepis exaltata',
    category: 'Vertical Garden Plants',
    description:
      'Compact trailing fern cultivated specifically for hydroponic and modular felt green wall pockets with high humidity tolerance.',
    regularPrice: 320,
    discountPrice: 260,
    stockQuantity: 85,
    size: '6 in pocket',
    careInstructions: 'Keep root medium consistently damp without standing water. Mist foliage during dry heatwaves.',
    sunlight: 'Partial to full shade',
    watering: 'Daily drip misting',
    images: [STUDIO_IMAGES.greenWall],
    featured: true,
    availability: 'Available',
    views: 116,
  },
  {
    name: 'Star Jasmine Creeper',
    scientificName: 'Trachelospermum jasminoides',
    category: 'Flowering Plants',
    description:
      'Fragrant evergreen climber delivering clusters of white star-shaped blooms across pergolas, compound walls, and terrace railings.',
    regularPrice: 680,
    discountPrice: 540,
    stockQuantity: 24,
    size: '3 ft trellis',
    careInstructions: 'Guide fresh vines along wires after spring flowering and apply compost top-dressing.',
    sunlight: 'Full sun to partial shade',
    watering: '3 times weekly',
    images: [STUDIO_IMAGES.terraceGarden],
    featured: false,
    availability: 'Available',
    views: 88,
  },
  {
    name: 'Travertine Agave Duo',
    scientificName: 'Agave attenuata',
    category: 'Succulents',
    description:
      'Spineless sculptural rosette suited for dry architectural borders, courtyard gravel beds, and low-water contemporary gardens.',
    regularPrice: 1200,
    discountPrice: 980,
    stockQuantity: 7,
    size: '18 in spread',
    careInstructions: 'Plant strictly in fast-draining pumice-rich soil. Avoid overhead watering inside the crown.',
    sunlight: 'Full direct sunlight',
    watering: 'Every 10 to 14 days',
    images: [STUDIO_IMAGES.heroVilla],
    featured: false,
    availability: 'Available',
    views: 74,
  },
  {
    name: 'Dwarf Tulsi & Mint Herb Box',
    scientificName: 'Ocimum tenuiflorum',
    category: 'Medicinal Plants',
    description:
      'Kitchen-ready heirloom medicinal plants grown organically in coco-peat and vermicompost without synthetic pesticides.',
    regularPrice: 450,
    discountPrice: 380,
    stockQuantity: 42,
    size: '10 in planter',
    careInstructions: 'Pinch flower spikes lightly to encourage dense leafy branching throughout the year.',
    sunlight: 'Direct morning sun',
    watering: 'Every alternate day',
    images: [STUDIO_IMAGES.dripIrrigation],
    featured: false,
    availability: 'Available',
    views: 92,
  },
];

export const INITIAL_STARTER_PRODUCTS: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    name: 'Pro Drip Emitter Kit (50m)',
    sku: 'RS-IRR-050',
    category: 'Irrigation Equipment',
    description: 'UV-stabilized 16mm mainline with pressure-compensating drippers, filter valve, and brass faucet adapter.',
    regularPrice: 2800,
    discountPrice: 2350,
    stockQuantity: 22,
    unit: 'Kit',
    images: [STUDIO_IMAGES.dripIrrigation],
    featured: true,
    availability: 'Available',
  },
  {
    name: 'Matte Ceramic Cylinder Planter',
    sku: 'RS-POT-14W',
    category: 'Garden Pots',
    description: 'Hand-finished breathable off-white ceramic pot with drainage hole and recessed ceramic saucer.',
    regularPrice: 1650,
    discountPrice: 1390,
    stockQuantity: 14,
    unit: 'Piece',
    images: [STUDIO_IMAGES.fiddleLeaf],
    featured: true,
    availability: 'Available',
  },
  {
    name: 'Enriched Organic Potting Mix',
    sku: 'RS-SOIL-25',
    category: 'Soil & Potting Mixtures',
    description: 'Balanced blend of washed coco peat, aged vermicompost, perlite, and neem cake ready for indoor and terrace planters.',
    regularPrice: 720,
    discountPrice: 600,
    stockQuantity: 64,
    unit: '25 kg bag',
    images: [STUDIO_IMAGES.arecaPalm],
    featured: false,
    availability: 'Available',
  },
  {
    name: 'Neem Bio-Shield Tonic',
    sku: 'RS-FRT-001',
    category: 'Fertilizers',
    description: 'Cold-pressed organic neem concentrate for preventive leaf protection against mealybugs, aphids, and mites.',
    regularPrice: 490,
    discountPrice: 420,
    stockQuantity: 5,
    unit: '1 L bottle',
    images: [STUDIO_IMAGES.greenWall],
    featured: false,
    availability: 'Available',
  },
];

export const INITIAL_STARTER_SERVICES: Omit<ServiceItem, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    title: 'Garden Maintenance',
    description:
      'Scheduled care by trained horticulturists covering cleaning, pruning, soil nourishment, watering, and seasonal redesign.',
    startingPrice: 1200,
    pricingUnit: 'per visit',
    packages: [
      'Regular garden maintenance',
      'Garden cleaning',
      'Plant trimming and pruning',
      'Removal of dry leaves',
      'Plant watering',
      'Soil maintenance',
    ],
    imageUrl: STUDIO_IMAGES.gardenMaintenance,
    videoUrl: '',
    enabled: true,
    featured: true,
    views: 210,
    sortOrder: 1,
  },
  {
    title: 'Grass Cutting & Lawn Maintenance',
    description:
      'Book skilled lawn crews for crisp striped cuts, clean borders, weed control, turf levelling, or full lawn replacement.',
    startingPrice: 699,
    pricingUnit: 'per session',
    packages: [
      'Lawn grass cutting',
      'Grass trimming',
      'Lawn cleaning',
      'Weed removal',
      'Lawn levelling',
      'Grass replacement',
    ],
    imageUrl: STUDIO_IMAGES.grassCutting,
    videoUrl: '',
    enabled: true,
    featured: true,
    views: 286,
    sortOrder: 2,
  },
  {
    title: 'Green Wall Installation',
    description:
      'Architectural indoor and outdoor vertical gardens engineered with rust-free frames, moisture barriers, and modular pockets.',
    startingPrice: 950,
    pricingUnit: 'per sq. ft.',
    packages: [
      'Vertical garden installation',
      'Indoor green walls',
      'Outdoor green walls',
      'Artificial green walls',
      'Living plant wall installation',
      'Green wall maintenance',
    ],
    imageUrl: STUDIO_IMAGES.greenWall,
    videoUrl: '',
    enabled: true,
    featured: true,
    views: 312,
    sortOrder: 3,
  },
  {
    title: 'Drip Irrigation',
    description:
      'Zoned drip lines, emitters, timers, and clean pipe routing that cut water use while keeping every bed evenly hydrated.',
    startingPrice: 4500,
    pricingUnit: 'per zone',
    packages: [
      'Drip irrigation installation',
      'Automatic watering systems',
      'Garden irrigation setup',
      'Pipe installation',
      'Water-saving irrigation solutions',
      'Irrigation system maintenance',
    ],
    imageUrl: STUDIO_IMAGES.dripIrrigation,
    videoUrl: '',
    enabled: true,
    featured: true,
    views: 245,
    sortOrder: 4,
  },
  {
    title: 'Pest Control',
    description:
      'Targeted botanical protection against mealybugs, aphids, mites, termites, and fungal infections for healthy foliage.',
    startingPrice: 1499,
    pricingUnit: 'per visit',
    packages: [
      'Garden pest control',
      'Plant disease management',
      'Insect removal',
      'Plant protection treatments',
      'Preventive garden pest management',
    ],
    imageUrl: STUDIO_IMAGES.pestControl,
    videoUrl: '',
    enabled: true,
    featured: true,
    views: 164,
    sortOrder: 5,
  },
];

export const INITIAL_STARTER_PROJECTS: Omit<ProjectItem, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    title: 'Courtyard Villa Lawn & Living Wall',
    description:
      'Transformed a bare concrete courtyard into a layered tropical sanctuary with travertine walkways, turf lawns, and an irrigated 240 sq. ft. vertical wall.',
    category: 'Residential Courtyard',
    location: 'Jubilee Hills, Hyderabad',
    imageUrl: STUDIO_IMAGES.heroVilla,
    beforeImageUrl: STUDIO_IMAGES.arecaPalm,
    afterImageUrl: STUDIO_IMAGES.heroVilla,
    videoUrl: '',
    published: true,
    completedDate: '2026-09',
  },
  {
    title: 'Atrium Double-Height Green Wall',
    description:
      'Engineered an acoustic living wall hosting 1,400 acclimatized ferns and philodendrons with automated dusk lighting and silent drip recovery.',
    category: 'Green Wall',
    location: 'Financial District, Hyderabad',
    imageUrl: STUDIO_IMAGES.greenWall,
    beforeImageUrl: STUDIO_IMAGES.dripIrrigation,
    afterImageUrl: STUDIO_IMAGES.greenWall,
    videoUrl: '',
    published: true,
    completedDate: '2026-08',
  },
  {
    title: 'Skyline Penthouse Terrace Garden',
    description:
      'Designed custom timber pergola seating, low-voltage stone pathways, jasmine screening borders, and automated irrigation across 1,800 sq. ft.',
    category: 'Terrace Garden',
    location: 'Banjara Hills, Hyderabad',
    imageUrl: STUDIO_IMAGES.terraceGarden,
    beforeImageUrl: STUDIO_IMAGES.fiddleLeaf,
    afterImageUrl: STUDIO_IMAGES.terraceGarden,
    videoUrl: '',
    published: true,
    completedDate: '2026-10',
  },
];

export const INITIAL_STARTER_TESTIMONIALS: Omit<Testimonial, 'id' | 'createdAt'>[] = [
  {
    clientName: 'Ananya Reddy',
    clientRole: 'Homeowner, Jubilee Hills Villa',
    quote:
      'RS Landscaping turned our hot paved courtyard into a calm green space our family uses every morning. The automated drip system cut our watering time to zero.',
    projectType: 'Courtyard & Drip Irrigation',
  },
  {
    clientName: 'Vikram Deshmukh',
    clientRole: 'Facilities Director, Crestwood Offices',
    quote:
      'Our lobby green wall has stayed dense and vibrant for over a year with predictable monthly maintenance visits and zero disruption during office hours.',
    projectType: 'Commercial Green Wall',
  },
];
