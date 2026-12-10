# Microgreen — підписка на живу мікрозелень гороху (MVP)

Багатосторінковий вебзастосунок сервісу **Microgreen**: користувач розраховує денну норму мікрозелені,
збирає підписку в конструкторі з миттєвим розрахунком вартості, шукає рецепти й залишає заявку.

**Сайт:** https://microgreen-mvp.vercel.app
**Репозиторій:** https://github.com/hegmend/microgreen-mvp

Самостійна робота з курсу «Технології веб-розробки та дизайну», НУ «Львівська політехніка».
Автор: Баженов Артур, гр. ПП-21.

## Сторінки

| Сторінка | Файл | Що там є |
|---|---|---|
| Головна | `index.html` | Hero з Typed.js, переваги, як працює підписка, 3 рецепти й відгуки (Swiper) з `data.json` |
| Підписка | `subscription.html` | **Конструктор підписки** (обсяг, частота, тривалість, додатки, промокод) + калькулятор денної норми |
| Рецепти | `recipes.html` | Каталог із `data.json`: пошук, категорії, час, вегетаріанські, обране, сортування; рецепт у Fancybox |
| Про ферму | `about.html` | Історія, відео YouTube, галерея Fancybox, FAQ із `data.json` |
| Контакти | `contacts.html` | Форма заявки з RegEx-валідацією і маскою телефону, план із конструктора, Google Maps із фасадом-заглушкою |
| 404 | `404.html` | Сторінка «не знайдено» |

## Технології

- **HTML5** — семантична розмітка (`header`, `nav`, `main`, `section`, `aside`, `footer`, `fieldset`, `output`), перевірка `html-validate`.
- **Tailwind CSS 3.4** — зібраний статичний файл `css/tailwind.css` (`npm run build:css`), дизайн-токени в `tailwind.config.cjs`,
  компоненти (`@apply`) у `css/tailwind.src.css`. **Темна тема** — `darkMode: "class"` і утиліти `dark:`.
- **JavaScript (ES-модулі, без фреймворків)** — `assets/js/`.
- **Бібліотеки з CDN jsDelivr:** Swiper 11 (слайдер відгуків), Fancybox 5 (галерея й модальне вікно рецепта), Typed.js 2 (слоган).
- **Хостинг:** Vercel; **CI/CD:** GitHub Actions; **аналітика:** Vercel Web Analytics.

## Структура

```
index.html, subscription.html, recipes.html, about.html, contacts.html, 404.html
data/data.json              — контент: тарифи, додатки, промокоди, рецепти, відгуки, FAQ
assets/js/common.js         — тема (localStorage), мобільне меню, підключення аналітики
assets/js/modules/api.js    — loadData(): fetch + async/await, timeout, обробка помилок
assets/js/modules/pricing.js — чиста функція розрахунку вартості підписки
assets/js/modules/ui.js     — створення DOM-елементів, форматування цін, безпечний localStorage
assets/js/modules/calculator.js — калькулятор денної норми
assets/js/subscription.js   — конструктор підписки
assets/js/recipes.js        — каталог і фільтри рецептів
assets/js/map-facade.js     — завантаження Google Maps після кліку
assets/js/home.js, about.js, contact.js — логіка інших сторінок
assets/recipes/*.svg        — ілюстрації страв (згенеровані ШІ у фірмовому стилі)
css/style.css               — шрифти, стилі бібліотек; css/tailwind.css — зібраний Tailwind
scripts/                    — перевірки для CI (синтаксис JS, структура data.json)
tests/                      — unit-тести Node.js (розрахунок, валідація) і tests/e2e — сценарії Playwright
.github/workflows/deploy.yml — CI/CD
```

## Ключова функціональність

