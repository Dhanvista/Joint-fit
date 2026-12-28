/**
 * Aaryogya Wellness — Dedicated Admin Console Controller
 * Real-time 24/7 Firebase Auth + Cloud Firestore + SheetJS (.xlsx) Excel Export
 * Features: Orders Management, Products Manager, Reviews Manager, Live Store Settings
 */
import {
  db,
  auth,
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  writeBatch,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword
} from "../../js/firebase-init.js?v=6";

// ---------- Default Seed Data (JointFix – Advanced Joint Support, 30 Capsules) ----------
const DEFAULT_PRODUCTS = [
  {
    id: "jointfix-cap-1",
    name: "JointFix – Advanced Joint Support",
    label: "1 Bottle (30 Capsules) — ट्रायल पैक",
    shortLabel: "JointFix (30 Capsules — 1 Bottle)",
    volume: "30 Capsules",
    description: "ArogyaWell Healthcare का सुरक्षित व प्राकृतिक डाइटरी सप्लीमेंट — Supports Joint Health, Mobility & Reduces Inflammation.",
    quantity: 1,
    mrp: 2499,
    price: 1999,
    badge: "Free Delivery + COD",
    stock: 11,
    image: "images/product-bottle.jpg",
    sortOrder: 1,
    active: true
  },
  {
    id: "jointfix-cap-2",
    name: "JointFix – Advanced Joint Support (Combo)",
    label: "2 Bottles (60 Capsules) — बेस्ट वैल्यू पैक",
    shortLabel: "JointFix (60 Capsules — 2 Bottles)",
    volume: "60 Capsules",
    description: "2 बॉटल कॉम्बो पैक — बेहतर जोड़ों की सेहत और ₹1,499 की अतिरिक्त बचत के साथ।",
    quantity: 2,
    mrp: 4998,
    price: 3499,
    badge: "₹1,499 की अतिरिक्त बचत",
    stock: 25,
    image: "images/product-bottle.jpg",
    sortOrder: 2,
    active: true
  }
];

const DEFAULT_REVIEWS = [
  {
    id: "review-1",
    name: "रामेश्वर दयाल",
    rating: 5,
    text: "मेरे घुटनों में बहुत जकड़न रहती थी, सीढ़ियाँ चढ़ना मुश्किल था। JointFix कैप्सूल नियमित सुबह-शाम पानी के साथ लेने से बहुत आराम मिला है।",
    photoUrl: "images/review-bottle-1.jpg?v=6",
    verified: true,
    visible: true,
    sortOrder: 1
  },
  {
    id: "review-2",
    name: "सुशीला शर्मा",
    rating: 5,
    text: "सुबह उठते समय जोड़ों की सूजन और अकड़न बहुत रहती थी। JointFix के 30 Capsules का कोर्स शुरू करने के बाद रोज़ के काम में काफी आसानी हुई है।",
    photoUrl: "images/review-bottle-2.jpg?v=6",
    verified: true,
    visible: true,
    sortOrder: 2
  },
  {
    id: "review-3",
    name: "सुरेश कुमार",
    rating: 5,
    text: "मैंने 2 बॉटल कॉम्बो मंगवाया था। कोई चिपचिपाहट या झंझट नहीं — बस सुबह-शाम पानी के साथ कैप्सूल लेना है। बहुत बढ़िया क्वालिटी!",
    photoUrl: "images/review-bottle-3.jpg?v=6",
    verified: true,
    visible: true,
    sortOrder: 3
  },
  {
    id: "review-4",
    name: "दीपक वर्मा",
    rating: 5,
    text: "पिताजी की उम्र 65 साल है, उनके जोड़ों के सपोर्ट के लिए JointFix मंगवाया था। अब वो आराम से सुबह वॉक पर चले जाते हैं।",
    photoUrl: "",
    verified: true,
    visible: true,
    sortOrder: 4
  },
  {
    id: "review-5",
    name: "महेश सिंह",
    rating: 5,
    text: "सुरक्षित और प्राकृतिक डाइटरी सप्लीमेंट। पैकिंग भी बढ़िया थी और डिलीवरी समय पर मिल गई।",
    photoUrl: "",
    verified: true,
    visible: true,
    sortOrder: 5
  }
];

// ---------- Default CMS Content, FAQs & Image Slots ----------
const IMAGE_SLOTS = [
  { key: "heroBanner", label: "Hero Main Banner", hint: "Doctor + Product (3:4 portrait)", defaultUrl: "images/hero-banner.jpg", maxSize: 900 },
  { key: "productBottle", label: "Product Bottle Packshot", hint: "Final Offer Box (1:1)", defaultUrl: "images/product-bottle.jpg", maxSize: 620 },
  { key: "slipper", label: "Free Gift (Acupressure Slipper)", hint: "Hero & Offer Gift Card", defaultUrl: "images/acupressure-slipper.jpg", maxSize: 620 },
  { key: "doctorAvatar", label: "Doctor Avatar Photo", hint: "Doctor Consultation Strip", defaultUrl: "images/doctor-avatar.jpg", maxSize: 420 },
  { key: "customer1", label: "Happy Customer Photo 1", hint: "2×2 Gallery Top-Left", defaultUrl: "images/customer-1.jpg", maxSize: 620 },
  { key: "customer2", label: "Happy Customer Photo 2", hint: "2×2 Gallery Top-Right", defaultUrl: "images/customer-2.jpg", maxSize: 620 },
  { key: "customer3", label: "Happy Customer Photo 3", hint: "2×2 Gallery Bottom-Left", defaultUrl: "images/customer-3.jpg", maxSize: 620 },
  { key: "customer4", label: "Happy Customer Photo 4", hint: "2×2 Gallery Bottom-Right", defaultUrl: "images/customer-4.jpg", maxSize: 620 },
  { key: "herb1", label: "Herb 1: नीलगिरी व गंधपुरा", hint: "Circular thumbnail", defaultUrl: "images/herb-nilgiri.jpg", maxSize: 420 },
  { key: "herb2", label: "Herb 2: तिल व एरंड तेल", hint: "Circular thumbnail", defaultUrl: "images/herb-til.jpg", maxSize: 420 },
  { key: "herb3", label: "Herb 3: लौंग व कपूर तेल", hint: "Circular thumbnail", defaultUrl: "images/herb-clove.jpg", maxSize: 420 },
  { key: "herb4", label: "Herb 4: सोंठ, निगुंडी व अश्वगंधा", hint: "Circular thumbnail", defaultUrl: "images/herb-ashwagandha.jpg", maxSize: 420 },
  { key: "step1", label: "How to Use — Step 1", hint: "Pour oil in palm", defaultUrl: "images/step-1-pour.jpg", maxSize: 520 },
  { key: "step2", label: "How to Use — Step 2", hint: "Apply on joint", defaultUrl: "images/step-2-apply.jpg", maxSize: 520 },
  { key: "step3", label: "How to Use — Step 3", hint: "5 min gentle massage", defaultUrl: "images/step-3-massage.jpg", maxSize: 520 }
];

