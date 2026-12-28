/**
 * Aaryogyawell Customer Landing Page (100% Customer-Dedicated)
 * - Live real-time sync with Firebase Cloud Firestore (`aaryogya-wellness`):
 *   products, reviews, store settings, full CMS content/images, and payment/QR config.
 * - Minimal-click Shopping Cart + Express Checkout + UPI/QR/Bank/Custom payment options.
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
} from "./firebase-init.js?v=6";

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

function sanitizeLinkUrl(url) {
  if (!url) return "";
  const trimmed = String(url).trim();
  return trimmed.startsWith("https://") || trimmed.startsWith("http://") ? trimmed : "";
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
  remainingStock: cfg.remainingStock,
  freeGiftName: cfg.freeGift.name,
  freeGiftValue: cfg.freeGift.value
};

let livePayment = {
  codEnabled: true,
  codTitle: "Cash on Delivery (COD)",
  codSub: "पार्सल मिलने पर पैसा दें",
  prepaidEnabled: true,
  upiId: "",
  upiName: "Aaryogya Wellness",
  qrUrl: "",
  showGpay: true,
  showPhonepe: true,
  showPaytm: true,
  requireUtr: false,
  instructions: "",
  bankEnabled: false,
  bankHolder: "",
  bankName: "",
  bankAccount: "",
  bankIfsc: "",
  customEnabled: false,
  customLabel: "",
  customUrl: "",
  customNote: ""
};

let liveProducts = [...cfg.packs];
let selectedPayment = "COD";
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

  // Drawer body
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

  // Inline mini cart inside order form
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
  renderOnlinePaymentBox();
  renderExtraCatalog();
  renderPackOptions();
}

// Event delegation for cart buttons
document.addEventListener("click", (e) => {
  const dec = e.target.closest("[data-qty-dec]");
  if (dec) { updateCartQty(dec.dataset.qtyDec, -1); return; }
  const inc = e.target.closest("[data-qty-inc]");
  if (inc) { updateCartQty(inc.dataset.qtyInc, 1); return; }
  const del = e.target.closest("[data-cart-del]");
  if (del) { removeFromCart(del.dataset.cartDel); return; }

  const addFlag = e.target.closest("[data-add-flagship]");
  if (addFlag) {
    addToCart(liveProducts[0]?.id, false);
    return;
  }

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
  if (annEl && liveSettings.announcementText) annEl.textContent = liveSettings.announcementText;

  const stockEl = document.getElementById("stockCount");
  if (stockEl && liveSettings.remainingStock !== undefined) stockEl.textContent = liveSettings.remainingStock;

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

  const prepaidSub = document.getElementById("prepaidSubText");
  if (prepaidSub) prepaidSub.textContent = `🎁 FREE ₹${liveSettings.freeGiftValue} ${liveSettings.freeGiftName}`;

  updateSummary();
}

// ---------- Apply Live Payment & QR Config ----------
function applyPaymentSettings() {
  const codCard = document.querySelector('[data-payment-card="COD"]');
  const preCard = document.querySelector('[data-payment-card="PREPAID"]');
  const codTitle = document.getElementById("codTitleText");
  const codSub = document.getElementById("codSubText");

  if (codTitle) codTitle.textContent = livePayment.codTitle || "Cash on Delivery (COD)";
  if (codSub) codSub.textContent = livePayment.codSub || "पार्सल मिलने पर पैसा दें";

  if (codCard) codCard.hidden = !livePayment.codEnabled;
  if (preCard) preCard.hidden = !livePayment.prepaidEnabled;

  // Auto-select valid payment method if one is disabled
  if (selectedPayment === "COD" && !livePayment.codEnabled && livePayment.prepaidEnabled) {
    selectedPayment = "PREPAID";
  } else if (selectedPayment === "PREPAID" && !livePayment.prepaidEnabled && livePayment.codEnabled) {
    selectedPayment = "COD";
  }

  document.querySelectorAll('[name="paymentMethod"]').forEach((r) => {
    r.checked = r.value === selectedPayment;
    r.closest(".option-card")?.classList.toggle("selected", r.checked);
  });

  renderOnlinePaymentBox();
  updateSummary();
}

function renderOnlinePaymentBox() {
  const box = document.getElementById("onlinePaymentBox");
  if (!box) return;
  const showBox = selectedPayment === "PREPAID" && livePayment.prepaidEnabled;
  box.hidden = !showBox;
  if (!showBox) return;

  const { totalPrice } = getCartTotals();
  const amount = totalPrice > 0 ? totalPrice : Number(liveProducts[0]?.price || 1999);

  // QR code
  const qrWrap = document.getElementById("livePayQrWrap");
  const qrImg = document.getElementById("livePayQrImg");
  const qrSrc = sanitizeImageUrl(livePayment.qrUrl);
  if (qrWrap && qrImg) {
    if (qrSrc) {
      qrImg.src = qrSrc;
      qrWrap.hidden = false;
    } else {
      qrWrap.hidden = true;
    }
  }

  // UPI ID + Copy + Deep links
  const upiRow = document.getElementById("liveUpiRow");
  const upiIdText = document.getElementById("liveUpiIdText");
  const appsWrap = document.getElementById("liveUpiApps");
  const upiId = (livePayment.upiId || "").trim();

  if (upiRow && upiIdText) {
    if (upiId) {
      upiIdText.textContent = upiId;
      upiRow.hidden = false;
    } else {
      upiRow.hidden = true;
    }
  }

  if (appsWrap) {
    if (upiId) {
      const pn = encodeURIComponent(livePayment.upiName || "Aaryogya Wellness");
      const tn = encodeURIComponent("Aaryogya Wellness Order");
      const upiLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${pn}&am=${amount}&cu=INR&tn=${tn}`;
      const buttons = [];
      if (livePayment.showGpay !== false) buttons.push(`<a class="pay-app-btn gpay" href="${upiLink}">GPay • ₹${amount}</a>`);
      if (livePayment.showPhonepe !== false) buttons.push(`<a class="pay-app-btn phonepe" href="${upiLink}">PhonePe • ₹${amount}</a>`);
      if (livePayment.showPaytm !== false) buttons.push(`<a class="pay-app-btn paytm" href="${upiLink}">Paytm • ₹${amount}</a>`);
      appsWrap.innerHTML = buttons.join("");
      appsWrap.hidden = buttons.length === 0;
    } else {
      appsWrap.hidden = true;
    }
  }

  // Bank transfer
  const bankBox = document.getElementById("liveBankBox");
  if (bankBox) {
    if (livePayment.bankEnabled && (livePayment.bankAccount || livePayment.bankIfsc)) {
      bankBox.innerHTML = `
        <strong>🏦 Bank Transfer Details:</strong><br>
        ${livePayment.bankHolder ? `A/C Name: <strong>${escapeHtml(livePayment.bankHolder)}</strong><br>` : ""}
        ${livePayment.bankName ? `Bank: <strong>${escapeHtml(livePayment.bankName)}</strong><br>` : ""}
        ${livePayment.bankAccount ? `A/C No.: <strong class="num">${escapeHtml(livePayment.bankAccount)}</strong><br>` : ""}
        ${livePayment.bankIfsc ? `IFSC: <strong class="num">${escapeHtml(livePayment.bankIfsc)}</strong>` : ""}
      `;
      bankBox.hidden = false;
    } else {
      bankBox.hidden = true;
    }
  }

  // Custom payment link
  const customWrap = document.getElementById("liveCustomPayWrap");
  const customUrl = sanitizeLinkUrl(livePayment.customUrl);
  if (customWrap) {
    if (livePayment.customEnabled && customUrl) {
      customWrap.innerHTML = `
        <a class="pay-custom-btn" href="${escapeHtml(customUrl)}" target="_blank" rel="noopener">
          ${escapeHtml(livePayment.customLabel || "Pay Online Securely")}
        </a>
        ${livePayment.customNote ? `<div class="pay-custom-note">${escapeHtml(livePayment.customNote)}</div>` : ""}
      `;
      customWrap.hidden = false;
    } else {
      customWrap.hidden = true;
    }
  }

  // Instructions
  const instEl = document.getElementById("livePayInstructions");
  if (instEl) {
    if (livePayment.instructions) {
      instEl.textContent = livePayment.instructions;
      instEl.hidden = false;
    } else {
      instEl.hidden = true;
    }
  }

  const utrStar = document.getElementById("utrReqStar");
  if (utrStar) utrStar.hidden = !livePayment.requireUtr;
}

document.getElementById("copyUpiBtn")?.addEventListener("click", async () => {
  const upiId = (livePayment.upiId || "").trim();
  if (!upiId) return;
  try {
    await navigator.clipboard.writeText(upiId);
    showCartToast("UPI ID कॉपी हो गया!");
  } catch (_) {
    showCartToast(upiId);
  }
});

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

// ---------- Dynamic Products Rendering ----------
const packOptionsWrap = document.getElementById("packOptions");
const catalogSection = document.getElementById("dynamicProductsSection");
const catalogGrid = document.getElementById("catalogGrid");

function getItemQty(productId) {
  const found = cart.find((c) => c.id === productId);
  return found ? Math.max(0, Number(found.qty) || 0) : 0;
}

function renderPackOptions() {
  if (!packOptionsWrap) return;
  packOptionsWrap.innerHTML = "";
  liveProducts.forEach((pack) => {
    const qty = getItemQty(pack.id);
    const label = document.createElement("div");
    label.className = "option-card" + (qty > 0 ? " selected" : "");
    label.innerHTML = `
      <span class="option-card-left">
        <span class="option-title" style="display:block;">${escapeHtml(pack.label || pack.name)}<br><span class="option-sub">${escapeHtml(pack.badge || "Free Delivery + COD")}</span></span>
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

  // Show ALL active products in the crisp menu grid with Swiggy-style + Add to Cart & live qty stepper
  catalogGrid.innerHTML = liveProducts
    .map((p) => {
      const imgUrl = sanitizeImageUrl(p.image) || "images/product-bottle.jpg";
      const savings = Math.max(0, Number(p.mrp || 0) - Number(p.price || 0));
      const badgeText = p.badge || (savings > 0 ? `₹${savings} बचत` : "100% आयुर्वेदिक");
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
  const { items, totalMrp, totalPrice } = getCartTotals();
  const fallback = liveProducts[0];
  const displayPack = items.length
    ? items.map((i) => `${i.name} ×${i.qty}`).join(", ")
    : fallback?.shortLabel || fallback?.name || "JointFix (30 Capsules — 1 Bottle)";
  const displayMrp = items.length ? totalMrp : Number(fallback?.mrp || 2499);
  const displayPrice = items.length ? totalPrice : Number(fallback?.price || 1999);

  const sumPack = document.getElementById("sumPackLabel");
  const sumMrp = document.getElementById("sumMrp");
  const sumGift = document.getElementById("sumGift");
  const sumTotal = document.getElementById("sumTotal");

  if (sumPack) sumPack.textContent = displayPack;
  if (sumMrp) sumMrp.textContent = inr(displayMrp);
  if (sumGift) {
    if (selectedPayment === "PREPAID") {
      sumGift.textContent = `FREE ${liveSettings.freeGiftName} (₹${liveSettings.freeGiftValue})`;
      sumGift.classList.add("gift-unlocked");
    } else {
      sumGift.textContent = "सिर्फ Online Full Payment पर";
      sumGift.classList.remove("gift-unlocked");
    }
  }
  if (sumTotal) sumTotal.textContent = inr(displayPrice);

  // Also keep sticky bottom bar synced with live cart total & item count
  const { totalQty } = getCartTotals();
  const stickyNow = document.querySelector(".sticky-now");
  const stickyBtn = document.querySelector(".sticky-btn");
  if (stickyNow) {
    stickyNow.textContent = totalQty > 0 ? inr(totalPrice) : inr(displayPrice);
  }
  if (stickyBtn) {
    stickyBtn.textContent =
      totalQty > 0
        ? `ऑर्डर करें (${totalQty} आइटम • ${inr(totalPrice)}) →`
        : "BUY NOW • अभी ऑर्डर करें";
  }
}

document.querySelectorAll('input[name="paymentMethod"]').forEach((radio) => {
  radio.addEventListener("change", () => {
    selectedPayment = radio.value;
    document.querySelectorAll("[data-payment-card]").forEach((c) => c.classList.remove("selected"));
    radio.closest(".option-card")?.classList.add("selected");
    renderOnlinePaymentBox();
    updateSummary();
  });
});

// Initialize defaults immediately
applySettings();
applyPaymentSettings();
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

  onSnapshot(doc(db, "settings", "payment"), (snap) => {
    if (snap.exists()) {
      livePayment = { ...livePayment, ...snap.data() };
      applyPaymentSettings();
    }
  }, () => {});

  onSnapshot(
    query(collection(db, "products"), where("active", "==", true)),
    (snap) => {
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
    },
    () => {}
  );

  onSnapshot(
    query(collection(db, "reviews"), where("visible", "==", true)),
    (snap) => {
      if (!snap.empty) {
        // Skip legacy oil-specific placeholder reviews until updated from Admin Panel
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
    "heroBanner", "productBottle", "slipper", "doctorAvatar",
    "customer1", "customer2", "customer3", "customer4",
    "herb1", "herb2", "herb3", "herb4",
    "step1", "step2", "step3"
  ];

  onSnapshot(doc(db, "settings", "content"), (snap) => {
    if (!snap.exists()) return;
    const data = snap.data();
    Object.keys(data).forEach((key) => {
      if (key === "faqs" || key === "updatedAt") return;
      const val = data[key];
      if (typeof val === "string" && val.trim() !== "") {
        document.querySelectorAll(`[data-cms="${key}"]`).forEach((el) => { el.textContent = val; });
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

// ---------- Order Form Validation & Submission ----------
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
  const city = document.getElementById("city").value.trim();
  const state = document.getElementById("state").value;
  const pincode = document.getElementById("pincode").value.replace(/\D/g, "");
  const utrNumber = (document.getElementById("utrNumber")?.value || "").trim();

  let valid = true;
  ["fullName", "phone", "address", "city", "state", "pincode", "utrNumber"].forEach((k) => setError(k, ""));

  if (fullName.length < 2) { setError("fullName", "कृपया अपना पूरा नाम लिखें।"); valid = false; }
  if (!/^[6-9]\d{9}$/.test(phone)) { setError("phone", "कृपया सही 10 अंकों का मोबाइल नंबर डालें।"); valid = false; }
  if (address.length < 8) { setError("address", "कृपया पूरा पता (मकान नं., गली, लैंडमार्क) लिखें।"); valid = false; }
  if (city.length < 2) { setError("city", "कृपया अपना शहर या जिला लिखें।"); valid = false; }
  if (!state) { setError("state", "कृपया अपना राज्य चुनें।"); valid = false; }
  if (!/^\d{6}$/.test(pincode)) { setError("pincode", "कृपया सही 6 अंकों का पिन कोड डालें।"); valid = false; }
  if (selectedPayment === "PREPAID" && livePayment.requireUtr && utrNumber.length < 6) {
    setError("utrNumber", "कृपया पेमेंट का UTR / Transaction ID डालें।");
    valid = false;
  }

  if (!valid) {
    if (statusEl) statusEl.textContent = "कृपया लाल रंग में दिखाए गए फ़ील्ड सही करें।";
    return;
  }

  const orderId = generateOrderId();
  const isPrepaid = selectedPayment === "PREPAID";
  const packSummary = items.map((i) => `${i.name} ×${i.qty}`).join(", ");

  const orderDoc = {
    orderId,
    fullName,
    phone,
    address,
    city,
    state,
    pincode,
    productId: items[0]?.id || liveProducts[0]?.id || "jointfix-cap-1",
    packLabel: packSummary.slice(0, 180),
    items: items.map(({ id, name, price, qty, lineTotal }) => ({ id, name, price, qty, lineTotal })),
    quantity: Math.min(20, totalQty),
    mrp: totalMrp,
    amount: totalPrice,
    paymentMethod: isPrepaid ? "Online Full Payment (Prepaid)" : "Cash on Delivery (COD)",
    paymentType: isPrepaid ? "PREPAID" : "COD",
    utrNumber: isPrepaid ? utrNumber : "",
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
    document.getElementById("recPack").textContent = packSummary;
    document.getElementById("recPayment").textContent = orderDoc.paymentMethod + (utrNumber ? ` (UTR: ${utrNumber})` : "");
    document.getElementById("recGift").textContent = orderDoc.freeGift;
    document.getElementById("recTotal").textContent = inr(orderDoc.amount);

    const waMsg = [
      `नमस्ते ArogyaWell टीम!`,
      `मेरा नया ऑर्डर कन्फर्म करें:`,
      `ऑर्डर ID: ${orderId}`,
      `नाम: ${fullName}`,
      `मोबाइल: ${phone}`,
      `पता: ${address}, ${city}, ${state} - ${pincode}`,
      `आइटम्स: ${packSummary}`,
      `पेमेंट: ${orderDoc.paymentMethod}${utrNumber ? `\nUTR: ${utrNumber}` : ""}`,
      `फ्री गिफ्ट: ${orderDoc.freeGift}`,
      `कुल राशि: ${inr(orderDoc.amount)}`
    ].join("\n");

    document.getElementById("waOrderConfirmBtn").href =
      "https://wa.me/" +
      String(liveSettings.whatsappNumber || "").replace(/\D/g, "") +
      "?text=" +
      encodeURIComponent(waMsg);

    // Clear cart after successful order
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
    submitBtn.querySelector(".cta-btn-main").textContent = "अभी ऑर्डर पक्का करें (ORDER NOW)";
  }
});

document.getElementById("placeAnotherOrder")?.addEventListener("click", () => {
  form.reset();
  selectedPayment = livePayment.codEnabled ? "COD" : "PREPAID";
  applyPaymentSettings();
  renderCartUI();
  successBox.classList.remove("is-visible");
  form.style.display = "grid";
});
