import { apiFetch } from "../shared/api.js";
import { getCurrentUser, getPagePath, renderNavbar, verifyActiveSession } from "../shared/auth.js";
import { createEl, formatPrice, getSafeImageUrl, showMessage } from "../shared/utils.js";

const gridEl = document.getElementById("product-grid");
const cardTemplate = document.getElementById("product-card-template");
const messageEl = document.getElementById("shop-message");
const filterForm = document.getElementById("filter-form");
const searchInput = document.getElementById("search-input");
const categorySelect = document.getElementById("category-select");
const sortSelect = document.getElementById("sort-select");
const resetBtn = document.getElementById("reset-filters-btn");

const paymentModal = document.getElementById("payment-modal");
const paymentForm = document.getElementById("payment-form");
const modalProductTitle = document.getElementById("modal-product-title");
const modalUnitPrice = document.getElementById("modal-unit-price");
const modalStock = document.getElementById("modal-stock");
const orderQuantityInput = document.getElementById("order-quantity");
const modalTotalAmount = document.getElementById("modal-total-amount");
const closePaymentBtn = document.getElementById("close-payment-btn");
const cancelPaymentBtn = document.getElementById("cancel-payment-btn");

let currentProducts = [];
let selectedProduct = null;

async function init() {
  renderNavbar("shop");
  await verifyActiveSession();
  renderNavbar("shop");
  bindEvents();
  await loadProducts();
}

function bindEvents() {
  filterForm.addEventListener("submit", (event) => {
    event.preventDefault();
    loadProducts();
  });

  categorySelect.addEventListener("change", loadProducts);
  sortSelect.addEventListener("change", loadProducts);

  resetBtn.addEventListener("click", () => {
    searchInput.value = "";
    categorySelect.value = "";
    sortSelect.value = "";
    loadProducts();
  });

  gridEl.addEventListener("click", (event) => {
    const btn = event.target.closest(".buy-btn");
    if (!btn) return;
    handleBuyClick(Number(btn.dataset.id));
  });

  orderQuantityInput.addEventListener("input", updateModalTotal);
  closePaymentBtn.addEventListener("click", closePaymentModal);
  cancelPaymentBtn.addEventListener("click", closePaymentModal);
  paymentForm.addEventListener("submit", handlePurchase);
}

export function getApprovedProducts() {
  return apiFetch("/products?isApproved=true");
}

export function searchProducts(query) {
  return apiFetch(`/products?isApproved=true&q=${encodeURIComponent(query)}`);
}

export function getProducts(category, sortBy, query = "") {
  const params = new URLSearchParams();
  params.set("isApproved", "true");

  if (query) {
    params.set("q", query);
  }
  if (category) {
    params.set("category", category);
  }
  if (sortBy) {
    params.set("_sort", "price");
    params.set("_order", sortBy);
  }

  return apiFetch(`/products?${params.toString()}`);
}

export function updateProduct(id, updates) {
  return apiFetch(`/products/${id}`, {
    method: "PATCH",
    body: updates
  });
}

export function createOrder(productId, userId, quantity) {
  const unitPrice = selectedProduct ? Number(selectedProduct.price) : 0;
  const totalAmount = Number((quantity * unitPrice).toFixed(2));

  return apiFetch("/orders", {
    method: "POST",
    body: {
      productId,
      userId,
      quantity,
      totalAmount
    }
  });
}

async function loadProducts() {
  const query = searchInput.value.trim();
  const category = categorySelect.value;
  const sortBy = sortSelect.value;

  try {
    if (!query && !category && !sortBy) {
      currentProducts = await getApprovedProducts();
    } else if (query && !category && !sortBy) {
      currentProducts = await searchProducts(query);
    } else {
      currentProducts = await getProducts(category, sortBy, query);
    }
    renderProductList(currentProducts);
  } catch (err) {
    showMessage(messageEl, `Failed to load products: ${err.message}`, "error");
  }
}