const DEFAULT_CMS = {
  brandPill: "AROGYAWELL",
  heroBadge: "AROGYAWELL HEALTHCARE • 30 CAPSULES",
  heroLine1: "JointFix – Advanced Joint Support",
  heroLine2: "जोड़ों की सेहत व आज़ादी अंदर से",
  pill1: "जोड़ों को मज़बूती दे",
  pill2: "चलने-फिरने में सहजता",
  pill3: "सूजन व जकड़न कम करे",
  mainHeadline: "JointFix – Advanced Joint Support (30 Capsules) — घुटनों व जोड़ों की मजबूती के लिए दैनिक सप्लीमेंट",
  ratingScore: "4.9",
  ratingCount: "(25,000+ संतुष्ट ग्राहक)",
  benefitsTitle: "JointFix कैप्सूल के मुख्य फायदे",
  benefit1: "Supports Joint Health — जोड़ों व कार्टिलेज के स्वास्थ्य को सहारा दे",
  benefit2: "Helps with Mobility — सीढ़ियाँ चढ़ने और रोज़ाना चलने-फिरने में आसानी",
  benefit3: "Reduces Inflammation — जोड़ों की सूजन और सुबह की जकड़न कम करे",
  benefit4: "Safe & Natural — बिना किसी झंझट आसान 30 Capsules दैनिक कोर्स",
  heroMrp: "₹2,499",
  heroPrice: "₹1,999",
  heroPriceTag: "Free Delivery + COD",
  heroSavings: "₹500 बचत",
  giftBoxHeader: "★ हर Online Full Payment पर FREE Acupressure Slipper",
  giftBoxTitle: "FREE Acupressure Slipper",
  giftBullet1: "✓ एक्यूप्रेशर पॉइंट्स पर आराम",
  giftBullet2: "✓ बेहतर ब्लड सर्कुलेशन व चलना-फिरना",
  giftBoxFoot: "हर Online Full Payment पर: ₹999 की Acupressure Slipper FREE!",
  heroCtaText: "अभी ऑर्डर करें • BUY NOW",
  heroCtaSub: "Free Delivery • COD उपलब्ध",
  customersTitle: "हमारे खुश ग्राहक",
  customersSub: "हजारों लोगों ने चुना JointFix Capsules (तस्वीर टैप करके ज़ूम करें)",
  customer1Cap: "चलने-फिरने में सहजता",
  customer2Cap: "बुजुर्गों के लिए भरोसेमंद",
  customer3Cap: "आसान दैनिक कैप्सूल",
  customer4Cap: "सुरक्षित सील-पैक डिलीवरी",
  herbsTitle: "JointFix की 4 प्रमुख विशेषताएँ",
  herbsSub: "Advanced Joint Support — सुरक्षित व प्राकृतिक दैनिक कैप्सूल",
  herb1Title: "जोड़ों को मज़बूत बनाए",
  herb1Desc: "Supports Joint Health — अंदर से पोषण देकर जोड़ों और कार्टिलेज को सहारा देता है।",
  herb2Title: "मोबिलिटी व लचीलापन",
  herb2Desc: "Helps with Mobility — उठने-बैठने और सीढ़ियाँ चढ़ने में सहजता बढ़ाता है।",
  herb3Title: "सूजन व जकड़न में राहत",
  herb3Desc: "Reduces Inflammation — सुबह की अकड़न और जोड़ों की सूजन कम करने में सहायक।",
  herb4Title: "सुरक्षित व प्राकृतिक",
  herb4Desc: "Safe & Natural • No Side Effects — नियमित सेवन के लिए आसान 30 Capsules पैक।",
  htuBadge: "Direction for Use",
  htuTitle: "कैसे सेवन करें?",
  step1Text: "1–2 कैप्सूल निकालें",
  step2Text: "पानी के साथ सेवन करें",
  step3Text: "नियमित रूप से रोज़ लें",
  htuTip1Head: "दिन में 2 बार (1–2 कैप्सूल)",
  htuTip1Text: "या अपने चिकित्सक के निर्देशानुसार लें",
  htuTip2Head: "स्टोरेज सलाह",
  htuTip2Text: "ठंडी व सूखी जगह रखें, धूप से दूर & ढक्कन कसकर बंद रखें",
  doctorTitle: "आयुर्वेदिक विशेषज्ञ मार्गदर्शन",
  doctorDesc: "ऑर्डर के बाद हमारे अनुभवी विशेषज्ञ से निःशुल्क (Free) परामर्श सुविधा उपलब्ध है।",
  spec1Key: "उत्पाद का प्रकार (Form)",
  spec1Val: "JointFix – Advanced Joint Support (30 Capsules • Dietary Supplement)",
  spec2Key: "निर्माता एवं ब्रांड",
  spec2Val: "ArogyaWell Healthcare, Rishikesh, Uttarakhand - 249201, India",
  spec3Key: "सेवन की विधि (Dosage)",
  spec3Val: "1–2 कैप्सूल दिन में 2 बार पानी के साथ (या चिकित्सक के निर्देशानुसार)",
  spec4Key: "स्टोरेज व सावधानी",
  spec4Val: "ठंडी व सूखी जगह रखें • गर्भवती/स्तनपान कराने वाली महिलाएं सेवन न करें",
  offerTitle: "मेगा विंटर कॉम्बो ऑफर – सीमित समय के लिए",
  offerDesc: "हर Online Full Payment करने पर पाएं JointFix (30 Capsules) के साथ ₹999 की Acupressure Slipper बिल्कुल मुफ्त!",
  comboMainName: "JointFix – Advanced Joint Support (30 Capsules)",
  comboGiftName: "Acupressure Health Slipper",
  comboGiftValue: "₹999",
  footerBrand: "AROGYAWELL HEALTHCARE",
  footerDisclaimer: "सावधानी व अस्वीकरण (Caution & Disclaimer): गर्भवती या स्तनपान कराने वाली महिलाएं सेवन न करें। यदि आप किसी दवा पर हैं तो चिकित्सक से सलाह लें। यह डाइटरी सप्लीमेंट किसी बीमारी के निदान, उपचार या रोकथाम के लिए नहीं है। परिणाम व्यक्ति-व्यक्ति के अनुसार भिन्न हो सकते हैं। © 2026 ArogyaWell Healthcare."
};

const DEFAULT_FAQS = [
  { q: "JointFix (30 Capsules) किस काम आता है?", a: "यह एक Advanced Joint Support Dietary Supplement है जो जोड़ों के स्वास्थ्य (Joint Health), चलने-फिरने की सहजता (Mobility) और सूजन/जकड़न को कम करने (Reduces Inflammation) में मदद करता है।" },
  { q: "इसे दिन में कितनी बार और कैसे लेना है?", a: "बॉटल पर दिए निर्देशानुसार 1–2 कैप्सूल दिन में 2 बार (सुबह और शाम) पानी के साथ लें, या अपने चिकित्सक के निर्देशानुसार सेवन करें।" },
  { q: "एक बॉटल में कितनी कैप्सूल होती हैं?", a: "हर सील-पैक बॉटल में 30 Capsules होती हैं। बेहतर और लंबे परिणाम के लिए 2 Bottles Combo (60 Capsules) सबसे अच्छा विकल्प है।" },
  { q: "किन्हें इसका सेवन नहीं करना चाहिए?", a: "गर्भवती या स्तनपान कराने वाली महिलाएं इसका सेवन न करें। यदि आप पहले से कोई दवा ले रहे हैं या कोई मेडिकल कंडीशन है, तो सेवन से पहले डॉक्टर से सलाह लें। किसी भी प्रतिकूल प्रतिक्रिया की स्थिति में उपयोग बंद कर दें।" },
  { q: "इसे स्टोर कैसे करें और डिलीवरी कैसे होगी?", a: "बॉटल को ठंडी, सूखी जगह और सीधी धूप से दूर कसकर बंद करके रखें। आपका ऑर्डर सुरक्षित सील-पैक बॉक्स में फ्री डिलीवर किया जाता है और COD व Online दोनों विकल्प उपलब्ध हैं।" }
];

let currentFaqs = DEFAULT_FAQS.map((f) => ({ ...f }));
let imageSlotUrls = {};

// ---------- Helpers ----------
function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function inr(num) {
  return "₹" + Number(num || 0).toLocaleString("en-IN");
}

function resolveAdminImagePath(url) {
  if (!url) return "";
  const s = String(url).trim();
  if (s.startsWith("images/")) return "../" + s;
  if (s.startsWith("https://") || s.startsWith("http://") || s.startsWith("data:image/")) return s;
  return "";
}

function toDateObj(ts) {
  if (!ts) return null;
  if (typeof ts.toDate === "function") return ts.toDate();
  const d = new Date(ts);
  return isNaN(d.getTime()) ? null : d;
}

function formatIST(ts) {
  const d = toDateObj(ts);
  if (!d) return "—";
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });
}

function isSameISTDay(d1, d2) {
  if (!d1 || !d2) return false;
  const opts = { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" };
  return d1.toLocaleDateString("en-IN", opts) === d2.toLocaleDateString("en-IN", opts);
}

let toastTimer;
function showToast(msg, type = "") {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.className = "toast show " + type;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.className = "toast";
  }, 3200);
}

