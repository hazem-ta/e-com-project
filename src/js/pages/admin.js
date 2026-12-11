import { apiFetch } from "../shared/api.js";
import { checkRoleAccess, renderNavbar } from "../shared/auth.js";
import {
  createEl,
  createTable,
  formatPrice,
  getSafeImageUrl,
  showMessage
} from "../shared/utils.js";

const messageEl = document.getElementById("admin-message");
const statsEl = document.getElementById("admin-stats");
const tabButtons = document.querySelectorAll(".tab-btn");

const panelUsers = document.getElementById("panel-users");
const panelProducts = document.getElementById("panel-products");
const panelOrders = document.getElementById("panel-orders");

const usersWrap = document.getElementById("users-table-wrap");
const productsWrap = document.getElementById("products-table-wrap");
const ordersWrap = document.getElementById("orders-table-wrap");
const productFilterSelect = document.getElementById("admin-product-filter");

let currentAdmin = null;
let allUsers = [];
let allProducts = [];
let allOrders = [];

async function init() {
  const user = await checkRoleAccess("admin");
  if (!user) return;

  currentAdmin = user;
  renderNavbar("admin");
  bindEvents();
  await refreshAllData();
}

function bindEvents() {
  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  productFilterSelect.addEventListener("change", renderProductsTable);

  usersWrap.addEventListener("click", async (event) => {
    const toggleBtn = event.target.closest(".toggle-ban-btn");
    if (!toggleBtn) return;

    const userId = Number(toggleBtn.dataset.id);
    const nextActive = toggleBtn.dataset.nextActive === "true";
    await handleToggleBan(userId, nextActive);
  });

  productsWrap.addEventListener("click", async (event) => {
    const approveBtn = event.target.closest(".approve-btn");
    if (approveBtn) {
      await handleProductApproval(Number(approveBtn.dataset.id), true);
      return;
    }

    const rejectBtn = event.target.closest(".reject-btn");
    if (rejectBtn) {
      await handleProductApproval(Number(rejectBtn.dataset.id), false);
      return;
    }

    const deleteBtn = event.target.closest(".delete-product-btn");
    if (deleteBtn) {
      await handleDeleteProduct(Number(deleteBtn.dataset.id));
    }
  });
}

function switchTab(tabName) {
  tabButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });

  panelUsers.classList.toggle("hidden", tabName !== "users");
  panelProducts.classList.toggle("hidden", tabName !== "products");
  panelOrders.classList.toggle("hidden", tabName !== "orders");
}

export function getAllUsers() {
  return apiFetch("/users");
}

export function banUser(id) {
  return apiFetch(`/users/${id}`, {
    method: "PATCH",
    body: { isActive: false }
  });
}

export function unbanUser(id) {
  return apiFetch(`/users/${id}`, {
    method: "PATCH",
    body: { isActive: true }
  });
}

export function getAllProducts() {
  return apiFetch("/products");
}

export function approveProduct(id) {
  return apiFetch(`/products/${id}`, {
    method: "PATCH",
    body: { isApproved: true }
  });
}

export function rejectProduct(id) {
  return apiFetch(`/products/${id}`, {
    method: "PATCH",
    body: { isApproved: false }
  });
}

export function deleteProduct(id) {
  return apiFetch(`/products/${id}`, { method: "DELETE" });
}

export function getAllOrders() {
  return apiFetch("/orders");
}

async function refreshAllData() {
  try {
    [allUsers, allProducts, allOrders] = await Promise.all([
      getAllUsers(),
      getAllProducts(),
      getAllOrders()
    ]);

    renderStats();
    renderUsersTable();
    renderProductsTable();
    renderOrdersTable();
  } catch (err) {
    showMessage(messageEl, `Failed to load dashboard data: ${err.message}`, "error");
  }
}

function createStatBox(label, value) {
  const box = createEl("div", "stat-box");
  box.append(createEl("div", "stat-label", label), createEl("div", "stat-value", value));
  return box;
}

function renderStats() {
  const pendingCount = allProducts.filter((p) => !p.isApproved).length;
  const bannedCount = allUsers.filter((u) => u.isActive === false).length;

  const fragment = document.createDocumentFragment();
  fragment.append(
    createStatBox("Total Users", `${allUsers.length} (${bannedCount} banned)`),
    createStatBox("Total Products", `${allProducts.length} (${pendingCount} pending)`),
    createStatBox("Total Orders", allOrders.length)
  );
  statsEl.replaceChildren(fragment);
}

export function renderUsersTable() {
  if (!allUsers.length) {
    usersWrap.replaceChildren(createEl("p", "", "No users found."));
    return;
  }

  const rows = allUsers.map((user) => {
    const isActive = user.isActive !== false;
    const isSelf = Number(user.id) === Number(currentAdmin.id);

    const statusTd = createEl("td");
    const statusBadge = isActive
      ? createEl("span", "badge badge-active", "Active")
      : createEl("span", "badge badge-banned", "Banned");
    statusTd.append(statusBadge);

    const actionTd = createEl("td");
    if (isSelf) {
      const selfLabel = createEl("span", "", "Current Admin");
      selfLabel.style.color = "#666";
      selfLabel.style.fontSize = "13px";
      actionTd.append(selfLabel);
    } else {
      const btnClass = `btn btn-sm ${isActive ? "btn-danger" : "btn-success"} toggle-ban-btn`;
      const btn = createEl("button", btnClass, isActive ? "Ban User" : "Unban User");
      btn.type = "button";
      btn.dataset.id = String(Number(user.id));
      btn.dataset.nextActive = String(!isActive);
      actionTd.append(btn);
    }

    const tr = createEl("tr");
    tr.append(
      createEl("td", "", `#${Number(user.id)}`),
      createEl("td", "", user.name),
      createEl("td", "", user.email),
      createEl("td", "", user.role),
      statusTd,
      actionTd
    );
    return tr;
  });

  const table = createTable(["ID", "Name", "Email", "Role", "Status", "Action"], rows);
  usersWrap.replaceChildren(table);
}

