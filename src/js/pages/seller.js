import { apiFetch } from "../shared/api.js";
import { checkRoleAccess, renderNavbar } from "../shared/auth.js";
import {
  createEl,
  createTable,
  fileToBase64,
  formatPrice,
  getSafeImageUrl,
  showMessage
} from "../shared/utils.js";

const messageEl = document.getElementById("seller-message");
const addForm = document.getElementById("add-product-form");
const productsContainer = document.getElementById("my-products-container");

const editModal = document.getElementById("edit-modal");
const editForm = document.getElementById("edit-product-form");
const closeEditBtn = document.getElementById("close-edit-btn");
const cancelEditBtn = document.getElementById("cancel-edit-btn");

const insightsModal = document.getElementById("insights-modal");
const insightsContent = document.getElementById("insights-content");
const closeInsightsBtn = document.getElementById("close-insights-btn");
const doneInsightsBtn = document.getElementById("done-insights-btn");

let currentUser = null;
let myProducts = [];

async function init() {
  const user = await checkRoleAccess("user");
  if (!user) return;

  currentUser = user;
  renderNavbar("seller");
  bindEvents();
  await loadMyProducts();
}

function bindEvents() {
  addForm.addEventListener("submit", handleAddProduct);
  editForm.addEventListener("submit", handleEditSubmit);
  closeEditBtn.addEventListener("click", () => editModal.classList.add("hidden"));
  cancelEditBtn.addEventListener("click", () => editModal.classList.add("hidden"));
  closeInsightsBtn.addEventListener("click", () => insightsModal.classList.add("hidden"));
  doneInsightsBtn.addEventListener("click", () => insightsModal.classList.add("hidden"));

  productsContainer.addEventListener("click", (event) => {
    const editBtn = event.target.closest(".edit-btn");
    if (editBtn) {
      openEditModal(Number(editBtn.dataset.id));
      return;
    }

    const deleteBtn = event.target.closest(".delete-btn");
    if (deleteBtn) {
      handleDeleteProduct(Number(deleteBtn.dataset.id));
      return;
    }

    const insightsBtn = event.target.closest(".insights-btn");
    if (insightsBtn) {
      openInsightsModal(Number(insightsBtn.dataset.id));
    }
  });
}

export function createProduct(productData) {
  return apiFetch("/products", {
    method: "POST",
    body: productData
  });
}

export function getMyProducts(sellerId) {
  return apiFetch(`/products?sellerId=${sellerId}`);
}

export function updateProduct(id, updates) {
  return apiFetch(`/products/${id}`, {
    method: "PATCH",
    body: updates
  });
}

export function deleteProduct(id) {
  return apiFetch(`/products/${id}`, { method: "DELETE" });
}

export function getProductOrders(productId) {
  return apiFetch(`/orders?productId=${productId}`);
}

async function loadMyProducts() {
  try {
    myProducts = await getMyProducts(currentUser.id);
    renderProductsTable(myProducts);
  } catch (err) {
    showMessage(messageEl, `Failed to load your products: ${err.message}`, "error");
  }
}

function createActionButton(className, label, productId) {
  const btn = createEl("button", className, label);
  btn.type = "button";
  btn.dataset.id = String(Number(productId));
  return btn;
}

function renderProductsTable(products) {
  if (!products.length) {
    productsContainer.replaceChildren(
      createEl("p", "", "You have not listed any products yet.")
    );
    return;
  }

  const rows = products.map((product) => {
    const tr = createEl("tr");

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
    actionGroup.append(
      createActionButton("btn btn-sm btn-primary edit-btn", "Edit", product.id),
      createActionButton("btn btn-sm btn-secondary insights-btn", "Insights", product.id),
      createActionButton("btn btn-sm btn-danger delete-btn", "Delete", product.id)
    );
    actionsTd.append(actionGroup);

    tr.append(
      imgTd,
      createEl("td", "", product.title),
      createEl("td", "", product.category),
      createEl("td", "", formatPrice(product.price)),
      createEl("td", "", Number(product.stock)),
      statusTd,
      actionsTd
    );
    return tr;
  });

  const table = createTable(
    ["Image", "Title", "Category", "Price", "Stock", "Status", "Actions"],
    rows
  );
  productsContainer.replaceChildren(table);
}

