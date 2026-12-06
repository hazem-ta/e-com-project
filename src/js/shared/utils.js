export const CATEGORIES = ["electronics", "clothing", "books", "home"];

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });
}

export function formatPrice(amount) {
  return `$${Number(amount).toFixed(2)}`;
}

export function createEl(tag, className = "", text = "") {
  const el = document.createElement(tag);
  if (className) {
    el.className = className;
  }
  if (text !== "" && text !== null && text !== undefined) {
    el.textContent = String(text);
  }
  return el;
}

export function createTable(headers, rowElements) {
  const table = createEl("table", "data-table");
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");

  for (const label of headers) {
    headRow.append(createEl("th", "", label));
  }
  thead.append(headRow);

  const tbody = document.createElement("tbody");
  const fragment = document.createDocumentFragment();
  for (const row of rowElements) {
    fragment.append(row);
  }
  tbody.append(fragment);

  table.append(thead, tbody);
  return table;
}

export function getSafeImageUrl(url) {
  if (typeof url !== "string") return "";
  const trimmed = url.trim();
  if (
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  return "";
}

export function showMessage(container, text, type = "info") {
  if (!container) return;
  if (!text) {
    container.replaceChildren();
    return;
  }
  const allowedTypes = ["info", "success", "error"];
  const safeType = allowedTypes.includes(type) ? type : "info";
  const alertDiv = createEl("div", `alert alert-${safeType}`, text);
  container.replaceChildren(alertDiv);
}
