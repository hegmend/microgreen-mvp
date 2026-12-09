/**
 * Головна сторінка: відгуки (Swiper) і три рецепти з data.json, анімований слоган (Typed.js).
 */
import { loadData } from "./modules/api.js";
import { el, renderLoadError, renderSkeletons, prefersReducedMotion } from "./modules/ui.js";

const reviewsWrapper = document.getElementById("reviews-wrapper");
const reviewsBox = document.getElementById("reviews-box");
const recipesGrid = document.getElementById("home-recipes");
const FEATURED_RECIPES = ["avocado-toast", "quinoa-bowl", "green-smoothie"];

/* ---------- Typed.js: слоган у Hero ---------- */
const typedTarget = document.getElementById("typed-text");
if (typeof Typed !== "undefined" && typedTarget && !prefersReducedMotion()) {
  typedTarget.textContent = "";
  new Typed("#typed-text", {
    strings: ["Міська вертикальна ферма у Львові", "Зрізаємо в день доставки", "Пауза в будь-який тиждень"],
    typeSpeed: 50,
    backSpeed: 30,
    backDelay: 1800,
    loop: true,
  });
}

/* ---------- Відгуки ---------- */
function renderReviews(reviews) {
  reviewsWrapper.replaceChildren(
    ...reviews.map((review) =>
      el(
        "div",
        { class: "swiper-slide h-auto" },
        el(
          "figure",
          { class: "card m-0 flex h-full flex-col justify-between gap-4" },
          el("blockquote", { class: "m-0 text-sm text-ink dark:text-night-muted" }, `«${review.text}»`),
          el(
            "figcaption",
            { class: "text-xs" },
            el("strong", { class: "block text-ink-strong dark:text-white" }, review.name),
            el("span", { class: "text-ink-muted dark:text-night-muted" }, review.plan),
          ),
        ),
      ),
    ),
  );

  if (typeof Swiper === "undefined") return; // без бібліотеки відгуки просто лишаються списком
  new Swiper(".reviews-swiper", {
    loop: true,
    speed: 600,
    spaceBetween: 16,
    grabCursor: true,
    keyboard: { enabled: true, onlyInViewport: true },
    a11y: {
      prevSlideMessage: "Попередній відгук",
      nextSlideMessage: "Наступний відгук",
      paginationBulletMessage: "Перейти до відгуку {{index}}",
    },
    autoplay: prefersReducedMotion() ? false : { delay: 4000, disableOnInteraction: false, pauseOnMouseEnter: true },
    pagination: { el: ".reviews-swiper .swiper-pagination", clickable: true },
    navigation: { nextEl: ".reviews-next", prevEl: ".reviews-prev" },
    breakpoints: {
      320: { slidesPerView: 1.1, spaceBetween: 12 },
      640: { slidesPerView: 2, spaceBetween: 16 },
      1024: { slidesPerView: 3, spaceBetween: 24 },
    },
  });
}

/* ---------- Рецепти-превʼю ---------- */
function renderRecipes(recipes) {
  const featured = FEATURED_RECIPES.map((id) => recipes.find((recipe) => recipe.id === id)).filter(Boolean);
  recipesGrid.removeAttribute("aria-busy");
  recipesGrid.replaceChildren(
    ...featured.map((recipe) =>
      el(
        "li",
        {},
        el(
          "a",
          { class: "card group flex h-full flex-col overflow-hidden p-0 focus-ring", href: `recipes.html?recipe=${encodeURIComponent(recipe.id)}` },
          el("img", { class: "aspect-[4/3] w-full object-cover", src: recipe.image, alt: "", width: 400, height: 300, loading: "lazy", decoding: "async" }),
          el(
            "span",
            { class: "flex flex-1 flex-col gap-1 p-5" },
            el("span", { class: "text-xs font-semibold text-ink-muted dark:text-night-muted" }, `${recipe.time} хв · ${recipe.grams} г гороху`),
            el("span", { class: "font-heading text-lg font-bold text-ink-strong group-hover:text-primary dark:text-white" }, recipe.title),
          ),
        ),
      ),
    ),
  );
}

async function init() {
  renderSkeletons(recipesGrid, 3, "h-72");
  try {
    const data = await loadData();
    renderReviews(data.reviews);
    renderRecipes(data.recipes);
  } catch (error) {
    console.error(error);
    renderLoadError(recipesGrid, error.message, init);
    reviewsBox.hidden = true;
  }
}

init();
