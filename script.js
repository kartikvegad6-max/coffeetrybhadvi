/* ==========================================================================
   Ember & Bloom — Interactive Coffee Shop Script
   ========================================================================== */

(function () {
  "use strict";

  function getMenuItems() {
    return window.EBStore ? window.EBStore.getMenu() : [];
  }

  const CRAFT_PILLARS = {
    sourcing: {
      title: "Direct Farm Relationships",
      body: "We buy 100% traceable seasonal harvests above Fair Trade minimums from smallholder washing stations in Guji, Huila, and Antigua.",
      metricLabel: "Farm-Gate Transparency",
      metricValue: "96% Direct Lot"
    },
    roasting: {
      title: "12kg Cast-Iron Drum Precision",
      body: "Roasting in small batches on Tuesday and Friday mornings lets us highlight terroir sweetness without scorching delicate aromatics.",
      metricLabel: "Peak Rest Window",
      metricValue: "7–21 Days Post-Roast"
    },
    bakehouse: {
      title: "Laminated & Baked at Dawn",
      body: "Our pastry team shapes croissants and cardamom knots at 4:30 AM using stone-milled Pacific Northwest wheat and cultured butter.",
      metricLabel: "Oven-to-Counter Time",
      metricValue: "Under 45 Mins"
    }
  };

  // State
  const state = {
    category: "all",
    search: "",
    oatOnly: false,
    cart: loadStorage("eb_cart", []),
    promoApplied: false,
    activeModalItem: null,
    finder: {
      flavor: "bright",
      style: "hot",
      pace: "full"
    }
  };

  // DOM References
  const menuGrid = document.getElementById("menu-grid");
  const menuEmpty = document.getElementById("menu-empty");
  const categoryTabs = document.getElementById("category-tabs");
  const menuSearch = document.getElementById("menu-search");
  const veganFilterBtn = document.getElementById("vegan-filter-btn");
  const resetMenuBtn = document.getElementById("reset-menu-btn");

  const cartToggleBtn = document.getElementById("cart-toggle-btn");
  const cartCloseBtn = document.getElementById("cart-close-btn");
  const cartDrawer = document.getElementById("cart-drawer");
  const drawerBackdrop = document.getElementById("drawer-backdrop");
  const cartCountEl = document.getElementById("cart-count");
  const cartItemsEl = document.getElementById("cart-items");
  const cartEmptyEl = document.getElementById("cart-empty");
  const cartFooterEl = document.getElementById("cart-footer");
  const cartSubtotalEl = document.getElementById("cart-subtotal");
  const cartDiscountRow = document.getElementById("discount-row");
  const cartDiscountEl = document.getElementById("cart-discount");
  const cartTaxEl = document.getElementById("cart-tax");
  const cartTotalEl = document.getElementById("cart-total");
  const promoForm = document.getElementById("promo-form");
  const promoInput = document.getElementById("promo-input");
  const promoStatus = document.getElementById("promo-status");
  const checkoutBtn = document.getElementById("checkout-btn");
  const pickupTimeSelect = document.getElementById("pickup-time");
  const orderCustomerName = document.getElementById("order-customer-name");
  const orderCountryCode = document.getElementById("order-country-code");
  const orderPhoneInput = document.getElementById("order-phone");
  const orderTypeSelect = document.getElementById("order-type-select");
  const orderNotesInput = document.getElementById("order-notes");
  const orderReceiptEl = document.getElementById("order-receipt");
  const customerCallBanner = document.getElementById("customer-call-banner");

  const customizeModal = document.getElementById("customize-modal");
  const modalCloseBtn = document.getElementById("modal-close-btn");
  const customizeForm = document.getElementById("customize-form");
  const modalItemCategory = document.getElementById("modal-item-category");
  const modalItemTitle = document.getElementById("modal-item-title");
  const modalItemDesc = document.getElementById("modal-item-desc");
  const modalComputedPrice = document.getElementById("modal-computed-price");

  const matcherResultEl = document.getElementById("matcher-result");
  const pillarPanelEl = document.getElementById("pillar-panel");

  const reservationForm = document.getElementById("reservation-form");
  const reservationConfirmed = document.getElementById("reservation-confirmed");
  const resDateInput = document.getElementById("res-date");
  const resCountryCode = document.getElementById("res-country-code");
  const resPhoneInput = document.getElementById("res-phone");

  const copyAddressBtn = document.getElementById("copy-address-btn");
  const newsletterForm = document.getElementById("newsletter-form");
  const newsletterEmail = document.getElementById("newsletter-email");
  const newsletterMsg = document.getElementById("newsletter-msg");

  const mobileMenuBtn = document.getElementById("mobile-menu-btn");
  const mobileNav = document.getElementById("mobile-nav");
  const headerAuthLink = document.getElementById("header-auth-link");
  const mobileAuthLink = document.getElementById("mobile-auth-link");
  const toastContainer = document.getElementById("toast-container");

  // Helpers
  function loadStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  function formatMoney(amount) {
    return `$${amount.toFixed(2)}`;
  }

  function showToast(message) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 2600);
  }

  // Shop Open/Closed Status
  function updateShopStatus() {
    const pill = document.getElementById("shop-status-pill");
    const text = document.getElementById("shop-status-text");
    if (!pill || !text) return;

    const now = new Date();
    const day = now.getDay(); // 0 Sun, 6 Sat
    const hour = now.getHours() + now.getMinutes() / 60;

    let openHour = 7;
    let closeHour = 20;
    let closeLabel = "8 PM";

    if (day === 6) {
      openHour = 7.5;
    } else if (day === 0) {
      openHour = 8;
      closeHour = 18;
      closeLabel = "6 PM";
    }

    const isOpen = hour >= openHour && hour < closeHour;
    pill.classList.toggle("is-closed", !isOpen);
    text.textContent = isOpen ? `Open until ${closeLabel}` : "Closed · Opens tomorrow";
  }

  // Menu Rendering & Filtering
  function getFilteredMenu() {
    const query = state.search.trim().toLowerCase();
    return getMenuItems().filter((item) => {
      const matchCategory = state.category === "all" || item.category === state.category;
      const matchOat = !state.oatOnly || item.oatFriendly;
      const matchSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.notes.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query);
      return matchCategory && matchOat && matchSearch;
    });
  }

  function renderMenu() {
    const items = getFilteredMenu();
    menuGrid.innerHTML = "";

    if (items.length === 0) {
      menuEmpty.hidden = false;
      return;
    }
    menuEmpty.hidden = true;

    const fragment = document.createDocumentFragment();
    items.forEach((item) => {
      const isSoldOut = item.available === false;
      const card = document.createElement("article");
      card.className = isSoldOut ? "menu-card is-sold-out" : "menu-card";

      const badges = [];
      if (isSoldOut) {
        badges.push(`<span class="badge badge-soldout">Sold Out</span>`);
      } else if (item.signature) {
        badges.push(`<span class="badge">Roaster Signature</span>`);
      }
      if (item.oatFriendly) {
        badges.push(`<span class="badge badge-oat">Oat Friendly</span>`);
      }

      const customizeBtn = item.customizable && !isSoldOut
        ? `<button type="button" class="btn-ghost" data-action="customize" data-id="${item.id}">Customize</button>`
        : "";

      card.innerHTML = `
        <div class="menu-card-media">
          <img src="${item.image}" alt="${item.name}" loading="lazy" />
          <div class="card-badges">${badges.join("")}</div>
        </div>
        <div class="menu-card-body">
          <div class="menu-card-top">
            <h3>${item.name}</h3>
            <span class="price-tag">${formatMoney(item.price)}</span>
          </div>
          <p class="menu-notes">${item.notes}</p>
          <p class="menu-desc">${item.description}</p>
          <div class="menu-card-actions">
            <button type="button" class="btn btn-primary btn-card" data-action="quick-add" data-id="${item.id}" ${isSoldOut ? "disabled" : ""}>
              ${isSoldOut ? "Sold Out" : "+ Add to Bag"}
            </button>
            ${customizeBtn}
          </div>
        </div>
      `;
      fragment.appendChild(card);
    });

    menuGrid.appendChild(fragment);
  }

  // Menu Event Listeners
  categoryTabs.addEventListener("click", (event) => {
    const btn = event.target.closest(".tab-btn");
    if (!btn) return;

    state.category = btn.dataset.category;
    categoryTabs.querySelectorAll(".tab-btn").forEach((tab) => {
      const active = tab === btn;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    renderMenu();
  });

  menuSearch.addEventListener("input", (event) => {
    state.search = event.target.value;
    renderMenu();
  });

  veganFilterBtn.addEventListener("click", () => {
    state.oatOnly = !state.oatOnly;
    veganFilterBtn.setAttribute("aria-pressed", String(state.oatOnly));
    renderMenu();
  });

  resetMenuBtn.addEventListener("click", () => {
    state.category = "all";
    state.search = "";
    state.oatOnly = false;
    menuSearch.value = "";
    veganFilterBtn.setAttribute("aria-pressed", "false");
    categoryTabs.querySelectorAll(".tab-btn").forEach((tab) => {
      const isAll = tab.dataset.category === "all";
      tab.classList.toggle("active", isAll);
      tab.setAttribute("aria-selected", String(isAll));
    });
    renderMenu();
  });

  menuGrid.addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-action]");
    if (!btn) return;
    const item = getMenuItems().find((entry) => entry.id === btn.dataset.id);
    if (!item || item.available === false) return;

    if (btn.dataset.action === "quick-add") {
      addToCart({
        id: item.id,
        name: item.name,
        price: item.price,
        image: item.image,
        optionsLabel: item.customizable ? "Regular (8oz) · Whole Milk" : item.categoryLabel
      });
    } else if (btn.dataset.action === "customize") {
      openCustomizeModal(item);
    }
  });

  // Customize Modal
  function openCustomizeModal(item) {
    state.activeModalItem = item;
    modalItemCategory.textContent = item.categoryLabel.toUpperCase();
    modalItemTitle.textContent = item.name;
    modalItemDesc.textContent = item.description;
    customizeForm.reset();
    updateModalPrice();
    customizeModal.hidden = false;
  }

  function closeCustomizeModal() {
    customizeModal.hidden = true;
    state.activeModalItem = null;
  }

  function updateModalPrice() {
    if (!state.activeModalItem) return;
    const sizeChecked = customizeForm.querySelector('input[name="size"]:checked');
    const milkChecked = customizeForm.querySelector('input[name="milk"]:checked');
    const sizeDelta = sizeChecked ? Number(sizeChecked.dataset.delta || 0) : 0;
    const milkDelta = milkChecked ? Number(milkChecked.dataset.delta || 0) : 0;
    const finalPrice = state.activeModalItem.price + sizeDelta + milkDelta;
    modalComputedPrice.textContent = formatMoney(finalPrice);
    return { finalPrice, sizeChecked, milkChecked };
  }

  customizeForm.addEventListener("change", updateModalPrice);
  modalCloseBtn.addEventListener("click", closeCustomizeModal);
  customizeModal.addEventListener("click", (event) => {
    if (event.target === customizeModal) closeCustomizeModal();
  });

  customizeForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!state.activeModalItem) return;
    const { finalPrice, sizeChecked, milkChecked } = updateModalPrice();
    addToCart({
      id: state.activeModalItem.id,
      name: state.activeModalItem.name,
      price: finalPrice,
      image: state.activeModalItem.image,
      optionsLabel: `${sizeChecked.value} · ${milkChecked.value}`
    });
    closeCustomizeModal();
  });

  // Cart & Drawer Logic
  function addToCart(entry) {
    orderReceiptEl.hidden = true;
    const key = `${entry.id}__${entry.optionsLabel}`;
    const existing = state.cart.find((item) => item.key === key);
    if (existing) {
      existing.qty += 1;
    } else {
      state.cart.push({ ...entry, key, qty: 1 });
    }
    saveStorage("eb_cart", state.cart);
    renderCart();
    showToast(`Added ${entry.name} to your bag`);
  }

  function renderCart() {
    const totalCount = state.cart.reduce((sum, item) => sum + item.qty, 0);
    cartCountEl.textContent = String(totalCount);

    cartItemsEl.innerHTML = "";
    if (state.cart.length === 0) {
      cartEmptyEl.hidden = false;
      cartFooterEl.hidden = true;
      return;
    }

    cartEmptyEl.hidden = true;
    cartFooterEl.hidden = false;

    const fragment = document.createDocumentFragment();
    state.cart.forEach((item) => {
      const li = document.createElement("li");
      li.className = "cart-item";
      li.innerHTML = `
        <img src="${item.image}" alt="${item.name}" />
        <div class="cart-item-info">
          <strong>${item.name}</strong>
          <span class="cart-item-meta">${item.optionsLabel}</span>
          <div class="qty-controls">
            <button type="button" aria-label="Decrease quantity" data-cart-action="dec" data-key="${item.key}">−</button>
            <span class="mono">${item.qty}</span>
            <button type="button" aria-label="Increase quantity" data-cart-action="inc" data-key="${item.key}">+</button>
          </div>
        </div>
        <div class="cart-item-right">
          <span class="mono">${formatMoney(item.price * item.qty)}</span>
          <button type="button" class="remove-item-btn" data-cart-action="remove" data-key="${item.key}">Remove</button>
        </div>
      `;
      fragment.appendChild(li);
    });
    cartItemsEl.appendChild(fragment);

    const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const discount = state.promoApplied ? subtotal * 0.1 : 0;
    const taxable = Math.max(0, subtotal - discount);
    const tax = taxable * 0.08;
    const total = taxable + tax;

    cartSubtotalEl.textContent = formatMoney(subtotal);
    cartDiscountRow.hidden = !state.promoApplied;
    cartDiscountEl.textContent = `-${formatMoney(discount)}`;
    cartTaxEl.textContent = formatMoney(tax);
    cartTotalEl.textContent = formatMoney(total);
  }

  cartItemsEl.addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-cart-action]");
    if (!btn) return;
    const key = btn.dataset.key;
    const index = state.cart.findIndex((item) => item.key === key);
    if (index === -1) return;

    const action = btn.dataset.cartAction;
    if (action === "inc") {
      state.cart[index].qty += 1;
    } else if (action === "dec") {
      state.cart[index].qty -= 1;
      if (state.cart[index].qty <= 0) state.cart.splice(index, 1);
    } else if (action === "remove") {
      state.cart.splice(index, 1);
    }

    saveStorage("eb_cart", state.cart);
    renderCart();
  });

  promoForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const code = promoInput.value.trim().toUpperCase();
    if (code === "FIRSTBREW") {
      state.promoApplied = true;
      promoStatus.classList.remove("is-error");
      promoStatus.textContent = "FIRSTBREW applied — 10% off your order!";
      renderCart();
    } else {
      state.promoApplied = false;
      promoStatus.classList.add("is-error");
      promoStatus.textContent = "Invalid code. Try FIRSTBREW for 10% off.";
      renderCart();
    }
  });

  function renderOrderReceipt(order) {
    if (!order) return;
    cartEmptyEl.hidden = true;
    orderReceiptEl.hidden = false;

    const statusLabelMap = {
      queued: "Queued for Chef",
      preparing: "Chef Preparing",
      ready: "Ready at Counter / Table"
    };
    const kitchenLabel = statusLabelMap[order.kitchenStatus] || order.kitchenStatus;
    const paymentLabel = order.paymentStatus === "paid"
      ? `Paid (${order.paymentMethod || "Counter"}) · ${order.billNumber || ""}`
      : "Pay at Billing Counter";
    const qrPayload = window.EBStore ? window.EBStore.buildOrderQRPayload(order) : order.id;

    orderReceiptEl.innerHTML = `
      <span class="confirmed-badge mono">ORDER #${order.id}</span>
      <h4>Sent to Kitchen &amp; Counter</h4>
      <p>
        <strong>${order.customerName}</strong> · ${order.orderType} (${order.pickupTime})<br />
        Total: <strong class="mono">${formatMoney(order.total)}</strong>
      </p>
      <div class="receipt-status-pills">
        <span class="status-tag status-${order.kitchenStatus} mono">${kitchenLabel}</span>
        <span class="status-tag status-${order.paymentStatus} mono">${paymentLabel}</span>
      </div>
      <div class="qr-box">
        <canvas id="order-qr-canvas" aria-label="Order QR Code for ${order.id}"></canvas>
        <span class="qr-caption mono">${qrPayload}</span>
        <button type="button" class="btn-ghost qr-copy-btn" id="copy-qr-payload-btn">Copy QR Code Data</button>
      </div>
      <div class="receipt-actions">
        <a href="staff.html" class="btn btn-secondary">Open Staff / Billing View</a>
        <button type="button" class="btn btn-primary" id="new-order-btn">Start Another Order</button>
      </div>
    `;

    const qrCanvas = document.getElementById("order-qr-canvas");
    if (qrCanvas && window.EBQR) {
      window.EBQR.renderToCanvas(qrCanvas, qrPayload, { size: 170 });
    }

    document.getElementById("copy-qr-payload-btn").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(qrPayload);
        showToast("QR payload copied — paste into Billing QR Lookup!");
      } catch {
        showToast(qrPayload);
      }
    });

    document.getElementById("new-order-btn").addEventListener("click", () => {
      localStorage.removeItem("eb_active_order_id");
      orderReceiptEl.hidden = true;
      cartEmptyEl.hidden = false;
    });
  }

  checkoutBtn.addEventListener("click", () => {
    if (state.cart.length === 0) return;
    const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const discount = state.promoApplied ? subtotal * 0.1 : 0;
    const taxable = Math.max(0, subtotal - discount);
    const tax = taxable * 0.08;
    const total = taxable + tax;

    const orderType = orderTypeSelect ? orderTypeSelect.value : "Counter Pickup";
    const pickup = orderType.startsWith("Table") ? `Dine-In · ${orderType}` : pickupTimeSelect.value;
    const customerName = orderCustomerName && orderCustomerName.value.trim()
      ? orderCustomerName.value.trim()
      : "Guest";
    const rawPhone = orderPhoneInput ? orderPhoneInput.value.replace(/[^\d]/g, "") : "";
    const customerPhone = rawPhone && orderCountryCode ? `${orderCountryCode.value} ${rawPhone}` : "";
    const notes = orderNotesInput ? orderNotesInput.value.trim() : "";

    const createdOrder = window.EBStore
      ? window.EBStore.createOrder({
          customerName,
          customerPhone,
          orderType,
          pickupTime: pickup,
          notes,
          items: state.cart.map((c) => ({
            name: c.name,
            optionsLabel: c.optionsLabel,
            price: c.price,
            qty: c.qty
          })),
          subtotal,
          discount,
          tax,
          total
        })
      : {
          id: `EB-${Math.floor(4200 + Math.random() * 5700)}`,
          customerName,
          customerPhone,
          orderType,
          pickupTime: pickup,
          total,
          kitchenStatus: "queued",
          paymentStatus: "unpaid"
        };

    saveStorage("eb_active_order_id", createdOrder.id);

    state.cart = [];
    state.promoApplied = false;
    promoInput.value = "";
    promoStatus.textContent = "";
    if (orderNotesInput) orderNotesInput.value = "";
    saveStorage("eb_cart", state.cart);
    renderCart();
    renderOrderReceipt(createdOrder);
    showToast(`Order #${createdOrder.id} sent to Kitchen & Billing!`);
  });

  function openCartDrawer() {
    cartDrawer.classList.add("is-open");
    cartDrawer.setAttribute("aria-hidden", "false");
    cartToggleBtn.setAttribute("aria-expanded", "true");
    drawerBackdrop.hidden = false;
  }

  function closeCartDrawer() {
    cartDrawer.classList.remove("is-open");
    cartDrawer.setAttribute("aria-hidden", "true");
    cartToggleBtn.setAttribute("aria-expanded", "false");
    drawerBackdrop.hidden = true;
  }

  cartToggleBtn.addEventListener("click", openCartDrawer);
  cartCloseBtn.addEventListener("click", closeCartDrawer);
  drawerBackdrop.addEventListener("click", closeCartDrawer);

  // Interactive Brew Finder
  function computeRecommendation() {
    const { flavor, style, pace } = state.finder;
    const menuItems = getMenuItems();

    if (pace === "gentle") {
      return {
        item: menuItems.find((i) => i.id === "decaf-sugarcane-beans") || menuItems[0],
        headline: "Sugarcane Decaf Latte (Barista Custom)",
        reason: "Pulled as a velvety half-caf or full decaf espresso with sweet Colombian sugarcane milk-chocolate notes.",
        ratio: "1:2 Espresso · 18g in / 36g out",
        customOrder: {
          id: "decaf-sugarcane-latte",
          name: "Sugarcane Decaf Oat Latte",
          price: 5.25,
          image: "assets/hero-coffee.jpg",
          optionsLabel: style === "iced" ? "Iced · Oat Milk" : "Hot · Oat Milk"
        }
      };
    }

    if (style === "iced") {
      const id = flavor === "chocolate" ? "kyoto-cold-brew" : "iced-cascara-oat";
      const item = menuItems.find((i) => i.id === id) || menuItems[0];
      return {
        item,
        headline: item.name,
        reason:
          flavor === "chocolate"
            ? "Crisp 16-hour cold extraction showcasing rich dark cacao and zero acidity over ice."
            : "Shaken espresso and smoked maple cascading through chilled barista oat milk.",
        ratio: "1:8 Cold Steep · 4°C Serve",
        customOrder: {
          id: item.id,
          name: item.name,
          price: item.price,
          image: item.image,
          optionsLabel: "Iced · Barista Choice"
        }
      };
    }

    if (style === "filter") {
      const item = menuItems.find((i) => i.id === "v60-yirgacheffe") || menuItems[0];
      return {
        item,
        headline: item.name,
        reason: "Clean V60 hand pour-over highlighting floral jasmine aromatics and juicy stone-fruit clarity.",
        ratio: "1:16 Ratio · 20g / 320g · 2:45 Brew",
        customOrder: {
          id: item.id,
          name: item.name,
          price: item.price,
          image: item.image,
          optionsLabel: "Hand Pour-Over"
        }
      };
    }

    const mapByFlavor = {
      bright: "velvet-flat-white",
      chocolate: "brown-butter-cortado",
      spiced: "cardamom-oat-latte",
      creamy: "cardamom-oat-latte"
    };
    const item = menuItems.find((i) => i.id === mapByFlavor[flavor]) || menuItems[0];
    return {
      item,
      headline: item.name,
      reason: item.description,
      ratio: "9 Bar · 93°C · Microfoam",
      customOrder: {
        id: item.id,
        name: item.name,
        price: item.price,
        image: item.image,
        optionsLabel: "Regular (8oz) · Barista Pick"
      }
    };
  }

  function renderRecommendation() {
    const rec = computeRecommendation();
    matcherResultEl.innerHTML = `
      <span class="finder-match-tag mono">BARISTA MATCH</span>
      <img class="finder-result-img" src="${rec.customOrder.image}" alt="${rec.headline}" />
      <h3>${rec.headline}</h3>
      <p class="finder-reason">${rec.reason}</p>
      <div class="finder-specs mono">
        <span>${rec.ratio}</span>
        <span>${formatMoney(rec.customOrder.price)}</span>
      </div>
      <button type="button" class="btn btn-primary btn-full" id="add-match-btn">
        Add Recommended Pour (${formatMoney(rec.customOrder.price)})
      </button>
    `;

    document.getElementById("add-match-btn").addEventListener("click", () => {
      addToCart(rec.customOrder);
    });
  }

  document.querySelectorAll("[data-finder-group]").forEach((group) => {
    group.addEventListener("click", (event) => {
      const pill = event.target.closest(".choice-pill");
      if (!pill) return;
      const key = group.dataset.finderGroup;
      state.finder[key] = pill.dataset.value;
      group.querySelectorAll(".choice-pill").forEach((btn) => {
        btn.classList.toggle("active", btn === pill);
      });
      renderRecommendation();
    });
  });

  // Craft Pillars Tabs
  function renderPillar(pillarKey) {
    const data = CRAFT_PILLARS[pillarKey];
    const widthByKey = { sourcing: "96%", roasting: "84%", bakehouse: "92%" };
    pillarPanelEl.innerHTML = `
      <h3>${data.title}</h3>
      <p>${data.body}</p>
      <div class="pillar-meta mono">
        <span>${data.metricLabel}</span>
        <span>${data.metricValue}</span>
      </div>
      <div class="meter-track">
        <div class="meter-fill" style="width: ${widthByKey[pillarKey]}"></div>
      </div>
    `;
  }

  document.querySelector(".pillar-tabs").addEventListener("click", (event) => {
    const btn = event.target.closest(".pillar-btn");
    if (!btn) return;
    document.querySelectorAll(".pillar-btn").forEach((tab) => {
      const active = tab === btn;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    renderPillar(btn.dataset.pillar);
  });

  // Table Reservation Form
  function setDefaultReservationDate() {
    if (!resDateInput) return;
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const dd = String(today.getDate()).padStart(2, "0");
    const formatted = `${yyyy}-${mm}-${dd}`;
    resDateInput.min = formatted;
    resDateInput.value = formatted;
  }

  function populateCountryCodes() {
    const codes = window.EBStore ? window.EBStore.COUNTRY_CODES : [{ code: "+1", label: "US (+1)" }];
    const optionsHtml = codes.map((c) => `<option value="${c.code}">${c.label}</option>`).join("");
    if (resCountryCode) resCountryCode.innerHTML = optionsHtml;
    if (orderCountryCode) orderCountryCode.innerHTML = optionsHtml;
  }

  function showConfirmedReservation(booking) {
    reservationForm.hidden = true;
    reservationConfirmed.hidden = false;
    const cleanDigits = (booking.phone || "").replace(/[^\d]/g, "");
    const smsBody = encodeURIComponent(booking.smsText || "");
    reservationConfirmed.innerHTML = `
      <span class="confirmed-badge mono">TABLE RESERVED · #${booking.ref}</span>
      <h3>We’ll save a warm seat for you, ${booking.name}.</h3>
      <p>Confirmation SMS dispatched to <strong class="mono">${booking.phone || booking.email}</strong>.</p>
      <div class="reservation-summary">
        <div><strong>Date &amp; Time:</strong> ${booking.date} at ${booking.time}</div>
        <div><strong>Party:</strong> ${booking.guests} · ${booking.seating}</div>
        <div><strong>Phone:</strong> <span class="mono">${booking.phone || "N/A"}</span></div>
        ${booking.notes ? `<div><strong>Notes:</strong> ${booking.notes}</div>` : ""}
      </div>
      ${
        booking.smsText
          ? `
        <div class="sms-dispatch-box">
          <span class="mono sms-badge">SMS MESSAGE SENT · ${booking.phone}</span>
          <p>${booking.smsText}</p>
          <div class="sms-links">
            <a class="btn-ghost" href="sms:${cleanDigits ? "+" + cleanDigits : ""}?body=${smsBody}">Open SMS App</a>
            ${cleanDigits ? `<a class="btn-ghost" target="_blank" rel="noopener" href="https://wa.me/${cleanDigits}?text=${smsBody}">Send via WhatsApp</a>` : ""}
          </div>
        </div>
      `
          : ""
      }
      <button type="button" class="btn btn-secondary" id="new-booking-btn">Modify / Book Another Table</button>
    `;
    document.getElementById("new-booking-btn").addEventListener("click", () => {
      localStorage.removeItem("eb_reservation");
      reservationConfirmed.hidden = true;
      reservationForm.hidden = false;
    });
  }

  reservationForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = document.getElementById("res-name").value.trim();
    const email = document.getElementById("res-email").value.trim();
    const countryCode = resCountryCode ? resCountryCode.value : "+1";
    const phoneDigits = resPhoneInput ? resPhoneInput.value.replace(/[^\d]/g, "") : "";
    const date = resDateInput.value;
    const time = document.getElementById("res-time").value;
    const guests = document.getElementById("res-guests").value;
    const seating = document.getElementById("res-seating").value;
    const notes = document.getElementById("res-notes").value.trim();

    document.getElementById("err-name").textContent = name.length >= 2 ? "" : "Please enter your name.";
    document.getElementById("err-email").textContent = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ? ""
      : "Enter a valid email address.";
    document.getElementById("err-phone").textContent = phoneDigits.length >= 7
      ? ""
      : "Enter a valid mobile number (7+ digits).";
    document.getElementById("err-date").textContent = date ? "" : "Select a visit date.";

    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phoneDigits.length < 7 || !date) {
      return;
    }

    const ref = `TBL-${Math.floor(100 + Math.random() * 900)}`;
    const fullPhone = `${countryCode} ${phoneDigits}`;
    const smsText = `Hi ${name}, your table at Ember & Bloom (${guests}, ${seating}) is confirmed for ${date} at ${time}. Ref #${ref}.`;

    const booking = {
      ref,
      name,
      email,
      phone: fullPhone,
      date,
      time,
      guests,
      seating,
      notes,
      smsText
    };

    if (window.EBStore) {
      window.EBStore.sendCustomerMessage({
        recipientName: name,
        phone: fullPhone,
        channel: "Booking SMS",
        referenceId: ref,
        message: smsText
      });
    }

    saveStorage("eb_reservation", booking);
    showConfirmedReservation(booking);
    showToast(`Confirmation SMS sent to ${fullPhone}!`);
  });

  // Footer Utilities & Mobile Nav
  copyAddressBtn.addEventListener("click", async () => {
    const address = document.getElementById("shop-address").textContent;
    try {
      await navigator.clipboard.writeText(address);
      copyAddressBtn.textContent = "Copied!";
      showToast("Address copied to clipboard");
      setTimeout(() => {
        copyAddressBtn.textContent = "Copy";
      }, 1800);
    } catch {
      showToast(address);
    }
  });

  newsletterForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const email = newsletterEmail.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newsletterMsg.textContent = "Please enter a valid email address.";
      return;
    }
    newsletterMsg.textContent = "You’re on the Tuesday Roast Drop list!";
    newsletterEmail.value = "";
    showToast("Subscribed to Roast Drop Dispatch");
  });

  mobileMenuBtn.addEventListener("click", () => {
    const isHidden = mobileNav.hidden;
    mobileNav.hidden = !isHidden;
    mobileMenuBtn.setAttribute("aria-expanded", String(isHidden));
  });

  mobileNav.addEventListener("click", (event) => {
    if (event.target.tagName === "A") {
      mobileNav.hidden = true;
      mobileMenuBtn.setAttribute("aria-expanded", "false");
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (!customizeModal.hidden) closeCustomizeModal();
      if (cartDrawer.classList.contains("is-open")) closeCartDrawer();
    }
  });

  function playCustomerRing() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      [0, 0.22].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(784, ctx.currentTime + offset);
        osc.frequency.setValueAtTime(988, ctx.currentTime + offset + 0.08);
        gain.gain.setValueAtTime(0.08, ctx.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + offset);
        osc.stop(ctx.currentTime + offset + 0.19);
      });
    } catch {
      // Ignore audio block
    }
  }

  function showCustomerCallAlert(order, customMsg) {
    if (!customerCallBanner || !order) return;
    playCustomerRing();
    if ("speechSynthesis" in window) {
      try {
        const utter = new SpeechSynthesisUtterance(
          `Order ${order.id} for ${order.customerName} is ready at ${order.orderType}.`
        );
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore speech synthesis errors
      }
    }

    const telHref = order.customerPhone ? `tel:${order.customerPhone.replace(/\s+/g, "")}` : "";
    customerCallBanner.hidden = false;
    customerCallBanner.innerHTML = `
      <div class="call-alert-content">
        <span class="mono call-alert-kicker">INCOMING PICKUP CALL · #${order.id}</span>
        <strong>${customMsg || `Hi ${order.customerName}, your order is ready at ${order.orderType}!`}</strong>
        ${order.customerPhone ? `<span class="mono">Calling: ${order.customerPhone}</span>` : ""}
      </div>
      <div class="call-alert-actions">
        ${telHref ? `<a class="btn btn-secondary" href="${telHref}">Dial ${order.customerPhone}</a>` : ""}
        <button type="button" class="btn btn-primary" id="dismiss-call-banner">Got It</button>
      </div>
    `;
    document.getElementById("dismiss-call-banner").addEventListener("click", () => {
      customerCallBanner.hidden = true;
    });
  }

  function syncAuthUI() {
    if (!window.EBStore) return;
    const session = window.EBStore.getSession();
    if (!session) {
      if (headerAuthLink) {
        headerAuthLink.textContent = "Sign In";
        headerAuthLink.href = "login.html";
      }
      if (mobileAuthLink) {
        mobileAuthLink.textContent = "Sign In / Switch Account";
        mobileAuthLink.href = "login.html";
      }
      return;
    }

    const firstName = session.name.split(" ")[0];
    if (headerAuthLink) {
      headerAuthLink.textContent = `${firstName} (${session.role}) · Logout`;
      headerAuthLink.href = "#logout";
    }
    if (mobileAuthLink) {
      mobileAuthLink.textContent = `Logout (${firstName})`;
      mobileAuthLink.href = "#logout";
    }

    // Pre-fill customer details on reservation & checkout forms
    const resNameEl = document.getElementById("res-name");
    const resEmailEl = document.getElementById("res-email");
    if (resNameEl && !resNameEl.value) resNameEl.value = session.name;
    if (resEmailEl && !resEmailEl.value) resEmailEl.value = session.email;
    if (orderCustomerName && !orderCustomerName.value) orderCustomerName.value = session.name;

    if (session.phone) {
      const parts = session.phone.trim().split(/\s+/);
      const code = parts[0] && parts[0].startsWith("+") ? parts[0] : "";
      const digits = parts.slice(code ? 1 : 0).join("");
      if (code && resCountryCode) resCountryCode.value = code;
      if (digits && resPhoneInput && !resPhoneInput.value) resPhoneInput.value = digits;
      if (code && orderCountryCode) orderCountryCode.value = code;
      if (digits && orderPhoneInput && !orderPhoneInput.value) orderPhoneInput.value = digits;
    }
  }

  function handleAuthLinkClick(event) {
    if (!window.EBStore) return;
    const session = window.EBStore.getSession();
    if (!session) return;
    event.preventDefault();
    window.EBStore.clearSession();
    syncAuthUI();
    showToast("Signed out");
  }

  if (headerAuthLink) headerAuthLink.addEventListener("click", handleAuthLinkClick);
  if (mobileAuthLink) mobileAuthLink.addEventListener("click", handleAuthLinkClick);

  // Initialize App
  document.getElementById("current-year").textContent = String(new Date().getFullYear());
  populateCountryCodes();
  syncAuthUI();
  updateShopStatus();
  setDefaultReservationDate();
  renderMenu();
  renderCart();
  renderRecommendation();
  renderPillar("sourcing");

  // Support table QR scan parameter (?table=Table+3)
  const urlTable = new URLSearchParams(window.location.search).get("table");
  if (urlTable && orderTypeSelect) {
    const matchingOption = Array.from(orderTypeSelect.options).find(
      (opt) => opt.value.toLowerCase() === urlTable.toLowerCase()
    );
    if (matchingOption) {
      orderTypeSelect.value = matchingOption.value;
      showToast(`Ordering for ${matchingOption.value}`);
    }
  }

  // Restore active order QR receipt & live-sync updates from Kitchen/Billing/Admin
  const activeOrderId = loadStorage("eb_active_order_id", null);
  if (activeOrderId && window.EBStore && state.cart.length === 0) {
    const activeOrder = window.EBStore.getOrders().find((o) => o.id === activeOrderId);
    if (activeOrder) renderOrderReceipt(activeOrder);
  }

  if (window.EBStore) {
    window.EBStore.subscribe((evt) => {
      renderMenu();
      const trackedId = loadStorage("eb_active_order_id", null);
      if (evt && evt.type === "customer_call" && evt.payload?.order) {
        const calledOrder = evt.payload.order;
        if (!trackedId || calledOrder.id === trackedId) {
          showCustomerCallAlert(calledOrder, evt.payload.notification?.message);
        }
      }
      if (trackedId && state.cart.length === 0) {
        const updated = window.EBStore.getOrders().find((o) => o.id === trackedId);
        if (updated) renderOrderReceipt(updated);
      }
    });
  }

  const savedBooking = loadStorage("eb_reservation", null);
  if (savedBooking) {
    showConfirmedReservation(savedBooking);
  }
})();
