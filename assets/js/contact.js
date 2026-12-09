/**
 * Сторінка «Контакти»: форма заявки з клієнтською валідацією (RegEx) і маскою телефону.
 *
 * Логіка валідації (перенесено з ЛР №9 і доопрацьовано):
 *  - поле не показує помилку, доки користувач з ним не взаємодіяв (touched);
 *  - blur — перевірка поля; input/change — оновлення, якщо поле вже touched;
 *  - submit — перевірка всіх полів, фокус на першому полі з помилкою.
 * Сервера немає: після успішної перевірки показується вікно «заявку прийнято»,
 * дані нікуди не надсилаються. Клієнтська перевірка — лише зручність для користувача;
 * у реальному сервісі ті самі правила обов'язково повторюють на сервері.
 */
import { storage } from "./modules/ui.js";

/* ---------- 1. Регулярні вирази ---------- */

// Ім'я: 2–50 символів — українські/латинські літери, пробіл, дефіс, апостроф.
const REGEX_NAME = /^[A-Za-zА-ЩЬЮЯҐЄІЇа-щьюяґєії'ʼ’\- ]{2,50}$/u;
// Email: локальна частина @ домен . зона з 2+ літер, без пробілів.
const REGEX_EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
// Телефон після маски: +380 (XX) XXX-XX-XX
const REGEX_PHONE = /^\+380 \(\d{2}\) \d{3}-\d{2}-\d{2}$/;
// Коди українських операторів мобільного зв'язку (перші 2 цифри після +380).
const REGEX_UA_MOBILE_CODE = /^(39|50|63|66|67|68|73|91|92|93|94|95|96|97|98|99)$/;

const MESSAGE_MIN = 10;
const MESSAGE_MAX = 1000;
const PLAN_KEY = "mg-plan";
const PHONE_PREFIX = "+380 ";

const ERRORS = {
  nameEmpty: "Введіть ім'я.",
  nameShort: "Ім'я — щонайменше 2 символи.",
  nameChars: "Лише літери, пробіл, дефіс або апостроф.",
  emailEmpty: "Введіть електронну пошту.",
  emailFormat: "Некоректний email, приклад: user@gmail.com",
  phoneEmpty: "Введіть номер телефону.",
  phoneFormat: "Номер має містити 9 цифр після +380.",
  phoneCode: "Невідомий код оператора. Перевірте перші дві цифри.",
  topicEmpty: "Оберіть тему звернення.",
  messageShort: `Мінімум ${MESSAGE_MIN} символів.`,
  agreement: "Потрібна згода на обробку персональних даних.",
};

const form = document.getElementById("contact-form");
const fields = {
  username: document.getElementById("username"),
  email: document.getElementById("email"),
  phone: document.getElementById("phone"),
  topic: document.getElementById("topic"),
  message: document.getElementById("message"),
  agreement: document.getElementById("agreement"),
};
const submitBtn = document.getElementById("submitBtn");
const messageCounter = document.getElementById("messageCounter");
const modal = document.getElementById("successModal");
const closeModalBtn = document.getElementById("closeModalBtn");
const successName = document.getElementById("successName");
const planBox = document.getElementById("plan-attached");
const planText = document.getElementById("plan-text");
const planRemove = document.getElementById("plan-remove");

const touched = new Set();

/* ---------- 2. Маска телефону: +380 (XX) XXX-XX-XX ---------- */

let previousDigits = "";

// Беремо з поля лише 9 цифр абонента, відкидаючи код країни.
function extractDigits(value) {
  // Префікс «+380» маска ставить сама — спершу прибираємо його.
  const rest = value.startsWith("+380") ? value.slice(4) : value;
  let digits = rest.replace(/\D/g, "");
  // Вставили номер разом з кодом країни: «+38 (050) 111 22 33» або «80501112233».
  if (digits.length > 9 && digits.startsWith("380")) digits = digits.slice(3);
  else if (digits.length > 9 && digits.startsWith("80")) digits = digits.slice(2);
  // Коди операторів не починаються з 0: «0671234567» → «671234567».
  if (digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 9);
}

function formatPhone(digits) {
  let out = PHONE_PREFIX;
  if (digits.length > 0) out += "(" + digits.slice(0, 2);
  if (digits.length >= 2) out += ") " + digits.slice(2, 5);
  if (digits.length >= 5) out += "-" + digits.slice(5, 7);
  if (digits.length >= 7) out += "-" + digits.slice(7, 9);
  return out;
}

function onPhoneInput(event) {
  let digits = extractDigits(pastedText !== null ? pastedText : fields.phone.value);
  pastedText = null;
  // Backspace по дужці чи дефісу не видаляє цифру — видаляємо останню цифру самі.
  if (event.inputType?.startsWith("delete") && digits === previousDigits) {
    digits = digits.slice(0, -1);
  }
  previousDigits = digits;
  fields.phone.value = formatPhone(digits);
  const end = fields.phone.value.length;
  fields.phone.setSelectionRange(end, end);
}

fields.phone.addEventListener("focus", () => {
  if (fields.phone.value === "") fields.phone.value = PHONE_PREFIX;
  // Курсор — у кінець, після префікса (клік міг поставити його на початок).
  requestAnimationFrame(() => {
    const end = fields.phone.value.length;
    fields.phone.setSelectionRange(end, end);
  });
});
fields.phone.addEventListener("input", onPhoneInput);

// Вставка з буфера: стандартну вставку НЕ блокуємо (це погіршує доступність і зручність —
// Lighthouse позначає таке як помилку), а лише запам'ятовуємо вставлений текст,
// щоб у події input розібрати саме його, а не склейку з префіксом «+380».
let pastedText = null;
fields.phone.addEventListener("paste", (event) => {
  pastedText = event.clipboardData ? event.clipboardData.getData("text") : null;
});

/* ---------- 3. UI-стани поля ---------- */

const getErrorEl = (input) => document.getElementById(input.id + "Error");
const getOkIcon = (input) => input.parentElement.querySelector(".field-ok");

function setState(input, error) {
  const isCheckbox = input.type === "checkbox";
  input.setAttribute("aria-invalid", error ? "true" : "false");
  getErrorEl(input).textContent = error || ""; // textContent — без вставки HTML
  if (!isCheckbox) {
    input.classList.toggle("input-error", Boolean(error));
    input.classList.toggle("input-ok", !error);
  }
  getOkIcon(input)?.classList.toggle("hidden", Boolean(error));
}

function clearState(input) {
  input.setAttribute("aria-invalid", "false");
  getErrorEl(input).textContent = "";
  input.classList.remove("input-error", "input-ok");
  getOkIcon(input)?.classList.add("hidden");
}

/* ---------- 4. Валідатори: повертають текст помилки або null ---------- */

const validators = {
  username() {
    const value = fields.username.value.trim();
    if (value === "") return ERRORS.nameEmpty;
    if (value.length < 2) return ERRORS.nameShort;
    return REGEX_NAME.test(value) ? null : ERRORS.nameChars;
  },
  email() {
    const value = fields.email.value.trim();
    if (value === "") return ERRORS.emailEmpty;
    return REGEX_EMAIL.test(value) ? null : ERRORS.emailFormat;
  },
  phone() {
    const value = fields.phone.value.trim();
    if (value === "" || value === PHONE_PREFIX.trim()) return ERRORS.phoneEmpty;
    if (!REGEX_PHONE.test(value)) return ERRORS.phoneFormat;
    return REGEX_UA_MOBILE_CODE.test(extractDigits(value).slice(0, 2)) ? null : ERRORS.phoneCode;
  },
  topic() {
    return fields.topic.value === "" ? ERRORS.topicEmpty : null;
  },
  message() {
    return fields.message.value.trim().length < MESSAGE_MIN ? ERRORS.messageShort : null;
  },
  agreement() {
    return fields.agreement.checked ? null : ERRORS.agreement;
  },
};

function validateField(key) {
  const error = validators[key]();
  setState(fields[key], error);
  return !error;
}

/* ---------- 5. Події полів ---------- */

Object.entries(fields).forEach(([key, input]) => {
  const isChoice = input.type === "checkbox" || input.tagName === "SELECT";

  input.addEventListener("blur", () => {
    if (key === "phone" && fields.phone.value === PHONE_PREFIX) fields.phone.value = "";
    // Порожнє поле, яке лише пройшли табом, не підсвічуємо червоним.
    if (!touched.has(key) && (isChoice || input.value.trim() === "")) return;
    touched.add(key);
    validateField(key);
  });

  input.addEventListener(isChoice ? "change" : "input", () => {
    if (isChoice) touched.add(key);
    if (touched.has(key)) validateField(key);
  });
});

fields.message.addEventListener("input", () => {
  messageCounter.textContent = `${fields.message.value.length} / ${MESSAGE_MAX}`;
});

/* ---------- 6. План підписки з конструктора ---------- */

function showPlan() {
  const plan = storage.get(PLAN_KEY);
  // Перевіряємо тип: у localStorage міг лежати будь-який мотлох.
  if (!plan || typeof plan.summaryText !== "string" || plan.summaryText.length > 300) {
    planBox.hidden = true;
    return;
  }
  planText.textContent = plan.summaryText;
  planBox.hidden = false;
  if (fields.topic.value === "") fields.topic.value = "subscription";
}

planRemove.addEventListener("click", () => {
  storage.remove(PLAN_KEY);
  planBox.hidden = true;
  fields.topic.focus();
});

showPlan();

/* ---------- 7. Модальне вікно успіху ---------- */

let lastFocused = null;

function openModal(name) {
  lastFocused = document.activeElement;
  successName.textContent = name;
  modal.classList.remove("hidden");
  modal.classList.add("flex");
  document.body.classList.add("overflow-hidden");
  closeModalBtn.focus();
}

function closeModal() {
  modal.classList.add("hidden");
  modal.classList.remove("flex");
  document.body.classList.remove("overflow-hidden");
  submitBtn.disabled = false;
  (lastFocused || submitBtn).focus();
}

closeModalBtn.addEventListener("click", closeModal);
modal.addEventListener("click", (event) => {
  if (event.target === modal) closeModal();
});
document.addEventListener("keydown", (event) => {
  if (modal.classList.contains("hidden")) return;
  if (event.key === "Escape") closeModal();
  if (event.key === "Tab") {
    event.preventDefault(); // у вікні одна кнопка — фокус лишається на ній
    closeModalBtn.focus();
  }
});

/* ---------- 8. Submit ---------- */

form.addEventListener("submit", (event) => {
  event.preventDefault(); // без перезавантаження і без надсилання на сервер
  if (submitBtn.disabled) return; // захист від подвійного натискання

  const keys = Object.keys(fields);
  keys.forEach((key) => touched.add(key));
  const firstInvalid = keys.filter((key) => !validateField(key))[0];
  if (firstInvalid) {
    fields[firstInvalid].focus();
    return;
  }

  submitBtn.disabled = true;
  const name = fields.username.value.trim();
  form.reset();
  touched.clear();
  previousDigits = "";
  Object.values(fields).forEach(clearState);
  messageCounter.textContent = `0 / ${MESSAGE_MAX}`;
  storage.remove(PLAN_KEY);
  planBox.hidden = true;
  openModal(name);
});
