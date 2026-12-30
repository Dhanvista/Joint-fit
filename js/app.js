/**
 * ArogyaWell Healthcare — JointFix (30 Capsules) Direct Lead Landing Page
 * - Real-time sync with Firebase Cloud Firestore (`aaryogya-wellness`).
 * - Ultra-simple 3-field Lead/Order Form: Name, Phone, Full Address (no cart, no online payment, no WhatsApp buttons).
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
} from "./firebase-init.js?v=12";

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

// Runtime state
let liveSettings = {
  supportEmail: cfg.supportEmail,
  companyAddress: cfg.companyAddress,
  announcementText: cfg.announcementText,
  remainingStock: cfg.remainingStock
};

let liveProducts = [...cfg.packs];
let selectedPack = liveProducts[0];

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

document.addEventListener("click", (e) => {
  const expressBtn = e.target.closest("[data-express-buy]");
  if (expressBtn) {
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

lightboxClose?.addEventListener("click", closeLightbox);
lightbox?.addEventListener("click", (e) => { if (e.target === lightbox) closeLightbox(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeLightbox(); });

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
  btn.addEventListener("click", () => scrollToOrderForm());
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

// ---------- Sticky Bottom Bar Visibility ----------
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

// ---------- Featured Video + Page-by-Page Autoplay Testimonial Carousel (No Play/Pause UI, No Download) ----------
const videoTrack = document.getElementById("videoTrack");
const videoPrevBtn = document.getElementById("videoPrevBtn");
const videoNextBtn = document.getElementById("videoNextBtn");
const videoCounter = document.getElementById("videoCounter");
const videoDots = Array.from(document.querySelectorAll("[data-go-slide]"));
const allVideoCards = Array.from(document.querySelectorAll("[data-video-card]"));
const videoCards = Array.from(document.querySelectorAll("#videoTrack [data-video-card]"));
const featuredVideoCard = document.querySelector("[data-featured-video]");
let activeSlideIndex = 0;
let isVideoSectionVisible = false;

function muteCard(card) {
  const vid = card.querySelector(".review-video");
  const btn = card.querySelector("[data-sound-toggle]");
  if (vid) vid.muted = true;
  card.classList.remove("is-unmuted");
  if (btn) {
    btn.setAttribute("aria-pressed", "false");
    btn.setAttribute("aria-label", "साउंड चालू करें");
  }
}

function toggleCardSound(card) {
  const vid = card.querySelector(".review-video");
  if (!vid) return;
  const shouldUnmute = vid.muted || !card.classList.contains("is-unmuted");

  allVideoCards.forEach((other) => {
    if (other !== card) muteCard(other);
  });

  if (shouldUnmute) {
    vid.muted = false;
    card.classList.add("is-unmuted");
    const btn = card.querySelector("[data-sound-toggle]");
    if (btn) {
      btn.setAttribute("aria-pressed", "true");
      btn.setAttribute("aria-label", "साउंड बंद करें");
    }
    const p = vid.play();
    if (p && typeof p.catch === "function") p.catch(() => {});
  } else {
    muteCard(card);
  }
}

function syncActiveSlide(index) {
  if (!videoCards.length) return;
  const clamped = Math.max(0, Math.min(videoCards.length - 1, index));
  const changed = clamped !== activeSlideIndex;
  activeSlideIndex = clamped;

  videoDots.forEach((dot, i) => dot.classList.toggle("is-active", i === clamped));
  if (videoCounter) videoCounter.textContent = `${clamped + 1} / ${videoCards.length}`;
  if (videoPrevBtn) videoPrevBtn.disabled = clamped === 0;
  if (videoNextBtn) videoNextBtn.disabled = clamped === videoCards.length - 1;

  videoCards.forEach((card, i) => {
    const vid = card.querySelector(".review-video");
    if (!vid) return;
    if (i === clamped && isVideoSectionVisible) {
      const p = vid.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } else if (changed || !isVideoSectionVisible) {
      muteCard(card);
      if (!vid.paused) vid.pause();
    }
  });
}

function goToVideoSlide(index) {
  if (!videoTrack || !videoCards.length) return;
  const clamped = Math.max(0, Math.min(videoCards.length - 1, index));
  videoTrack.scrollTo({
    left: clamped * videoTrack.clientWidth,
    behavior: "smooth"
  });
  syncActiveSlide(clamped);
}

allVideoCards.forEach((card) => {
  const vid = card.querySelector(".review-video");
  if (!vid) return;

  // Enforce silent autoplay, loop, and block browser download/controls
  vid.defaultMuted = true;
  vid.muted = true;
  vid.loop = true;
  vid.controls = false;
  vid.removeAttribute("controls");
  vid.setAttribute("playsinline", "");
  vid.setAttribute("webkit-playsinline", "");

  card.addEventListener("contextmenu", (e) => e.preventDefault());
  vid.addEventListener("contextmenu", (e) => e.preventDefault());
  vid.addEventListener("dragstart", (e) => e.preventDefault());

  // Clicking the card or speaker button toggles sound ONLY (never pauses)
  card.addEventListener("click", (e) => {
    e.preventDefault();
    toggleCardSound(card);
  });
  card.addEventListener("keydown", (e) => {
    if (videoCards.includes(card)) {
      if (e.key === "ArrowRight") { e.preventDefault(); goToVideoSlide(activeSlideIndex + 1); return; }
      if (e.key === "ArrowLeft") { e.preventDefault(); goToVideoSlide(activeSlideIndex - 1); return; }
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleCardSound(card);
    }
  });
});

if (featuredVideoCard) {
  const fVid = featuredVideoCard.querySelector(".review-video");
  if (fVid && "IntersectionObserver" in window) {
    const fObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const p = fVid.play();
            if (p && typeof p.catch === "function") p.catch(() => {});
          } else {
            muteCard(featuredVideoCard);
            if (!fVid.paused) fVid.pause();
          }
        });
      },
      { rootMargin: "200px 0px", threshold: 0.1 }
    );
    fObs.observe(featuredVideoCard);
  }
}

videoPrevBtn?.addEventListener("click", () => goToVideoSlide(activeSlideIndex - 1));
videoNextBtn?.addEventListener("click", () => goToVideoSlide(activeSlideIndex + 1));
videoDots.forEach((dot) => {
  dot.addEventListener("click", () => {
    goToVideoSlide(Number(dot.getAttribute("data-go-slide")) || 0);
  });
});

if (videoTrack) {
  let scrollTimer = null;
  videoTrack.addEventListener(
    "scroll",
    () => {
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        const w = videoTrack.clientWidth || 1;
        syncActiveSlide(Math.round(videoTrack.scrollLeft / w));
      }, 90);
    },
    { passive: true }
  );

  if ("IntersectionObserver" in window) {
    const trackObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          isVideoSectionVisible = entry.isIntersecting;
          syncActiveSlide(activeSlideIndex);
        });
      },
      { rootMargin: "200px 0px", threshold: 0.1 }
    );
    trackObserver.observe(videoTrack);
  } else {
    isVideoSectionVisible = true;
    syncActiveSlide(0);
  }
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
  if (!selectedPack) return;
  const sumPack = document.getElementById("sumPackLabel");
  const sumMrp = document.getElementById("sumMrp");
  const sumTotal = document.getElementById("sumTotal");

  const displayMrp = Number(selectedPack.mrp || 4980);
  const displayPrice = Number(selectedPack.price || 2490);
  if (sumPack) sumPack.textContent = selectedPack.shortLabel || selectedPack.name;
  if (sumMrp) sumMrp.textContent = inr(displayMrp);
  if (sumTotal) sumTotal.textContent = inr(displayPrice);

  const stickyNow = document.querySelector(".sticky-now");
  if (stickyNow) stickyNow.textContent = inr(displayPrice);
}

// Initialize defaults immediately
applySettings();
updateSummary();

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
          .filter((p) => !["joint-pain-oil-1", "joint-pain-oil-2", "jointfix-cap-1", "jointfix-cap-2"].includes(p.id))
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
          selectedPack = liveProducts[0];
          updateSummary();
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

  const pinMatch = address.match(/\b[1-9]\d{5}\b/);
  const extractedPin = pinMatch ? pinMatch[0] : "000000";

  const orderId = generateOrderId();
  const packLabel = selectedPack.shortLabel || selectedPack.name;

  const orderDoc = {
    orderId,
    fullName,
    phone,
    address,
    city: "Address Provided",
    state: "India",
    pincode: extractedPin,
    productId: selectedPack.id || "jointfix-cap-1",
    packLabel: packLabel.slice(0, 180),
    quantity: Number(selectedPack.quantity) || 1,
    mrp: Number(selectedPack.mrp) || Number(selectedPack.price),
    amount: Number(selectedPack.price),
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
    document.getElementById("recPack").textContent = packLabel;
    document.getElementById("recTotal").textContent = inr(orderDoc.amount);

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
  selectedPack = liveProducts[0];
  updateSummary();
  successBox.classList.remove("is-visible");
  form.style.display = "grid";
});