**Конструктор підписки.** Варіанти й ціни завантажуються з `data.json`. Вартість:
`доставки = тижні ÷ (1 або 2)`, `база = ціна обсягу × доставки`, знижка за тривалість (0 / 5 / 10 %),
промокод (від суми після знижки), додатки разові або за кожну доставку. Вибір зберігається в `localStorage`
і переноситься у форму на сторінці «Контакти». Захист: перевірка id з даних (підміна `value` через DevTools
відкидається), промокод — RegEx `^[A-Z0-9]{4,12}$` + пошук у списку, перевірка `Number.isFinite` для всіх сум.

**Калькулятор норми.** `вага × 0,4 × активність (1 / 1,15 / 1,3) × вік (0,8 / 1 / 0,9)`, округлення до 5 г,
межі 20–60 г/день; рекомендує найменший обсяг, якого вистачить на тиждень, і передає його в конструктор.

**Форма заявки.** RegEx для імені, email і телефону; маска `+380 (XX) XXX-XX-XX` з перевіркою коду оператора;
мінімальна довжина повідомлення, обов'язкова згода. Сервера немає — успіх показується модальним вікном.

## Оптимізація за результатами Lighthouse

- Скрипт Vercel Analytics давав 404 у консолі, доки аналітику не ввімкнули в панелі Vercel → Best Practices 96 → 100.
- Поле телефону блокувало вставку з буфера (`preventDefault` у `paste`) → Best Practices 88 на «Контактах»; тепер вставка дозволена, а маска розбирає вставлений текст у події `input`.
- Відео YouTube на «Про ферму» замінено «фасадом»: картинка з кнопкою, а плеєр (~600 КБ JS, сторонні cookie) вантажиться лише після кліку.
- `vercel.json`: кешування зображень і шрифтів на 7 днів, CSS/JS — 1 год + `stale-while-revalidate`.

## Запуск локально

`fetch()` і ES-модулі не працюють із `file://`, тому сайт потрібно відкривати через локальний сервер:
VS Code → розширення **Live Server** → «Open with Live Server» на `index.html`
(або `npx serve .`).

Після зміни класів Tailwind у HTML/JS:

```
npm install
npm run build:css
npm test        # html-validate + синтаксис JS + перевірка data.json
npm run test:unit # unit-тести на вбудованому node:test
npm run test:e2e  # 66 сценаріїв у браузері (Python + Playwright; сайт на http://localhost:8765)
```

## CI/CD

`.github/workflows/deploy.yml` — при кожному `git push` у `main`:
1. **test** — збірка Tailwind і перевірка, що `css/tailwind.css` закомічено, `html-validate`, `node --check` для JS, перевірка `data.json`, unit-тести `node:test` і 66 e2e-сценаріїв Playwright у Chromium;
2. **deploy** — лише після успішних тестів: Vercel CLI публікує сайт (секрети `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`);
3. **audit** — Lighthouse CI перевіряє 5 сторінок опублікованого сайту й зберігає звіти.

## Безпека

- Сервера й бази даних немає: персональні дані з форми нікуди не надсилаються.
- Увесь текст із даних і з полів вводу вставляється через `textContent` або `escapeHtml` (захист від XSS).
- Ключів і паролів у коді немає; токен Vercel зберігається в GitHub Secrets.
- Промокоди в `data.json` видно будь-кому — у реальному сервісі їх перевіряє сервер. Клієнтська валідація форми теж лише для зручності: сервер мав би повторити ці перевірки.
- Заголовки безпеки (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, `Strict-Transport-Security`, `Cross-Origin-Opener-Policy`) задано у `vercel.json`.
- Content-Security-Policy без `unsafe-inline` для скриптів: дозволено лише власні файли, jsDelivr і sha256-хеш inline-скрипта теми; iframe — тільки YouTube (nocookie) і Google Maps.

## Джерела контенту

Ціни, відгуки, адреса й телефон — вигадані для навчального макета. Логотип, іконки, Hero-зображення й відео
створено з ШІ в ЛР № 3; ілюстрації рецептів і Open Graph-картинку — для цієї роботи.
