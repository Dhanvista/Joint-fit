/**
 * Aaryogyawell Customer Landing Page (100% Customer-Dedicated)
 * Connected in real time 24/7 to Firebase Cloud Firestore (`aaryogya-wellness`):
 * - Streams live active products, visible customer reviews, and store offer settings.
 * - Submits customer orders securely (create-only) straight to Firestore `orders`.
 */
import {
  db,
  collection,
  doc,
  setDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp
} from "./firebase-init.js?v=2";

const cfg = window.AARYOGYAWELL_CONFIG;

// ---------- Helpers ----------
function inr(num) {
  return "₹" + Number(num || 0).toLocaleString("en-IN");
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function starString(rating) {
  const n = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));
  return "★".repeat(n) + "☆".repeat(5 - n);
}

function sanitizeImageUrl(url) {
  if (!url) return "";
  const trimmed = String(url).trim();
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("images/") ||
    trimmed.startsWith("data:image/")
  ) {
    return trimmed;
  }
  return "";
}

// Capture UTM tracking params
const params = new URLSearchParams(window.location.search);
const utmData = {
  utmSource: params.get("utm_source") || "",
  utmCampaign: params.get("utm_campaign") || "",
  utmMedium: params.get("utm_medium") || "",
  utmTerm: params.get("utm_term") || "",
  pageUrl: window.location.href
};

// Mutable runtime store config (synced from Firestore `settings/store`)
let liveSettings = {
  whatsappNumber: cfg.whatsappNumber,
  whatsappMessage: cfg.whatsappMessage,
  supportEmail: cfg.supportEmail,
  companyAddress: cfg.companyAddress,
  announcementText: cfg.announcementText,
  remainingStock: cfg.remainingStock,
  freeGiftName: cfg.freeGift.name,
  freeGiftValue: cfg.freeGift.value
};

let liveProducts = [...cfg.packs];
let selectedPack = liveProducts[0];
let selectedPayment = "COD";

// ---------- Apply Settings to DOM ----------
function applySettings() {
  const annEl = document.getElementById("announcementText");
  if (annEl && liveSettings.announcementText) annEl.textContent = liveSettings.announcementText;

  const stockEl = document.getElementById("stockCount");
  if (stockEl && liveSettings.remainingStock !== undefined) {
    stockEl.textContent = liveSettings.remainingStock;
  }

  const waFloat = document.getElementById("floatingWaLink");
  if (waFloat) {
    waFloat.href =
      "https://wa.me/" +
      String(liveSettings.whatsappNumber || "").replace(/\D/g, "") +
      "?text=" +
      encodeURIComponent(liveSettings.whatsappMessage || "");
  }

  const emailEl = document.getElementById("supportEmailLink");
  if (emailEl && liveSettings.supportEmail) {
    emailEl.textContent = liveSettings.supportEmail;
    emailEl.href = "mailto:" + liveSettings.supportEmail;
  }

  const addrEl = document.getElementById("companyAddress");
  if (addrEl && liveSettings.companyAddress) addrEl.textContent = liveSettings.companyAddress;

  updateSummary();
}

// ---------- Lightbox Zoom Modal ----------
const lightbox = document.getElementById("lightboxModal");
const lightboxContent = document.getElementById("lightboxContent");
const lightboxClose = document.getElementById("lightboxClose");

function openLightboxImage(src, alt) {
  if (!lightbox || !lightboxContent || !src) return;
  lightboxContent.innerHTML = "";
  const img = document.createElement("img");
  img.src = src;
  img.alt = alt || "Preview";
  lightboxContent.appendChild(img);
  lightbox.classList.add("is-open");
  document.body.style.overflow = "hidden";
}

function openLightboxNode(node) {
  if (!lightbox || !lightboxContent) return;
  lightboxContent.innerHTML = "";
  const clone = node.cloneNode(true);
  clone.classList.add("lightbox-wa-clone");
  lightboxContent.appendChild(clone);
  lightbox.classList.add("is-open");
  document.body.style.overflow = "hidden";
}

function closeLightbox() {
  if (!lightbox) return;
  lightbox.classList.remove("is-open");
  lightboxContent.innerHTML = "";
  document.body.style.overflow = "";
}

// Event delegation so dynamically synced reviews/products also zoom smoothly
document.addEventListener("click", (e) => {
  const imgTrigger = e.target.closest("[data-zoom-img]");
  if (imgTrigger) {
    const img = imgTrigger.tagName === "IMG" ? imgTrigger : imgTrigger.querySelector("img");
    if (img) openLightboxImage(img.src, img.alt);
    return;
  }
  const waTrigger = e.target.closest("[data-zoom-wa]");
  if (waTrigger && !e.target.closest(".lightbox-modal")) {
    openLightboxNode(waTrigger);
  }
});

