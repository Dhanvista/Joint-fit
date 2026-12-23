/**
 * Aaryogyawell Storefront Defaults
 * Live products, reviews, stock count, and store offer settings load automatically
 * from Firebase Firestore 24/7. Values below act as instant initial defaults before sync.
 */
window.AARYOGYAWELL_CONFIG = {
  brandName: "Aaryogyawell",
  productName: "Aaryogyawell Joint Pain Oil",
  productVolume: "100 ml",

  whatsappNumber: "917268985553",
  whatsappMessage: "नमस्ते Aaryogyawell टीम, मुझे Joint Pain Oil के बारे में जानकारी / ऑर्डर चाहिए।",

  supportEmail: "contact@aarogyawell.com",
  companyAddress: "India",

  announcementText: "🎁 हर Online Full Payment पर ₹999 की एक्यूप्रेशर स्लीपर बिल्कुल FREE!",
  remainingStock: 11,
  countdownMinutes: 15,

  // Default flagship packs (synced from Firestore `products` collection)
  packs: [
    {
      id: "joint-pain-oil-1",
      name: "Aaryogyawell Joint Pain Oil",
      label: "1 Bottle (100 ml) — ट्रायल पैक",
      shortLabel: "Aaryogyawell Joint Pain Oil (1 Bottle)",
      quantity: 1,
      mrp: 2999,
      price: 2799,
      badge: "Free Delivery + COD",
      volume: "100 ml",
      image: "images/product-bottle.jpg",
      featured: true,
      active: true
    },
    {
      id: "joint-pain-oil-2",
      name: "Aaryogyawell Joint Pain Oil (Combo)",
      label: "2 Bottles (200 ml) — बेस्ट वैल्यू पैक",
      shortLabel: "Aaryogyawell Joint Pain Oil (2 Bottles)",
      quantity: 2,
      mrp: 5998,
      price: 4999,
      badge: "₹999 की अतिरिक्त बचत",
      volume: "200 ml",
      image: "images/product-bottle.jpg",
      featured: false,
      active: true
    }
  ],

  freeGift: {
    name: "Acupressure Health Slipper",
    value: 999
  }
};
