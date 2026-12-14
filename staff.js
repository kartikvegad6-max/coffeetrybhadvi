/* ==========================================================================
   Ember & Bloom — Staff Operations Script (Chef KDS, Billing Counter, Admin)
   ========================================================================== */

(function () {
  "use strict";

  const ROLE_PINS = {
    "1111": "admin",
    "2222": "chef",
    "3333": "billing"
  };

  const CATEGORY_META = {
    espresso: { label: "Espresso Bar", image: "assets/hero-coffee.jpg" },
    filter: { label: "Pour Over & Cold", image: "assets/pour-over.jpg" },
    bakery: { label: "Bakehouse", image: "assets/pastries.jpg" },
    beans: { label: "Whole Beans", image: "assets/roastery.jpg" }
  };

  // Enforce staff login session (Admin, Chef, or Billing Counter)
  const currentSession = window.EBStore.getSession();
  if (!currentSession || currentSession.role === "customer") {
    const requestedRole = new URLSearchParams(window.location.search).get("role") || "chef";
    window.location.href = `login.html?role=${encodeURIComponent(requestedRole)}`;
    return;
  }

  const urlRole = new URLSearchParams(window.location.search).get("role");
  const initialRole =
    currentSession.role === "admin"
      ? urlRole && ["chef", "billing", "admin"].includes(urlRole)
        ? urlRole
        : "admin"
      : currentSession.role;

  const state = {
    role: initialRole,
    locked: false,
    kdsFilter: "active",
    billingFilter: "unpaid",
    selectedOrderId: null,
    adminTab: "menu"
  };

  // Elements
  const roleTabs = document.getElementById("role-tabs");
  const activeRolePill = document.getElementById("active-role-pill");
  const lockPortalBtn = document.getElementById("lock-portal-btn");
  const staffLogoutBtn = document.getElementById("staff-logout-btn");
  const pinGate = document.getElementById("pin-gate");
  const pinForm = document.getElementById("pin-form");
  const pinInput = document.getElementById("pin-input");
  const pinError = document.getElementById("pin-error");

  const panels = {
    chef: document.getElementById("panel-chef"),
    billing: document.getElementById("panel-billing"),
    admin: document.getElementById("panel-admin")
  };

  const kdsFilters = document.getElementById("kds-filters");
  const kdsKpis = document.getElementById("kds-kpis");
  const kdsGrid = document.getElementById("kds-grid");
  const kdsSoundToggle = document.getElementById("kds-sound-toggle");

  const qrLookupForm = document.getElementById("qr-lookup-form");
  const qrLookupInput = document.getElementById("qr-lookup-input");
  const billingFilterTabs = document.getElementById("billing-filter-tabs");
  const billingOrderList = document.getElementById("billing-order-list");
  const billPanel = document.getElementById("bill-panel");
  const walkinForm = document.getElementById("walkin-form");
  const walkinItemSelect = document.getElementById("walkin-item");
  const walkinCountryCode = document.getElementById("walkin-country-code");
  const walkinPhone = document.getElementById("walkin-phone");

  const adminSubtabs = document.getElementById("admin-subtabs");
  const adminKpis = document.getElementById("admin-kpis");
  const adminItemForm = document.getElementById("admin-item-form");
  const adminFormTitle = document.getElementById("admin-form-title");
  const adminResetFormBtn = document.getElementById("admin-reset-form-btn");
  const adminMenuTableBody = document.querySelector("#admin-menu-table tbody");
  const adminOrdersTableBody = document.querySelector("#admin-orders-table tbody");
  const adminMessagesTableBody = document.querySelector("#admin-messages-table tbody");
  const tableQrGrid = document.getElementById("table-qr-grid");
  const printTableQrsBtn = document.getElementById("print-table-qrs-btn");
  const exportOrdersBtn = document.getElementById("export-orders-btn");
  const toastContainer = document.getElementById("toast-container");

  // Helpers
  function formatMoney(amount) {
    return `$${Number(amount || 0).toFixed(2)}`;
  }

  function formatMinutesAgo(iso) {
    const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
    if (mins === 0) return "Just now";
    return `${mins}m ago`;
  }

  function showToast(message) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 2600);
  }

  function playChime() {
    if (!kdsSoundToggle || !kdsSoundToggle.checked) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    } catch {
      // Ignore audio autoplay block
    }
  }

  // Role Switching & PIN Gate
  function setRole(role) {
    if (currentSession.role !== "admin" && role !== currentSession.role) {
      role = currentSession.role;
    }
    state.role = role;
    state.locked = false;
    sessionStorage.setItem("eb_staff_role", role);
    pinGate.hidden = true;

    activeRolePill.textContent = `${currentSession.name} · ${role.toUpperCase()}`;

    roleTabs.querySelectorAll(".tab-btn").forEach((btn) => {
      const btnRole = btn.dataset.role;
      btn.hidden = currentSession.role !== "admin" && btnRole !== currentSession.role;
      const active = btnRole === role;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    Object.entries(panels).forEach(([key, el]) => {
      el.hidden = key !== role;
    });

    renderAll();
  }

  if (staffLogoutBtn) {
    staffLogoutBtn.addEventListener("click", () => {
      window.EBStore.clearSession();
      window.location.href = "login.html";
    });
  }

  roleTabs.addEventListener("click", (event) => {
    const btn = event.target.closest(".tab-btn");
    if (!btn) return;
    setRole(btn.dataset.role);
  });

  lockPortalBtn.addEventListener("click", () => {
    state.locked = true;
    Object.values(panels).forEach((el) => {
      el.hidden = true;
    });
    pinGate.hidden = false;
    pinInput.value = "";
    pinError.textContent = "";
    pinInput.focus();
  });

  pinForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const role = ROLE_PINS[pinInput.value.trim()];
    if (!role) {
      pinError.textContent = "Invalid PIN. Try 1111 (Admin), 2222 (Chef), or 3333 (Billing).";
      return;
    }
    setRole(role);
    showToast(`Unlocked ${role.toUpperCase()} station`);
  });

  document.querySelectorAll("[data-quick-role]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setRole(btn.dataset.quickRole);
      showToast(`Switched to ${btn.dataset.quickRole.toUpperCase()}`);
    });
  });

  // =========================================================================
  // 1. CHEF / KITCHEN DISPLAY SYSTEM
  // =========================================================================
  function renderChefKDS() {
    const orders = window.EBStore.getOrders();
    const queuedCount = orders.filter((o) => o.kitchenStatus === "queued").length;
    const preparingCount = orders.filter((o) => o.kitchenStatus === "preparing").length;
    const readyCount = orders.filter((o) => o.kitchenStatus === "ready").length;

    kdsKpis.innerHTML = `
      <div class="kpi-card"><span class="mono">QUEUED</span><strong>${queuedCount}</strong></div>
      <div class="kpi-card"><span class="mono">PREPARING</span><strong>${preparingCount}</strong></div>
      <div class="kpi-card"><span class="mono">READY TO SERVE</span><strong>${readyCount}</strong></div>
      <div class="kpi-card"><span class="mono">TOTAL TODAY</span><strong>${orders.length}</strong></div>
    `;

    const filtered = orders.filter((order) => {
      if (state.kdsFilter === "active") {
        return order.kitchenStatus === "queued" || order.kitchenStatus === "preparing";
      }
      if (state.kdsFilter === "all") return true;
      return order.kitchenStatus === state.kdsFilter;
    });

    kdsGrid.innerHTML = "";
    if (filtered.length === 0) {
      kdsGrid.innerHTML = `<div class="card-surface empty-kds"><p>No kitchen tickets in this view.</p></div>`;
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach((order) => {
      const card = document.createElement("article");
      card.className = `kds-ticket status-border-${order.kitchenStatus}`;

      const itemsHtml = order.items
        .map(
          (item) => `
          <li>
            <span class="kds-qty mono">${item.qty}×</span>
            <div>
              <strong>${item.name}</strong>
              <small>${item.optionsLabel || ""}</small>
            </div>
          </li>
        `
        )
        .join("");

      let actionButtons = "";
      if (order.kitchenStatus === "queued") {
        actionButtons = `<button type="button" class="btn btn-primary btn-full" data-kds-id="${order.id}" data-next="preparing">Start Preparing</button>`;
      } else if (order.kitchenStatus === "preparing") {
        actionButtons = `<button type="button" class="btn btn-primary btn-full" data-kds-id="${order.id}" data-next="ready">Mark Ready &amp; Call Guest</button>`;
      } else if (order.kitchenStatus === "ready") {
        actionButtons = `
          <div class="kds-btn-row">
            <button type="button" class="btn btn-secondary" data-kds-id="${order.id}" data-next="preparing">Recall</button>
            <button type="button" class="btn btn-primary" data-kds-id="${order.id}" data-next="completed">Complete &amp; Call</button>
          </div>
          <button type="button" class="btn-ghost btn-full" data-call-id="${order.id}">Call Guest Again${order.callCount ? ` (${order.callCount}×)` : ""}</button>
        `;
      } else {
        actionButtons = `
          <div class="kds-completed-row">
            <span class="mono tag-soft">Served &amp; Completed</span>
            <button type="button" class="btn-ghost" data-call-id="${order.id}">Call Guest</button>
          </div>
        `;
      }

      card.innerHTML = `
        <div class="kds-ticket-head">
          <div>
            <span class="mono kds-order-id">#${order.id}</span>
            <strong>${order.orderType}</strong>
          </div>
          <div class="kds-meta-right">
            <span class="status-tag status-${order.kitchenStatus} mono">${order.kitchenStatus.toUpperCase()}</span>
            <small class="mono">${formatMinutesAgo(order.createdAt)}</small>
          </div>
        </div>
        <div class="kds-guest-line">
          <span>
            Guest: <strong>${order.customerName}</strong>
            ${order.customerPhone ? `<small class="mono kds-phone">${order.customerPhone}</small>` : ""}
          </span>
          <span class="status-tag status-${order.paymentStatus} mono">${order.paymentStatus.toUpperCase()}</span>
        </div>
        <ul class="kds-items">${itemsHtml}</ul>
        ${order.notes ? `<div class="kds-note"><strong>Note:</strong> ${order.notes}</div>` : ""}
        <div class="kds-ticket-actions">${actionButtons}</div>
      `;
      fragment.appendChild(card);
    });
    kdsGrid.appendChild(fragment);
  }

  function speakCallAnnouncement(order) {
    if ("speechSynthesis" in window && order) {
      try {
        const utter = new SpeechSynthesisUtterance(
          `Order ${order.id} for ${order.customerName} is ready at ${order.orderType}.`
        );
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore speech API errors
      }
    }
  }

  kdsFilters.addEventListener("click", (event) => {
    const btn = event.target.closest(".tab-btn");
    if (!btn) return;
    state.kdsFilter = btn.dataset.kdsFilter;
    kdsFilters.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
    renderChefKDS();
  });

  kdsGrid.addEventListener("click", (event) => {
    const callBtn = event.target.closest("button[data-call-id]");
    if (callBtn) {
      const res = window.EBStore.triggerOrderCall(callBtn.dataset.callId);
      if (res?.order) {
        speakCallAnnouncement(res.order);
        showToast(`Calling ${res.order.customerName} (${res.order.customerPhone || res.order.orderType})`);
        renderAll();
      }
      return;
    }

    const btn = event.target.closest("button[data-kds-id]");
    if (!btn) return;
    const updated = window.EBStore.updateOrderKitchenStatus(btn.dataset.kdsId, btn.dataset.next);
    if (updated) {
      if (updated.kitchenStatus === "ready" || updated.kitchenStatus === "completed") {
        speakCallAnnouncement(updated);
        showToast(`Order #${updated.id} ${updated.kitchenStatus.toUpperCase()} · Calling ${updated.customerName}!`);
      } else {
        showToast(`Order #${updated.id} → ${updated.kitchenStatus.toUpperCase()}`);
      }
      renderAll();
    }
  });

  // =========================================================================
  // 2. BILLING COUNTER USER (POS, QR LOOKUP & PRINTABLE BILLS)
  // =========================================================================
  function populateWalkinMenu() {
    const menu = window.EBStore.getMenu().filter((m) => m.available !== false);
    walkinItemSelect.innerHTML = menu
      .map((item) => `<option value="${item.id}">${item.name} (${formatMoney(item.price)})</option>`)
      .join("");
    if (walkinCountryCode && !walkinCountryCode.options.length && window.EBStore.COUNTRY_CODES) {
      walkinCountryCode.innerHTML = window.EBStore.COUNTRY_CODES.map(
        (c) => `<option value="${c.code}">${c.label}</option>`
      ).join("");
    }
  }

  function renderBillingCounter() {
    populateWalkinMenu();
    const orders = window.EBStore.getOrders();
    const filtered = orders.filter((o) => {
      if (state.billingFilter === "all") return true;
      return o.paymentStatus === state.billingFilter;
    });

    if (!state.selectedOrderId || !orders.some((o) => o.id === state.selectedOrderId)) {
      state.selectedOrderId = filtered[0]?.id || orders[0]?.id || null;
    }

    billingOrderList.innerHTML = "";
    if (filtered.length === 0) {
      billingOrderList.innerHTML = `<li class="billing-empty">No ${state.billingFilter} orders right now.</li>`;
    } else {
      filtered.forEach((order) => {
        const li = document.createElement("li");
        li.className = `billing-order-row ${order.id === state.selectedOrderId ? "is-selected" : ""}`;
        li.dataset.orderId = order.id;
        li.innerHTML = `
          <div>
            <strong class="mono">#${order.id}</strong> · ${order.customerName}
            <small>${order.orderType} · ${order.items.length} item(s)</small>
          </div>
          <div class="billing-row-right">
            <strong class="mono">${formatMoney(order.total)}</strong>
            <span class="status-tag status-${order.paymentStatus} mono">${order.paymentStatus.toUpperCase()}</span>
          </div>
        `;
        billingOrderList.appendChild(li);
      });
    }

    renderSelectedBill(orders.find((o) => o.id === state.selectedOrderId) || null);
  }

  function renderSelectedBill(order) {
    if (!order) {
      billPanel.innerHTML = `<div class="bill-empty"><p>Select an order or scan an order QR code to generate its counter bill.</p></div>`;
      return;
    }

    const qrPayload = window.EBStore.buildOrderQRPayload(order);
    const itemsRows = order.items
      .map(
        (item) => `
        <tr>
          <td>
            <strong>${item.name}</strong>
            <small>${item.optionsLabel || ""}</small>
          </td>
          <td class="mono">${item.qty}</td>
          <td class="mono">${formatMoney(item.price * item.qty)}</td>
        </tr>
      `
      )
      .join("");

    const isPaid = order.paymentStatus === "paid";

    billPanel.innerHTML = `
      <div class="printable-bill" id="printable-bill">
        <div class="bill-header">
          <div>
            <span class="mono bill-kicker">EMBER &amp; BLOOM ROASTERY</span>
            <h2>${isPaid ? `Tax Invoice ${order.billNumber}` : "Counter Bill (Unpaid)"}</h2>
            <p class="mono">418 Alderwood Lane, Portland, OR</p>
          </div>
          <div class="bill-qr-wrap">
            <canvas id="bill-qr-canvas" aria-label="Bill QR Code"></canvas>
          </div>
        </div>

        <div class="bill-meta mono">
          <div><span>Order ID:</span><strong>#${order.id}</strong></div>
          <div><span>Guest:</span><strong>${order.customerName}</strong></div>
          <div><span>Phone:</span><strong>${order.customerPhone || "Walk-in"}</strong></div>
          <div><span>Table / Mode:</span><strong>${order.orderType}</strong></div>
          <div><span>Kitchen:</span><strong>${order.kitchenStatus.toUpperCase()}</strong></div>
          <div><span>Status:</span><strong>${isPaid ? `PAID (${order.paymentMethod})` : "PAYMENT DUE"}</strong></div>
        </div>

        <table class="bill-table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Qty</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>${itemsRows}</tbody>
        </table>

        <dl class="cart-totals bill-totals">
          <div><dt>Subtotal</dt><dd>${formatMoney(order.subtotal)}</dd></div>
          ${order.discount > 0 ? `<div><dt>Promo Discount</dt><dd>-${formatMoney(order.discount)}</dd></div>` : ""}
          <div><dt>Tax (8%)</dt><dd>${formatMoney(order.tax)}</dd></div>
          <div class="total-line"><dt>Grand Total</dt><dd>${formatMoney(order.total)}</dd></div>
        </dl>

        <p class="bill-footer-note mono">QR Payload: ${qrPayload}</p>
      </div>

      <div class="bill-actions no-print">
        ${!isPaid
        ? `
          <div class="payment-collect-row">
            <select id="payment-method-select" aria-label="Payment method">
              <option value="Card">Card Terminal</option>
              <option value="Cash">Cash</option>
              <option value="UPI / QR Pay">UPI / QR Pay</option>
            </select>
            <button type="button" class="btn btn-primary" id="collect-payment-btn">Collect Payment &amp; Issue Bill</button>
          </div>
        `
        : `<p class="paid-banner mono">✓ Settled via ${order.paymentMethod} · Invoice ${order.billNumber}</p>`
      }
        <div class="bill-btn-pair">
          <button type="button" class="btn btn-secondary" id="print-bill-btn">Print Customer Bill</button>
          <button type="button" class="btn btn-secondary" id="bill-call-guest-btn">
            Call Guest${order.customerPhone ? ` (${order.customerPhone})` : ""}
          </button>
        </div>
      </div>
    `;

    const canvas = document.getElementById("bill-qr-canvas");
    if (canvas && window.EBQR) {
      window.EBQR.renderToCanvas(canvas, qrPayload, { size: 112 });
    }

    const collectBtn = document.getElementById("collect-payment-btn");
    if (collectBtn) {
      collectBtn.addEventListener("click", () => {
        const method = document.getElementById("payment-method-select").value;
        const settled = window.EBStore.markOrderPaid(order.id, method);
        if (settled) {
          showToast(`Bill ${settled.billNumber} paid via ${method}`);
          renderAll();
        }
      });
    }

    document.getElementById("bill-call-guest-btn").addEventListener("click", () => {
      const res = window.EBStore.triggerOrderCall(order.id);
      if (res?.order) {
        speakCallAnnouncement(res.order);
        showToast(`Called ${res.order.customerName} (${res.order.customerPhone || "Counter Paged"})`);
        renderAll();
      }
    });

    document.getElementById("print-bill-btn").addEventListener("click", () => {
      window.print();
    });
  }

  billingOrderList.addEventListener("click", (event) => {
    const row = event.target.closest(".billing-order-row");
    if (!row) return;
    state.selectedOrderId = row.dataset.orderId;
    renderBillingCounter();
  });

  billingFilterTabs.addEventListener("click", (event) => {
    const btn = event.target.closest(".tab-btn");
    if (!btn) return;
    state.billingFilter = btn.dataset.billFilter;
    billingFilterTabs.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
    renderBillingCounter();
  });

  qrLookupForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const match = window.EBStore.findOrderByQuery(qrLookupInput.value);
    if (!match) {
      showToast("No matching order found for that QR / ID");
      return;
    }
    state.billingFilter = "all";
    billingFilterTabs.querySelectorAll(".tab-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.billFilter === "all");
    });
    state.selectedOrderId = match.id;
    renderBillingCounter();
    showToast(`Loaded Order #${match.id} from QR`);
  });

  walkinForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const itemId = walkinItemSelect.value;
    const item = window.EBStore.getMenu().find((m) => m.id === itemId);
    const qty = Math.max(1, Number(document.getElementById("walkin-qty").value || 1));
    if (!item) return;

    const customerName = document.getElementById("walkin-name").value.trim() || "Counter Guest";
    const orderType = document.getElementById("walkin-type").value;
    const rawPhone = walkinPhone ? walkinPhone.value.replace(/[^\d]/g, "") : "";
    const customerPhone = rawPhone && walkinCountryCode ? `${walkinCountryCode.value} ${rawPhone}` : "";
    const subtotal = item.price * qty;
    const tax = subtotal * 0.08;
    const total = subtotal + tax;

    const created = window.EBStore.createOrder({
      customerName,
      customerPhone,
      orderType,
      pickupTime: orderType.startsWith("Table") ? `Dine-In · ${orderType}` : "Counter Immediate",
      items: [{ name: item.name, optionsLabel: item.categoryLabel, price: item.price, qty }],
      subtotal,
      discount: 0,
      tax,
      total
    });

    state.billingFilter = "unpaid";
    state.selectedOrderId = created.id;
    document.getElementById("walkin-name").value = "";
    if (walkinPhone) walkinPhone.value = "";
    document.getElementById("walkin-qty").value = "1";
    renderBillingCounter();
    showToast(`Created #${created.id} — sent to Kitchen!`);
  });

  // =========================================================================
  // 3. ADMIN CONSOLE (MENU CRUD, TABLE QRs, ORDERS LEDGER)
  // =========================================================================
  function renderAdminConsole() {
    const orders = window.EBStore.getOrders();
    const menu = window.EBStore.getMenu();
    const paidOrders = orders.filter((o) => o.paymentStatus === "paid");
    const revenue = paidOrders.reduce((sum, o) => sum + o.total, 0);
    const activeKitchen = orders.filter((o) => o.kitchenStatus === "queued" || o.kitchenStatus === "preparing").length;
    const availableCount = menu.filter((m) => m.available !== false).length;

    adminKpis.innerHTML = `
      <div class="kpi-card"><span class="mono">PAID REVENUE</span><strong>${formatMoney(revenue)}</strong></div>
      <div class="kpi-card"><span class="mono">PAID BILLS</span><strong>${paidOrders.length} / ${orders.length}</strong></div>
      <div class="kpi-card"><span class="mono">KITCHEN ACTIVE</span><strong>${activeKitchen}</strong></div>
      <div class="kpi-card"><span class="mono">ACTIVE MENU</span><strong>${availableCount} / ${menu.length}</strong></div>
    `;

    // Render Menu Table
    adminMenuTableBody.innerHTML = menu
      .map(
        (item) => `
        <tr>
          <td>
            <strong>${item.name}</strong>
            <small>${item.notes}</small>
          </td>
          <td>${item.categoryLabel}</td>
          <td class="mono">${formatMoney(item.price)}</td>
          <td>
            <button type="button" class="status-tag ${item.available === false ? "status-unpaid" : "status-ready"} mono" data-admin-toggle="${item.id}">
              ${item.available === false ? "Sold Out" : "Available"}
            </button>
          </td>
          <td class="table-actions">
            <button type="button" class="btn-ghost" data-admin-edit="${item.id}">Edit</button>
            <button type="button" class="btn-ghost danger-text" data-admin-delete="${item.id}">Delete</button>
          </td>
        </tr>
      `
      )
      .join("");

    // Render Orders Ledger
    adminOrdersTableBody.innerHTML = orders
      .map(
        (order) => `
        <tr>
          <td class="mono">#${order.id}</td>
          <td>${order.customerName}</td>
          <td>${order.orderType}</td>
          <td><span class="status-tag status-${order.kitchenStatus} mono">${order.kitchenStatus.toUpperCase()}</span></td>
          <td><span class="status-tag status-${order.paymentStatus} mono">${order.paymentStatus.toUpperCase()}</span></td>
          <td class="mono">${formatMoney(order.total)}</td>
          <td><button type="button" class="btn-ghost" data-open-bill="${order.id}">Open Bill</button></td>
        </tr>
      `
      )
      .join("");

    // Render Table QRs
    renderTableQRs();

    // Render Messages & Calls Log
    if (adminMessagesTableBody) {
      const logs = window.EBStore.getNotifications();
      adminMessagesTableBody.innerHTML =
        logs.length === 0
          ? `<tr><td colspan="7" class="mono">No SMS messages or calls dispatched yet. Book a table or mark an order ready!</td></tr>`
          : logs
            .map((entry) => {
              const digits = (entry.phone || "").replace(/[^\d]/g, "");
              const telLink = digits ? `<a class="btn-ghost" href="tel:+${digits}">Call</a>` : "";
              const smsLink = digits
                ? `<a class="btn-ghost" href="sms:+${digits}?body=${encodeURIComponent(entry.message)}">SMS</a>`
                : "";
              return `
                  <tr>
                    <td class="mono">${new Date(entry.timestamp).toLocaleTimeString()}</td>
                    <td><span class="status-tag mono">${entry.type}</span></td>
                    <td>${entry.recipientName}</td>
                    <td class="mono">${entry.phone}</td>
                    <td class="mono">${entry.referenceId}</td>
                    <td>${entry.message}</td>
                    <td class="table-actions">${telLink} ${smsLink}</td>
                  </tr>
                `;
            })
            .join("");
    }
  }

  function renderTableQRs() {
    if (!tableQrGrid) return;
    const tables = ["Table 1", "Table 2", "Table 3", "Table 4", "Table 5", "Table 6", "Table 7", "Table 8"];
    tableQrGrid.innerHTML = "";

    const baseUrl = window.location.href.replace(/staff\.html.*$/, "index.html");
    tables.forEach((table) => {
      const targetUrl = `${baseUrl}?table=${encodeURIComponent(table)}`;
      const card = document.createElement("div");
      card.className = "card-surface table-qr-card";
      card.innerHTML = `
        <span class="mono section-kicker">SCAN TO ORDER</span>
        <h3>${table}</h3>
        <canvas class="table-qr-canvas" aria-label="QR Code for ${table}"></canvas>
        <p class="mono table-qr-url">?table=${encodeURIComponent(table)}</p>
        <a href="index.html?table=${encodeURIComponent(table)}" class="btn btn-secondary no-print">Open ${table} Menu</a>
      `;
      tableQrGrid.appendChild(card);

      const canvas = card.querySelector(".table-qr-canvas");
      if (canvas && window.EBQR) {
        window.EBQR.renderToCanvas(canvas, targetUrl, { size: 150 });
      }
    });
  }

  adminSubtabs.addEventListener("click", (event) => {
    const btn = event.target.closest(".tab-btn");
    if (!btn) return;
    state.adminTab = btn.dataset.adminTab;
    adminSubtabs.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));

    document.getElementById("admin-view-menu").hidden = state.adminTab !== "menu";
    document.getElementById("admin-view-table-qrs").hidden = state.adminTab !== "table-qrs";
    document.getElementById("admin-view-ledger").hidden = state.adminTab !== "ledger";
    document.getElementById("admin-view-messages").hidden = state.adminTab !== "messages";
  });

  function resetAdminForm() {
    adminItemForm.reset();
    document.getElementById("admin-item-id").value = "";
    adminFormTitle.textContent = "Add Menu Item";
    adminResetFormBtn.hidden = true;
  }

  adminResetFormBtn.addEventListener("click", resetAdminForm);

  adminItemForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const existingId = document.getElementById("admin-item-id").value;
    const name = document.getElementById("admin-item-name").value.trim();
    const category = document.getElementById("admin-item-category").value;
    const price = Number(document.getElementById("admin-item-price").value);
    const notes = document.getElementById("admin-item-notes").value.trim();
    const description = document.getElementById("admin-item-desc").value.trim();
    const oatFriendly = document.getElementById("admin-item-oat").checked;
    const customizable = document.getElementById("admin-item-custom").checked;

    if (!name || !price || price <= 0) return;

    const meta = CATEGORY_META[category];
    const id = existingId || `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString().slice(-4)}`;

    window.EBStore.upsertMenuItem({
      id,
      name,
      category,
      categoryLabel: meta.label,
      price,
      image: meta.image,
      notes,
      description,
      oatFriendly,
      customizable
    });

    resetAdminForm();
    renderAll();
    showToast(`Saved "${name}" to live menu`);
  });

  adminMenuTableBody.addEventListener("click", (event) => {
    const toggleBtn = event.target.closest("[data-admin-toggle]");
    if (toggleBtn) {
      window.EBStore.toggleMenuAvailability(toggleBtn.dataset.adminToggle);
      renderAll();
      showToast("Updated item stock status");
      return;
    }

    const editBtn = event.target.closest("[data-admin-edit]");
    if (editBtn) {
      const item = window.EBStore.getMenu().find((m) => m.id === editBtn.dataset.adminEdit);
      if (!item) return;
      document.getElementById("admin-item-id").value = item.id;
      document.getElementById("admin-item-name").value = item.name;
      document.getElementById("admin-item-category").value = item.category;
      document.getElementById("admin-item-price").value = item.price;
      document.getElementById("admin-item-notes").value = item.notes;
      document.getElementById("admin-item-desc").value = item.description;
      document.getElementById("admin-item-oat").checked = Boolean(item.oatFriendly);
      document.getElementById("admin-item-custom").checked = Boolean(item.customizable);
      adminFormTitle.textContent = `Edit: ${item.name}`;
      adminResetFormBtn.hidden = false;
      return;
    }

    const delBtn = event.target.closest("[data-admin-delete]");
    if (delBtn) {
      window.EBStore.deleteMenuItem(delBtn.dataset.adminDelete);
      renderAll();
      showToast("Menu item removed");
    }
  });

  adminOrdersTableBody.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-open-bill]");
    if (!btn) return;
    state.selectedOrderId = btn.dataset.openBill;
    state.billingFilter = "all";
    billingFilterTabs.querySelectorAll(".tab-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.billFilter === "all");
    });
    setRole("billing");
  });

  printTableQrsBtn.addEventListener("click", () => {
    window.print();
  });

  exportOrdersBtn.addEventListener("click", () => {
    const data = JSON.stringify(window.EBStore.getOrders(), null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "ember-bloom-orders.json";
    link.click();
    URL.revokeObjectURL(url);
    showToast("Exported orders JSON");
  });

  // Cross-tab Sync & Initial Render
  function renderAll() {
    if (state.role === "chef") renderChefKDS();
    if (state.role === "billing") renderBillingCounter();
    if (state.role === "admin") renderAdminConsole();
  }

  window.EBStore.subscribe((event) => {
    if (event && event.type === "new_order") {
      playChime();
      showToast(`New order #${event.payload.id} received!`);
    }
    renderAll();
  });

  setRole(state.role);
})();
