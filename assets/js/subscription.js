/**
 * Сторінка «Підписка»: конструктор підписки (головний інтерактивний віджет)
 * + калькулятор денної норми.
 *
 * Потік даних:
 *   data.json → loadData() → рендер варіантів → стан state → calculate() → підсумок
 *   Кожна зміна у формі оновлює state, перераховує ціну і зберігає вибір у localStorage.
 *   Кнопка «Оформити» веде на contacts.html, де збережений план підставляється в заявку.
 */
import { loadData } from "./modules/api.js";
import { el, formatPrice, plural, renderLoadError, storage } from "./modules/ui.js";
import { initNormCalculator } from "./modules/calculator.js";

const PLAN_KEY = "mg-plan";
// Промокод: 4–12 великих латинських літер або цифр (регістр вирівнюємо самі).
const PROMO_REGEX = /^[A-Z0-9]{4,12}$/;

const form = document.getElementById("plan-form");
const optionsRoot = document.getElementById("plan-options");
const summary = {
  pack: document.getElementById("sum-pack"),
  frequency: document.getElementById("sum-frequency"),
  deliveries: document.getElementById("sum-deliveries"),
  base: document.getElementById("sum-base"),
  durationDiscount: document.getElementById("sum-duration-discount"),
  promo: document.getElementById("sum-promo"),
  addons: document.getElementById("sum-addons"),
  total: document.getElementById("sum-total"),
  perWeek: document.getElementById("sum-per-week"),
};
const statusEl = document.getElementById("plan-status");
const submitBtn = document.getElementById("plan-submit");
const resetBtn = document.getElementById("plan-reset");
const promoInput = document.getElementById("promo");
const promoApply = document.getElementById("promo-apply");
const promoMessage = document.getElementById("promo-message");
const normApply = document.getElementById("norm-apply");

let plans = null; // розділ plans з data.json
let state = null; // поточний вибір користувача
let recommendedPack = null; // результат калькулятора норми
let calculator = null; // об'єкт калькулятора норми (створюється один раз)
let eventsBound = false;

/* ---------- Стан за замовчуванням і відновлення з localStorage ---------- */

function defaultState() {
  const popular = plans.packs.find((pack) => pack.popular) || plans.packs[0];
  return {
    packId: popular.id,
    frequencyId: plans.frequencies[0].id,
    durationId: plans.durations[0].id,
    addonIds: [],
    promoCode: "",
  };
}

// Перевіряє збережений або підмінений стан: невідомі id відкидаються.
function sanitizeState(raw) {
  const fallback = defaultState();
  if (!raw || typeof raw !== "object") return fallback;
  const has = (list, id) => list.some((item) => item.id === id);
  return {
    packId: has(plans.packs, raw.packId) ? raw.packId : fallback.packId,
    frequencyId: has(plans.frequencies, raw.frequencyId) ? raw.frequencyId : fallback.frequencyId,
    durationId: has(plans.durations, raw.durationId) ? raw.durationId : fallback.durationId,
    addonIds: Array.isArray(raw.addonIds) ? raw.addonIds.filter((id) => has(plans.addons, id)) : [],
    promoCode: findPromo(raw.promoCode) ? raw.promoCode : "",
  };
}

function findPromo(code) {
  if (typeof code !== "string") return null;
  const promo = plans.promoCodes.find((item) => item.code === code);
  // Захист від помилки в даних: знижка не може бути від'ємною чи завеликою.
  if (!promo || !(promo.percent > 0 && promo.percent <= plans.maxPromoPercent)) return null;
  return promo;
}

/* ---------- Розрахунок вартості (чиста функція: лише числа, без DOM) ---------- */

function calculate(plansData, current) {
  const pack = plansData.packs.find((item) => item.id === current.packId);
  const frequency = plansData.frequencies.find((item) => item.id === current.frequencyId);
  const duration = plansData.durations.find((item) => item.id === current.durationId);
  if (!pack || !frequency || !duration) return null;

  const weeksBetween = 4 / frequency.deliveriesPer4Weeks; // 1 або 2 тижні між доставками
  const deliveries = Math.max(1, Math.floor(duration.weeks / weeksBetween));
  const base = pack.price * deliveries;
  const durationDiscount = Math.round((base * duration.discount) / 100);
  const promo = current.promoCode ? plansData.promoCodes.find((item) => item.code === current.promoCode) : null;
  const promoDiscount = promo ? Math.round(((base - durationDiscount) * promo.percent) / 100) : 0;

  const addons = plansData.addons.filter((addon) => current.addonIds.includes(addon.id));
  const addonsTotal = addons.reduce((sum, addon) => sum + addon.price * (addon.once ? 1 : deliveries), 0);

  const total = base - durationDiscount - promoDiscount + addonsTotal;
  const perWeek = total / duration.weeks;

  // Захист від NaN / Infinity / від'ємної суми, якщо дані зламані.
  if (![base, durationDiscount, promoDiscount, addonsTotal, total, perWeek].every(Number.isFinite) || total < 0) {
    return null;
  }
  return { pack, frequency, duration, deliveries, base, durationDiscount, promo, promoDiscount, addons, addonsTotal, total, perWeek };
}

