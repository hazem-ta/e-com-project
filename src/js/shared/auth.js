import { apiFetch } from "./api.js";
import { createEl } from "./utils.js";

const TOKEN_KEY = "ecom_token";
const USER_KEY = "ecom_user";

export function getPagePath(page) {
  const inPagesDir = window.location.pathname.includes("/pages/");
  if (page === "index.html") {
    return inPagesDir ? "../index.html" : "index.html";
  }
  return inPagesDir ? page : `pages/${page}`;
}

function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getCurrentUser() {
  const token = localStorage.getItem(TOKEN_KEY);
  const rawUser = localStorage.getItem(USER_KEY);
  if (!token || !rawUser) return null;

  try {
    return JSON.parse(rawUser);
  } catch {
    clearSession();
    return null;
  }
}

export async function registerUser(name, email, password) {
  const data = await apiFetch("/users", {
    method: "POST",
    body: {
      name,
      email,
      password,
      role: "user",
      isActive: true
    }
  });

  saveSession(data.accessToken, data.user);
  return data;
}

export async function loginUser(email, password) {
  const data = await apiFetch("/login", {
    method: "POST",
    body: { email, password }
  });

  if (data.user.isActive === false) {
    throw new Error("Your account has been banned by an administrator.");
  }

  saveSession(data.accessToken, data.user);
  return data;
}

export function logoutUser() {
  clearSession();
  window.location.href = getPagePath("login.html");
}

export async function verifyActiveSession() {
  const user = getCurrentUser();
  if (!user) return null;

  try {
    const freshUser = await apiFetch(`/users/${user.id}`);
    if (freshUser.isActive === false) {
      clearSession();
      alert("Your account has been banned by an administrator.");
      window.location.href = getPagePath("login.html");
      return null;
    }

    localStorage.setItem(USER_KEY, JSON.stringify(freshUser));
    return freshUser;
  } catch (err) {
    if (err.message.includes("401") || err.message.includes("404")) {
      clearSession();
      window.location.href = getPagePath("login.html");
      return null;
    }
    return user;
  }
}

export async function checkRoleAccess(role = null) {
  const user = await verifyActiveSession();
  if (!user) {
    window.location.href = getPagePath("login.html");
    return null;
  }

  if (role && user.role !== role) {
    window.location.href = getPagePath("index.html");
    return null;
  }

  return user;
}

function createNavLink(href, label, isActive) {
  const link = createEl("a", isActive ? "active" : "", label);
  link.href = href;
  return link;
}

export function renderNavbar(activePage = "") {
  const nav = document.getElementById("navbar");
  if (!nav) return;

  const user = getCurrentUser();

  const navbar = createEl("div", "navbar");
  const inner = createEl("div", "navbar-inner");

  const brand = createEl("a", "brand", "SimpleShop");
  brand.href = getPagePath("index.html");

  const navLinks = createEl("div", "nav-links");
  navLinks.append(createNavLink(getPagePath("index.html"), "Shop", activePage === "shop"));

  if (!user) {
    navLinks.append(
      createNavLink(getPagePath("login.html"), "Login", activePage === "login"),
      createNavLink(getPagePath("register.html"), "Register", activePage === "register")
    );
  } else {
    if (user.role === "admin") {
      navLinks.append(
        createNavLink(getPagePath("admin.html"), "Admin Dashboard", activePage === "admin"),
        createEl("span", "nav-user", `Signed in as ${user.name} (Admin)`)
      );
    } else {
      navLinks.append(
        createNavLink(getPagePath("seller.html"), "My Products", activePage === "seller"),
        createNavLink(getPagePath("orders.html"), "My Orders", activePage === "orders"),
        createEl("span", "nav-user", `Signed in as ${user.name}`)
      );
    }

    const logoutBtn = createEl("button", "btn btn-sm btn-secondary", "Logout");
    logoutBtn.type = "button";
    logoutBtn.id = "logout-btn";
    logoutBtn.addEventListener("click", logoutUser);
    navLinks.append(logoutBtn);
  }

  inner.append(brand, navLinks);
  navbar.append(inner);
  nav.replaceChildren(navbar);
}
