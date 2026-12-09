/**
 * Калькулятор денної норми мікрозелені (перенесено з ЛР №11 і доопрацьовано).
 * Формула: вага × 0,4 × коефіцієнт активності × віковий коефіцієнт,
 * округлення до 5 г, межі 20–60 г на день.
 * Варіанти обсягу тепер беруться з data.json (раніше були «зашиті» в код),
 * а результат передається конструктору підписки через колбек onResult.
 */
export function initNormCalculator({ packs = [], onResult = () => {} } = {}) {
  const form = document.getElementById("norm-calc-form");
  if (!form) return null;

  const weightInput = document.getElementById("weight");
  const ageInput = document.getElementById("age");
  const weightError = document.getElementById("error-weight");
  const ageError = document.getElementById("error-age");
  const goalsError = document.getElementById("error-goals");
  const dailyOutput = document.getElementById("norm-daily");
  const weeklyOutput = document.getElementById("norm-weekly");
  const setOutput = document.getElementById("norm-set");
  const mixOutput = document.getElementById("norm-mix");
  const statusOutput = document.getElementById("calc-status");

  const requiredElements = [
    weightInput,
    ageInput,
    weightError,
    ageError,
    goalsError,
    dailyOutput,
    weeklyOutput,
    setOutput,
    mixOutput,
    statusOutput,
  ];

  if (requiredElements.some((element) => !element)) {
    console.error("Калькулятор мікрозелені: у розмітці відсутні обов’язкові елементи.");
    return null;
  }

  const MIN_WEIGHT = 30;
  const MAX_WEIGHT = 200;
  const MIN_AGE = 14;
  const MAX_AGE = 100;
  const MIN_DAILY_NORM = 20;
  const MAX_DAILY_NORM = 60;
  const MAX_GOALS = 2;
  const touchedFields = new Set();

  const ACTIVITY_FACTORS = {
    low: 1.0,
    medium: 1.15,
    high: 1.3,
  };

  // Порада, як вживати мікрозелень гороху, залежно від обраних цілей.
  const GOAL_TIPS = {
    balance: "додавайте до салатів і боулів",
    activity: "у смузі або омлет після тренування",
    energy: "на сніданок — до тостів і каші",
    habit: "по жмені до кожного обіду",
  };

  // Варіанти обсягу з data.json, від меншого до більшого (лоток ≈ 75 г).
  let sortedPacks = [...packs].sort((a, b) => a.grams - b.grams);

  weightInput.min = String(MIN_WEIGHT);
  weightInput.max = String(MAX_WEIGHT);
  ageInput.min = String(MIN_AGE);
  ageInput.max = String(MAX_AGE);

  function setFieldError(input, errorElement, message) {
    errorElement.textContent = message;
    input.setAttribute("aria-invalid", message ? "true" : "false");
    input.classList.toggle("input-error", Boolean(message)); // червона рамка (компонент у tailwind.src.css)
  }

  function getWeight() {
    const rawValue = weightInput.value.trim();
    const value = weightInput.valueAsNumber;

    if (weightInput.validity.badInput) {
      return { value: null, error: "Введіть число, наприклад 70." };
    }
    if (rawValue === "") return { value: null, error: "Вкажіть вагу." };
    if (!Number.isFinite(value)) return { value: null, error: "Введіть число, наприклад 70." };
    if (value < MIN_WEIGHT || value > MAX_WEIGHT) {
      return { value: null, error: `Вага має бути від ${MIN_WEIGHT} до ${MAX_WEIGHT} кг.` };
    }

    return { value, error: "" };
  }

  function getAgeFactor() {
    const rawValue = ageInput.value.trim();
    const value = ageInput.valueAsNumber;

    if (ageInput.validity.badInput) {
      return { factor: null, error: "Введіть число, наприклад 30." };
    }
    if (rawValue === "") return { factor: null, error: "Вкажіть вік." };
    if (!Number.isFinite(value)) return { factor: null, error: "Введіть число, наприклад 30." };
    if (!Number.isInteger(value)) return { factor: null, error: "Вік потрібно вказати повними роками." };
    if (value < MIN_AGE || value > MAX_AGE) {
      return { factor: null, error: `Вік має бути від ${MIN_AGE} до ${MAX_AGE} років.` };
    }

    if (value <= 17) return { factor: 0.8, error: "" };
    if (value <= 64) return { factor: 1.0, error: "" };
    return { factor: 0.9, error: "" };
  }

  function getSelectedGoals() {
    return Array.from(form.querySelectorAll('input[name="goal"]:checked'));
  }

  function getActivityFactor() {
    const selectedActivity = form.querySelector('input[name="activity"]:checked');
    return selectedActivity ? ACTIVITY_FACTORS[selectedActivity.value] : null;
  }

  function getTips(goals) {
    if (goals.length === 0) return "Додавайте до салатів, супів і бутербродів";

    const tips = goals.map((goal) => GOAL_TIPS[goal.value]).filter(Boolean);
    const tipsText = tips.join("; ");
    return tipsText ? tipsText[0].toLocaleUpperCase("uk-UA") + tipsText.slice(1) : "—";
  }

  function clearResult() {
    dailyOutput.textContent = "—";
    weeklyOutput.textContent = "Заповніть коректні вагу та вік і перевірте цілі, щоб побачити розрахунок.";
    setOutput.textContent = "—";
    mixOutput.textContent = "—";
    onResult(null);
  }

  function updateCalculator() {
    const weight = getWeight();
    const age = getAgeFactor();
    const goals = getSelectedGoals();
    const activityFactor = getActivityFactor();
    const goalsErrorMessage =
      goals.length > MAX_GOALS ? `Оберіть не більше ${MAX_GOALS} цілей.` : "";

    setFieldError(weightInput, weightError, touchedFields.has(weightInput.id) ? weight.error : "");
    setFieldError(ageInput, ageError, touchedFields.has(ageInput.id) ? age.error : "");
    goalsError.textContent = goalsErrorMessage;

    if (weight.error || age.error || goalsErrorMessage || !Number.isFinite(activityFactor)) {
      clearResult();
      statusOutput.textContent = !Number.isFinite(activityFactor)
        ? "Оберіть рівень активності."
        : "";
      return;
    }

    const rawNorm = weight.value * 0.4 * activityFactor * age.factor;
    if (!Number.isFinite(rawNorm) || rawNorm < 0) {
      clearResult();
      statusOutput.textContent = "Не вдалося виконати розрахунок. Перевірте введені дані.";
      return;
    }

    const roundedNorm = Math.round(rawNorm / 5) * 5;
    const dailyNorm = Math.min(MAX_DAILY_NORM, Math.max(MIN_DAILY_NORM, roundedNorm));
    const weeklyNorm = dailyNorm * 7;
    // Найменший обсяг, якого вистачить на тиждень; якщо норма більша — найбільший.
    const recommendedPack =
      sortedPacks.find((pack) => pack.grams >= weeklyNorm) || sortedPacks[sortedPacks.length - 1];

    dailyOutput.textContent = `${dailyNorm} г/день`;
    weeklyOutput.textContent = `${weeklyNorm} г/тиждень`;
    if (recommendedPack) {
      const trayLabel = recommendedPack.trays >= 5 ? "лотків" : "лотки";
      setOutput.textContent = `${recommendedPack.grams} г — ${recommendedPack.trays} ${trayLabel}, ${recommendedPack.price} ₴ за доставку`;
    } else {
      setOutput.textContent = "Варіанти обсягу не завантажилися.";
    }
    mixOutput.textContent = getTips(goals);
    onResult(recommendedPack ? { pack: recommendedPack, dailyNorm, weeklyNorm } : null);
    statusOutput.textContent =
      roundedNorm < MIN_DAILY_NORM || roundedNorm > MAX_DAILY_NORM
        ? `Денну норму обмежено діапазоном ${MIN_DAILY_NORM}–${MAX_DAILY_NORM} г.`
        : "";
  }

  function handleFormUpdate(event) {
    const target = event.target;
    if (target === weightInput || target === ageInput) {
      touchedFields.add(target.id);
    }

    const isGoalCheckbox =
      target instanceof HTMLInputElement &&
      target.type === "checkbox" &&
      target.name === "goal";

    if (isGoalCheckbox && event.type === "input") return;

    if (isGoalCheckbox && target.checked && getSelectedGoals().length > MAX_GOALS) {
      target.checked = false;
      updateCalculator();
      goalsError.textContent = `Оберіть не більше ${MAX_GOALS} цілей.`;
      statusOutput.textContent = `Можна обрати не більше ${MAX_GOALS} цілей.`;
      return;
    }

    updateCalculator();
  }

  form.addEventListener("input", handleFormUpdate);
  form.addEventListener("change", handleFormUpdate);
  // Enter у полі не перезавантажує сторінку — розрахунок і так живий.
  form.addEventListener("submit", (event) => event.preventDefault());
  updateCalculator();

  // Дозволяє підставити варіанти обсягу пізніше (наприклад, після повторного завантаження data.json).
  return {
    setPacks(newPacks) {
      sortedPacks = [...newPacks].sort((a, b) => a.grams - b.grams);
      updateCalculator();
    },
  };
}