if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
if (lightbox) {
  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox) closeLightbox();
  });
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeLightbox();
});

// ---------- Scroll to Order Form ----------
function scrollToOrderForm(preselectProductId) {
  if (preselectProductId) {
    const found = liveProducts.find((p) => p.id === preselectProductId);
    if (found) {
      selectedPack = found;
      renderPackOptions();
      updateSummary();
    }
  }
  const formSection = document.getElementById("orderFormSection");
  if (formSection) {
    formSection.scrollIntoView({ behavior: "smooth", block: "start" });
    const nameInput = document.getElementById("fullName");
    if (nameInput) setTimeout(() => nameInput.focus({ preventScroll: true }), 550);
  }
}

document.querySelectorAll("[data-scroll-order]").forEach((btn) => {
  btn.addEventListener("click", () => scrollToOrderForm());
});

// ---------- Live Countdown Timer ----------
const timerEl = document.getElementById("countdownTimer");
if (timerEl) {
  const TIMER_KEY = "aaryogyawell_offer_end";
  const durationMs = (cfg.countdownMinutes || 15) * 60 * 1000;
  let endTime = Number(sessionStorage.getItem(TIMER_KEY));
  if (!endTime || endTime <= Date.now()) {
    endTime = Date.now() + durationMs;
    sessionStorage.setItem(TIMER_KEY, String(endTime));
  }

  function updateTimer() {
    let remaining = Math.max(0, Math.floor((endTime - Date.now()) / 1000));
    if (remaining === 0) {
      endTime = Date.now() + durationMs;
      sessionStorage.setItem(TIMER_KEY, String(endTime));
      remaining = Math.floor(durationMs / 1000);
    }
    const mins = String(Math.floor(remaining / 60)).padStart(2, "0");
    const secs = String(remaining % 60).padStart(2, "0");
    timerEl.textContent = mins + ":" + secs;
  }

  updateTimer();
  setInterval(updateTimer, 1000);
}

// ---------- Sticky Bottom Bar & Floating WA Visibility ----------
const stickyBar = document.getElementById("stickyBar");
const heroTrigger = document.getElementById("heroCtaTrigger");
const orderSection = document.getElementById("orderFormSection");

function handleStickyVisibility() {
  if (!stickyBar || !heroTrigger) return;
  const pastHero = heroTrigger.getBoundingClientRect().bottom < 0;
  let insideOrder = false;
  if (orderSection) {
    const rect = orderSection.getBoundingClientRect();
    insideOrder = rect.top < window.innerHeight * 0.72 && rect.bottom > 100;
  }
  const showSticky = pastHero && !insideOrder;
  stickyBar.classList.toggle("is-visible", showSticky);
  document.body.classList.toggle("sticky-active", showSticky);
  document.body.classList.toggle("in-order-form", insideOrder);
}

window.addEventListener("scroll", handleStickyVisibility, { passive: true });
handleStickyVisibility();

// ---------- Dynamic Products Rendering ----------
const packOptionsWrap = document.getElementById("packOptions");
const catalogSection = document.getElementById("dynamicProductsSection");
const catalogGrid = document.getElementById("catalogGrid");

function renderPackOptions() {
  if (!packOptionsWrap) return;
  if (!liveProducts.some((p) => p.id === selectedPack?.id)) {
    selectedPack = liveProducts[0];
  }
  packOptionsWrap.innerHTML = "";
  liveProducts.forEach((pack) => {
    const checked = pack.id === selectedPack.id;
    const label = document.createElement("label");
    label.className = "option-card" + (checked ? " selected" : "");
    label.innerHTML = `
      <span class="option-card-left">
        <input type="radio" name="packId" value="${escapeHtml(pack.id)}" ${checked ? "checked" : ""}>
        <span>
          <span class="option-title">${escapeHtml(pack.label || pack.name)}</span><br>
          <span class="option-sub">${escapeHtml(pack.badge || "Free Delivery + COD")}</span>
        </span>
      </span>
      <span class="option-price">
        <s>${inr(pack.mrp)}</s>
        ${inr(pack.price)}
      </span>
    `;
    packOptionsWrap.appendChild(label);
  });

  packOptionsWrap.querySelectorAll('input[name="packId"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      selectedPack = liveProducts.find((p) => p.id === radio.value) || liveProducts[0];
      packOptionsWrap.querySelectorAll(".option-card").forEach((c) => c.classList.remove("selected"));
      radio.closest(".option-card").classList.add("selected");
      updateSummary();
    });
  });
}

