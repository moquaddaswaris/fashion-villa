export type Lang = "EN" | "HI";
export type Role = "OWNER" | "MANAGER" | "TAILOR" | "CUSTOMER";

export const GARMENT_STAGES = [
  "ORDER_RECEIVED",
  "CUTTING",
  "STITCHING",
  "READY",
  "DELIVERED",
] as const;

export type GarmentStage = (typeof GARMENT_STAGES)[number];

export const STAGE_LABELS: Record<GarmentStage, { en: string; hi: string }> = {
  ORDER_RECEIVED: { en: "Received", hi: "ऑर्डर मिला" },
  CUTTING: { en: "Cutting", hi: "कटिंग" },
  STITCHING: { en: "Stitching", hi: "सिलाई" },
  READY: { en: "Ready", hi: "तैयार" },
  DELIVERED: { en: "Delivered", hi: "डिलीवर हो गया" },
};

const DICT = {
  brand: { EN: "StitchVilla", HI: "स्टिचविला" },
  shop: { EN: "Fashion Villa", HI: "फैशन विला" },
  dashboard: { EN: "Home", HI: "होम" },
  orders: { EN: "Orders", HI: "ऑर्डर" },
  newOrder: { EN: "New Order", HI: "नया ऑर्डर" },
  customers: { EN: "Customers", HI: "ग्राहक" },
  production: { EN: "Stitching Work", HI: "सिलाई काम" },
  fabric: { EN: "Customer Fabric", HI: "कपड़ा रिकॉर्ड" },
  billing: { EN: "Payments & Cash", HI: "पेमेंट व नकद" },
  appointments: { EN: "Bookings", HI: "बुकिंग" },
  catalogue: { EN: "Catalogue", HI: "कैटलॉग" },
  staff: { EN: "Staff & Salary", HI: "स्टाफ व वेतन" },
  reports: { EN: "Reports", HI: "रिपोर्ट्स" },
  settings: { EN: "Shop Settings", HI: "दुकान सेटिंग्स" },
  publicSite: { EN: "Public Website", HI: "पब्लिक वेबसाइट" },
  signOut: { EN: "Sign Out", HI: "लॉग आउट" },
  myTasks: { EN: "My Assigned Tasks", HI: "मेरे सिलाई कार्य" },
  delayed: { EN: "Delayed", HI: "विलंबित" },
  nextStage: { EN: "Advance Stage", HI: "अगला चरण" },
  reworkReason: { EN: "Rework Reason", HI: "रीवर्क कारण" },
  reportIssue: { EN: "Flag Issue", HI: "समस्या दर्ज करें" },
  measurements: { EN: "Measurements", HI: "नाप" },
  designNotes: { EN: "Design Notes", HI: "डिज़ाइन नोट्स" },
  todayCashUpi: { EN: "Today's Collection", HI: "आज का कलेक्शन" },
  pendingBalances: { EN: "Pending Balances", HI: "बकाया राशि" },
  openOrders: { EN: "Open Orders", HI: "चालू ऑर्डर" },
  readyForDelivery: { EN: "Ready for Pickup", HI: "तैयार ऑर्डर" },
} as const;

export type DictKey = keyof typeof DICT;

export function tr(key: DictKey, lang: Lang): string {
  return DICT[key][lang];
}
