/**
 * ArogyaWell Healthcare — JointFix (30 Capsules) Lead Generation Landing Page
 * - Real-time sync with Firebase Cloud Firestore (`aaryogya-wellness`).
 * - Simple 3-field Lead/Order Form: Name, Phone, Full Address (no online payment/COD).
 * - Multi-item Cart + Swiggy-style "+ Add to Cart" & live qty stepper on every product card.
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
} from "./firebase-init.js?v=8";

const cfg = window.AARYOGYAWELL_CONFIG;
const CART_KEY = "aw_cart_v1";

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

let toastTimer;
function showCartToast(msg) {
  const el = document.getElementById("cartToast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2000);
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

// Runtime state
let liveSettings = {
  whatsappNumber: cfg.whatsappNumber,
  whatsappMessage: cfg.whatsappMessage,
  supportEmail: cfg.supportEmail,
  companyAddress: cfg.companyAddress,
  announcementText: cfg.announcementText,
  remainingStock: cfg.remainingStock
};

let liveProducts = [...cfg.packs];
let cart = [];

try {
  const savedCart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
  if (Array.isArray(savedCart)) cart = savedCart;
} catch (_) {
  cart = [];
}

function saveCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch (_) {}
}

function getCartTotals() {
  let totalQty = 0;
  let totalMrp = 0;
  let totalPrice = 0;
  const items = cart.map((item) => {
    const qty = Math.max(1, Number(item.qty) || 1);
    const price = Number(item.price) || 0;
    const mrp = Number(item.mrp) || price;
    totalQty += qty;
    totalMrp += mrp * qty;
    totalPrice += price * qty;
    return {
      id: item.id,
      name: item.name,
      price,
      mrp,
      qty,
      image: item.image || "images/product-bottle.jpg",
      lineTotal: price * qty
    };
  });
  return { items, totalQty, totalMrp, totalPrice };
}

function getItemQty(productId) {
  const found = cart.find((c) => c.id === productId);
  return found ? Math.max(0, Number(found.qty) || 0) : 0;
}

function addToCart(productId, openDrawer = false) {
  const prod = liveProducts.find((p) => p.id === productId) || liveProducts[0];
  if (!prod) return;
  const existing = cart.find((c) => c.id === prod.id);
  if (existing) {
    existing.qty = Math.min(20, (Number(existing.qty) || 1) + 1);
  } else {
    cart.push({
      id: prod.id,
      name: prod.shortLabel || prod.name,
      price: Number(prod.price) || 0,
      mrp: Number(prod.mrp) || Number(prod.price) || 0,
      qty: 1,
      image: sanitizeImageUrl(prod.image) || "images/product-bottle.jpg"
    });
  }
  saveCart();
  renderCartUI();
  showCartToast(`✓ ${prod.shortLabel || prod.name} कार्ट में जुड़ गया!`);
  if (openDrawer) openCartDrawer();
}

function updateCartQty(productId, delta) {
  const idx = cart.findIndex((c) => c.id === productId);
  if (idx === -1) return;
  const next = (Number(cart[idx].qty) || 1) + delta;
  if (next <= 0) cart.splice(idx, 1);
  else cart[idx].qty = Math.min(20, next);
  saveCart();
  renderCartUI();
}

function removeFromCart(productId) {
  cart = cart.filter((c) => c.id !== productId);
  saveCart();
  renderCartUI();
}

function ensureCartNotEmpty() {
  if (!cart.length && liveProducts.length) {
    const p = liveProducts[0];
    cart.push({
      id: p.id,
      name: p.shortLabel || p.name,
      price: Number(p.price) || 0,
      mrp: Number(p.mrp) || Number(p.price) || 0,
      qty: 1,
      image: sanitizeImageUrl(p.image) || "images/product-bottle.jpg"
    });
    saveCart();
  }
}

// ---------- Cart Drawer ----------
const cartDrawer = document.getElementById("cartDrawer");
const cartBackdrop = document.getElementById("cartBackdrop");

function openCartDrawer() {
  renderCartUI();
  if (cartDrawer) cartDrawer.hidden = false;
  if (cartBackdrop) cartBackdrop.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeCartDrawer() {
  if (cartDrawer) cartDrawer.hidden = true;
  if (cartBackdrop) cartBackdrop.hidden = true;
  document.body.style.overflow = "";
}

document.getElementById("openCartBtn")?.addEventListener("click", openCartDrawer);
document.getElementById("closeCartBtn")?.addEventListener("click", closeCartDrawer);
cartBackdrop?.addEventListener("click", closeCartDrawer);
document.getElementById("drawerCheckoutBtn")?.addEventListener("click", () => {
  ensureCartNotEmpty();
  renderCartUI();
  closeCartDrawer();
  scrollToOrderForm();
});

function renderCartUI() {
  const { items, totalQty, totalPrice } = getCartTotals();

  const stickyCount = document.getElementById("stickyCartCount");
  if (stickyCount) stickyCount.textContent = String(totalQty);
  const drawerCount = document.getElementById("drawerCartCount");
  if (drawerCount) drawerCount.textContent = String(totalQty);
  const drawerTotal = document.getElementById("drawerCartTotal");
  if (drawerTotal) drawerTotal.textContent = inr(totalPrice);

  const drawerBody = document.getElementById("cartDrawerItems");
  if (drawerBody) {
    if (!items.length) {
      drawerBody.innerHTML = `<div class="cart-empty">आपका कार्ट खाली है। नीचे प्रोडक्ट चुनकर ऑर्डर करें!</div>`;
    } else {
      drawerBody.innerHTML = items
        .map(
          (it) => `
          <div class="drawer-item">
            <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.name)}" />
            <div class="drawer-item-info">
              <div class="drawer-item-name">${escapeHtml(it.name)}</div>
              <div class="drawer-item-price">${inr(it.price)} × ${it.qty} = ${inr(it.lineTotal)}</div>
            </div>
            <div class="qty-stepper">
              <button type="button" data-qty-dec="${escapeHtml(it.id)}" aria-label="Decrease">−</button>
              <span>${it.qty}</span>
              <button type="button" data-qty-inc="${escapeHtml(it.id)}" aria-label="Increase">+</button>
            </div>
            <button type="button" class="drawer-item-del" data-cart-del="${escapeHtml(it.id)}" aria-label="Remove">×</button>
          </div>`
        )
        .join("");
    }
  }

  const formCartList = document.getElementById("formCartList");
  if (formCartList) {
    if (!items.length) {
      formCartList.innerHTML = "";
    } else {
      formCartList.innerHTML = items
        .map(
          (it) => `
          <div class="cart-mini-item">
            <div class="cart-mini-info">
              <div class="cart-mini-name">${escapeHtml(it.name)}</div>
              <div class="cart-mini-price">${inr(it.lineTotal)}</div>
            </div>
            <div class="qty-stepper">
              <button type="button" data-qty-dec="${escapeHtml(it.id)}">−</button>
              <span>${it.qty}</span>
              <button type="button" data-qty-inc="${escapeHtml(it.id)}">+</button>
            </div>
          </div>`
        )
        .join("");
    }
  }

  updateSummary();
  renderExtraCatalog();
  renderPackOptions();
}

// Event delegation
document.addEventListener("click", (e) => {
  const dec = e.target.closest("[data-qty-dec]");
  if (dec) { updateCartQty(dec.dataset.qtyDec, -1); return; }
  const inc = e.target.closest("[data-qty-inc]");
  if (inc) { updateCartQty(inc.dataset.qtyInc, 1); return; }
  const del = e.target.closest("[data-cart-del]");
  if (del) { removeFromCart(del.dataset.cartDel); return; }

  const expressBtn = e.target.closest("[data-express-buy]");
  if (expressBtn) {
    ensureCartNotEmpty();
    renderCartUI();
    scrollToOrderForm();
    return;
  }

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

// ---------- Apply Store Settings ----------
function applySettings() {
  const annEl = document.getElementById("announcementText");
  if (
    annEl &&
    liveSettings.announcementText &&
    !/slipper|स्लीपर|online full payment|cod/i.test(liveSettings.announcementText)
  ) {
    annEl.textContent = liveSettings.announcementText;
  }

  const stockEl = document.getElementById("stockCount");
  if (stockEl && liveSettings.remainingStock !== undefined) stockEl.textContent = liveSettings.remainingStock;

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

lightboxClose?.addEventListener("click", closeLightbox);
lightbox?.addEventListener("click", (e) => { if (e.target === lightbox) closeLightbox(); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { closeLightbox(); closeCartDrawer(); }
});

// ---------- Scroll to Order Form ----------
function scrollToOrderForm() {
  const formSection = document.getElementById("orderFormSection");
  if (formSection) {
    formSection.scrollIntoView({ behavior: "smooth", block: "start" });
    const nameInput = document.getElementById("fullName");
    if (nameInput) setTimeout(() => nameInput.focus({ preventScroll: true }), 550);
  }
}

document.querySelectorAll("[data-scroll-order]").forEach((btn) => {
  btn.addEventListener("click", () => {
    ensureCartNotEmpty();
    renderCartUI();
    scrollToOrderForm();
  });
});

// ---------- Countdown Timer ----------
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
    timerEl.textContent =
      String(Math.floor(remaining / 60)).padStart(2, "0") +
      ":" +
      String(remaining % 60).padStart(2, "0");
  }
  updateTimer();
  setInterval(updateTimer, 1000);
}

// ---------- Sticky Bottom Bar & Floating WA ----------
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

// ---------- Dynamic Products Menu Rendering ----------
const packOptionsWrap = document.getElementById("packOptions");
const catalogSection = document.getElementById("dynamicProductsSection");
const catalogGrid = document.getElementById("catalogGrid");

function renderPackOptions() {
  if (!packOptionsWrap) return;
  packOptionsWrap.innerHTML = "";
  liveProducts.forEach((pack) => {
    const qty = getItemQty(pack.id);
    const label = document.createElement("div");
    label.className = "option-card" + (qty > 0 ? " selected" : "");
    const cleanBadge = (pack.badge && !/cod|online/i.test(pack.badge)) ? pack.badge : "BUY 1 GET 1 FREE";
    label.innerHTML = `
      <span class="option-card-left">
        <span class="option-title" style="display:block;">${escapeHtml(pack.label || pack.name)}<br><span class="option-sub">${escapeHtml(cleanBadge)}</span></span>
      </span>
      <span style="display:flex;align-items:center;gap:8px;">
        <span class="option-price"><s>${inr(pack.mrp)}</s>${inr(pack.price)}</span>
        ${
          qty > 0
            ? `<div class="catalog-stepper">
                <button type="button" data-qty-dec="${escapeHtml(pack.id)}" aria-label="Decrease">−</button>
                <span>${qty}</span>
                <button type="button" data-qty-inc="${escapeHtml(pack.id)}" aria-label="Increase">+</button>
              </div>`
            : `<button type="button" class="catalog-cart-btn" data-quick-add="${escapeHtml(pack.id)}">+ Add</button>`
        }
      </span>
    `;
    packOptionsWrap.appendChild(label);
  });

  packOptionsWrap.querySelectorAll("[data-quick-add]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      addToCart(btn.dataset.quickAdd, false);
    });
  });
}

function renderExtraCatalog() {
  if (!catalogSection || !catalogGrid) return;
  if (!liveProducts.length) {
    catalogSection.hidden = true;
    return;
  }

  catalogGrid.innerHTML = liveProducts
    .map((p) => {
      const imgUrl = sanitizeImageUrl(p.image) || "images/product-bottle.jpg";
      const badgeText = (p.badge && !/cod|online/i.test(p.badge)) ? p.badge : "🔥 BUY 1 GET 1";
      const qty = getItemQty(p.id);
      return `
        <article class="catalog-card">
          <div class="catalog-img-wrap">
            <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(p.name)}" loading="lazy" data-zoom-img />
            <button type="button" class="card-plus-fab ${qty > 0 ? "in-cart" : ""}" data-cat-add="${escapeHtml(p.id)}" aria-label="Add ${escapeHtml(p.name)} to cart">
              ${qty > 0 ? qty : "+"}
            </button>
          </div>
          <div class="catalog-info">
            <span class="catalog-badge">${escapeHtml(badgeText)}</span>
            <h3>${escapeHtml(p.name)}${p.volume ? ` (${escapeHtml(p.volume)})` : ""}</h3>
            ${p.description ? `<p class="catalog-desc">${escapeHtml(p.description)}</p>` : ""}
            <div class="catalog-buy-row">
              <span class="catalog-price">
                ${p.mrp && Number(p.mrp) > Number(p.price) ? `<s>${inr(p.mrp)}</s>` : ""}
                ${inr(p.price)}
              </span>
              <div class="catalog-actions">
                ${
                  qty > 0
                    ? `<div class="catalog-stepper">
                        <button type="button" data-qty-dec="${escapeHtml(p.id)}" aria-label="Decrease">−</button>
                        <span>${qty}</span>
                        <button type="button" data-qty-inc="${escapeHtml(p.id)}" aria-label="Increase">+</button>
                      </div>`
                    : `<button type="button" class="catalog-cart-btn" data-cat-add="${escapeHtml(p.id)}">+ Add to Cart</button>`
                }
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  catalogGrid.querySelectorAll("[data-cat-add]").forEach((btn) => {
    btn.addEventListener("click", () => addToCart(btn.dataset.catAdd, false));
  });

  catalogSection.hidden = false;
}

// ---------- Dynamic Reviews ----------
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
  const { items, totalQty, totalMrp, totalPrice } = getCartTotals();
  const fallback = liveProducts[0];
  const displayPack = items.length
    ? items.map((i) => `${i.name} ×${i.qty}`).join(", ")
    : fallback?.shortLabel || fallback?.name || "JointFix (30 Capsules — 1 Bottle)";
  const displayMrp = items.length ? totalMrp : Number(fallback?.mrp || 2499);
  const displayPrice = items.length ? totalPrice : Number(fallback?.price || 1999);

  const sumPack = document.getElementById("sumPackLabel");
  const sumMrp = document.getElementById("sumMrp");
  const sumTotal = document.getElementById("sumTotal");

  if (sumPack) sumPack.textContent = displayPack;
  if (sumMrp) sumMrp.textContent = inr(displayMrp);
  if (sumTotal) sumTotal.textContent = inr(displayPrice);

  const stickyNow = document.querySelector(".sticky-now");
  const stickyBtn = document.querySelector(".sticky-btn");
  if (stickyNow) stickyNow.textContent = totalQty > 0 ? inr(totalPrice) : inr(displayPrice);
  if (stickyBtn) {
    stickyBtn.textContent =
      totalQty > 0
        ? `अभी ऑर्डर पक्का करें (${totalQty} आइटम • ${inr(totalPrice)})`
        : "अभी ऑर्डर पक्का करें";
  }
}

// Initialize defaults immediately
applySettings();
renderPackOptions();
renderExtraCatalog();
renderCartUI();

// ---------- Real-Time Firebase Firestore Listeners ----------
try {
  onSnapshot(doc(db, "settings", "store"), (snap) => {
    if (snap.exists()) {
      liveSettings = { ...liveSettings, ...snap.data() };
      applySettings();
    }
  }, () => {});

  onSnapshot(
    query(collection(db, "products"), where("active", "==", true)),
    (snap) => {
      if (!snap.empty) {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((p) => !["joint-pain-oil-1", "joint-pain-oil-2"].includes(p.id))
          .sort((a, b) => (Number(a.sortOrder) || 99) - (Number(b.sortOrder) || 99));
        if (rows.length) {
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
          renderCartUI();
        }
      }
    },
    () => {}
  );

  onSnapshot(
    query(collection(db, "reviews"), where("visible", "==", true)),
    (snap) => {
      if (!snap.empty) {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((r) => !/ऑयल|तेल|मालिश/.test(String(r.text || "")))
          .sort((a, b) => (Number(a.sortOrder) || 99) - (Number(b.sortOrder) || 99));
        if (rows.length) renderReviews(rows);
      }
    },
    () => {}
  );

  const IMAGE_SLOTS = [
    "heroBanner", "productBottle", "doctorAvatar",
    "customer1", "customer2", "customer3", "customer4",
    "herb1", "herb2", "herb3", "herb4"
  ];

  // Filter out stale slipper/COD/Online payment copy from live CMS overrides
  onSnapshot(doc(db, "settings", "content"), (snap) => {
    if (!snap.exists()) return;
    const data = snap.data();
    const blockedKeys = new Set([
      "heroPriceTag", "heroCtaText", "heroCtaSub", "offerTitle", "offerDesc"
    ]);
    Object.keys(data).forEach((key) => {
      if (key === "faqs" || key === "updatedAt" || blockedKeys.has(key)) return;
      const val = data[key];
      if (typeof val === "string" && val.trim() !== "" && !/slipper|स्लीपर|online full payment/i.test(val)) {
        document.querySelectorAll(`[data-cms="${key}"]`).forEach((el) => { el.textContent = val; });
      }
    });
    if (Array.isArray(data.faqs) && data.faqs.length) {
      const faqList = document.getElementById("faqList");
      if (faqList) {
        faqList.innerHTML = data.faqs
          .filter((f) => f && f.q && f.a && !/ऑनलाइन|COD/i.test(f.a))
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
  }, () => {});

  IMAGE_SLOTS.forEach((slot) => {
    onSnapshot(doc(db, "settings", "img_" + slot), (snap) => {
      if (!snap.exists()) return;
      const src = sanitizeImageUrl(snap.data().url);
      if (!src) return;
      document.querySelectorAll(`[data-img-slot="${slot}"]`).forEach((img) => { img.src = src; });
    }, () => {});
  });
} catch (_) {}

// ---------- Simple 3-Field Lead / Order Form Submission ----------
const form = document.getElementById("orderForm");
const successBox = document.getElementById("orderSuccess");
const submitBtn = document.getElementById("submitOrderBtn");
const statusEl = document.getElementById("formStatus");

function setError(id, msg) {
  const el = document.getElementById("err-" + id);
  if (el) el.textContent = msg || "";
}

function generateOrderId() {
  return "AW-" + Math.floor(100000 + Math.random() * 900000);
}

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (statusEl) statusEl.textContent = "";

  ensureCartNotEmpty();
  const { items, totalQty, totalMrp, totalPrice } = getCartTotals();

  const fullName = document.getElementById("fullName").value.trim();
  const phone = document.getElementById("phone").value.replace(/\D/g, "");
  const address = document.getElementById("address").value.trim();

  let valid = true;
  ["fullName", "phone", "address"].forEach((k) => setError(k, ""));

  if (fullName.length < 2) { setError("fullName", "कृपया अपना पूरा नाम लिखें।"); valid = false; }
  if (!/^[6-9]\d{9}$/.test(phone)) { setError("phone", "कृपया सही 10 अंकों का मोबाइल नंबर डालें।"); valid = false; }
  if (address.length < 8) { setError("address", "कृपया अपना पूरा पता लिखें।"); valid = false; }

  if (!valid) {
    if (statusEl) statusEl.textContent = "कृपया लाल रंग में दिखाए गए फ़ील्ड सही करें।";
    return;
  }

  // Extract 6-digit pincode from full address if customer typed one (keeps Firestore rule happy!)
  const pinMatch = address.match(/\b[1-9]\d{5}\b/);
  const extractedPin = pinMatch ? pinMatch[0] : "000000";

  const orderId = generateOrderId();
  const packSummary = items.map((i) => `${i.name} ×${i.qty}`).join(", ");

  const orderDoc = {
    orderId,
    fullName,
    phone,
    address,
    city: "Address Provided",
    state: "India",
    pincode: extractedPin,
    productId: items[0]?.id || liveProducts[0]?.id || "jointfix-cap-1",
    packLabel: packSummary.slice(0, 180),
    items: items.map(({ id, name, price, qty, lineTotal }) => ({ id, name, price, qty, lineTotal })),
    quantity: Math.min(20, totalQty),
    mrp: totalMrp,
    amount: totalPrice,
    offer: "BUY 1 GET 1 FREE",
    paymentMethod: "Order Lead (Call to Confirm)",
    paymentType: "LEAD",
    utrNumber: "",
    freeGift: "Buy 1 Get 1",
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
    document.getElementById("recAddress").textContent = address;
    document.getElementById("recPack").textContent = packSummary;
    document.getElementById("recTotal").textContent = inr(orderDoc.amount);

    cart = [];
    saveCart();
    renderCartUI();

    form.style.display = "none";
    successBox.classList.add("is-visible");
    orderSection.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (err) {
    console.error("Order submit error:", err);
    if (statusEl) statusEl.textContent = "ऑर्डर सेव नहीं हो पाया। कृपया इंटरनेट चेक करें और दोबारा प्रयास करें।";
  } finally {
    submitBtn.disabled = false;
    submitBtn.querySelector(".cta-btn-main").textContent = "अभी ऑर्डर पक्का करें";
  }
});

document.getElementById("placeAnotherOrder")?.addEventListener("click", () => {
  form.reset();
  renderCartUI();
  successBox.classList.remove("is-visible");
  form.style.display = "grid";
});