function playOrderChime() {
  if (!document.getElementById("soundToggle")?.checked) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch (_) {}
}

// Client-side image compression so uploads work 100% free on Spark plan (no Storage billing needed!)
function compressImageFile(file, maxSize = 620, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          if (width > height) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          } else {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = ev.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ---------- State ----------
let allOrders = [];
let allProducts = [];
let allReviews = [];
let ordersInitialLoaded = false;
let unsubscribers = [];

// ---------- Auth UI Flow ----------
const loginScreen = document.getElementById("loginScreen");
const adminApp = document.getElementById("adminApp");
const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");
const loginBtn = document.getElementById("loginBtn");

const LOGIN_DOMAIN = "aaryogyawell.in";

function normalizeAdminEmail(input) {
  const clean = String(input || "").trim().toLowerCase();
  if (!clean) return "";
  return clean.includes("@") ? clean : `${clean}@${LOGIN_DOMAIN}`;
}

// Login handler
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.textContent = "";
  loginBtn.disabled = true;
  loginBtn.textContent = "Signing in...";
  try {
    const email = normalizeAdminEmail(document.getElementById("loginEmail").value);
    const pass = document.getElementById("loginPassword").value;
    await signInWithEmailAndPassword(auth, email, pass);
  } catch (err) {
    console.error("Login error:", err);
    loginError.textContent =
      err.code === "auth/invalid-credential" || err.code === "auth/wrong-password" || err.code === "auth/user-not-found"
        ? "Incorrect User ID or password."
        : "Sign-in failed: " + (err.message || err.code);
  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = "Sign In to Admin Panel";
  }
});

document.getElementById("logoutBtn").addEventListener("click", () => signOut(auth));

function stopListeners() {
  unsubscribers.forEach((fn) => fn());
  unsubscribers = [];
  ordersInitialLoaded = false;
}

onAuthStateChanged(auth, (user) => {
  stopListeners();
  if (user) {
    loginScreen.hidden = true;
    adminApp.hidden = false;
    document.getElementById("adminEmailDisplay").textContent = user.email || "Admin";
    startRealtimeListeners();
  } else {
    adminApp.hidden = true;
    loginScreen.hidden = false;
  }
});

// ---------- Navigation & Tabs ----------
const TAB_META = {
  orders: ["Orders Management", "24/7 real-time customer orders from Firebase"],
  products: ["Products Manager", "Add, edit or hide products live on the landing page"],
  reviews: ["Reviews Manager", "Edit existing reviews or add new customer feedback"],
  content: ["Page Content & Images", "Change any photo, headline, herb, step, spec or FAQ live"],
  payments: ["Payments & QR", "Manage COD, UPI ID, PhonePe/GPay/Paytm QR, Bank & custom payment links"],
  settings: ["Settings & Password", "Update live store settings and change your admin password"]
};

const sidebar = document.getElementById("sidebar");
const sbBackdrop = document.getElementById("sbBackdrop");

function closeSidebar() {
  sidebar.classList.remove("open");
  sbBackdrop.classList.remove("open");
}

document.getElementById("menuBtn").addEventListener("click", () => {
  sidebar.classList.add("open");
  sbBackdrop.classList.add("open");
});
document.getElementById("sbClose").addEventListener("click", closeSidebar);
sbBackdrop.addEventListener("click", closeSidebar);

document.querySelectorAll(".nav-item[data-tab]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    document.getElementById("tab-" + tab).classList.add("active");
    document.getElementById("pageTitle").textContent = TAB_META[tab][0];
    document.getElementById("pageSub").textContent = TAB_META[tab][1];
    document.getElementById("ordersTopActions").hidden = tab !== "orders";
    closeSidebar();
  });
});

// Modal close helpers
document.querySelectorAll("[data-close-modal]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.getElementById(btn.dataset.closeModal).hidden = true;
  });
});
document.querySelectorAll(".modal").forEach((m) => {
  m.addEventListener("click", (e) => {
    if (e.target === m) m.hidden = true;
  });
});

// ---------- Real-Time Firestore Listeners ----------
function startRealtimeListeners() {
  // 1. Orders listener
  const ordersUnsub = onSnapshot(
    query(collection(db, "orders"), orderBy("createdAt", "desc")),
    (snap) => {
      if (ordersInitialLoaded) {
        snap.docChanges().forEach((change) => {
          if (change.type === "added") {
            const o = change.doc.data();
            showToast(`🔔 New Order ${o.orderId} from ${o.fullName} (${inr(o.amount)})`, "success");
            playOrderChime();
          }
        });
      }
      allOrders = snap.docs.map((d) => ({ docId: d.id, ...d.data() }));
      ordersInitialLoaded = true;
      renderOrdersDashboard();
    },
    (err) => {
      console.error("Orders read error:", err);
      document.getElementById("ordersTbody").innerHTML =
        `<tr><td colspan="7" class="empty-cell">Access denied or database error: ${escapeHtml(err.code)}. Make sure you signed in with the authorized admin email.</td></tr>`;
      showToast("Orders access error: " + err.code, "error");
    }
  );

  // 2. Products listener
  const productsUnsub = onSnapshot(
    collection(db, "products"),
    (snap) => {
      allProducts = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (Number(a.sortOrder) || 99) - (Number(b.sortOrder) || 99));
      renderProducts();
    },
    (err) => showToast("Products sync error: " + err.code, "error")
  );

  // 3. Reviews listener
  const reviewsUnsub = onSnapshot(
    collection(db, "reviews"),
    (snap) => {
      allReviews = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (Number(a.sortOrder) || 99) - (Number(b.sortOrder) || 99));
      renderReviews();
    },
    (err) => showToast("Reviews sync error: " + err.code, "error")
  );

  // 4. Settings listener
  const settingsUnsub = onSnapshot(doc(db, "settings", "store"), (snap) => {
    if (snap.exists()) {
      const s = snap.data();
      document.getElementById("setAnnouncement").value = s.announcementText || "";
      document.getElementById("setStock").value = s.remainingStock ?? 11;
      document.getElementById("setWhatsapp").value = s.whatsappNumber || "";
      document.getElementById("setWaMessage").value = s.whatsappMessage || "";
      document.getElementById("setGiftName").value = s.freeGiftName || "";
      document.getElementById("setGiftValue").value = s.freeGiftValue ?? 999;
      document.getElementById("setEmail").value = s.supportEmail || "";
      document.getElementById("setAddress").value = s.companyAddress || "";
    }
  });

  // 5. CMS Content (text + FAQs)
  const contentUnsub = onSnapshot(doc(db, "settings", "content"), (snap) => {
    const saved = snap.exists() ? snap.data() : {};
    populateCmsInputs({ ...DEFAULT_CMS, ...saved });
    if (Array.isArray(saved.faqs) && saved.faqs.length) {
      currentFaqs = saved.faqs.map((f) => ({ q: f.q || "", a: f.a || "" }));
    } else {
      currentFaqs = DEFAULT_FAQS.map((f) => ({ ...f }));
    }
    renderCmsFaqs();
  });

  // 6. Individual CMS Image Slots
  IMAGE_SLOTS.forEach((slot) => {
    const imgUnsub = onSnapshot(doc(db, "settings", "img_" + slot.key), (snap) => {
      if (snap.exists() && snap.data().url) {
        imageSlotUrls[slot.key] = snap.data().url;
      } else {
        delete imageSlotUrls[slot.key];
      }
      renderCmsImages();
    });
    unsubscribers.push(imgUnsub);
  });

  // 7. Payment Methods & QR config
  const paymentsUnsub = onSnapshot(doc(db, "settings", "payment"), (snap) => {
    const p = snap.exists() ? snap.data() : {};
    document.getElementById("payCodEnabled").checked = p.codEnabled !== false;
    document.getElementById("payCodTitle").value = p.codTitle || "Cash on Delivery (COD)";
    document.getElementById("payCodSub").value = p.codSub || "पार्सल मिलने पर पैसा दें";
    document.getElementById("payPrepaidEnabled").checked = p.prepaidEnabled !== false;
    document.getElementById("payUpiId").value = p.upiId || "";
    document.getElementById("payUpiName").value = p.upiName || "Aaryogya Wellness";
    document.getElementById("payQrUrl").value = p.qrUrl || "";
    setPayQrPreview(p.qrUrl || "");
    document.getElementById("payShowGpay").checked = p.showGpay !== false;
    document.getElementById("payShowPhonepe").checked = p.showPhonepe !== false;
    document.getElementById("payShowPaytm").checked = p.showPaytm !== false;
    document.getElementById("payRequireUtr").checked = Boolean(p.requireUtr);
    document.getElementById("payInstructions").value = p.instructions || "";
    document.getElementById("payBankEnabled").checked = Boolean(p.bankEnabled);
    document.getElementById("payBankHolder").value = p.bankHolder || "";
    document.getElementById("payBankName").value = p.bankName || "";
    document.getElementById("payBankAccount").value = p.bankAccount || "";
    document.getElementById("payBankIfsc").value = p.bankIfsc || "";
    document.getElementById("payCustomEnabled").checked = Boolean(p.customEnabled);
    document.getElementById("payCustomLabel").value = p.customLabel || "";
    document.getElementById("payCustomUrl").value = p.customUrl || "";
    document.getElementById("payCustomNote").value = p.customNote || "";
  });

  renderCmsImages();
  unsubscribers.push(ordersUnsub, productsUnsub, reviewsUnsub, settingsUnsub, contentUnsub, paymentsUnsub);
}

