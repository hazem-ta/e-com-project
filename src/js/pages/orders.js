import { apiFetch } from "../shared/api.js";
import { checkRoleAccess, renderNavbar } from "../shared/auth.js";
import { createEl, createTable, formatPrice, showMessage } from "../shared/utils.js";

const messageEl = document.getElementById("orders-message");
const summaryEl = document.getElementById("orders-summary");
const containerEl = document.getElementById("orders-container");

async function init() {
  const user = await checkRoleAccess();
  if (!user) return;

  renderNavbar("orders");
  await renderOrderHistory(user.id);
}

export function getOrderHistory(userId) {
  return apiFetch(`/orders?userId=${userId}`);
}

async function renderOrderHistory(userId) {
  try {
    const [orders, products] = await Promise.all([
      getOrderHistory(userId),
      apiFetch("/products")
    ]);

    const productMap = new Map(products.map((p) => [Number(p.id), p]));

    if (!orders.length) {
      summaryEl.replaceChildren();
      containerEl.replaceChildren(createEl("p", "", "You have not placed any orders yet."));
      return;
    }

    const totalSpent = orders.reduce((sum, order) => sum + Number(order.totalAmount), 0);
    summaryEl.replaceChildren(
      createEl("strong", "", "Total Orders:"),
      document.createTextNode(` ${orders.length} \u00A0|\u00A0 `),
      createEl("strong", "", "Total Spent:"),
      document.createTextNode(` ${formatPrice(totalSpent)}`)
    );

    const rows = orders.map((order) => {
      const product = productMap.get(Number(order.productId));
      const productTitle = product ? product.title : `Product #${order.productId}`;
      const category = product ? product.category : "-";

      const tr = createEl("tr");
      tr.append(
        createEl("td", "", `#${Number(order.id)}`),
        createEl("td", "", productTitle),
        createEl("td", "", category),
        createEl("td", "", Number(order.quantity)),
        createEl("td", "", formatPrice(order.totalAmount))
      );
      return tr;
    });

    const table = createTable(
      ["Order ID", "Product", "Category", "Quantity", "Total Amount"],
      rows
    );
    containerEl.replaceChildren(table);
  } catch (err) {
    showMessage(messageEl, `Failed to load order history: ${err.message}`, "error");
  }
}

init();