export function renderProductList(products) {
  if (!products.length) {
    gridEl.replaceChildren(
      createEl("div", "empty-state", "No approved products match your filter.")
    );
    return;
  }

  const user = getCurrentUser();
  const userId = user ? user.id : null;
  const isAdmin = user && user.role === "admin";
  const fragment = document.createDocumentFragment();

  for (const product of products) {
    const clone = cardTemplate.content.cloneNode(true);
    const isOwn = userId && Number(product.sellerId) === Number(userId);
    const outOfStock = Number(product.stock) <= 0;

    let buttonLabel = "Buy";
    if (outOfStock) buttonLabel = "Out of Stock";
    else if (isOwn) buttonLabel = "Your Product";
    else if (isAdmin) buttonLabel = "Admin View Only";

    const img = clone.querySelector(".product-img");
    img.src = getSafeImageUrl(product.image);
    img.alt = product.title || "";

    clone.querySelector(".product-title").textContent = product.title;
    clone.querySelector(".product-category").textContent = product.category;
    clone.querySelector(".product-desc").textContent = product.description;
    clone.querySelector(".product-price").textContent = formatPrice(product.price);
    clone.querySelector(".product-stock").textContent = `Stock: ${Number(product.stock)}`;

    const buyBtn = clone.querySelector(".buy-btn");
    buyBtn.dataset.id = String(Number(product.id));
    buyBtn.disabled = Boolean(isOwn || outOfStock || isAdmin);
    buyBtn.textContent = buttonLabel;

    fragment.append(clone);
  }

  gridEl.replaceChildren(fragment);
}

function handleBuyClick(productId) {
  const user = getCurrentUser();
  if (!user) {
    window.location.href = getPagePath("login.html");
    return;
  }

  const product = currentProducts.find((item) => Number(item.id) === productId);
  if (!product) return;

  if (Number(product.sellerId) === Number(user.id)) {
    showMessage(messageEl, "You cannot purchase your own product.", "error");
    return;
  }

  if (Number(product.stock) <= 0) {
    showMessage(messageEl, "This product is out of stock.", "error");
    return;
  }

  showPaymentConfirmation(product);
}

export function showPaymentConfirmation(product) {
  selectedProduct = product;
  modalProductTitle.textContent = product.title;
  modalUnitPrice.textContent = formatPrice(product.price);
  modalStock.textContent = String(product.stock);
  orderQuantityInput.value = "1";
  orderQuantityInput.max = String(product.stock);
  updateModalTotal();
  paymentModal.classList.remove("hidden");
}

function closePaymentModal() {
  selectedProduct = null;
  paymentModal.classList.add("hidden");
}

function updateModalTotal() {
  if (!selectedProduct) return;
  const qty = Math.max(1, Number(orderQuantityInput.value) || 1);
  modalTotalAmount.textContent = formatPrice(qty * Number(selectedProduct.price));
}

export async function handlePurchase(event) {
  event.preventDefault();
  if (!selectedProduct) return;

  const user = getCurrentUser();
  if (!user) {
    window.location.href = getPagePath("login.html");
    return;
  }

  const quantity = Number(orderQuantityInput.value);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > Number(selectedProduct.stock)) {
    showMessage(messageEl, "Please enter a valid quantity within available stock.", "error");
    return;
  }

  const totalAmount = Number((quantity * Number(selectedProduct.price)).toFixed(2));
  const productTitle = selectedProduct.title;

  try {
    await createOrder(selectedProduct.id, user.id, quantity);
    await updateProduct(selectedProduct.id, {
      stock: Number(selectedProduct.stock) - quantity
    });

    closePaymentModal();
    showMessage(
      messageEl,
      `Order confirmed! Purchased ${quantity} x "${productTitle}" for ${formatPrice(totalAmount)}.`,
      "success"
    );
    await loadProducts();
  } catch (err) {
    showMessage(messageEl, `Order failed: ${err.message}`, "error");
  }
}

init();