// ---------- Orders Filtering, KPIs & Rendering ----------
function getFilteredOrders() {
  const q = document.getElementById("orderSearch").value.trim().toLowerCase();
  const st = document.getElementById("statusFilter").value;
  const pay = document.getElementById("paymentFilter").value;
  const dt = document.getElementById("dateFilter").value;
  const now = new Date();

  return allOrders.filter((o) => {
    if (st !== "ALL" && o.status !== st) return false;
    if (pay !== "ALL") {
      const pType = o.paymentType || (String(o.paymentMethod).toLowerCase().includes("prepaid") ? "PREPAID" : "COD");
      if (pType !== pay) return false;
    }
    if (dt !== "ALL") {
      const od = toDateObj(o.createdAt) || toDateObj(o.createdAtClient);
      if (!od) return false;
      if (dt === "TODAY" && !isSameISTDay(od, now)) return false;
      if (dt === "7D" && now - od > 7 * 86400000) return false;
      if (dt === "30D" && now - od > 30 * 86400000) return false;
    }
    if (q) {
      const hay = [o.orderId, o.fullName, o.phone, o.city, o.state, o.pincode, o.trackingId, o.packLabel, o.utrNumber]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderOrdersDashboard() {
  const now = new Date();
  let todayCount = 0;
  let newCount = 0;
  let pendingCount = 0;
  let dispatchedCount = 0;
  let deliveredCount = 0;
  let cancelledCount = 0;
  let totalRev = 0;
  let deliveredRev = 0;
  let prepaidCount = 0;
  let codCount = 0;

  allOrders.forEach((o) => {
    const amt = Number(o.amount) || 0;
    const od = toDateObj(o.createdAt) || toDateObj(o.createdAtClient);
    if (isSameISTDay(od, now)) todayCount++;

    if (o.status === "New") { newCount++; pendingCount++; }
    else if (o.status === "Confirmed") pendingCount++;
    else if (o.status === "Packed" || o.status === "Dispatched") dispatchedCount++;
    else if (o.status === "Delivered") { deliveredCount++; deliveredRev += amt; }
    else if (o.status === "Cancelled" || o.status === "RTO") cancelledCount++;

    if (o.status !== "Cancelled" && o.status !== "RTO") totalRev += amt;

    const pType = o.paymentType || (String(o.paymentMethod).toLowerCase().includes("prepaid") ? "PREPAID" : "COD");
    if (pType === "PREPAID") prepaidCount++;
    else codCount++;
  });

  document.getElementById("navNewCount").textContent = newCount;
  document.getElementById("kpiTotal").textContent = allOrders.length;
  document.getElementById("kpiToday").textContent = `${todayCount} today`;
  document.getElementById("kpiPending").textContent = pendingCount;
  document.getElementById("kpiDispatched").textContent = dispatchedCount;
  document.getElementById("kpiDelivered").textContent = deliveredCount;
  document.getElementById("kpiDeliveredRev").textContent = `${inr(deliveredRev)} revenue`;
  document.getElementById("kpiCancelled").textContent = cancelledCount;
  document.getElementById("kpiRevenue").textContent = inr(totalRev);
  document.getElementById("kpiPrepaidSplit").textContent = `${prepaidCount} prepaid • ${codCount} COD`;

  const filtered = getFilteredOrders();
  document.getElementById("orderCountMeta").textContent =
    `Showing ${filtered.length} of ${allOrders.length} orders`;

  const tbody = document.getElementById("ordersTbody");
  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty-cell">No orders match your current filters.</td></tr>`;
    return;
  }

  const statuses = ["New", "Confirmed", "Packed", "Dispatched", "Delivered", "Cancelled", "RTO"];

  tbody.innerHTML = filtered
    .map((o) => {
      const pType = o.paymentType || (String(o.paymentMethod).toLowerCase().includes("prepaid") ? "PREPAID" : "COD");
      const receivedStr = formatIST(o.createdAt || o.createdAtClient);
      const waText = encodeURIComponent(
        `नमस्ते ${o.fullName} जी,\nआपका Aaryogyawell ऑर्डर (${o.orderId}) — ${o.packLabel} (${inr(o.amount)}) हमें प्राप्त हो गया है। वर्तमान स्थिति: ${o.status}${o.trackingId ? `\nTracking ID: ${o.trackingId} (${o.courier || "Courier"})` : ""}\nधन्यवाद!`
      );
      return `
        <tr>
          <td>
            <div class="order-id">${escapeHtml(o.orderId)}</div>
            <div class="cell-sub">${escapeHtml(receivedStr)}</div>
            ${o.utmSource ? `<div class="cell-sub">Source: ${escapeHtml(o.utmSource)}</div>` : ""}
          </td>
          <td>
            <strong>${escapeHtml(o.fullName)}</strong><br>
            <a class="phone-link" href="tel:+91${escapeHtml(o.phone)}">+91 ${escapeHtml(o.phone)}</a>
          </td>
          <td>
            <div>${escapeHtml(o.address)}</div>
            <div class="cell-sub"><strong>${escapeHtml(o.city)}</strong>, ${escapeHtml(o.state)} - ${escapeHtml(o.pincode)}</div>
          </td>
          <td>
            <div><strong>${escapeHtml(o.packLabel)}</strong></div>
            <div class="cell-sub">Qty: ${escapeHtml(o.quantity || 1)}</div>
            ${Array.isArray(o.items) && o.items.length > 1 ? `<div class="cell-sub">${o.items.map((it) => `${escapeHtml(it.name)} ×${escapeHtml(it.qty)}`).join(", ")}</div>` : ""}
            ${o.trackingId ? `<div class="cell-sub">AWB: ${escapeHtml(o.trackingId)}</div>` : ""}
          </td>
          <td>
            <div><strong>${inr(o.amount)}</strong></div>
            <span class="pay-pill ${pType === "PREPAID" ? "prepaid" : "cod"}">${pType === "PREPAID" ? "PREPAID" : "COD"}</span>
            ${o.utrNumber ? `<div class="cell-sub"><strong>UTR:</strong> ${escapeHtml(o.utrNumber)}</div>` : ""}
            ${o.freeGift && o.freeGift !== "No" ? `<br><span class="gift-tag">🎁 ${escapeHtml(o.freeGift)}</span>` : ""}
          </td>
          <td>
            <select class="status-select status-${escapeHtml(o.status)}" data-status-id="${escapeHtml(o.docId)}">
              ${statuses.map((s) => `<option value="${s}" ${o.status === s ? "selected" : ""}>${s}</option>`).join("")}
            </select>
          </td>
          <td>
            <div class="row-actions">
              <button type="button" class="btn btn-outline btn-sm" data-view-id="${escapeHtml(o.docId)}">Manage</button>
              <a class="btn btn-whatsapp btn-sm" href="https://wa.me/91${escapeHtml(o.phone)}?text=${waText}" target="_blank" rel="noopener">WA</a>
              <button type="button" class="btn btn-danger btn-sm" data-del-order="${escapeHtml(o.docId)}">✕</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll("[data-status-id]").forEach((sel) => {
    sel.addEventListener("change", async () => {
      const id = sel.dataset.statusId;
      const newStatus = sel.value;
      sel.className = "status-select status-" + newStatus;
      try {
        await updateDoc(doc(db, "orders", id), {
          status: newStatus,
          updatedAt: serverTimestamp()
        });
        showToast(`Order ${id} marked as ${newStatus}`, "success");
      } catch (err) {
        showToast("Status update failed: " + err.code, "error");
      }
    });
  });

  tbody.querySelectorAll("[data-view-id]").forEach((btn) => {
    btn.addEventListener("click", () => openOrderModal(btn.dataset.viewId));
  });

  tbody.querySelectorAll("[data-del-order]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.delOrder;
      if (!confirm(`Permanently delete order ${id}?`)) return;
      try {
        await deleteDoc(doc(db, "orders", id));
        showToast(`Deleted order ${id}`, "success");
      } catch (err) {
        showToast("Delete failed: " + err.code, "error");
      }
    });
  });
}

["orderSearch", "statusFilter", "paymentFilter", "dateFilter"].forEach((id) => {
  const el = document.getElementById(id);
  el.addEventListener(id === "orderSearch" ? "input" : "change", renderOrdersDashboard);
});

// ---------- Order Details Modal ----------
function openOrderModal(docId) {
  const o = allOrders.find((x) => x.docId === docId);
  if (!o) return;
  document.getElementById("omTitle").textContent = `Order ${o.orderId}`;
  document.getElementById("omDocId").value = o.docId;
  document.getElementById("omStatus").value = o.status || "New";
  document.getElementById("omCourier").value = o.courier || "";
  document.getElementById("omTracking").value = o.trackingId || "";
  document.getElementById("omNotes").value = o.notes || "";

  document.getElementById("omDetails").innerHTML = `
    <div><span>Customer Name</span><strong>${escapeHtml(o.fullName)}</strong></div>
    <div><span>Phone Number</span><strong>+91 ${escapeHtml(o.phone)}</strong></div>
    <div><span>Order Received (IST)</span><strong>${escapeHtml(formatIST(o.createdAt || o.createdAtClient))}</strong></div>
    <div><span>Last Updated (IST)</span><strong>${escapeHtml(formatIST(o.updatedAt || o.createdAtClient))}</strong></div>
    <div style="grid-column: 1 / -1;"><span>Full Delivery Address</span><strong>${escapeHtml(`${o.address}, ${o.city}, ${o.state} - ${o.pincode}`)}</strong></div>
    <div><span>Selected Product / Pack</span><strong>${escapeHtml(o.packLabel)} (Qty: ${escapeHtml(o.quantity || 1)})</strong></div>
    <div><span>Amount & Payment</span><strong>${inr(o.amount)} — ${escapeHtml(o.paymentMethod)}</strong></div>
    ${o.utrNumber ? `<div><span>UTR / Transaction ID</span><strong>${escapeHtml(o.utrNumber)}</strong></div>` : ""}
    ${Array.isArray(o.items) && o.items.length ? `<div style="grid-column: 1 / -1;"><span>Cart Items</span><strong>${o.items.map((it) => `${escapeHtml(it.name)} × ${escapeHtml(it.qty)} (${inr(it.lineTotal)})`).join(" | ")}</strong></div>` : ""}
    <div><span>Free Gift</span><strong>${escapeHtml(o.freeGift || "No")}</strong></div>
    <div><span>UTM Source / Campaign</span><strong>${escapeHtml([o.utmSource, o.utmCampaign].filter(Boolean).join(" / ") || "Direct")}</strong></div>
  `;

  const waText = encodeURIComponent(
    `नमस्ते ${o.fullName} जी,\nआपका Aaryogyawell ऑर्डर (${o.orderId}) कन्फर्म हो गया है। कुल राशि: ${inr(o.amount)} (${o.paymentMethod}). धन्यवाद!`
  );
  document.getElementById("omWaLink").href = `https://wa.me/91${o.phone}?text=${waText}`;
  document.getElementById("orderModal").hidden = false;
}

document.getElementById("orderUpdateForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = document.getElementById("omDocId").value;
  try {
    await updateDoc(doc(db, "orders", id), {
      status: document.getElementById("omStatus").value,
      courier: document.getElementById("omCourier").value.trim(),
      trackingId: document.getElementById("omTracking").value.trim(),
      notes: document.getElementById("omNotes").value.trim(),
      updatedAt: serverTimestamp()
    });
    document.getElementById("orderModal").hidden = true;
    showToast(`Order ${id} updated!`, "success");
  } catch (err) {
    showToast("Update failed: " + err.code, "error");
  }
});

// ---------- Excel (.xlsx) & CSV Export ----------
function buildExportRows(orders) {
  return orders.map((o) => ({
    "Order ID": o.orderId || "",
    "Order Received (IST)": formatIST(o.createdAt || o.createdAtClient),
    "Last Updated (IST)": formatIST(o.updatedAt || o.createdAtClient),
    "Status": o.status || "New",
    "Customer Name": o.fullName || "",
    "Phone": String(o.phone || ""),
    "Address": o.address || "",
    "City": o.city || "",
    "State": o.state || "",
    "Pincode": String(o.pincode || ""),
    "Product / Pack": o.packLabel || "",
    "Items Breakdown": Array.isArray(o.items) && o.items.length
      ? o.items.map((it) => `${it.name} x${it.qty} (${it.lineTotal})`).join("; ")
      : o.packLabel || "",
    "Quantity": Number(o.quantity) || 1,
    "Amount (INR)": Number(o.amount) || 0,
    "Payment Method": o.paymentMethod || "",
    "UTR / Txn ID": String(o.utrNumber || ""),
    "Free Gift": o.freeGift || "No",
    "Courier": o.courier || "",
    "Tracking / AWB": o.trackingId || "",
    "Admin Notes": o.notes || "",
    "UTM Source": o.utmSource || "",
    "UTM Campaign": o.utmCampaign || "",
    "UTM Medium": o.utmMedium || ""
  }));
}

function downloadExcel(orders, filenamePrefix) {
  if (!orders.length) {
    showToast("No orders to export.", "error");
    return;
  }
  const rows = buildExportRows(orders);
  const stamp = new Date().toISOString().slice(0, 10);

  if (window.XLSX) {
    const ws = window.XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [
      { wch: 13 }, { wch: 21 }, { wch: 21 }, { wch: 12 }, { wch: 20 },
      { wch: 13 }, { wch: 32 }, { wch: 14 }, { wch: 16 }, { wch: 10 },
      { wch: 30 }, { wch: 9 }, { wch: 13 }, { wch: 24 }, { wch: 24 },
      { wch: 16 }, { wch: 18 }, { wch: 28 }, { wch: 14 }, { wch: 20 }, { wch: 14 }
    ];
    const wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, ws, "Orders");
    window.XLSX.writeFile(wb, `${filenamePrefix}-${stamp}.xlsx`);
    showToast(`Excel downloaded (${orders.length} orders)`, "success");
  } else {
    downloadCsv(orders, filenamePrefix);
  }
}

function downloadCsv(orders, filenamePrefix) {
  if (!orders.length) {
    showToast("No orders to export.", "error");
    return;
  }
  const rows = buildExportRows(orders);
  const headers = Object.keys(rows[0]);
  const lines = [headers.join(",")];
  rows.forEach((r) => {
    lines.push(headers.map((h) => `"${String(r[h] ?? "").replace(/"/g, '""')}"`).join(","));
  });
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`CSV downloaded (${orders.length} orders)`, "success");
}

document.getElementById("exportXlsxBtn").addEventListener("click", () =>
  downloadExcel(getFilteredOrders(), "aaryogya-wellness-orders-filtered")
);
document.getElementById("exportAllXlsxBtn").addEventListener("click", () =>
  downloadExcel(allOrders, "aaryogya-wellness-orders-all")
);
document.getElementById("exportCsvBtn").addEventListener("click", () =>
  downloadCsv(getFilteredOrders(), "aaryogya-wellness-orders")
);

// ---------- Products Manager ----------
function renderProducts() {
  const grid = document.getElementById("productsGrid");
  if (!allProducts.length) {
    grid.innerHTML = `<div class="card empty-card">No products saved in Firebase yet. Click <strong>"Load Default Packs"</strong> or <strong>"+ Add New Product"</strong>.</div>`;
    return;
  }

  grid.innerHTML = allProducts
    .map((p) => {
      const img = resolveAdminImagePath(p.image) || "../images/product-bottle.jpg";
      return `
        <article class="entity-card ${p.active ? "" : "is-hidden"}">
          <div class="entity-top">
            <img class="entity-thumb" src="${escapeHtml(img)}" alt="${escapeHtml(p.name)}" />
            <div style="flex:1;min-width:0;">
              <h4 class="entity-title">${escapeHtml(p.name)}</h4>
              <div class="entity-sub">${escapeHtml(p.volume || "")} • Stock: ${escapeHtml(p.stock ?? "—")} • Order #${escapeHtml(p.sortOrder ?? 10)}</div>
              <div class="entity-price">
                ${p.mrp ? `<s>${inr(p.mrp)}</s>` : ""} ${inr(p.price)}
              </div>
              <span class="entity-badge ${p.active ? "badge-active" : "badge-inactive"}">${p.active ? "LIVE" : "HIDDEN"}</span>
            </div>
          </div>
          ${p.description ? `<p class="entity-text">${escapeHtml(p.description)}</p>` : ""}
          <div class="entity-actions">
            <button type="button" class="btn btn-outline btn-sm" data-edit-product="${escapeHtml(p.id)}">Edit</button>
            <button type="button" class="btn btn-secondary btn-sm" data-toggle-product="${escapeHtml(p.id)}">${p.active ? "Hide" : "Show"}</button>
            <button type="button" class="btn btn-danger btn-sm" data-del-product="${escapeHtml(p.id)}">Delete</button>
          </div>
        </article>
      `;
    })
    .join("");

  grid.querySelectorAll("[data-edit-product]").forEach((b) => {
    b.addEventListener("click", () => openProductModal(b.dataset.editProduct));
  });
  grid.querySelectorAll("[data-toggle-product]").forEach((b) => {
    b.addEventListener("click", async () => {
      const p = allProducts.find((x) => x.id === b.dataset.toggleProduct);
      if (!p) return;
      await updateDoc(doc(db, "products", p.id), { active: !p.active, updatedAt: serverTimestamp() });
      showToast(`${p.name} is now ${!p.active ? "LIVE" : "HIDDEN"}`, "success");
    });
  });
  grid.querySelectorAll("[data-del-product]").forEach((b) => {
    b.addEventListener("click", async () => {
      if (!confirm("Delete this product from the landing page?")) return;
      await deleteDoc(doc(db, "products", b.dataset.delProduct));
      showToast("Product deleted", "success");
    });
  });
}

function openProductModal(id = "") {
  const p = id ? allProducts.find((x) => x.id === id) : null;
  document.getElementById("pmTitle").textContent = p ? "Edit Product" : "Add New Product";
  document.getElementById("pmId").value = p ? p.id : "";
  document.getElementById("pmName").value = p ? p.name || "" : "";
  document.getElementById("pmVolume").value = p ? p.volume || "" : "";
  document.getElementById("pmLabel").value = p ? p.label || "" : "";
  document.getElementById("pmDesc").value = p ? p.description || "" : "";
  document.getElementById("pmMrp").value = p ? p.mrp || "" : "";
  document.getElementById("pmPrice").value = p ? p.price || "" : "";
  document.getElementById("pmQty").value = p ? p.quantity || 1 : 1;
  document.getElementById("pmBadge").value = p ? p.badge || "Free Delivery + COD" : "Free Delivery + COD";
  document.getElementById("pmStock").value = p ? p.stock ?? 50 : 50;
  document.getElementById("pmSort").value = p ? p.sortOrder ?? 10 : allProducts.length + 1;
  document.getElementById("pmImage").value = p ? p.image || "" : "";
  document.getElementById("pmActive").checked = p ? p.active !== false : true;
  document.getElementById("pmImgPreview").src =
    resolveAdminImagePath(p?.image) || "../images/product-bottle.jpg";
  document.getElementById("productModal").hidden = false;
}

document.getElementById("addProductBtn").addEventListener("click", () => openProductModal());

document.getElementById("pmImage").addEventListener("input", (e) => {
  document.getElementById("pmImgPreview").src =
    resolveAdminImagePath(e.target.value) || "../images/product-bottle.jpg";
});

document.getElementById("pmFile").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const dataUrl = await compressImageFile(file);
    document.getElementById("pmImage").value = dataUrl;
    document.getElementById("pmImgPreview").src = dataUrl;
    showToast("Image compressed & ready to save!", "success");
  } catch (err) {
    showToast("Could not process image file.", "error");
  }
});

