/**
 * ArogyaWell Healthcare — JointFix (30 Capsules) Storefront Defaults
 * Live products, reviews, stock count, content, images & payment settings
 * sync automatically from Firebase Cloud Firestore 24/7.
 */
window.AARYOGYAWELL_CONFIG = {
  brandName: "ArogyaWell Healthcare",
  productName: "JointFix – Advanced Joint Support",
  productVolume: "30 Capsules",

  whatsappNumber: "917268985553",
  whatsappMessage: "नमस्ते ArogyaWell टीम, मुझे JointFix (30 Capsules) के बारे में जानकारी / ऑर्डर चाहिए।",

  supportEmail: "contact@aarogyawell.com",
  companyAddress: "Rishikesh, Uttarakhand - 249201, India",

  announcementText: "🎁 हर Online Full Payment पर ₹999 की Acupressure Health Slipper बिल्कुल FREE!",
  remainingStock: 11,
  countdownMinutes: 15,

  // Default flagship packs (MRP ₹2,499 printed on bottle — editable in Admin Panel)
  packs: [
    {
      id: "jointfix-cap-1",
      name: "JointFix – Advanced Joint Support",
      label: "1 Bottle (30 Capsules) — ट्रायल पैक",
      shortLabel: "JointFix (30 Capsules — 1 Bottle)",
      quantity: 1,
      mrp: 2499,
      price: 1999,
      badge: "Free Delivery + COD",
      volume: "30 Capsules",
      image: "images/product-bottle.jpg",
      featured: true,
      active: true
    },
    {
      id: "jointfix-cap-2",
      name: "JointFix – Advanced Joint Support (Combo)",
      label: "2 Bottles (60 Capsules) — बेस्ट वैल्यू पैक",
      shortLabel: "JointFix (60 Capsules — 2 Bottles)",
      quantity: 2,
      mrp: 4998,
      price: 3499,
      badge: "₹1,499 की अतिरिक्त बचत",
      volume: "60 Capsules",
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
