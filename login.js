/* ==========================================================================
   Ember & Bloom — Multi-Role Login & Customer Registration Script
   ========================================================================== */

(function () {
  "use strict";

  const ROLE_META = {
    customer: {
      label: "Customer",
      secretLabel: "Password",
      destination: "index.html"
    },
    chef: {
      label: "Chef / Kitchen",
      secretLabel: "Staff PIN / Password",
      destination: "staff.html?role=chef"
    },
    billing: {
      label: "Billing Counter",
      secretLabel: "Staff PIN / Password",
      destination: "staff.html?role=billing"
    },
    admin: {
      label: "Admin",
      secretLabel: "Admin PIN / Password",
      destination: "staff.html?role=admin"
    }
  };

  let selectedRole = new URLSearchParams(window.location.search).get("role") || "customer";
  if (!ROLE_META[selectedRole]) selectedRole = "customer";

  const authModeTabs = document.getElementById("auth-mode-tabs");
  const signinPanel = document.getElementById("signin-panel");
  const registerPanel = document.getElementById("register-panel");

  const loginRoleGrid = document.getElementById("login-role-grid");
  const loginForm = document.getElementById("login-form");
  const loginIdentifier = document.getElementById("login-identifier");
  const loginSecret = document.getElementById("login-secret");
  const loginSecretLabel = document.getElementById("login-secret-label");
  const loginSubmitBtn = document.getElementById("login-submit-btn");
  const loginError = document.getElementById("login-error");
  const toggleSecretBtn = document.getElementById("toggle-secret-btn");

  const registerForm = document.getElementById("register-form");
  const regCountryCode = document.getElementById("reg-country-code");
  const registerError = document.getElementById("register-error");
  const toastContainer = document.getElementById("toast-container");

  function showToast(msg) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    toastContainer.appendChild(t);
    setTimeout(() => t.remove(), 2400);
  }

  function applyRoleUI(role) {
    selectedRole = role;
    const meta = ROLE_META[role];
    loginRoleGrid.querySelectorAll(".role-card").forEach((card) => {
      card.classList.toggle("active", card.dataset.role === role);
    });
    loginIdentifier.value = "";
    loginSecret.value = "";
    loginIdentifier.placeholder = "";
    loginSecret.placeholder = "";
    loginSecretLabel.textContent = meta.secretLabel;
    loginSubmitBtn.textContent = `Sign In as ${meta.label}`;
    loginError.textContent = "";
  }

  authModeTabs.addEventListener("click", (event) => {
    const btn = event.target.closest(".tab-btn");
    if (!btn) return;
    const mode = btn.dataset.mode;
    authModeTabs.querySelectorAll(".tab-btn").forEach((b) => {
      const active = b === btn;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    signinPanel.hidden = mode !== "signin";
    registerPanel.hidden = mode !== "register";
  });

  loginRoleGrid.addEventListener("click", (event) => {
    const card = event.target.closest(".role-card");
    if (!card) return;
    applyRoleUI(card.dataset.role);
  });

  toggleSecretBtn.addEventListener("click", () => {
    const isPassword = loginSecret.type === "password";
    loginSecret.type = isPassword ? "text" : "password";
    toggleSecretBtn.textContent = isPassword ? "Hide" : "Show";
  });

  function redirectAfterAuth(user) {
    const dest = ROLE_META[user.role]?.destination || "index.html";
    window.location.href = dest;
  }

  loginForm.addEventListener("submit", (event) => {
    event.preventDefault();
    loginError.textContent = "";

    const identifier = loginIdentifier.value.trim();
    const secret = loginSecret.value.trim();
    if (!identifier || !secret) {
      loginError.textContent = "Please enter both your email/username and password/PIN.";
      return;
    }

    const user = window.EBStore.authenticateUser({
      role: selectedRole,
      identifier,
      secret
    });

    if (!user) {
      loginError.textContent = `Invalid ${ROLE_META[selectedRole].label} credentials. Please check your username and password.`;
      return;
    }

    showToast(`Welcome back, ${user.name}!`);
    redirectAfterAuth(user);
  });

  registerForm.addEventListener("submit", (event) => {
    event.preventDefault();
    registerError.textContent = "";

    const name = document.getElementById("reg-name").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const digits = document.getElementById("reg-phone").value.replace(/[^\d]/g, "");
    const password = document.getElementById("reg-password").value.trim();

    if (name.length < 2) {
      registerError.textContent = "Please enter your full name.";
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      registerError.textContent = "Please enter a valid email address.";
      return;
    }
    if (digits.length < 7) {
      registerError.textContent = "Please enter a valid mobile number (7+ digits).";
      return;
    }
    if (password.length < 4) {
      registerError.textContent = "Password must be at least 4 characters.";
      return;
    }

    const phone = `${regCountryCode.value} ${digits}`;
    const result = window.EBStore.registerCustomer({ name, email, phone, password });
    if (result.error) {
      registerError.textContent = result.error;
      return;
    }

    showToast(`Account created for ${result.user.name}!`);
    redirectAfterAuth(result.user);
  });

  if (regCountryCode && window.EBStore.COUNTRY_CODES) {
    regCountryCode.innerHTML = window.EBStore.COUNTRY_CODES.map(
      (c) => `<option value="${c.code}">${c.label}</option>`
    ).join("");
  }

  applyRoleUI(selectedRole);
})();