/* ---------- Рендер варіантів з data.json ---------- */

function radioTile(name, value, checked, ...content) {
  return el(
    "label",
    { class: "option-tile" },
    el("input", { class: "sr-only", type: "radio", name, value, checked }),
    ...content,
  );
}

function renderOptions() {
  const packTiles = plans.packs.map((pack) =>
    radioTile(
      "pack",
      pack.id,
      pack.id === state.packId,
      el("span", { class: "flex items-center justify-between gap-2" },
        el("span", { class: "font-heading text-lg font-bold text-ink-strong dark:text-white" }, `${pack.grams} г`),
        pack.popular ? el("span", { class: "rounded-full bg-accent-strong px-2 py-0.5 text-[11px] font-bold text-white dark:bg-night-accent dark:text-night" }, "Хіт") : null,
      ),
      el("span", { class: "text-xs text-ink-muted dark:text-night-muted" }, `${pack.label} · ${pack.trays} ${plural(pack.trays, ["лоток", "лотки", "лотків"])}`),
      el("span", { class: "mt-1 text-sm font-bold text-accent-strong dark:text-night-accent" }, `${formatPrice(pack.price)} / доставка`),
    ),
  );

  const rowRadio = (name, item, checked, text) =>
    el("label", { class: "option-row" }, el("input", { class: "accent-accent-strong", type: "radio", name, value: item.id, checked }), text);

  const frequencyRows = plans.frequencies.map((item) => rowRadio("frequency", item, item.id === state.frequencyId, item.label));
  const durationRows = plans.durations.map((item) =>
    rowRadio("duration", item, item.id === state.durationId, item.discount ? `${item.label} · −${item.discount} %` : item.label),
  );
  const addonRows = plans.addons.map((addon) =>
    el(
      "label",
      { class: "option-tile flex-row items-start gap-3" },
      el("input", { class: "mt-1 h-5 w-5 shrink-0 accent-accent-strong", type: "checkbox", name: "addon", value: addon.id, checked: state.addonIds.includes(addon.id) }),
      el("span", {},
        el("span", { class: "block font-semibold text-ink-strong dark:text-white" }, `${addon.label} — ${formatPrice(addon.price)}${addon.once ? "" : " за доставку"}`),
        el("span", { class: "block text-xs text-ink-muted dark:text-night-muted" }, addon.description),
      ),
    ),
  );

  const fieldset = (legend, hintText, body) =>
    el("fieldset", { class: "m-0 min-w-0 border-0 p-0" },
      el("legend", { class: "mb-1 text-sm font-bold text-ink-strong dark:text-white" }, legend),
      hintText ? el("p", { class: "hint mb-2 mt-0" }, hintText) : null,
      body,
    );

  optionsRoot.replaceChildren(
    fieldset("1. Обсяг на одну доставку", "Не знаєте, скільки потрібно? Розрахуйте норму нижче.",
      el("div", { class: "grid grid-cols-2 gap-2 sm:grid-cols-4" }, packTiles)),
    fieldset("2. Як часто привозити", null, el("div", { class: "flex flex-wrap gap-2" }, frequencyRows)),
    fieldset("3. Тривалість підписки", "Що довша підписка, то більша знижка на доставки.", el("div", { class: "flex flex-wrap gap-2" }, durationRows)),
    fieldset("4. Додатки", "Необов'язково.", el("div", { class: "grid gap-2 sm:grid-cols-3" }, addonRows)),
  );
  optionsRoot.removeAttribute("aria-busy");
  promoInput.value = state.promoCode;
  form.querySelectorAll("input, button").forEach((control) => (control.disabled = false));
}

/* ---------- Підсумок ---------- */

function renderSummary() {
  const result = calculate(plans, state);
  if (!result) {
    statusEl.textContent = "Не вдалося порахувати вартість. Оберіть варіанти ще раз.";
    submitBtn.disabled = true;
    return;
  }
  const { pack, frequency, duration, deliveries } = result;
  summary.pack.textContent = `${pack.grams} г (${pack.trays} ${plural(pack.trays, ["лоток", "лотки", "лотків"])})`;
  summary.frequency.textContent = frequency.label.toLowerCase();
  summary.deliveries.textContent = `${deliveries} ${plural(deliveries, ["доставка", "доставки", "доставок"])} за ${duration.label}`;
  summary.base.textContent = formatPrice(result.base);
  summary.durationDiscount.textContent = result.durationDiscount ? `−${formatPrice(result.durationDiscount)}` : "—";
  summary.promo.textContent = result.promo ? `−${formatPrice(result.promoDiscount)} (${result.promo.code})` : "—";
  summary.addons.textContent = result.addonsTotal ? formatPrice(result.addonsTotal) : "—";
  summary.total.textContent = formatPrice(result.total);
  summary.perWeek.textContent = `≈ ${formatPrice(result.perWeek)} на тиждень`;
  submitBtn.disabled = false;
  statusEl.textContent = "";
  savePlan(result);
}

