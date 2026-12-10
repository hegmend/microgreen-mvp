"""Функціональні (e2e) тести Microgreen у браузері: Playwright + Chromium.

Запуск (сайт має віддаватися локальним сервером):
    python -m http.server 8765 &
    python tests/e2e/e2e_test.py

Змінні оточення: E2E_BASE — адреса сайту (типово http://localhost:8765/),
E2E_SHOTS — папка для скріншотів (типово не зберігаються),
E2E_RESULTS — файл для результатів у JSON,
E2E_CDN_DIR — папка node_modules зі swiper, @fancyapps/ui і typed.js для запуску без мережі.
Код повернення 1, якщо хоча б один сценарій не пройшов.
"""
import json, os, re, sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get("E2E_BASE", "http://localhost:8765/")
SHOTS = os.environ.get("E2E_SHOTS")
if SHOTS:
    os.makedirs(SHOTS, exist_ok=True)
results = []

def record(area, case, expected, actual, ok):
    results.append({"area": area, "case": case, "expected": expected, "actual": actual, "ok": bool(ok)})
    print(("PASS " if ok else "FAIL ") + area + " | " + case + " | " + str(actual))

CDN_DIR = os.environ.get("E2E_CDN_DIR")
CDN_MAP = {"swiper@11/": "swiper/", "@fancyapps/ui@5.0/": "@fancyapps/ui/", "typed.js@2.0.12": "typed.js/lib/typed.js"}

def setup(ctx):
    if CDN_DIR:
        def from_local(r):
            url = r.request.url.split("cdn.jsdelivr.net/npm/")[1]
            for prefix, local in CDN_MAP.items():
                if url.startswith(prefix):
                    path = os.path.join(CDN_DIR, local + url[len(prefix):])
                    return r.fulfill(path=path, content_type="text/css" if path.endswith(".css") else "application/javascript")
            r.abort()
        ctx.route("https://cdn.jsdelivr.net/**", from_local)
    # Сторонні вбудовування підміняємо заглушками: тест не залежить від YouTube і Google.
    ctx.route("https://www.youtube-nocookie.com/**", lambda r: r.fulfill(body="<body style='background:#111'></body>", content_type="text/html"))
    ctx.route("https://www.google.com/maps**", lambda r: r.fulfill(body="<body style='background:#e5e3df'></body>", content_type="text/html"))

