import assert from "node:assert/strict";
import test from "node:test";
import { calculate } from "../assets/js/modules/pricing.js";

const plans = {
  packs: [
    { id: "p150", grams: 150, trays: 2, price: 180, label: "Для одного" },
    { id: "p225", grams: 225, trays: 3, price: 255, label: "Для двох", popular: true },
    { id: "p300", grams: 300, trays: 4, price: 320, label: "Для сім'ї" },
  ],
  frequencies: [
    { id: "weekly", label: "Щотижня", deliveriesPer4Weeks: 4 },
    { id: "biweekly", label: "Раз на 2 тижні", deliveriesPer4Weeks: 2 },
  ],
  durations: [
    { id: "w4", weeks: 4, label: "4 тижні", discount: 0 },
    { id: "w8", weeks: 8, label: "8 тижнів", discount: 5 },
    { id: "w12", weeks: 12, label: "12 тижнів", discount: 10 },
  ],
  addons: [
    { id: "scissors", label: "Ножиці", price: 120, once: true },
    { id: "card", label: "Листівка", price: 30, once: false },
  ],
  promoCodes: [
    { code: "GREEN10", percent: 10 },
    { code: "STUDENT15", percent: 15 },
  ],
  maxPromoPercent: 15,
};

const selection = (overrides = {}) => ({
  packId: "p225",
  frequencyId: "weekly",
  durationId: "w4",
  addonIds: [],
  promoCode: "",
  ...overrides,
});

test("300 г, раз на 2 тижні, 12 тижнів, ножиці + листівка, GREEN10 = 1855 ₴", () => {
  const result = calculate(
    plans,
    selection({
      packId: "p300",
      frequencyId: "biweekly",
      durationId: "w12",
      addonIds: ["scissors", "card"],
      promoCode: "GREEN10",
    }),
  );

  assert.equal(result.total, 1855);
  assert.equal(result.deliveries, 6);
});

test("стандартний план без знижок повертає коректну суму", () => {
  const result = calculate(plans, selection());

  assert.equal(result.total, 1020);
  assert.equal(result.deliveries, 4);
});

test("знижка за тривалість 5 % враховується", () => {
  const result = calculate(plans, selection({ packId: "p150", durationId: "w8" }));

  assert.equal(result.base, 1440);
  assert.equal(result.durationDiscount, 72);
  assert.equal(result.total, 1368);
});

test("невідомий id тарифу повертає null", () => {
  assert.equal(calculate(plans, selection({ packId: "missing" })), null);
});

test("від'ємна ціна, що дає від'ємний підсумок, повертає null", () => {
  const invalidPlans = {
    ...plans,
    packs: plans.packs.map((pack) => (pack.id === "p150" ? { ...pack, price: -1 } : pack)),
  };

  assert.equal(calculate(invalidPlans, selection({ packId: "p150" })), null);
});

test("одноразовий і повторюваний додатки рахуються окремо", () => {
  const result = calculate(
    plans,
    selection({
      packId: "p150",
      frequencyId: "biweekly",
      addonIds: ["scissors", "card"],
    }),
  );

  assert.equal(result.deliveries, 2);
  assert.equal(result.addonsTotal, 180);
  assert.equal(result.total, 540);
});

test("промокод STUDENT15 застосовує знижку до суми після знижки за тривалість", () => {
  const result = calculate(
    plans,
    selection({ packId: "p150", durationId: "w8", promoCode: "STUDENT15" }),
  );

  assert.equal(result.durationDiscount, 72);
  assert.equal(result.promoDiscount, 205);
  assert.equal(result.total, 1163);
});
