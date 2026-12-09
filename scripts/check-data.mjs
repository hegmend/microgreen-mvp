// Перевірка data/data.json: валідний JSON і всі обов'язкові поля на місці.
// Якщо хтось зламає файл даних, GitHub Actions зупинить деплой.
import { readFileSync, existsSync } from "node:fs";

const errors = [];
let data;
try {
  data = JSON.parse(readFileSync("data/data.json", "utf8"));
} catch (error) {
  console.error(`FAIL data/data.json — некоректний JSON: ${error.message}`);
  process.exit(1);
}

const check = (condition, message) => condition || errors.push(message);
const ids = new Set();

check(Array.isArray(data.plans?.packs) && data.plans.packs.length > 0, "plans.packs порожній");
for (const pack of data.plans?.packs ?? []) {
  check(Number.isFinite(pack.price) && pack.price > 0, `pack ${pack.id}: некоректна ціна`);
  check(Number.isFinite(pack.grams) && pack.grams > 0, `pack ${pack.id}: некоректна вага`);
}
for (const promo of data.plans?.promoCodes ?? []) {
  check(/^[A-Z0-9]{4,12}$/.test(promo.code), `промокод ${promo.code}: не відповідає формату`);
  check(promo.percent > 0 && promo.percent <= data.plans.maxPromoPercent, `промокод ${promo.code}: знижка поза межами`);
}
const categories = new Set((data.categories ?? []).map((c) => c.id));
for (const recipe of data.recipes ?? []) {
  check(!ids.has(recipe.id), `рецепт ${recipe.id}: дубль id`);
  ids.add(recipe.id);
  check(categories.has(recipe.category), `рецепт ${recipe.id}: невідома категорія ${recipe.category}`);
  check(existsSync(recipe.image), `рецепт ${recipe.id}: немає файлу ${recipe.image}`);
  check(Array.isArray(recipe.ingredients) && recipe.ingredients.length > 0, `рецепт ${recipe.id}: немає інгредієнтів`);
}
check(Array.isArray(data.reviews) && data.reviews.length > 0, "reviews порожній");
check(Array.isArray(data.faq) && data.faq.length > 0, "faq порожній");

if (errors.length) {
  errors.forEach((message) => console.error(`FAIL ${message}`));
  process.exit(1);
}
console.log(`OK   data/data.json: ${data.plans.packs.length} обсяги, ${data.recipes.length} рецептів, ${data.reviews.length} відгуків, ${data.faq.length} FAQ`);