// Зберігаємо вибір + короткий текстовий опис для сторінки «Контакти».
function savePlan(result) {
  const addons = result.addons.map((addon) => addon.label.toLowerCase()).join(", ");
  const summaryText =
    `${result.pack.grams} г ${result.frequency.label.toLowerCase()}, ${result.duration.label}` +
    (addons ? `, додатки: ${addons}` : "") +
    (result.promo ? `, промокод ${result.promo.code}` : "") +
    ` — разом ${formatPrice(result.total)}`;
  storage.set(PLAN_KEY, { ...state, total: result.total, summaryText, savedAt: new Date().toISOString() });
}

/* ---------- Промокод ---------- */

function setPromoMessage(text, type) {
  promoMessage.textContent = text;
  promoMessage.className = `m-0 mt-1 min-h-5 text-sm ${type === "error" ? "text-red-700 dark:text-red-300" : "text-accent-strong dark:text-night-accent"}`;
  promoInput.setAttribute("aria-invalid", type === "error" ? "true" : "false");
  promoInput.classList.toggle("input-error", type === "error");
}

function applyPromo() {
  const code = promoInput.value.trim().toUpperCase();
  promoInput.value = code;

  if (code === "") {
    state.promoCode = "";
    setPromoMessage("", "ok");
    renderSummary();
    return;
  }
  if (!PROMO_REGEX.test(code)) {
    setPromoMessage("Промокод — це 4–12 латинських літер або цифр, без пробілів.", "error");
    return;
  }
  const promo = findPromo(code);
  if (!promo) {
    setPromoMessage("Такого промокоду немає або його термін дії минув.", "error");
    return;
  }
  state.promoCode = promo.code;
  setPromoMessage(`Застосовано: ${promo.description}.`, "ok");
  renderSummary();
}

/* ---------- Події ---------- */

function readForm() {
  const value = (name) => form.querySelector(`input[name="${name}"]:checked`)?.value;
  state = sanitizeState({
    ...state,
    packId: value("pack"),
    frequencyId: value("frequency"),
    durationId: value("duration"),
    addonIds: Array.from(form.querySelectorAll('input[name="addon"]:checked'), (input) => input.value),
  });
}

function bindEvents() {
  form.addEventListener("change", (event) => {
    if (event.target === promoInput) return; // промокод застосовується кнопкою
    readForm();
    renderSummary();
  });

  promoApply.addEventListener("click", applyPromo);
  promoInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault(); // Enter у полі промокоду не надсилає форму
      applyPromo();
    }
  });

  resetBtn.addEventListener("click", () => {
    state = defaultState();
    storage.remove(PLAN_KEY);
    setPromoMessage("", "ok");
    renderOptions();
    renderSummary();
    statusEl.textContent = "Вибір скинуто до стандартного.";
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const result = calculate(plans, state);
    if (!result) return;
    savePlan(result);
    window.location.href = "contacts.html?from=plan#contact-form";
  });

  // Кнопка калькулятора: переносить рекомендований обсяг у конструктор.
  normApply.addEventListener("click", () => {
    if (!recommendedPack || !plans) return;
    state.packId = recommendedPack.id;
    renderOptions();
    renderSummary();
    statusEl.textContent = `Обсяг ${recommendedPack.grams} г застосовано з калькулятора.`;
    document.getElementById("builder").scrollIntoView({ block: "start" });
    form.querySelector(`input[name="pack"][value="${recommendedPack.id}"]`)?.focus({ preventScroll: true });
  });
}

/* ---------- Запуск ---------- */

async function init() {
  try {
    const data = await loadData();
    plans = data.plans;
    state = sanitizeState(storage.get(PLAN_KEY));
    renderOptions();
    renderSummary();
    if (!eventsBound) {
      bindEvents();
      eventsBound = true;
    }
    startCalculator(plans.packs);
  } catch (error) {
    console.error(error);
    renderLoadError(optionsRoot, error.message, () => {
      optionsRoot.textContent = "Завантаження…";
      init();
    });
    statusEl.textContent = "Конструктор недоступний, поки не завантажаться ціни.";
    submitBtn.disabled = true;
    // Калькулятор норми рахує й без цін — просто без рекомендації обсягу.
    startCalculator([]);
  }
}

function startCalculator(packs) {
  if (calculator) {
    calculator.setPacks(packs);
    return;
  }
  calculator = initNormCalculator({
    packs,
    onResult(result) {
      recommendedPack = result ? result.pack : null;
      normApply.disabled = !recommendedPack || !plans;
      normApply.textContent = recommendedPack ? `Застосувати ${recommendedPack.grams} г у конструкторі` : "Застосувати в конструкторі";
    },
  });
}

init();