document.getElementById("productForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const existingId = document.getElementById("pmId").value;
  const name = document.getElementById("pmName").value.trim();
  const volume = document.getElementById("pmVolume").value.trim();
  const id = existingId || "prod-" + Date.now();

  const payload = {
    name,
    volume,
    label: document.getElementById("pmLabel").value.trim() || `${name}${volume ? ` (${volume})` : ""}`,
    shortLabel: `${name}${volume ? ` (${volume})` : ""}`,
    description: document.getElementById("pmDesc").value.trim(),
    mrp: Number(document.getElementById("pmMrp").value),
    price: Number(document.getElementById("pmPrice").value),
    quantity: Number(document.getElementById("pmQty").value) || 1,
    badge: document.getElementById("pmBadge").value.trim() || "Free Delivery + COD",
    stock: Number(document.getElementById("pmStock").value) || 0,
    sortOrder: Number(document.getElementById("pmSort").value) || 10,
    image: document.getElementById("pmImage").value.trim() || "images/product-bottle.jpg",
    active: document.getElementById("pmActive").checked,
    updatedAt: serverTimestamp()
  };

  try {
    await setDoc(doc(db, "products", id), payload, { merge: true });
    document.getElementById("productModal").hidden = true;
    showToast(`Product "${name}" saved & synced live!`, "success");
  } catch (err) {
    showToast("Save product failed: " + err.code, "error");
  }
});