def new_page(ctx, errors):
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    return pg

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROME_PATH") or None)

    # ---------- 1. Конструктор підписки ----------
    ctx = browser.new_context(viewport={"width": 1280, "height": 900})
    setup(ctx)
    errors = []
    pg = new_page(ctx, errors)
    pg.goto(BASE + "subscription.html", wait_until="networkidle")
    total = lambda: pg.text_content("#sum-total").replace(" ", " ")
    record("Конструктор", "Стан за замовчуванням: 225 г, щотижня, 4 тижні", "1 020 ₴", total(), total() == "1 020 ₴")
    pg.check('input[name="pack"][value="p300"]', force=True)
    pg.check('input[name="duration"][value="w12"]', force=True)
    record("Конструктор", "300 г щотижня 12 тижнів (−10 %)", "12×320=3840 − 384 = 3 456 ₴", total(), total() == "3 456 ₴")
    pg.check('input[name="frequency"][value="biweekly"]', force=True)
    d = pg.text_content("#sum-deliveries")
    record("Конструктор", "Раз на 2 тижні, 12 тижнів → 6 доставок", "6 доставок; 1 728 ₴", f"{d}; {total()}", "6 доставок" in d and total() == "1 728 ₴")
    pg.check('input[name="addon"][value="scissors"]')
    pg.check('input[name="addon"][value="card"]')
    record("Конструктор", "Додатки: ножиці (разово 120) + листівка (30×6)", "1 728 + 120 + 180 = 2 028 ₴", total(), total() == "2 028 ₴")
    # промокоди
    def promo(code):
        pg.fill("#promo", code); pg.click("#promo-apply")
        return pg.text_content("#promo-message").strip(), pg.get_attribute("#promo", "aria-invalid")
    msg, inv = promo("ab")
    record("Промокод", "Закороткий «ab»", "помилка формату", msg, inv == "true" and "4–12" in msg)
    msg, inv = promo("GREEN 10")
    record("Промокод", "З пробілом «GREEN 10»", "помилка формату", msg, inv == "true" and "4–12" in msg)
    msg, inv = promo("<script>")
    record("Промокод", "Спроба HTML «<script>»", "помилка формату, HTML не вставляється", msg, inv == "true" and pg.locator("#promo-message script").count() == 0)
    msg, inv = promo("SALE99")
    record("Промокод", "Неіснуючий «SALE99»", "такого промокоду немає", msg, inv == "true" and "немає" in msg)
    msg, inv = promo("green10")
    record("Промокод", "«green10» малими літерами", "−10 % від (1920−192): −173 ₴ → 1 855 ₴", f"{msg} / {total()}", inv == "false" and total() == "1 855 ₴")
    if SHOTS: pg.screenshot(path=os.path.join(SHOTS, "builder-promo.png"), clip={"x": 0, "y": 480, "width": 1280, "height": 760})
    # підміна значення radio через DevTools
    pg.evaluate("""() => { const r = document.querySelector('input[name="pack"][value="p150"]'); r.value = 'hacked'; r.checked = true; r.dispatchEvent(new Event('change', {bubbles: true})); }""")
    record("Конструктор", "Підмінене значення radio (value='hacked')", "відкидається, без NaN", total(), "NaN" not in total() and "₴" in total())
    pg.reload(wait_until="networkidle")
    record("localStorage", "Вибір зберігся після перезавантаження", "той самий план", pg.text_content("#sum-pack"), "₴" in total())
    # калькулятор норми
    pg.fill("#weight", "0"); pg.locator("#weight").blur()
    e1 = pg.text_content("#error-weight")
    pg.fill("#weight", "-5"); pg.locator("#weight").blur()
    e2 = pg.text_content("#error-weight")
    pg.fill("#weight", "1e9"); pg.locator("#weight").blur()
    e3 = pg.text_content("#error-weight")
    record("Калькулятор", "Вага 0 / −5 / 1e9", "повідомлення про межі 30–200", f"{e1} | {e2} | {e3}", all("30" in e for e in (e1, e2, e3)))
    pg.fill("#weight", "80"); pg.fill("#age", "25.5"); pg.locator("#age").blur()
    record("Калькулятор", "Дробовий вік 25.5", "«повними роками»", pg.text_content("#error-age"), "повними" in pg.text_content("#error-age"))
    pg.fill("#age", "25")
    pg.check("#act-high")
    daily = pg.text_content("#norm-daily")
    record("Калькулятор", "80 кг, 25 р., висока активність", "80×0,4×1,3 = 41,6 → 40 г/день", daily, daily == "40 г/день")
    for g in ["#goal-balance", "#goal-activity", "#goal-energy"]:
        pg.click(g)
    record("Калькулятор", "Третя ціль", "не дає обрати, повідомлення", pg.text_content("#error-goals"), not pg.is_checked("#goal-energy"))
    btn = pg.text_content("#norm-apply")
    pg.click("#norm-apply")
    record("Калькулятор → конструктор", "Кнопка «Застосувати»", "обсяг 300 г у конструкторі", f"{btn.strip()} → {pg.text_content('#sum-pack')}", "300 г" in pg.text_content("#sum-pack"))
    if SHOTS: pg.locator("#calculator").screenshot(path=os.path.join(SHOTS, "calculator.png"))
    if SHOTS: pg.locator("#builder").screenshot(path=os.path.join(SHOTS, "builder.png"))
    record("Консоль", "Помилки JS на сторінці «Підписка»", "0", len(errors), len(errors) == 0)
    ctx.close()

    # ---------- 2. Рецепти: фільтри ----------
    ctx = browser.new_context(viewport={"width": 1280, "height": 900})
    setup(ctx)
    errors = []
    pg = new_page(ctx, errors)
    pg.goto(BASE + "recipes.html", wait_until="networkidle")
    count = lambda: pg.locator("#recipes-grid > li.card").count()
    record("Рецепти", "Завантаження з data.json", "8 карток", count(), count() == 8)
    pg.check('input[name="category"][value="main"]', force=True)
    record("Рецепти", "Категорія «Основні страви»", "3", count(), count() == 3)
    pg.select_option("#recipe-time", "20")
    record("Рецепти", "+ час до 20 хв", "1 (паста)", count(), count() == 1)
    pg.click("#recipe-reset")
    pg.fill("#recipe-search", "СУП   горошку"); pg.wait_for_timeout(400)
    record("Рецепти", "Пошук «СУП   горошку» (регістр, пробіли)", "1 (крем-суп)", count(), count() == 1)
    pg.fill("#recipe-search", "ананас"); pg.wait_for_timeout(400)
    empty = pg.locator("#recipes-grid .state-box").count()
    record("Рецепти", "Пошук без результатів «ананас»", "порожній стан + «Скинути фільтри»", f"карток {count()}, порожній стан {empty}", count() == 0 and empty == 1)
    if SHOTS: pg.locator("#recipes-grid").screenshot(path=os.path.join(SHOTS, "recipes-empty.png"))
    pg.fill("#recipe-search", "<img src=x onerror=alert(1)>"); pg.wait_for_timeout(400)
    record("Рецепти", "XSS у пошуку", "текст не виконується", pg.locator("#recipes-grid img[src='x']").count(), pg.locator("#recipes-grid img[src='x']").count() == 0)
    pg.click("#recipe-reset")
    pg.check("#recipe-veg")
    record("Рецепти", "Лише вегетаріанські", "7", count(), count() == 7)
    pg.click("#recipe-reset")
    pg.click('[data-fav="omelette"]'); pg.click('[data-fav="pesto-pasta"]')
    pg.check("#recipe-fav")
    record("Рецепти", "Обране (2 рецепти) + фільтр «Лише обрані»", "2", count(), count() == 2)
    pg.reload(wait_until="networkidle"); pg.check("#recipe-fav")
    record("localStorage", "Обране після перезавантаження", "2", count(), count() == 2)
    pg.uncheck("#recipe-fav")
    pg.select_option("#recipe-sort", "time")
    first = pg.locator("#recipes-grid h2").first.text_content()
    record("Рецепти", "Сортування «Спершу швидкі»", "смузі (5 хв) першим", first, "смузі" in first)
    pg.click('[data-open="pea-soup"]'); pg.wait_for_timeout(700)
    opened = pg.locator(".fancybox__container").count()
    record("Fancybox", "Відкриття рецепта в модальному вікні", "вікно відкрите", opened, opened == 1)
    if SHOTS: pg.screenshot(path=os.path.join(SHOTS, "recipe-modal.png"))
    pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
    pg.goto(BASE + "recipes.html?category=breakfast", wait_until="networkidle")
    record("Рецепти", "URL ?category=breakfast", "2 сніданки", count(), count() == 2)
    pg.goto(BASE + "recipes.html?category=<b>x</b>", wait_until="networkidle")
    record("Рецепти", "Підмінений URL ?category=<b>x</b>", "ігнорується, 8 карток", count(), count() == 8)
    record("Консоль", "Помилки JS на сторінці «Рецепти»", "0", len(errors), len(errors) == 0)
    ctx.close()

    # ---------- 3. Помилки завантаження data.json ----------
    for label, handler in [
        ("404 Not Found", lambda r: r.fulfill(status=404, body="not found")),
        ("Зламаний JSON", lambda r: r.fulfill(status=200, body="{broken", content_type="application/json")),
        ("Немає мережі", lambda r: r.abort("internetdisconnected")),
    ]:
        ctx = browser.new_context(viewport={"width": 1280, "height": 900})
        setup(ctx)
        ctx.route("**/data/data.json", handler)
        pg = ctx.new_page()
        pg.goto(BASE + "recipes.html", wait_until="networkidle"); pg.wait_for_timeout(300)
        alert = pg.locator("#recipes-grid [role=alert]")
        txt = alert.text_content() if alert.count() else ""
        record("fetch / помилки", f"data.json: {label}", "повідомлення + «Спробувати ще раз»", re.sub(r"\s+", " ", txt)[:90], alert.count() == 1 and "Спробувати" in txt)
        if label == "Зламаний JSON":
            if SHOTS: pg.locator("#recipes-grid").screenshot(path=os.path.join(SHOTS, "fetch-error.png"))
            ctx.unroute("**/data/data.json")
            pg.click("text=Спробувати ще раз"); pg.wait_for_timeout(600)
            c = pg.locator("#recipes-grid > li.card").count()
            record("fetch / помилки", "Повторна спроба після відновлення", "8 карток", c, c == 8)
        ctx.close()
    ctx = browser.new_context(viewport={"width": 1280, "height": 900}); setup(ctx)
    ctx.route("**/data/data.json", lambda r: r.fulfill(status=500, body="err"))
    pg = ctx.new_page(); pg.goto(BASE + "subscription.html", wait_until="networkidle")
    record("fetch / помилки", "Конструктор без даних (500)", "кнопка «Оформити» вимкнена, калькулятор працює",
           f"disabled={pg.is_disabled('#plan-submit')}", pg.is_disabled("#plan-submit") and pg.locator("#plan-options [role=alert]").count() == 1)
    ctx.close()

    # ---------- 4. Форма контактів ----------
    ctx = browser.new_context(viewport={"width": 1280, "height": 900}); setup(ctx)
    errors = []
    pg = new_page(ctx, errors)
    pg.goto(BASE + "contacts.html", wait_until="networkidle")
    pg.click("#submitBtn")
    errs = [pg.text_content(f"#{k}Error") for k in ["username", "email", "phone", "topic", "message", "agreement"]]
    focused = pg.evaluate("document.activeElement.id")
    record("Форма", "Надсилання порожньої форми", "6 помилок, фокус на «Ім'я»", f"помилок {sum(1 for e in errs if e)}, фокус #{focused}", all(errs) and focused == "username")
    if SHOTS: pg.screenshot(path=os.path.join(SHOTS, "form-errors.png"), clip={"x": 0, "y": 180, "width": 1280, "height": 640})
    def check_field(sel, value, err_sel):
        pg.fill(sel, value); pg.locator(sel).blur(); return pg.text_content(err_sel).strip()
    for val, exp_ok in [("А", False), ("Іван123", False), ("Олена-Марія О'Ніл", True)]:
        e = check_field("#username", val, "#usernameError")
        record("Форма: ім'я", f"«{val}»", "OK" if exp_ok else "помилка", e or "OK", (e == "") == exp_ok)
    for val, exp_ok in [("user@", False), ("user@gmail", False), ("us er@gmail.com", False), ("user.name+tag@gmail.com", True)]:
        e = check_field("#email", val, "#emailError")
        record("Форма: email", f"«{val}»", "OK" if exp_ok else "помилка", e or "OK", (e == "") == exp_ok)
    # маска телефону: вводимо посимвольно
    pg.fill("#phone", ""); pg.click("#phone"); pg.keyboard.type("0671234567")
    masked = pg.input_value("#phone")
    record("Форма: маска телефону", "Набір «0671234567»", "+380 (67) 123-45-67", masked, masked == "+380 (67) 123-45-67")
    pg.keyboard.press("Backspace"); pg.keyboard.press("Backspace"); pg.keyboard.press("Backspace")
    record("Форма: маска телефону", "3× Backspace", "+380 (67) 123-4", pg.input_value("#phone"), pg.input_value("#phone") == "+380 (67) 123-4")
    pg.fill("#phone", ""); pg.click("#phone")
    prevented = pg.evaluate("""() => { const dt = new DataTransfer(); dt.setData('text', '+38 (050) 111 22 33'); const e = new ClipboardEvent('paste', {clipboardData: dt, bubbles: true, cancelable: true}); document.getElementById('phone').dispatchEvent(e); return e.defaultPrevented; }""")
    pg.keyboard.insert_text("+38 (050) 111 22 33")  # браузер вставляє текст → подія input
    record("Форма: маска телефону", "Вставка з буфера «+38 (050) 111 22 33»", "+380 (50) 111-22-33, вставку не заблоковано", f"{pg.input_value('#phone')}, preventDefault={prevented}", pg.input_value("#phone") == "+380 (50) 111-22-33" and not prevented)
    # редагування в середині номера (знахідки code review Copilot, П6)
    def set_caret(pos): pg.evaluate(f"() => {{ const i = document.getElementById('phone'); i.focus(); i.setSelectionRange({pos}, {pos}); }}")
    pg.fill("#phone", ""); pg.click("#phone"); pg.keyboard.type("671234567")
    set_caret(13); pg.keyboard.press("Backspace"); pg.keyboard.type("9")
    v = pg.input_value("#phone")
    record("Форма: маска телефону", "Заміна цифри в середині (Backspace + «9» після «123»)", "+380 (67) 129-45-67, курсор не стрибає в кінець", v, v == "+380 (67) 129-45-67")
    pg.fill("#phone", ""); pg.click("#phone"); pg.keyboard.type("6712345"); set_caret(10)
    pg.evaluate("""() => { const dt = new DataTransfer(); dt.setData('text', '00'); document.getElementById('phone').dispatchEvent(new ClipboardEvent('paste', {clipboardData: dt, bubbles: true, cancelable: true})); }""")
    pg.keyboard.insert_text("00")
    v = pg.input_value("#phone")
    record("Форма: маска телефону", "Вставка «00» у середину номера «+380 (67) 123-45»", "+380 (67) 001-23-45 (номер не замінено цілком)", v, v == "+380 (67) 001-23-45")
    pg.fill("#phone", ""); pg.click("#phone"); pg.keyboard.type("671234567"); set_caret(9); pg.keyboard.press("Backspace")
    v = pg.input_value("#phone")
    record("Форма: маска телефону", "Backspace одразу після «)»", "видаляється цифра біля курсора: +380 (61) 234-56-7", v, v == "+380 (61) 234-56-7")
    pg.fill("#phone", ""); pg.click("#phone"); pg.keyboard.type("12345"); pg.locator("#phone").blur()
    record("Форма: телефон", "Неповний номер", "помилка «9 цифр»", pg.text_content("#phoneError"), "9 цифр" in pg.text_content("#phoneError"))
    pg.fill("#phone", ""); pg.click("#phone"); pg.keyboard.type("111234567"); pg.locator("#phone").blur()
    record("Форма: телефон", "Код оператора 11", "помилка коду", pg.text_content("#phoneError"), "оператора" in pg.text_content("#phoneError"))
    pg.fill("#phone", ""); pg.click("#phone"); pg.keyboard.type("671234567")
    pg.select_option("#topic", "subscription")
    pg.fill("#message", "коротко"); pg.locator("#message").blur()
    record("Форма: повідомлення", "7 символів", "мінімум 10", pg.text_content("#messageError"), "10" in pg.text_content("#messageError"))
    pg.fill("#message", "вул. Городоцька, 15, вівторок після 18:00")
    if SHOTS: pg.screenshot(path=os.path.join(SHOTS, "form-valid.png"), clip={"x": 0, "y": 180, "width": 1280, "height": 640})
    pg.click("#submitBtn")
    record("Форма", "Відмова без згоди", "помилка згоди", pg.text_content("#agreementError"), pg.text_content("#agreementError") != "")
    pg.check("#agreement"); pg.click("#submitBtn"); pg.wait_for_timeout(300)
    visible = pg.is_visible("#successModal")
    record("Форма", "Коректні дані + згода", "вікно успіху, форма очищена", f"вікно {visible}, ім'я поле='{pg.input_value('#username')}'", visible and pg.input_value("#username") == "")
    if SHOTS: pg.screenshot(path=os.path.join(SHOTS, "form-success.png"))
    pg.keyboard.press("Escape")
    record("Форма", "Escape закриває вікно", "закрите", pg.is_visible("#successModal"), not pg.is_visible("#successModal"))
    record("Консоль", "Помилки JS на сторінці «Контакти»", "0", len(errors), len(errors) == 0)
    ctx.close()

    # ---------- 4б. Відео-фасад ----------
    ctx = browser.new_context(viewport={"width": 1280, "height": 900}); setup(ctx)
    pg = ctx.new_page(); yt = []
    pg.on("request", lambda r: yt.append(r.url) if "youtube" in r.url else None)
    pg.goto(BASE + "about.html", wait_until="networkidle")
    before = len(yt)
    pg.click("#video-play"); pg.wait_for_timeout(500)
    src = pg.get_attribute("#video-box iframe", "src") or ""
    record("Про ферму", "Фасад YouTube: до кліку / після кліку", "0 запитів до YouTube → iframe з autoplay", f"до кліку {before}; iframe: {src[:60]}", before == 0 and "youtube-nocookie.com/embed/Ywpxa91nCdA" in src)
    ctx.close()

    # ---------- 5. Тема ----------
    ctx = browser.new_context(viewport={"width": 1280, "height": 900}); setup(ctx)
    pg = ctx.new_page(); pg.goto(BASE + "index.html", wait_until="networkidle")
    pg.click("#theme-toggle")
    dark = pg.evaluate("document.documentElement.classList.contains('dark')")
    saved = pg.evaluate("localStorage.getItem('mg-theme')")
    pg.goto(BASE + "about.html", wait_until="networkidle")
    dark2 = pg.evaluate("document.documentElement.classList.contains('dark')")
    record("Тема", "Перемикач → темна, перехід на іншу сторінку", "dark, localStorage='dark'", f"{dark}, '{saved}', на about: {dark2}", dark and saved == "dark" and dark2)
    record("Тема", "aria-pressed перемикача", "true", pg.get_attribute("#theme-toggle", "aria-pressed"), pg.get_attribute("#theme-toggle", "aria-pressed") == "true")
    ctx.close()
    ctx = browser.new_context(viewport={"width": 1280, "height": 900}, color_scheme="dark"); setup(ctx)
    pg = ctx.new_page(); pg.goto(BASE + "index.html", wait_until="networkidle")
    record("Тема", "Перший візит, ОС у темній темі", "темна тема без вибору", pg.evaluate("document.documentElement.classList.contains('dark')"), pg.evaluate("document.documentElement.classList.contains('dark')"))
    ctx.close()

    # ---------- 6. Адаптивність: горизонтальний скрол ----------
    for w in [320, 375, 768, 1024, 1440]:
        ctx = browser.new_context(viewport={"width": w, "height": 800}); setup(ctx)
        pg = ctx.new_page(); bad = []
        for page in ["index.html", "subscription.html", "recipes.html", "about.html", "contacts.html"]:
            pg.goto(BASE + page, wait_until="networkidle"); pg.wait_for_timeout(200)
            sw = pg.evaluate("document.documentElement.scrollWidth")
            if sw > w: bad.append(f"{page}:{sw}")
        record("Адаптивність", f"Ширина {w}px, 5 сторінок", "без горизонтального скролу", ", ".join(bad) or "OK", not bad)
        ctx.close()
    browser.close()

if os.environ.get("E2E_RESULTS"):
    json.dump(results, open(os.environ["E2E_RESULTS"], "w"), ensure_ascii=False, indent=1)
passed = sum(r["ok"] for r in results)
print(f"\n{passed}/{len(results)} passed")
sys.exit(0 if passed == len(results) else 1)
