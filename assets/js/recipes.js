/**
 * Сторінка «Рецепти»: каталог з data.json + система фільтрації.
 * Фільтри: пошук за назвою/інгредієнтами, категорія, час приготування,
 * лише вегетаріанські, лише обрані; сортування.
 * Стан фільтрів відображається в URL (?category=main&q=суп) — посиланням можна поділитися.
 * Обрані рецепти зберігаються в localStorage. Деталі рецепта відкриваються у Fancybox.
 */
import { loadData } from "./modules/api.js";
import { el, escapeHtml, renderLoadError, renderSkeletons, storage } from "./modules/ui.js";

const FAVORITES_KEY = "mg-favorites";
const SEARCH_MAX = 40;

const filtersForm = document.getElementById("recipe-filters");
const grid = document.getElementById("recipes-grid");
const countEl = document.getElementById("recipes-count");
const categoriesRoot = document.getElementById("category-chips");
const searchInput = document.getElementById("recipe-search");
const searchError = document.getElementById("recipe-search-error");
const timeSelect = document.getElementById("recipe-time");
const vegCheckbox = document.getElementById("recipe-veg");
const favCheckbox = document.getElementById("recipe-fav");
const sortSelect = document.getElementById("recipe-sort");
const resetBtn = document.getElementById("recipe-reset");

let recipes = [];
let categoryLabels = new Map();
let favorites = new Set(storage.get(FAVORITES_KEY, []));

/* ---------- Фільтрація (чиста функція) ---------- */