document.getElementById("seedProductsBtn").addEventListener("click", async () => {
  try {
    const batch = writeBatch(db);
    DEFAULT_PRODUCTS.forEach((p) => {
      batch.set(doc(db, "products", p.id), { ...p, updatedAt: serverTimestamp() }, { merge: true });
    });
    await batch.commit();
    showToast("Default flagship packs loaded!", "success");
  } catch (err) {
    showToast("Seed failed: " + err.code, "error");
  }
});

// ---------- Reviews Manager ----------
function renderReviews() {
  const grid = document.getElementById("reviewsGrid");
  if (!allReviews.length) {
    grid.innerHTML = `<div class="card empty-card">No reviews in Firebase yet. Click <strong>"Load Default 5 Reviews"</strong> to import and edit them, or <strong>"+ Add Review"</strong>.</div>`;
    return;
  }

  grid.innerHTML = allReviews
    .map((r) => {
      const img = resolveAdminImagePath(r.photoUrl);
      const stars = "★".repeat(Math.round(Number(r.rating) || 5));
      return `
        <article class="entity-card ${r.visible !== false ? "" : "is-hidden"}">
          <div class="entity-top">
            ${img ? `<img class="entity-thumb" src="${escapeHtml(img)}" alt="${escapeHtml(r.name)}" />` : ""}
            <div style="flex:1;min-width:0;">
              <h4 class="entity-title">${escapeHtml(r.name)}</h4>
              <div class="stars">${stars}</div>
              <div class="entity-sub">Order #${escapeHtml(r.sortOrder ?? 1)} • ${r.verified !== false ? "✔ Verified" : "Standard"}</div>
              <span class="entity-badge ${r.visible !== false ? "badge-active" : "badge-inactive"}">${r.visible !== false ? "VISIBLE" : "HIDDEN"}</span>
            </div>
          </div>
          <p class="entity-text">"${escapeHtml(r.text)}"</p>
          <div class="entity-actions">
            <button type="button" class="btn btn-outline btn-sm" data-edit-review="${escapeHtml(r.id)}">Edit</button>
            <button type="button" class="btn btn-secondary btn-sm" data-toggle-review="${escapeHtml(r.id)}">${r.visible !== false ? "Hide" : "Show"}</button>
            <button type="button" class="btn btn-danger btn-sm" data-del-review="${escapeHtml(r.id)}">Delete</button>
          </div>
        </article>
      `;
    })
    .join("");

  grid.querySelectorAll("[data-edit-review]").forEach((b) => {
    b.addEventListener("click", () => openReviewModal(b.dataset.editReview));
  });
  grid.querySelectorAll("[data-toggle-review]").forEach((b) => {
    b.addEventListener("click", async () => {
      const r = allReviews.find((x) => x.id === b.dataset.toggleReview);
      if (!r) return;
      await updateDoc(doc(db, "reviews", r.id), { visible: r.visible === false, updatedAt: serverTimestamp() });
      showToast(`Review visibility updated!`, "success");
    });
  });
  grid.querySelectorAll("[data-del-review]").forEach((b) => {
    b.addEventListener("click", async () => {
      if (!confirm("Delete this review permanently?")) return;
      await deleteDoc(doc(db, "reviews", b.dataset.delReview));
      showToast("Review deleted", "success");
    });
  });
}