function renderExtraCatalog() {
  if (!catalogSection || !catalogGrid) return;
  // Show catalog section whenever extra products exist beyond the default flagship oil packs
  const extraProducts = liveProducts.filter(
    (p) => !["joint-pain-oil-1", "joint-pain-oil-2"].includes(p.id)
  );
  if (!extraProducts.length) {
    catalogSection.hidden = true;
    return;
  }

  catalogGrid.innerHTML = extraProducts
    .map((p) => {
      const imgUrl = sanitizeImageUrl(p.image) || "images/product-bottle.jpg";
      const savings = Math.max(0, Number(p.mrp || 0) - Number(p.price || 0));
      const badgeText = p.badge || (savings > 0 ? `₹${savings} बचत` : "100% आयुर्वेदिक");
      return `
        <article class="catalog-card">
          <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(p.name)}" loading="lazy" data-zoom-img />
          <div class="catalog-info">
            <span class="catalog-badge">${escapeHtml(badgeText)}</span>
            <h3>${escapeHtml(p.name)}</h3>
            ${p.description ? `<p class="catalog-desc">${escapeHtml(p.description)}</p>` : ""}
            <div class="catalog-buy-row">
              <span class="catalog-price">
                ${p.mrp && Number(p.mrp) > Number(p.price) ? `<s>${inr(p.mrp)}</s>` : ""}
                ${inr(p.price)}
              </span>
              <button type="button" class="catalog-buy-btn" data-select-product="${escapeHtml(p.id)}">BUY NOW</button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  catalogGrid.querySelectorAll("[data-select-product]").forEach((btn) => {
    btn.addEventListener("click", () => {
      scrollToOrderForm(btn.getAttribute("data-select-product"));
    });
  });

  catalogSection.hidden = false;
}

// ---------- Dynamic Reviews Rendering ----------
function renderReviews(reviews) {
  const listEl = document.getElementById("reviewsList");
  if (!listEl || !reviews.length) return;
  listEl.innerHTML = reviews
    .map((r) => {
      const imgUrl = sanitizeImageUrl(r.photoUrl);
      return `
        <article class="review-card">
          <div class="review-head">
            <div>
              <span class="reviewer-name">${escapeHtml(r.name)}</span>
              ${r.verified !== false ? `<span class="verified-badge">✔ सत्यापित खरीदार</span>` : ""}
            </div>
            <span class="stars" aria-label="${Number(r.rating) || 5} out of 5 stars">${starString(r.rating)}</span>
          </div>
          <p class="review-text">"${escapeHtml(r.text)}"</p>
          ${imgUrl ? `<img class="review-img" src="${escapeHtml(imgUrl)}" alt="${escapeHtml(r.name)} रिव्यू फोटो" loading="lazy" data-zoom-img />` : ""}
        </article>
      `;
    })
    .join("");
}

// ---------- Order Summary ----------
function updateSummary() {
  if (!selectedPack) return;
  const sumPack = document.getElementById("sumPackLabel");
  const sumMrp = document.getElementById("sumMrp");
  const sumGift = document.getElementById("sumGift");
  const sumTotal = document.getElementById("sumTotal");

  if (sumPack) sumPack.textContent = selectedPack.shortLabel || selectedPack.name;
  if (sumMrp) sumMrp.textContent = inr(selectedPack.mrp || selectedPack.price);
  if (sumGift) {
    if (selectedPayment === "PREPAID") {
      sumGift.textContent = `FREE ${liveSettings.freeGiftName} (₹${liveSettings.freeGiftValue})`;
      sumGift.classList.add("gift-unlocked");
    } else {
      sumGift.textContent = "सिर्फ Online Full Payment पर";
      sumGift.classList.remove("gift-unlocked");
    }
  }
  if (sumTotal) sumTotal.textContent = inr(selectedPack.price);
}

document.querySelectorAll('input[name="paymentMethod"]').forEach((radio) => {
  radio.addEventListener("change", () => {
    selectedPayment = radio.value;
    document.querySelectorAll("[data-payment-card]").forEach((c) => c.classList.remove("selected"));
    radio.closest(".option-card").classList.add("selected");
    updateSummary();
  });
});

// Initialize defaults immediately for instant render
applySettings();
renderPackOptions();
renderExtraCatalog();
updateSummary();

// ---------- Real-Time Firebase Firestore Listeners ----------
try {
  // 1. Live Store Settings
  onSnapshot(
    doc(db, "settings", "store"),
    (snap) => {
      if (snap.exists()) {
        liveSettings = { ...liveSettings, ...snap.data() };
        applySettings();
      }
    },
    (err) => console.warn("Store settings sync skipped:", err.code)
  );

  // 2. Live Active Products
  onSnapshot(
    query(collection(db, "products"), where("active", "==", true)),
    (snap) => {
      if (!snap.empty) {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (Number(a.sortOrder) || 99) - (Number(b.sortOrder) || 99));
        liveProducts = rows.map((p) => ({
          ...p,
          shortLabel: p.shortLabel || `${p.name}${p.volume ? ` (${p.volume})` : ""}`,
          label: p.label || `${p.name}${p.volume ? ` — ${p.volume}` : ""}`,
          quantity: Number(p.quantity) || 1,
          mrp: Number(p.mrp) || Number(p.price) || 0,
          price: Number(p.price) || 0
        }));
        renderPackOptions();
        renderExtraCatalog();
        updateSummary();
      }
    },
    (err) => console.warn("Products sync skipped:", err.code)
  );

  // 3. Live Visible Reviews
  onSnapshot(
    query(collection(db, "reviews"), where("visible", "==", true)),
    (snap) => {
      if (!snap.empty) {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (Number(a.sortOrder) || 99) - (Number(b.sortOrder) || 99));
        renderReviews(rows);
      }
    },
    (err) => console.warn("Reviews sync skipped:", err.code)
  );

  // 4. Live Page Content (text blocks + FAQs) & Individual Image Slots
  const IMAGE_SLOTS = [
    "heroBanner", "productBottle", "slipper", "doctorAvatar",
    "customer1", "customer2", "customer3", "customer4",
    "herb1", "herb2", "herb3", "herb4",
    "step1", "step2", "step3"
  ];

  onSnapshot(
    doc(db, "settings", "content"),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      Object.keys(data).forEach((key) => {
        if (key === "faqs" || key === "updatedAt") return;
        const val = data[key];
        if (typeof val === "string" && val.trim() !== "") {
          document.querySelectorAll(`[data-cms="${key}"]`).forEach((el) => {
            el.textContent = val;
          });
        }
      });
      if (Array.isArray(data.faqs) && data.faqs.length) {
        const faqList = document.getElementById("faqList");
        if (faqList) {
          faqList.innerHTML = data.faqs
            .filter((f) => f && f.q && f.a)
            .map(
              (f, idx) => `
              <details class="faq-item"${idx === 0 ? " open" : ""}>
                <summary>${escapeHtml(f.q)}</summary>
                <div class="faq-answer">${escapeHtml(f.a)}</div>
              </details>`
            )
            .join("");
        }
      }
    },
    (err) => console.warn("Content sync skipped:", err.code)
  );

  IMAGE_SLOTS.forEach((slot) => {
    onSnapshot(
      doc(db, "settings", "img_" + slot),
      (snap) => {
        if (!snap.exists()) return;
        const src = sanitizeImageUrl(snap.data().url);
        if (!src) return;
        document.querySelectorAll(`[data-img-slot="${slot}"]`).forEach((img) => {
          img.src = src;
        });
      },
      () => {}
    );
  });
} catch (e) {
  console.warn("Firebase live listeners unavailable:", e);
}

// ---------- Order Form Validation & Real-Time Firestore Submission ----------
const form = document.getElementById("orderForm");
const successBox = document.getElementById("orderSuccess");
const submitBtn = document.getElementById("submitOrderBtn");
const statusEl = document.getElementById("formStatus");

function setError(id, msg) {
  const el = document.getElementById("err-" + id);
  if (el) el.textContent = msg || "";
}

function generateOrderId() {
  const rand = Math.floor(100000 + Math.random() * 900000);
  return "AW-" + rand;
}

if (form) {
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (statusEl) statusEl.textContent = "";

    const fullName = document.getElementById("fullName").value.trim();
    const phone = document.getElementById("phone").value.replace(/\D/g, "");
    const address = document.getElementById("address").value.trim();
    const city = document.getElementById("city").value.trim();
    const state = document.getElementById("state").value;
    const pincode = document.getElementById("pincode").value.replace(/\D/g, "");

    let valid = true;
    ["fullName", "phone", "address", "city", "state", "pincode"].forEach((k) => setError(k, ""));

    if (fullName.length < 2) {
      setError("fullName", "कृपया अपना पूरा नाम लिखें।");
      valid = false;
    }
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError("phone", "कृपया सही 10 अंकों का मोबाइल नंबर डालें।");
      valid = false;
    }
    if (address.length < 8) {
      setError("address", "कृपया पूरा पता (मकान नं., गली, लैंडमार्क) लिखें।");
      valid = false;
    }
    if (city.length < 2) {
      setError("city", "कृपया अपना शहर या जिला लिखें।");
      valid = false;
    }
    if (!state) {
      setError("state", "कृपया अपना राज्य चुनें।");
      valid = false;
    }
    if (!/^\d{6}$/.test(pincode)) {
      setError("pincode", "कृपया सही 6 अंकों का पिन कोड डालें।");
      valid = false;
    }

    if (!valid) {
      if (statusEl) statusEl.textContent = "कृपया लाल रंग में दिखाए गए फ़ील्ड सही करें।";
      return;
    }

    const orderId = generateOrderId();
    const isPrepaid = selectedPayment === "PREPAID";
    const orderDoc = {
      orderId,
      fullName,
      phone,
      address,
      city,
      state,
      pincode,
      productId: selectedPack.id,
      packLabel: selectedPack.shortLabel || selectedPack.name,
      quantity: Number(selectedPack.quantity) || 1,
      mrp: Number(selectedPack.mrp) || Number(selectedPack.price),
      amount: Number(selectedPack.price),
      paymentMethod: isPrepaid ? "Online Full Payment (Prepaid)" : "Cash on Delivery (COD)",
      paymentType: isPrepaid ? "PREPAID" : "COD",
      freeGift: isPrepaid ? `${liveSettings.freeGiftName} (FREE)` : "No",
      status: "New",
      trackingId: "",
      courier: "",
      notes: "",
      utmSource: utmData.utmSource,
      utmCampaign: utmData.utmCampaign,
      utmMedium: utmData.utmMedium,
      utmTerm: utmData.utmTerm,
      pageUrl: utmData.pageUrl,
      createdAtClient: new Date().toISOString(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    submitBtn.disabled = true;
    submitBtn.querySelector(".cta-btn-main").textContent = "ऑर्डर सेव हो रहा है...";

    try {
      await setDoc(doc(db, "orders", orderId), orderDoc);

      document.getElementById("recOrderId").textContent = orderId;
      document.getElementById("recName").textContent = fullName;
      document.getElementById("recPhone").textContent = phone;
      document.getElementById("recAddress").textContent = `${address}, ${city}, ${state} - ${pincode}`;
      document.getElementById("recPack").textContent = orderDoc.packLabel;
      document.getElementById("recPayment").textContent = orderDoc.paymentMethod;
      document.getElementById("recGift").textContent = orderDoc.freeGift;
      document.getElementById("recTotal").textContent = inr(orderDoc.amount);

      const waMsg = [
        `नमस्ते Aaryogyawell टीम!`,
        `मेरा नया ऑर्डर कन्फर्म करें:`,
        `ऑर्डर ID: ${orderId}`,
        `नाम: ${fullName}`,
        `मोबाइल: ${phone}`,
        `पता: ${address}, ${city}, ${state} - ${pincode}`,
        `पैक: ${orderDoc.packLabel}`,
        `पेमेंट: ${orderDoc.paymentMethod}`,
        `फ्री गिफ्ट: ${orderDoc.freeGift}`,
        `कुल राशि: ${inr(orderDoc.amount)}`
      ].join("\n");

      document.getElementById("waOrderConfirmBtn").href =
        "https://wa.me/" +
        String(liveSettings.whatsappNumber || "").replace(/\D/g, "") +
        "?text=" +
        encodeURIComponent(waMsg);

      form.style.display = "none";
      successBox.classList.add("is-visible");
      orderSection.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      console.error("Order submit error:", err);
      if (statusEl) {
        statusEl.textContent = "ऑर्डर सेव नहीं हो पाया। कृपया इंटरनेट चेक करें और दोबारा प्रयास करें।";
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.querySelector(".cta-btn-main").textContent = "अभी ऑर्डर पक्का करें (ORDER NOW)";
    }
  });
}

const placeAnotherBtn = document.getElementById("placeAnotherOrder");
if (placeAnotherBtn) {
  placeAnotherBtn.addEventListener("click", () => {
    form.reset();
    selectedPack = liveProducts[0];
    selectedPayment = "COD";
    renderPackOptions();
    document.querySelectorAll("[data-payment-card]").forEach((c, idx) => {
      c.classList.toggle("selected", idx === 0);
    });
    updateSummary();
    successBox.classList.remove("is-visible");
    form.style.display = "grid";
  });
}
