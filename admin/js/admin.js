/**
 * Aaryogya Wellness — Orders-Only Admin Console Controller
 * Real-time 24/7 Firebase Auth + Cloud Firestore + SheetJS (.xlsx) Excel Export
 */
import {
  db,
  auth,
  collection,
  doc,
  updateDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "../../js/firebase-init.js?v=8";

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

function getOrderType(o) {
  if (o.paymentType) return o.paymentType;
  const m = String(o.paymentMethod || "").toLowerCase();
  if (m.includes("prepaid")) return "PREPAID";
  if (m.includes("lead")) return "LEAD";
  return "COD";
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

// ---------- State ----------
let allOrders = [];
let ordersInitialLoaded = false;
let ordersUnsub = null;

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

function stopListener() {
  if (ordersUnsub) {
    ordersUnsub();
    ordersUnsub = null;
  }
  ordersInitialLoaded = false;
}

onAuthStateChanged(auth, (user) => {
  stopListener();
  if (user) {
    loginScreen.hidden = true;
    adminApp.hidden = false;
    document.getElementById("adminEmailDisplay").textContent = user.email || "Admin";
    startOrdersListener();
  } else {
    adminApp.hidden = true;
    loginScreen.hidden = false;
  }
});

// ---------- Mobile Sidebar ----------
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

// ---------- Real-Time Orders Listener ----------
function startOrdersListener() {
  ordersUnsub = onSnapshot(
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
    if (pay !== "ALL" && getOrderType(o) !== pay) return false;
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
  let leadCount = 0;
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

    const pType = getOrderType(o);
    if (pType === "PREPAID") prepaidCount++;
    else if (pType === "LEAD") leadCount++;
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
  document.getElementById("kpiSplit").textContent = `${leadCount} leads • ${codCount} COD • ${prepaidCount} prepaid`;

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
      const pType = getOrderType(o);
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
            <span class="pay-pill ${pType === "PREPAID" ? "prepaid" : "cod"}">${pType === "PREPAID" ? "PREPAID" : pType === "LEAD" ? "LEAD" : "COD"}</span>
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
    <div><span>Amount & Type</span><strong>${inr(o.amount)} — ${escapeHtml(o.paymentMethod)}</strong></div>
    ${o.utrNumber ? `<div><span>UTR / Transaction ID</span><strong>${escapeHtml(o.utrNumber)}</strong></div>` : ""}
    ${Array.isArray(o.items) && o.items.length ? `<div style="grid-column: 1 / -1;"><span>Cart Items</span><strong>${o.items.map((it) => `${escapeHtml(it.name)} × ${escapeHtml(it.qty)} (${inr(it.lineTotal)})`).join(" | ")}</strong></div>` : ""}
    <div><span>Offer / Gift</span><strong>${escapeHtml(o.freeGift || "No")}</strong></div>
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
    "Offer / Gift": o.freeGift || "No",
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
      { wch: 30 }, { wch: 26 }, { wch: 9 }, { wch: 13 }, { wch: 24 },
      { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 20 }, { wch: 28 },
      { wch: 14 }, { wch: 20 }, { wch: 14 }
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