function setReviewPreview(url) {
  const prev = document.getElementById("rmImgPreview");
  const resolved = resolveAdminImagePath(url);
  if (resolved) {
    prev.src = resolved;
    prev.hidden = false;
  } else {
    prev.src = "";
    prev.hidden = true;
  }
}

function openReviewModal(id = "") {
  const r = id ? allReviews.find((x) => x.id === id) : null;
  document.getElementById("rmTitle").textContent = r ? "Edit Review" : "Add New Review";
  document.getElementById("rmId").value = r ? r.id : "";
  document.getElementById("rmName").value = r ? r.name || "" : "";
  document.getElementById("rmRating").value = r ? String(r.rating || 5) : "5";
  document.getElementById("rmSort").value = r ? r.sortOrder ?? 1 : allReviews.length + 1;
  document.getElementById("rmText").value = r ? r.text || "" : "";
  document.getElementById("rmPhoto").value = r ? r.photoUrl || "" : "";
  document.getElementById("rmVerified").checked = r ? r.verified !== false : true;
  document.getElementById("rmVisible").checked = r ? r.visible !== false : true;
  setReviewPreview(r?.photoUrl || "");
  document.getElementById("reviewModal").hidden = false;
}

document.getElementById("addReviewBtn").addEventListener("click", () => openReviewModal());
document.getElementById("rmPhoto").addEventListener("input", (e) => setReviewPreview(e.target.value));
document.getElementById("rmClearPhoto").addEventListener("click", () => {
  document.getElementById("rmPhoto").value = "";
  setReviewPreview("");
});

document.getElementById("rmFile").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const dataUrl = await compressImageFile(file);
    document.getElementById("rmPhoto").value = dataUrl;
    setReviewPreview(dataUrl);
    showToast("Photo compressed & ready!", "success");
  } catch (err) {
    showToast("Could not process photo.", "error");
  }
});

document.getElementById("reviewForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const existingId = document.getElementById("rmId").value;
  const id = existingId || "review-" + Date.now();
  const payload = {
    name: document.getElementById("rmName").value.trim(),
    rating: Number(document.getElementById("rmRating").value) || 5,
    sortOrder: Number(document.getElementById("rmSort").value) || 1,
    text: document.getElementById("rmText").value.trim(),
    photoUrl: document.getElementById("rmPhoto").value.trim(),
    verified: document.getElementById("rmVerified").checked,
    visible: document.getElementById("rmVisible").checked,
    updatedAt: serverTimestamp()
  };

  try {
    await setDoc(doc(db, "reviews", id), payload, { merge: true });
    document.getElementById("reviewModal").hidden = true;
    showToast("Review saved & synced live!", "success");
  } catch (err) {
    showToast("Save review failed: " + err.code, "error");
  }
});

document.getElementById("seedReviewsBtn").addEventListener("click", async () => {
  try {
    const batch = writeBatch(db);
    DEFAULT_REVIEWS.forEach((r) => {
      batch.set(doc(db, "reviews", r.id), { ...r, updatedAt: serverTimestamp() }, { merge: true });
    });
    await batch.commit();
    showToast("Default 5 reviews loaded — edit any of them!", "success");
  } catch (err) {
    showToast("Seed failed: " + err.code, "error");
  }
});

// ---------- Page Content & Images CMS ----------
function populateCmsInputs(data) {
  document.querySelectorAll("[data-cms-input]").forEach((el) => {
    const key = el.getAttribute("data-cms-input");
    el.value = data[key] ?? DEFAULT_CMS[key] ?? "";
  });
}

function renderCmsFaqs() {
  const wrap = document.getElementById("cmsFaqList");
  if (!wrap) return;
  wrap.innerHTML = currentFaqs
    .map(
      (f, idx) => `
      <div class="cms-faq-row" data-faq-idx="${idx}">
        <div class="cms-faq-head">
          <span>FAQ #${idx + 1}</span>
          <button type="button" class="btn btn-danger btn-sm" data-del-faq="${idx}">Delete</button>
        </div>
        <input type="text" class="cms-img-url" data-faq-q="${idx}" value="${escapeHtml(f.q)}" placeholder="Question..." />
        <textarea rows="2" class="cms-img-url" data-faq-a="${idx}" placeholder="Answer...">${escapeHtml(f.a)}</textarea>
      </div>`
    )
    .join("");

  wrap.querySelectorAll("[data-faq-q]").forEach((inp) => {
    inp.addEventListener("input", () => { currentFaqs[Number(inp.dataset.faqQ)].q = inp.value; });
  });
  wrap.querySelectorAll("[data-faq-a]").forEach((inp) => {
    inp.addEventListener("input", () => { currentFaqs[Number(inp.dataset.faqA)].a = inp.value; });
  });
  wrap.querySelectorAll("[data-del-faq]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentFaqs.splice(Number(btn.dataset.delFaq), 1);
      renderCmsFaqs();
    });
  });
}

document.getElementById("addFaqRowBtn").addEventListener("click", () => {
  currentFaqs.push({ q: "", a: "" });
  renderCmsFaqs();
});

async function saveAllCmsContent() {
  const payload = {
    faqs: currentFaqs.filter((f) => f.q.trim() && f.a.trim()),
    updatedAt: serverTimestamp()
  };
  document.querySelectorAll("[data-cms-input]").forEach((el) => {
    const key = el.getAttribute("data-cms-input");
    payload[key] = el.value.trim();
  });
  try {
    await setDoc(doc(db, "settings", "content"), payload, { merge: true });
    showToast("All page text & FAQs saved live!", "success");
  } catch (err) {
    showToast("Save content failed: " + err.code, "error");
  }
}

document.getElementById("saveAllContentBtn").addEventListener("click", saveAllCmsContent);
document.getElementById("saveAllContentBtnBottom").addEventListener("click", saveAllCmsContent);