function createProductActionBtn(className, label, productId) {
  const btn = createEl("button", className, label);
  btn.type = "button";
  btn.dataset.id = String(Number(productId));
  return btn;
}

export function renderProductsTable() {
  const filter = productFilterSelect.value;
  const userMap = new Map(allUsers.map((u) => [Number(u.id), u]));

  const filtered = allProducts.filter((product) => {
    if (filter === "pending") return !product.isApproved;
    if (filter === "approved") return Boolean(product.isApproved);
    return true;
  });

  if (!filtered.length) {
    productsWrap.replaceChildren(createEl("p", "", "No products found for this filter."));
    return;
  }

  const rows = filtered.map((product) => {
    const seller = userMap.get(Number(product.sellerId));
    const sellerName = seller ? seller.name : `User #${product.sellerId}`;

    const imgTd = createEl("td");
    const img = createEl("img", "thumb-img");
    img.src = getSafeImageUrl(product.image);
    img.alt = product.title || "";
    imgTd.append(img);

    const statusTd = createEl("td");
    const statusBadge = product.isApproved
      ? createEl("span", "badge badge-approved", "Approved")
      : createEl("span", "badge badge-pending", "Pending");
    statusTd.append(statusBadge);

    const actionsTd = createEl("td");
    const actionGroup = createEl("div", "action-group");
    const toggleBtn = product.isApproved
      ? createProductActionBtn("btn btn-sm btn-secondary reject-btn", "Reject", product.id)
      : createProductActionBtn("btn btn-sm btn-success approve-btn", "Approve", product.id);
    const delBtn = createProductActionBtn(
      "btn btn-sm btn-danger delete-product-btn",
      "Delete",
      product.id
    );
    actionGroup.append(toggleBtn, delBtn);
    actionsTd.append(actionGroup);

    const tr = createEl("tr");
    tr.append(
      imgTd,
      createEl("td", "", product.title),
      createEl("td", "", product.category),
      createEl("td", "", sellerName),
      createEl("td", "", formatPrice(product.price)),
      createEl("td", "", Number(product.stock)),
      statusTd,
      actionsTd
    );
    return tr;
  });

  const table = createTable(
    ["Image", "Title", "Category", "Seller", "Price", "Stock", "Status", "Actions"],
    rows
  );
  productsWrap.replaceChildren(table);
}

export function renderOrdersTable() {
  if (!allOrders.length) {
    ordersWrap.replaceChildren(createEl("p", "", "No orders placed yet."));
    return;
  }

  const userMap = new Map(allUsers.map((u) => [Number(u.id), u]));
  const productMap = new Map(allProducts.map((p) => [Number(p.id), p]));

  const rows = allOrders.map((order) => {
    const buyer = userMap.get(Number(order.userId));
    const product = productMap.get(Number(order.productId));

    const tr = createEl("tr");
    tr.append(
      createEl("td", "", `#${Number(order.id)}`),
      createEl("td", "", product ? product.title : `Product #${order.productId}`),
      createEl("td", "", buyer ? buyer.name : `User #${order.userId}`),
      createEl("td", "", Number(order.quantity)),
      createEl("td", "", formatPrice(order.totalAmount))
    );
    return tr;
  });

  const table = createTable(
    ["Order ID", "Product", "Buyer", "Quantity", "Total Amount"],
    rows
  );
  ordersWrap.replaceChildren(table);
}

async function handleToggleBan(userId, nextActive) {
  try {
    if (nextActive) {
      await unbanUser(userId);
    } else {
      await banUser(userId);
    }
    showMessage(
      messageEl,
      nextActive ? `User #${userId} has been unbanned.` : `User #${userId} has been banned.`,
      "success"
    );
    await refreshAllData();
  } catch (err) {
    showMessage(messageEl, `Failed to update user status: ${err.message}`, "error");
  }
}

async function handleProductApproval(productId, isApproved) {
  try {
    if (isApproved) {
      await approveProduct(productId);
    } else {
      await rejectProduct(productId);
    }
    showMessage(
      messageEl,
      isApproved ? `Product #${productId} approved.` : `Product #${productId} set to pending/rejected.`,
      "success"
    );
    await refreshAllData();
  } catch (err) {
    showMessage(messageEl, `Failed to update product: ${err.message}`, "error");
  }
}

async function handleDeleteProduct(productId) {
  if (!confirm("Permanently delete this product?")) return;

  try {
    await deleteProduct(productId);
    showMessage(messageEl, `Product #${productId} deleted.`, "success");
    await refreshAllData();
  } catch (err) {
    showMessage(messageEl, `Failed to delete product: ${err.message}`, "error");
  }
}

init();
