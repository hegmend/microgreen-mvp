/**
 * Завантаження даних сайту з data/data.json (fetch + async/await).
 *
 * Чому асинхронно: запит до файлу триває невідомий час. Якби він був
 * синхронним, сторінка «зависла» б до отримання відповіді. З async/await
 * браузер далі малює сторінку, а дані підставляються, коли прийдуть.
 *
 * Обробка помилок:
 *  - мережа недоступна / файл не знайдено (response.ok === false);
 *  - відповідь довше за timeout (AbortController);
 *  - зламаний JSON (response.json() кидає SyntaxError);
 *  - JSON без потрібних розділів (перевірка структури).
 * У всіх випадках кидаємо DataLoadError з людським текстом для інтерфейсу.
 */

const DATA_URL = "data/data.json";
const DEFAULT_TIMEOUT_MS = 8000;

export class DataLoadError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "DataLoadError";
  }
}

// Один спільний запит на сторінку: якщо кілька модулів просять дані одночасно,
// файл завантажується лише раз.
let pendingRequest = null;

function hasValidShape(data) {
  return (
    data !== null &&
    typeof data === "object" &&
    data.plans &&
    Array.isArray(data.plans.packs) &&
    Array.isArray(data.recipes) &&
    Array.isArray(data.reviews) &&
    Array.isArray(data.faq)
  );
}

async function requestData(timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(DATA_URL, { signal: controller.signal, cache: "no-cache" });
    if (!response.ok) {
      throw new DataLoadError(`Сервер повернув помилку ${response.status}.`);
    }

    let data;
    try {
      data = await response.json();
    } catch (parseError) {
      throw new DataLoadError("Файл даних пошкоджений (некоректний JSON).", { cause: parseError });
    }

    if (!hasValidShape(data)) {
      throw new DataLoadError("У файлі даних бракує потрібних розділів.");
    }
    return data;
  } catch (error) {
    if (error instanceof DataLoadError) throw error;
    if (error.name === "AbortError") {
      throw new DataLoadError("Сервер не відповідає. Перевірте з'єднання й спробуйте ще раз.", { cause: error });
    }
    // TypeError: Failed to fetch — немає мережі або сторінку відкрито як file://
    throw new DataLoadError("Не вдалося завантажити дані. Перевірте з'єднання з інтернетом.", { cause: error });
  } finally {
    clearTimeout(timer);
  }
}

/** Повертає Promise з даними сайту. Після помилки наступний виклик робить новий запит. */
export function loadData({ timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  if (!pendingRequest) {
    pendingRequest = requestData(timeoutMs).catch((error) => {
      pendingRequest = null; // дозволяємо кнопці «Спробувати ще раз» повторити запит
      throw error;
    });
  }
  return pendingRequest;
}
