/* ==========================================================================
   Ember & Bloom — Shared Store & Cross-Tab Sync (Customer + Chef + Billing + Admin)
   ========================================================================== */

(function (global) {
  "use strict";

  const KEYS = {
    MENU: "eb_menu_v1",
    ORDERS: "eb_orders_v1",
    CART: "eb_cart",
    RESERVATION: "eb_reservation",
    NOTIFICATIONS: "eb_notifications_v1",
    USERS: "eb_users_v1",
    SESSION: "eb_session_v1"
  };

  const DEFAULT_USERS = [
    {
      id: "usr-customer-1",
      name: "Maya Lin",
      email: "guest@emberbloom.com",
      username: "guest",
      phone: "+1 5035550192",
      role: "customer",
      secret: "coffee123"
    },
    {
      id: "usr-chef-1",
      name: "Chef Marco",
      email: "chef@emberbloom.com",
      username: "chef",
      phone: "+1 5035550102",
      role: "chef",
      secret: "2222"
    },
    {
      id: "usr-billing-1",
      name: "Priya Sharma",
      email: "billing@emberbloom.com",
      username: "billing",
      phone: "+91 9820145500",
      role: "billing",
      secret: "3333"
    },
    {
      id: "usr-admin-1",
      name: "Clara Vance",
      email: "admin@emberbloom.com",
      username: "admin",
      phone: "+1 5035550100",
      role: "admin",
      secret: "1111"
    }
  ];

  const COUNTRY_CODES = [
    { code: "+1", label: "US/CA (+1)" },
    { code: "+91", label: "IN (+91)" },
    { code: "+44", label: "UK (+44)" },
    { code: "+971", label: "UAE (+971)" },
    { code: "+61", label: "AU (+61)" },
    { code: "+65", label: "SG (+65)" },
    { code: "+49", label: "DE (+49)" },
    { code: "+33", label: "FR (+33)" },
    { code: "+81", label: "JP (+81)" },
    { code: "+92", label: "PK (+92)" },
    { code: "+880", label: "BD (+880)" },
    { code: "+60", label: "MY (+60)" }
  ];

  const DEFAULT_MENU = [
    {
      id: "velvet-flat-white",
      name: "Velvet Flat White",
      category: "espresso",
      categoryLabel: "Espresso Bar",
      price: 5.0,
      image: "assets/hero-coffee.jpg",
      notes: "Ethiopia Guji · Bergamot & Cacao",
      description: "Double ristretto pulled over silky microfoam with delicate floral sweetness.",
      signature: true,
      oatFriendly: true,
      customizable: true,
      available: true
    },
    {
      id: "brown-butter-cortado",
      name: "Brown Butter Cortado",
      category: "espresso",
      categoryLabel: "Espresso Bar",
      price: 5.25,
      image: "assets/hero-coffee.jpg",
      notes: "Caramelized Hazelnut · Sea Salt",
      description: "Equal parts rich espresso and lightly toasted brown-butter steamed milk.",
      signature: true,
      oatFriendly: false,
      customizable: true,
      available: true
    },
    {
      id: "cardamom-oat-latte",
      name: "Cardamom Honey Oat Latte",
      category: "espresso",
      categoryLabel: "Espresso Bar",
      price: 5.75,
      image: "assets/hero-coffee.jpg",
      notes: "Green Cardamom · Wildflower",
      description: "House-ground cardamom syrup folded into barista oat milk and bright espresso.",
      signature: true,
      oatFriendly: true,
      customizable: true,
      available: true
    },
    {
      id: "v60-yirgacheffe",
      name: "V60 Ethiopia Yirgacheffe",
      category: "filter",
      categoryLabel: "Pour Over & Cold",
      price: 5.5,
      image: "assets/pour-over.jpg",
      notes: "Jasmine · White Peach · Honey",
      description: "Hand-poured to order at 93°C for a tea-like, aromatic single-origin cup.",
      signature: true,
      oatFriendly: true,
      customizable: false,
      available: true
    },
    {
      id: "iced-cascara-oat",
      name: "Iced Caramel Oat Shakerato",
      category: "filter",
      categoryLabel: "Pour Over & Cold",
      price: 5.95,
      image: "assets/cold-brew.jpg",
      notes: "Toasted Oat · Dark Sugar",
      description: "Freshly pulled espresso shaken over ice with smoked maple and chilled oat milk.",
      signature: false,
      oatFriendly: true,
      customizable: true,
      available: true
    },
    {
      id: "kyoto-cold-brew",
      name: "16-Hour Cold Brew",
      category: "filter",
      categoryLabel: "Pour Over & Cold",
      price: 4.95,
      image: "assets/cold-brew.jpg",
      notes: "Colombia Huila · Dark Cacao",
      description: "Slow-steeped coarse grind served crisp over crystal ice with velvety body.",
      signature: false,
      oatFriendly: true,
      customizable: true,
      available: true
    },
    {
      id: "almond-croissant",
      name: "Twice-Baked Almond Croissant",
      category: "bakery",
      categoryLabel: "Bakehouse",
      price: 4.85,
      image: "assets/pastries.jpg",
      notes: "Cultured Butter · Frangipane",
      description: "27-layer laminated croissant filled with toasted almond cream and flaked almonds.",
      signature: true,
      oatFriendly: false,
      customizable: false,
      available: true
    },
    {
      id: "swedish-cardamom-bun",
      name: "Kardemummabulle (Cardamom Bun)",
      category: "bakery",
      categoryLabel: "Bakehouse",
      price: 4.5,
      image: "assets/pastries.jpg",
      notes: "Fresh-Cracked Cardamom · Pearl Sugar",
      description: "Warm braided brioche knotted with aromatic cardamom butter and coarse pearl sugar.",
      signature: true,
      oatFriendly: true,
      customizable: false,
      available: true
    },
    {
      id: "olive-oil-orange-cake",
      name: "Blood Orange Olive Oil Cake",
      category: "bakery",
      categoryLabel: "Bakehouse",
      price: 4.75,
      image: "assets/pastries.jpg",
      notes: "Citrus Zest · Crumbly & Tender",
      description: "Naturally plant-based morning loaf baked with cold-pressed olive oil and candied peel.",
      signature: false,
      oatFriendly: true,
      customizable: false,
      available: true
    },
    {
      id: "guji-whole-beans",
      name: "Ethiopia Guji · 250g Whole Bean",
      category: "beans",
      categoryLabel: "Whole Beans",
      price: 19.5,
      image: "assets/roastery.jpg",
      notes: "Natural Process · 2,100m",
      description: "Our flagship espresso and filter roast bursting with ripe stone fruit and florals.",
      signature: true,
      oatFriendly: true,
      customizable: false,
      available: true
    },
    {
      id: "huila-pink-bourbon",
      name: "Colombia Pink Bourbon · 250g",
      category: "beans",
      categoryLabel: "Whole Beans",
      price: 21.0,
      image: "assets/roastery.jpg",
      notes: "Washed · Blood Orange & Panela",
      description: "Vibrant high-elevation lot roasted light-medium for clean pour-over mornings.",
      signature: false,
      oatFriendly: true,
      customizable: false,
      available: true
    },
    {
      id: "decaf-sugarcane-beans",
      name: "Sugarcane Decaf Huila · 250g",
      category: "beans",
      categoryLabel: "Whole Beans",
      price: 18.0,
      image: "assets/roastery.jpg",
      notes: "Ethyl Acetate Decaf · Milk Chocolate",
      description: "Naturally decaffeinated using fermented Colombian sugarcane with zero bitterness.",
      signature: false,
      oatFriendly: true,
      customizable: false,
      available: true
    }
  ];

  function createSeedOrders() {
    const now = Date.now();
    return [
      {
        id: "EB-4102",
        customerName: "Aarav Patel",
        customerPhone: "+91 9820145510",
        orderType: "Table 3",
        pickupTime: "Dine-In · Table 3",
        notes: "Extra hot microfoam",
        items: [
          { name: "Velvet Flat White", optionsLabel: "Regular (8oz) · Barista Oat", price: 5.6, qty: 2 },
          { name: "Twice-Baked Almond Croissant", optionsLabel: "Bakehouse", price: 4.85, qty: 1 }
        ],
        subtotal: 16.05,
        discount: 0,
        tax: 1.28,
        total: 17.33,
        kitchenStatus: "queued",
        paymentStatus: "unpaid",
        paymentMethod: null,
        billNumber: null,
        callCount: 0,
        lastCalledAt: null,
        createdAt: new Date(now - 4 * 60000).toISOString()
      },
      {
        id: "EB-4101",
        customerName: "Maya Lin",
        customerPhone: "+1 5035550192",
        orderType: "Counter Pickup",
        pickupTime: "ASAP (10–15 min)",
        notes: "",
        items: [
          { name: "V60 Ethiopia Yirgacheffe", optionsLabel: "Pour Over & Cold", price: 5.5, qty: 1 },
          { name: "Kardemummabulle (Cardamom Bun)", optionsLabel: "Bakehouse", price: 4.5, qty: 1 }
        ],
        subtotal: 10.0,
        discount: 1.0,
        tax: 0.72,
        total: 9.72,
        kitchenStatus: "preparing",
        paymentStatus: "unpaid",
        paymentMethod: null,
        billNumber: null,
        callCount: 0,
        lastCalledAt: null,
        createdAt: new Date(now - 9 * 60000).toISOString()
      },
      {
        id: "EB-4099",
        customerName: "Elena Brooks",
        customerPhone: "+44 7700900123",
        orderType: "Table 1",
        pickupTime: "Dine-In · Table 1",
        notes: "Light ice",
        items: [
          { name: "Iced Caramel Oat Shakerato", optionsLabel: "Large (12oz) · Barista Oat", price: 7.3, qty: 1 }
        ],
        subtotal: 7.3,
        discount: 0,
        tax: 0.58,
        total: 7.88,
        kitchenStatus: "ready",
        paymentStatus: "paid",
        paymentMethod: "Card",
        billNumber: "INV-2026-099",
        callCount: 1,
        lastCalledAt: new Date(now - 2 * 60000).toISOString(),
        createdAt: new Date(now - 18 * 60000).toISOString()
      }
    ];
  }

  const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("ember_bloom_sync") : null;
  const listeners = new Set();

  function notifyChange(type, payload) {
    listeners.forEach((fn) => fn({ type, payload }));
    if (channel) {
      try {
        channel.postMessage({ type, payload });
      } catch {
        // Ignore broadcast errors
      }
    }
  }

  if (channel) {
    channel.addEventListener("message", (event) => {
      listeners.forEach((fn) => fn(event.data));
    });
  }

  global.addEventListener("storage", (event) => {
    if (event.key === KEYS.MENU || event.key === KEYS.ORDERS || event.key === KEYS.NOTIFICATIONS) {
      listeners.forEach((fn) => fn({ type: "storage", key: event.key }));
    }
  });

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore quota issues
    }
  }

  function getMenu() {
    const saved = readJSON(KEYS.MENU, null);
    if (!saved || !Array.isArray(saved) || saved.length === 0) {
      writeJSON(KEYS.MENU, DEFAULT_MENU);
      return DEFAULT_MENU.map((item) => ({ ...item }));
    }
    return saved;
  }

  function saveMenu(items) {
    writeJSON(KEYS.MENU, items);
    notifyChange("menu_updated", items);
  }

  function upsertMenuItem(item) {
    const menu = getMenu();
    const idx = menu.findIndex((m) => m.id === item.id);
    if (idx >= 0) {
      menu[idx] = { ...menu[idx], ...item };
    } else {
      menu.unshift({ available: true, signature: false, oatFriendly: true, customizable: false, ...item });
    }
    saveMenu(menu);
    return menu;
  }

  function toggleMenuAvailability(id) {
    const menu = getMenu();
    const target = menu.find((m) => m.id === id);
    if (target) {
      target.available = target.available === false;
      saveMenu(menu);
    }
    return menu;
  }

  function deleteMenuItem(id) {
    const menu = getMenu().filter((m) => m.id !== id);
    saveMenu(menu);
    return menu;
  }

  function getOrders() {
    const saved = readJSON(KEYS.ORDERS, null);
    if (!saved || !Array.isArray(saved)) {
      const seeded = createSeedOrders();
      writeJSON(KEYS.ORDERS, seeded);
      return seeded;
    }
    return saved;
  }

  function saveOrders(orders) {
    writeJSON(KEYS.ORDERS, orders);
    notifyChange("orders_updated", orders);
  }

  function createOrder(payload) {
    const orders = getOrders();
    const orderId = payload.id || `EB-${Math.floor(4200 + Math.random() * 5700)}`;
    const newOrder = {
      id: orderId,
      customerName: payload.customerName || "Walk-in Guest",
      customerPhone: payload.customerPhone || "",
      orderType: payload.orderType || "Counter Pickup",
      pickupTime: payload.pickupTime || "ASAP (10–15 min)",
      notes: payload.notes || "",
      items: payload.items || [],
      subtotal: Number(payload.subtotal || 0),
      discount: Number(payload.discount || 0),
      tax: Number(payload.tax || 0),
      total: Number(payload.total || 0),
      kitchenStatus: "queued",
      paymentStatus: payload.paymentStatus || "unpaid",
      paymentMethod: payload.paymentMethod || null,
      billNumber: payload.paymentStatus === "paid" ? `INV-2026-${orderId.slice(-3)}` : null,
      callCount: 0,
      lastCalledAt: null,
      createdAt: new Date().toISOString()
    };
    orders.unshift(newOrder);
    saveOrders(orders);
    notifyChange("new_order", newOrder);
    return newOrder;
  }

  function getNotifications() {
    return readJSON(KEYS.NOTIFICATIONS, []);
  }

  function appendNotification(entry) {
    const list = getNotifications();
    const record = {
      id: `MSG-${Date.now().toString().slice(-5)}`,
      timestamp: new Date().toISOString(),
      status: "Sent",
      ...entry
    };
    list.unshift(record);
    writeJSON(KEYS.NOTIFICATIONS, list.slice(0, 60));
    notifyChange("notification_sent", record);
    return record;
  }

  function sendCustomerMessage({ recipientName, phone, channel: msgChannel, referenceId, message }) {
    return appendNotification({
      type: msgChannel || "SMS",
      recipientName: recipientName || "Guest",
      phone: phone || "No phone provided",
      referenceId: referenceId || "-",
      message
    });
  }

  function triggerOrderCall(orderId, reason) {
    const orders = getOrders();
    const target = orders.find((o) => o.id === orderId);
    if (!target) return null;
    target.callCount = Number(target.callCount || 0) + 1;
    target.lastCalledAt = new Date().toISOString();
    saveOrders(orders);

    const callMsg = reason || `Order #${target.id} for ${target.customerName} is ready at ${target.orderType}!`;
    const record = appendNotification({
      type: "Voice Call + SMS",
      recipientName: target.customerName,
      phone: target.customerPhone || "Counter Paging",
      referenceId: target.id,
      message: callMsg,
      status: target.customerPhone ? "Called & Notified" : "Counter Paged"
    });

    notifyChange("customer_call", { order: target, notification: record });
    return { order: target, notification: record };
  }

  function updateOrderKitchenStatus(orderId, kitchenStatus) {
    const orders = getOrders();
    const target = orders.find((o) => o.id === orderId);
    if (!target) return null;
    target.kitchenStatus = kitchenStatus;
    saveOrders(orders);
    if (kitchenStatus === "ready" || kitchenStatus === "completed") {
      const msg =
        kitchenStatus === "completed"
          ? `Order #${target.id} completed! Calling ${target.customerName} for pickup at ${target.orderType}.`
          : `Order #${target.id} is ready! Calling ${target.customerName} at ${target.orderType}.`;
      triggerOrderCall(orderId, msg);
    }
    return target;
  }

  function markOrderPaid(orderId, paymentMethod) {
    const orders = getOrders();
    const target = orders.find((o) => o.id === orderId);
    if (!target) return null;
    target.paymentStatus = "paid";
    target.paymentMethod = paymentMethod || "Cash";
    if (!target.billNumber) {
      const suffix = String(Math.floor(100 + Math.random() * 900));
      target.billNumber = `INV-2026-${suffix}`;
    }
    target.paidAt = new Date().toISOString();
    saveOrders(orders);
    return target;
  }

  function findOrderByQuery(rawInput) {
    if (!rawInput) return null;
    const clean = rawInput.trim();
    // Supports direct Order ID ("EB-4102") or scanned QR payload ("EB-ORDER|EB-4102|Table 3|17.33")
    let targetId = clean;
    if (clean.includes("|")) {
      const parts = clean.split("|");
      targetId = parts[1] || clean;
    } else if (clean.toUpperCase().includes("EB-")) {
      const match = clean.toUpperCase().match(/EB-\d+/);
      if (match) targetId = match[0];
    }
    const orders = getOrders();
    return orders.find((o) => o.id.toUpperCase() === targetId.toUpperCase()) || null;
  }

  function buildOrderQRPayload(order) {
    return `EB-ORDER|${order.id}|${order.orderType}|${order.total.toFixed(2)}`;
  }

  function getUsers() {
    const saved = readJSON(KEYS.USERS, null);
    if (!saved || !Array.isArray(saved) || saved.length === 0) {
      writeJSON(KEYS.USERS, DEFAULT_USERS);
      return DEFAULT_USERS.map((u) => ({ ...u }));
    }
    return saved;
  }

  function getSession() {
    return readJSON(KEYS.SESSION, null);
  }

  function setSession(user) {
    if (!user) return null;
    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      username: user.username,
      phone: user.phone || "",
      role: user.role,
      loggedInAt: new Date().toISOString()
    };
    writeJSON(KEYS.SESSION, safeUser);
    notifyChange("session_changed", safeUser);
    return safeUser;
  }

  function clearSession() {
    try {
      localStorage.removeItem(KEYS.SESSION);
    } catch {
      // Ignore storage error
    }
    notifyChange("session_changed", null);
  }

  function authenticateUser({ role, identifier, secret }) {
    const cleanId = (identifier || "").trim().toLowerCase();
    const cleanSecret = (secret || "").trim();
    const users = getUsers();
    const match = users.find(
      (u) =>
        (!role || u.role === role) &&
        (u.email.toLowerCase() === cleanId || u.username.toLowerCase() === cleanId) &&
        u.secret === cleanSecret
    );
    if (!match) return null;
    return setSession(match);
  }

  function registerCustomer({ name, email, phone, password }) {
    const cleanEmail = (email || "").trim().toLowerCase();
    const users = getUsers();
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { error: "An account with this email already exists." };
    }
    const newUser = {
      id: `usr-cust-${Date.now().toString().slice(-5)}`,
      name: (name || "Guest").trim(),
      email: cleanEmail,
      username: cleanEmail.split("@")[0],
      phone: phone || "",
      role: "customer",
      secret: password
    };
    users.push(newUser);
    writeJSON(KEYS.USERS, users);
    return { user: setSession(newUser) };
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  global.EBStore = {
    KEYS,
    COUNTRY_CODES,
    DEFAULT_USERS,
    getUsers,
    getSession,
    setSession,
    clearSession,
    authenticateUser,
    registerCustomer,
    getMenu,
    saveMenu,
    upsertMenuItem,
    toggleMenuAvailability,
    deleteMenuItem,
    getOrders,
    createOrder,
    updateOrderKitchenStatus,
    markOrderPaid,
    findOrderByQuery,
    buildOrderQRPayload,
    getNotifications,
    sendCustomerMessage,
    triggerOrderCall,
    subscribe
  };
})(window);
