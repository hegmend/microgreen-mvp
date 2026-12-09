/**
 * Скрипт, спільний для всіх сторінок:
 *  1. перемикач світлої/темної теми зі збереженням у localStorage;
 *  2. мобільне меню;
 *  3. Vercel Web Analytics (вмикається лише на опублікованому сайті).
 *
 * Початкову тему ставить маленький inline-скрипт у <head> ще до малювання сторінки,
 * інакше темна тема «блимала» б білим (FOUC). Тут лише обробляємо кліки.
 */

const THEME_KEY = "mg-theme";
const root = document.documentElement;

/* ---------- 1. Темна / світла тема ---------- */
const themeToggle = document.getElementById("theme-toggle");
const themeColorMeta = document.querySelector('meta[name="theme-color"]');

function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Приватний режим Safari або вимкнене сховище: тема працює до перезавантаження.
  }
}

function applyTheme(theme) {
  const isDark = theme === "dark";
  root.classList.toggle("dark", isDark); // Tailwind darkMode: "class" — вмикає всі утиліти dark:
  if (themeToggle) {
    themeToggle.setAttribute("aria-pressed", String(isDark));
    themeToggle.setAttribute("aria-label", isDark ? "Увімкнути світлу тему" : "Увімкнути темну тему");
  }
  if (themeColorMeta) themeColorMeta.setAttribute("content", isDark ? "#0a1710" : "#ffffff");
}

applyTheme(root.classList.contains("dark") ? "dark" : "light");

themeToggle?.addEventListener("click", () => {
  const next = root.classList.contains("dark") ? "light" : "dark";
  applyTheme(next);
  saveTheme(next);
});

// Якщо користувач ще не обирав тему вручну — стежимо за темою ОС.
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (event) => {
  let saved = null;
  try {
    saved = localStorage.getItem(THEME_KEY);
  } catch {
    /* сховище недоступне */
  }
  if (!saved) applyTheme(event.matches ? "dark" : "light");
});

/* ---------- 2. Мобільне меню ---------- */
const menuToggle = document.getElementById("menu-toggle");
const mobileMenu = document.getElementById("mobile-menu");

if (menuToggle && mobileMenu) {
  const setMenuOpen = (isOpen) => {
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Закрити меню" : "Відкрити меню");
    mobileMenu.classList.toggle("hidden", !isOpen);
    menuToggle.querySelector("[data-icon-open]")?.classList.toggle("hidden", isOpen);
    menuToggle.querySelector("[data-icon-close]")?.classList.toggle("hidden", !isOpen);
  };

  menuToggle.addEventListener("click", () => setMenuOpen(menuToggle.getAttribute("aria-expanded") !== "true"));
  mobileMenu.addEventListener("click", (event) => {
    if (event.target.closest("a")) setMenuOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
      setMenuOpen(false);
      menuToggle.focus();
    }
  });
  // Розгорнули вікно до десктопа — меню закриваємо, щоб не лишилося відкритим.
  window.matchMedia("(min-width: 1024px)").addEventListener("change", (event) => {
    if (event.matches) setMenuOpen(false);
  });
}

/* ---------- 3. Vercel Web Analytics ---------- */
// Скрипт існує лише на домені Vercel; локально він дав би 404 і помилку в консолі.
if (location.hostname.endsWith(".vercel.app")) {
  window.va = window.va || function () {
    (window.vaq = window.vaq || []).push(arguments);
  };
  const script = document.createElement("script");
  script.defer = true;
  script.src = "/_vercel/insights/script.js";
  document.head.append(script);
}
