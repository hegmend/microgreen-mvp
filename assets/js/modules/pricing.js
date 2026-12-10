/* ---------- Розрахунок вартості (чиста функція: лише числа, без DOM) ---------- */

export function calculate(plansData, current) {
  const pack = plansData.packs.find((item) => item.id === current.packId);
  const frequency = plansData.frequencies.find((item) => item.id === current.frequencyId);
  const duration = plansData.durations.find((item) => item.id === current.durationId);
  if (!pack || !frequency || !duration) return null;

  const weeksBetween = 4 / frequency.deliveriesPer4Weeks; // 1 або 2 тижні між доставками
  const deliveries = Math.max(1, Math.floor(duration.weeks / weeksBetween));
  const base = pack.price * deliveries;
  const durationDiscount = Math.round((base * duration.discount) / 100);
  const promo = current.promoCode ? plansData.promoCodes.find((item) => item.code === current.promoCode) : null;
  const promoDiscount = promo ? Math.round(((base - durationDiscount) * promo.percent) / 100) : 0;

  const addons = plansData.addons.filter((addon) => current.addonIds.includes(addon.id));
  const addonsTotal = addons.reduce((sum, addon) => sum + addon.price * (addon.once ? 1 : deliveries), 0);

  const total = base - durationDiscount - promoDiscount + addonsTotal;
  const perWeek = total / duration.weeks;

  // Захист від NaN / Infinity / від'ємної суми, якщо дані зламані.
  if (![base, durationDiscount, promoDiscount, addonsTotal, total, perWeek].every(Number.isFinite) || total < 0) {
    return null;
  }
  return { pack, frequency, duration, deliveries, base, durationDiscount, promo, promoDiscount, addons, addonsTotal, total, perWeek };
}
