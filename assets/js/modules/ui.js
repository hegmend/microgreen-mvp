/**
 * Спільні допоміжні функції інтерфейсу.
 * Увесь текст з даних вставляється через textContent або escapeHtml —
 * так у сторінку не може потрапити чужий HTML/JS (захист від XSS).
 */

/** Створює DOM-елемент: el("p", { class: "x" }, "текст", дочірнійЕлемент) */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value === null || value === undefined) continue;
    if (key === "class") node.className = value;
    else if (key === "dataset") Object.assign(node.dataset, value);
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : String(value));
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

/** Екранує спецсимволи для рядків HTML (потрібно для Fancybox, який приймає HTML-рядок). */
export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** 1250 → «1 250 ₴» */
export function formatPrice(value) {
  return `${Math.round(value).toLocaleString("uk-UA")} ₴`;
}

/** Українська множина: plural(5, ["доставка", "доставки", "доставок"]) → «доставок» */
export function plural(count, [one, few, many]) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

/** Показує в контейнері повідомлення про помилку й кнопку повторного завантаження. */
export function renderLoadError(container, message, onRetry) {
  container.replaceChildren(
    el(
      "div",
      { class: "state-box col-span-full", role: "alert" },
      el("p", { class: "m-0 mb-3 font-semibold text-ink-strong dark:text-white" }, "Не вдалося завантажити дані"),
      el("p", { class: "m-0 mb-4" }, message),
      el("button", { type: "button", class: "btn-secondary", onclick: onRetry }, "Спробувати ще раз"),
    ),
  );
}

/** Сірі заглушки, поки дані завантажуються. */
export function renderSkeletons(container, count, heightClass = "h-64") {
  container.replaceChildren(
    ...Array.from({ length: count }, () => el("div", { class: `skeleton ${heightClass}`, "aria-hidden": "true" })),
  );
  container.setAttribute("aria-busy", "true");
}

/** Безпечна робота з localStorage: у приватному режимі або при заповненому сховищі він кидає помилки. */
export const storage = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* сховище недоступне — нічого не робимо */
    }
  },
};

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
