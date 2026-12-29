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

  announcementText: "🔥 BUY 1 GET 1 FREE ऑफर! आज ही ऑर्डर करें JointFix (30 Capsules) — सीमित स्टॉक!",
  remainingStock: 11,
  countdownMinutes: 15,

  // Default Buy 1 Get 1 offer pricing (editable in Admin Panel)
  packs: [
    {
      id: "jointfix-bogo",
      name: "JointFix – Advanced Joint Support (Buy 1 Get 1)",
      label: "BUY 1 GET 1 FREE (2 × 30 Capsules)",
      shortLabel: "JointFix (30 Capsules) — BUY 1 GET 1 FREE",
      quantity: 1,
      mrp: 4980,
      price: 2490,
      badge: "BUY 1 GET 1 FREE • 50% बचत",
      volume: "30 Capsules × 2",
      image: "images/product-bottle.jpg",
      featured: true,
      active: true
    }
  ]
};