async function handleAddProduct(event) {
  event.preventDefault();
  showMessage(messageEl, "");

  const title = document.getElementById("prod-title").value.trim();
  const category = document.getElementById("prod-category").value;
  const description = document.getElementById("prod-description").value.trim();
  const price = Number(document.getElementById("prod-price").value);
  const stock = Number(document.getElementById("prod-stock").value);
  const imageFile = document.getElementById("prod-image").files[0];

  if (!imageFile) {
    showMessage(messageEl, "Please select an image file.", "error");
    return;
  }

  try {
    const imageBase64 = await fileToBase64(imageFile);

    await createProduct({
      title,
      description,
      category,
      image: imageBase64,
      sellerId: currentUser.id,
      price,
      stock,
      isApproved: false
    });

    addForm.reset();
    showMessage(messageEl, "Product created and submitted for admin approval.", "success");
    await loadMyProducts();
  } catch (err) {
    showMessage(messageEl, `Failed to create product: ${err.message}`, "error");
  }
}

function openEditModal(productId) {
  const product = myProducts.find((item) => Number(item.id) === productId);
  if (!product) return;

  document.getElementById("edit-prod-id").value = String(product.id);
  document.getElementById("edit-prod-title").value = product.title;
  document.getElementById("edit-prod-category").value = product.category;
  document.getElementById("edit-prod-description").value = product.description;
  document.getElementById("edit-prod-price").value = String(product.price);
  document.getElementById("edit-prod-stock").value = String(product.stock);
  document.getElementById("edit-prod-image").value = "";

  editModal.classList.remove("hidden");
}

async function handleEditSubmit(event) {
  event.preventDefault();

  const id = Number(document.getElementById("edit-prod-id").value);
  const updates = {
    title: document.getElementById("edit-prod-title").value.trim(),
    category: document.getElementById("edit-prod-category").value,
    description: document.getElementById("edit-prod-description").value.trim(),
    price: Number(document.getElementById("edit-prod-price").value),
    stock: Number(document.getElementById("edit-prod-stock").value)
  };

  const newImageFile = document.getElementById("edit-prod-image").files[0];
  if (newImageFile) {
    updates.image = await fileToBase64(newImageFile);
  }

  try {
    await updateProduct(id, updates);
    editModal.classList.add("hidden");
    showMessage(messageEl, "Product updated successfully.", "success");
    await loadMyProducts();
  } catch (err) {
    showMessage(messageEl, `Failed to update product: ${err.message}`, "error");
  }
}

async function handleDeleteProduct(productId) {
  if (!confirm("Delete this product?")) return;

  try {
    await deleteProduct(productId);
    showMessage(messageEl, "Product deleted.", "success");
    await loadMyProducts();
  } catch (err) {
    showMessage(messageEl, `Failed to delete product: ${err.message}`, "error");
  }
}

function createStatBox(label, value) {
  const box = createEl("div", "stat-box");
  box.append(createEl("div", "stat-label", label), createEl("div", "stat-value", value));
  return box;
}

async function openInsightsModal(productId) {
  const product = myProducts.find((item) => Number(item.id) === productId);
  if (!product) return;

  insightsContent.replaceChildren(createEl("p", "", "Loading orders..."));
  insightsModal.classList.remove("hidden");

  try {
    const orders = await getProductOrders(productId);
    const totalUnits = orders.reduce((sum, order) => sum + Number(order.quantity), 0);
    const totalRevenue = orders.reduce((sum, order) => sum + Number(order.totalAmount), 0);

    const productTitleEl = createEl("p");
    productTitleEl.style.marginBottom = "10px";
    productTitleEl.append(
      createEl("strong", "", "Product:"),
      document.createTextNode(` ${product.title}`)
    );

    const statsRow = createEl("div", "stats-row");
    statsRow.append(
      createStatBox("Orders", orders.length),
      createStatBox("Units Sold", totalUnits),
      createStatBox("Revenue", formatPrice(totalRevenue))
    );

    let ordersSection;
    if (orders.length) {
      const rows = orders.map((order) => {
        const tr = createEl("tr");
        tr.append(
          createEl("td", "", `#${Number(order.id)}`),
          createEl("td", "", `User #${Number(order.userId)}`),
          createEl("td", "", Number(order.quantity)),
          createEl("td", "", formatPrice(order.totalAmount))
        );
        return tr;
      });

      ordersSection = createTable(["Order ID", "Buyer ID", "Quantity", "Total"], rows);
      ordersSection.style.marginTop = "12px";
    } else {
      ordersSection = createEl("p", "", "No orders placed for this product yet.");
      ordersSection.style.marginTop = "10px";
    }

    insightsContent.replaceChildren(productTitleEl, statsRow, ordersSection);
  } catch (err) {
    showMessage(insightsContent, `Failed to load insights: ${err.message}`, "error");
  }
}

init();