// Нормалізуємо рядок для пошуку: нижній регістр, ʼ/’ → ', зайві пробіли.
const normalize = (text) => text.toLocaleLowerCase("uk-UA").replace(/[ʼ’`]/g, "'").replace(/\s+/g, " ").trim();

function readFilters() {
  return {
    query: normalize(searchInput.value).slice(0, SEARCH_MAX),
    category: filtersForm.querySelector('input[name="category"]:checked')?.value || "all",
    maxTime: Number(timeSelect.value) || 0, // 0 — будь-який час
    vegetarian: vegCheckbox.checked,
    favoritesOnly: favCheckbox.checked,
    sort: sortSelect.value,
  };
}

function filterRecipes(list, filters) {
  const result = list.filter((recipe) => {
    if (filters.category !== "all" && recipe.category !== filters.category) return false;
    if (filters.maxTime && recipe.time > filters.maxTime) return false;
    if (filters.vegetarian && !recipe.vegetarian) return false;
    if (filters.favoritesOnly && !favorites.has(recipe.id)) return false;
    if (filters.query) {
      const haystack = normalize([recipe.title, recipe.summary, ...recipe.ingredients].join(" "));
      // Кожне слово запиту має знайтися (пошук «суп горох» знайде крем-суп).
      return filters.query.split(" ").every((word) => haystack.includes(word));
    }
    return true;
  });

  const sorters = {
    time: (a, b) => a.time - b.time,
    name: (a, b) => a.title.localeCompare(b.title, "uk"),
    grams: (a, b) => b.grams - a.grams,
  };
  return sorters[filters.sort] ? result.sort(sorters[filters.sort]) : result;
}

/* ---------- Рендер ---------- */

function recipeCard(recipe) {
  const isFav = favorites.has(recipe.id);
  return el(
    "li",
    { class: "card flex flex-col overflow-hidden p-0" },
    el("img", {
      class: "aspect-[4/3] w-full bg-surface-tint object-cover dark:bg-night-raised",
      src: recipe.image,
      alt: "", // ілюстрація декоративна — назва страви є в заголовку картки
      width: 400,
      height: 300,
      loading: "lazy",
      decoding: "async",
    }),
    el(
      "div",
      { class: "flex flex-1 flex-col gap-2 p-5" },
      el(
        "p",
        { class: "m-0 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-ink-muted dark:text-night-muted" },
        el("span", { class: "text-accent-strong dark:text-night-accent" }, categoryLabels.get(recipe.category) || "Рецепт"),
        el("span", {}, `${recipe.time} хв`),
        el("span", {}, recipe.difficulty),
        el("span", {}, `${recipe.grams} г гороху`),
      ),
      el("h2", { class: "m-0 font-heading text-lg font-bold text-ink-strong dark:text-white" }, recipe.title),
      el("p", { class: "m-0 flex-1 text-sm text-ink-muted dark:text-night-muted" }, recipe.summary),
      el(
        "div",
        { class: "mt-2 flex items-center gap-2" },
        el("button", { type: "button", class: "btn-primary flex-1 !min-h-11 !py-2", dataset: { open: recipe.id } }, "Дивитися рецепт"),
        el(
          "button",
          {
            type: "button",
            class: "icon-btn border border-line-control text-xl dark:border-night-line",
            "aria-pressed": String(isFav),
            "aria-label": `${isFav ? "Прибрати з обраного" : "Додати в обране"}: ${recipe.title}`,
            dataset: { fav: recipe.id },
          },
          isFav ? "♥" : "♡",
        ),
      ),
    ),
  );
}

function render() {
  const filters = readFilters();
  const list = filterRecipes(recipes, filters);
  grid.removeAttribute("aria-busy");

  countEl.textContent = `Знайдено рецептів: ${list.length} з ${recipes.length}`;

  if (list.length === 0) {
    grid.replaceChildren(
      el(
        "li",
        { class: "state-box col-span-full" },
        el("p", { class: "m-0 mb-3 font-semibold text-ink-strong dark:text-white" }, "Нічого не знайдено"),
        el("p", { class: "m-0 mb-4" }, filters.favoritesOnly && favorites.size === 0 ? "Ви ще не додали жодного рецепта в обране." : "Спробуйте інше слово або приберіть частину фільтрів."),
        el("button", { type: "button", class: "btn-secondary", onclick: resetFilters }, "Скинути фільтри"),
      ),
    );
  } else {
    grid.replaceChildren(...list.map(recipeCard));
  }
  syncUrl(filters);
}

/* ---------- Деталі рецепта у Fancybox ---------- */

function openRecipe(id) {
  const recipe = recipes.find((item) => item.id === id);
  if (!recipe) return;
  const list = (items, tag) => items.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
  const html = `
    <article class="recipe-modal bg-white text-ink dark:bg-night-surface dark:text-night-muted">
      <img src="${escapeHtml(recipe.image)}" alt="" width="400" height="300" class="aspect-[2/1] w-full object-cover">
      <div class="p-6">
        <p class="eyebrow">${escapeHtml(categoryLabels.get(recipe.category) || "Рецепт")} · ${recipe.time} хв · ${escapeHtml(recipe.difficulty)}</p>
        <h2 class="mb-3 mt-1 font-heading text-2xl font-bold text-ink-strong dark:text-white">${escapeHtml(recipe.title)}</h2>
        <h3 class="mb-2 font-heading text-base font-bold text-ink-strong dark:text-white">Інгредієнти</h3>
        <ul class="mb-4 list-disc pl-5 text-sm">${list(recipe.ingredients)}</ul>
        <h3 class="mb-2 font-heading text-base font-bold text-ink-strong dark:text-white">Приготування</h3>
        <ol class="mb-4 list-decimal pl-5 text-sm">${list(recipe.steps)}</ol>
        <a class="btn-primary" href="subscription.html#builder">Підписатися на горох</a>
      </div>
    </article>`;

  if (typeof Fancybox === "undefined") {
    // CDN не завантажився — не ламаємо сторінку, а повідомляємо.
    countEl.textContent = "Не вдалося відкрити рецепт: бібліотека Fancybox не завантажилася. Оновіть сторінку.";
    return;
  }
  Fancybox.show([{ src: html, type: "html" }], { dragToClose: false, Hash: false });
}

/* ---------- Обране ---------- */

function toggleFavorite(id) {
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);
  storage.set(FAVORITES_KEY, [...favorites]);
  render();
  // Повертаємо фокус на ту саму кнопку після перерендеру (доступність з клавіатури).
  grid.querySelector(`[data-fav="${CSS.escape(id)}"]`)?.focus();
}

/* ---------- URL ↔ фільтри ---------- */

function syncUrl(filters) {
  const params = new URLSearchParams();
  if (filters.category !== "all") params.set("category", filters.category);
  if (filters.query) params.set("q", filters.query);
  if (filters.maxTime) params.set("time", String(filters.maxTime));
  if (filters.vegetarian) params.set("veg", "1");
  const query = params.toString();
  history.replaceState(null, "", query ? `?${query}` : location.pathname);
}

function applyUrl() {
  const params = new URLSearchParams(location.search);
  const category = params.get("category");
  if (category && categoryLabels.has(category)) {
    filtersForm.querySelector(`input[name="category"][value="${category}"]`).checked = true;
  }
  const query = (params.get("q") || "").slice(0, SEARCH_MAX);
  searchInput.value = query;
  const time = params.get("time");
  if ([...timeSelect.options].some((option) => option.value === time)) timeSelect.value = time;
  vegCheckbox.checked = params.get("veg") === "1";
}

function resetFilters() {
  filtersForm.reset();
  searchError.textContent = "";
  render();
  searchInput.focus();
}

/* ---------- Події ---------- */

let searchTimer = null;

function bindEvents() {
  filtersForm.addEventListener("submit", (event) => event.preventDefault());
  filtersForm.addEventListener("change", render);
  resetBtn.addEventListener("click", resetFilters);

  // Пошук із затримкою 250 мс: не перерендерюємо список на кожну літеру.
  searchInput.addEventListener("input", () => {
    if (searchInput.value.length > SEARCH_MAX) {
      searchInput.value = searchInput.value.slice(0, SEARCH_MAX);
      searchError.textContent = `Не більше ${SEARCH_MAX} символів.`;
    } else {
      searchError.textContent = "";
    }
    clearTimeout(searchTimer);
    searchTimer = setTimeout(render, 250);
  });

  // Делегування подій: один обробник на всю сітку замість обробника на кожну картку.
  grid.addEventListener("click", (event) => {
    const openBtn = event.target.closest("[data-open]");
    if (openBtn) openRecipe(openBtn.dataset.open);
    const favBtn = event.target.closest("[data-fav]");
    if (favBtn) toggleFavorite(favBtn.dataset.fav);
  });
}

/* ---------- Запуск ---------- */

function renderCategories(categories) {
  const chip = (value, label, checked) =>
    el("label", { class: "chip" }, el("input", { class: "sr-only", type: "radio", name: "category", value, checked }), label);
  categoriesRoot.replaceChildren(chip("all", "Усі", true), ...categories.map((cat) => chip(cat.id, cat.label, false)));
}

let eventsBound = false;

async function init() {
  renderSkeletons(grid, 6, "h-96");
  countEl.textContent = "Завантажуємо рецепти…";
  try {
    const data = await loadData();
    recipes = data.recipes;
    categoryLabels = new Map(data.categories.map((cat) => [cat.id, cat.label]));
    // Обране могло містити id рецептів, яких уже немає, — прибираємо їх.
    favorites = new Set([...favorites].filter((id) => recipes.some((recipe) => recipe.id === id)));
    renderCategories(data.categories);
    applyUrl();
    if (!eventsBound) {
      bindEvents();
      eventsBound = true;
    }
    // Посилання з головної: recipes.html?recipe=id одразу відкриває рецепт
    // (читаємо до render(), бо render() переписує адресу під фільтри).
    const recipeFromUrl = new URLSearchParams(location.search).get("recipe");
    render();
    if (recipeFromUrl) openRecipe(recipeFromUrl);
  } catch (error) {
    console.error(error);
    countEl.textContent = "";
    renderLoadError(grid, error.message, init);
  }
}

init();