function renderCmsImages() {
  const grid = document.getElementById("cmsImagesGrid");
  if (!grid) return;
  grid.innerHTML = IMAGE_SLOTS.map((slot) => {
    const currentUrl = imageSlotUrls[slot.key] || slot.defaultUrl;
    const preview = resolveAdminImagePath(currentUrl) || ("../" + slot.defaultUrl);
    const isCustom = Boolean(imageSlotUrls[slot.key]);
    return `
      <div class="cms-img-card">
        <div class="cms-img-top">
          <img class="cms-img-thumb" src="${escapeHtml(preview)}" alt="${escapeHtml(slot.label)}" />
          <div class="cms-img-meta">
            <div class="cms-img-label">${escapeHtml(slot.label)}</div>
            <div class="cms-img-hint">${escapeHtml(slot.hint)} ${isCustom ? "• <strong>Custom</strong>" : "• Default"}</div>
          </div>
        </div>
        <input type="text" class="cms-img-url" data-slot-input="${slot.key}" value="${escapeHtml(isCustom && !currentUrl.startsWith('data:') ? currentUrl : '')}" placeholder="Paste image URL (https://...)" />
        <div class="cms-img-actions">
          <label class="btn btn-primary btn-sm file-btn">
            Upload
            <input type="file" accept="image/*" hidden data-slot-file="${slot.key}" />
          </label>
          <button type="button" class="btn btn-outline btn-sm" data-slot-save="${slot.key}">Save URL</button>
          ${isCustom ? `<button type="button" class="btn btn-danger btn-sm" data-slot-reset="${slot.key}">Reset</button>` : ""}
        </div>
      </div>`;
  }).join("");

  grid.querySelectorAll("[data-slot-file]").forEach((input) => {
    input.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const key = input.dataset.slotFile;
      const meta = IMAGE_SLOTS.find((s) => s.key === key);
      try {
        showToast("Compressing & uploading image...", "");
        const dataUrl = await compressImageFile(file, meta?.maxSize || 620, 0.78);
        await setDoc(doc(db, "settings", "img_" + key), { url: dataUrl, updatedAt: serverTimestamp() });
        showToast(`${meta?.label || "Image"} updated live!`, "success");
      } catch (err) {
        showToast("Image upload failed: " + (err.code || err.message), "error");
      }
    });
  });

  grid.querySelectorAll("[data-slot-save]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const key = btn.dataset.slotSave;
      const inp = grid.querySelector(`[data-slot-input="${key}"]`);
      const url = inp ? inp.value.trim() : "";
      if (!url || (!url.startsWith("https://") && !url.startsWith("http://") && !url.startsWith("images/"))) {
        showToast("Enter a valid https:// URL or images/ path.", "error");
        return;
      }
      try {
        await setDoc(doc(db, "settings", "img_" + key), { url, updatedAt: serverTimestamp() });
        showToast("Image URL updated live!", "success");
      } catch (err) {
        showToast("Save URL failed: " + err.code, "error");
      }
    });
  });

  grid.querySelectorAll("[data-slot-reset]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const key = btn.dataset.slotReset;
      try {
        await deleteDoc(doc(db, "settings", "img_" + key));
        showToast("Reset to default image!", "success");
      } catch (err) {
        showToast("Reset failed: " + err.code, "error");
      }
    });
  });
}

// ---------- Change Admin Password ----------
document.getElementById("changePasswordForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const status = document.getElementById("cpStatus");
  const btn = document.getElementById("cpBtn");
  const currentPass = document.getElementById("cpCurrent").value;
  const newPass = document.getElementById("cpNew").value;
  const confirmPass = document.getElementById("cpConfirm").value;

  status.style.color = "#b91c1c";
  status.textContent = "";

  if (newPass.length < 6) {
    status.textContent = "New password must be at least 6 characters.";
    return;
  }
  if (newPass !== confirmPass) {
    status.textContent = "New password and confirm password do not match.";
    return;
  }

  const user = auth.currentUser;
  if (!user || !user.email) {
    status.textContent = "Please sign in again before changing password.";
    return;
  }

  btn.disabled = true;
  btn.textContent = "Updating...";
  try {
    const cred = EmailAuthProvider.credential(user.email, currentPass);
    await reauthenticateWithCredential(user, cred);
    await updatePassword(user, newPass);
    document.getElementById("changePasswordForm").reset();
    status.style.color = "#15803d";
    status.textContent = "Password updated successfully! Use your new password next time you sign in.";
    showToast("Password changed successfully!", "success");
  } catch (err) {
    console.error("Change password error:", err);
    status.textContent =
      err.code === "auth/invalid-credential" || err.code === "auth/wrong-password"
        ? "Current password is incorrect."
        : "Could not change password: " + (err.message || err.code);
  } finally {
    btn.disabled = false;
    btn.textContent = "Update Password";
  }
});

// ---------- Payments & QR Manager ----------
function setPayQrPreview(url) {
  const prev = document.getElementById("payQrPreview");
  const resolved = resolveAdminImagePath(url);
  if (resolved) {
    prev.src = resolved;
    prev.hidden = false;
  } else {
    prev.src = "";
    prev.hidden = true;
  }
}

document.getElementById("payQrUrl").addEventListener("input", (e) => setPayQrPreview(e.target.value));
document.getElementById("payQrClear").addEventListener("click", () => {
  document.getElementById("payQrUrl").value = "";
  setPayQrPreview("");
});

document.getElementById("payQrFile").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    // Keep QR code crisp and scannable (higher quality, compact PNG/JPEG)
    const dataUrl = await compressImageFile(file, 720, 0.9);
    document.getElementById("payQrUrl").value = dataUrl;
    setPayQrPreview(dataUrl);
    showToast("QR code ready — click Save Payment Methods Live!", "success");
  } catch (err) {
    showToast("Could not process QR image.", "error");
  }
});

document.getElementById("paymentsForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    codEnabled: document.getElementById("payCodEnabled").checked,
    codTitle: document.getElementById("payCodTitle").value.trim() || "Cash on Delivery (COD)",
    codSub: document.getElementById("payCodSub").value.trim() || "पार्सल मिलने पर पैसा दें",
    prepaidEnabled: document.getElementById("payPrepaidEnabled").checked,
    upiId: document.getElementById("payUpiId").value.trim(),
    upiName: document.getElementById("payUpiName").value.trim() || "Aaryogya Wellness",
    qrUrl: document.getElementById("payQrUrl").value.trim(),
    showGpay: document.getElementById("payShowGpay").checked,
    showPhonepe: document.getElementById("payShowPhonepe").checked,
    showPaytm: document.getElementById("payShowPaytm").checked,
    requireUtr: document.getElementById("payRequireUtr").checked,
    instructions: document.getElementById("payInstructions").value.trim(),
    bankEnabled: document.getElementById("payBankEnabled").checked,
    bankHolder: document.getElementById("payBankHolder").value.trim(),
    bankName: document.getElementById("payBankName").value.trim(),
    bankAccount: document.getElementById("payBankAccount").value.trim(),
    bankIfsc: document.getElementById("payBankIfsc").value.trim().toUpperCase(),
    customEnabled: document.getElementById("payCustomEnabled").checked,
    customLabel: document.getElementById("payCustomLabel").value.trim(),
    customUrl: document.getElementById("payCustomUrl").value.trim(),
    customNote: document.getElementById("payCustomNote").value.trim(),
    updatedAt: serverTimestamp()
  };

  if (!payload.codEnabled && !payload.prepaidEnabled) {
    showToast("At least one payment method (COD or Online) must be enabled.", "error");
    return;
  }

  const btn = document.getElementById("savePaymentsBtn");
  btn.disabled = true;
  btn.textContent = "Saving...";
  try {
    await setDoc(doc(db, "settings", "payment"), payload, { merge: true });
    showToast("Payment methods & QR updated live!", "success");
  } catch (err) {
    showToast("Save payment failed: " + err.code, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "💾 Save Payment Methods Live";
  }
});

// ---------- Store Settings ----------
document.getElementById("settingsForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    announcementText: document.getElementById("setAnnouncement").value.trim(),
    remainingStock: Number(document.getElementById("setStock").value) || 11,
    whatsappNumber: document.getElementById("setWhatsapp").value.replace(/\D/g, ""),
    whatsappMessage: document.getElementById("setWaMessage").value.trim(),
    freeGiftName: document.getElementById("setGiftName").value.trim() || "Acupressure Health Slipper",
    freeGiftValue: Number(document.getElementById("setGiftValue").value) || 999,
    supportEmail: document.getElementById("setEmail").value.trim(),
    companyAddress: document.getElementById("setAddress").value.trim(),
    updatedAt: serverTimestamp()
  };

  try {
    await setDoc(doc(db, "settings", "store"), payload, { merge: true });
    showToast("Store settings saved & updated live!", "success");
  } catch (err) {
    showToast("Save settings failed: " + err.code, "error");
  }
});
