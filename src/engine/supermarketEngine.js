function roundToFivePence(pence) {
  return Math.round(pence / 5) * 5;
}

export function generateWeeklySupermarketOffers(skus, rng = Math.random) {
  const loyaltyPool = skus.filter((s) => s.loyaltyEligible);
  const shuffledLoyalty = [...loyaltyPool].sort(() => rng() - 0.5);

  // Pick 6 Big Supermarket Loyalty Card promos (~25% of 24-SKU catalogue)
  const bigLoyaltyDeals = {};
  for (const sku of shuffledLoyalty.slice(0, 6)) {
    const discountMultiplier = 0.65 + rng() * 0.08;
    bigLoyaltyDeals[sku.id] = roundToFivePence(sku.basePricePence * discountMultiplier);
  }

  // Pick 4 Big Supermarket Multi-Buy promos from remaining eligible SKUs
  const multiBuyPool = skus.filter((s) => s.multiBuy && !bigLoyaltyDeals[s.id]);
  const shuffledMulti = [...multiBuyPool].sort(() => rng() - 0.5);
  const activeMultiBuys = {};
  for (const sku of shuffledMulti.slice(0, 4)) {
    activeMultiBuys[sku.id] = sku.multiBuy;
  }

  // Pick 4 Budget Supermarket "Fresh Picks" (-15% off budget price)
  const freshPool = skus.filter((s) => s.storage === "fridge" && s.inBudgetMart !== false);
  const budgetFreshPicks = [...freshPool]
    .sort(() => rng() - 0.5)
    .slice(0, 4)
    .map((s) => s.id);

  return { bigLoyaltyDeals, activeMultiBuys, budgetFreshPicks };
}

export function getShelfTicket(sku, storeType, weeklyOffers, hourOfDay, hasLoyaltyCard = true) {
  let standardPrice =
    storeType === "budget"
      ? roundToFivePence(sku.basePricePence * sku.budgetMultiplier)
      : roundToFivePence(sku.basePricePence * sku.bigMultiplier);

  let activePrice = standardPrice;
  let badge = null;
  let shelfLifeDays = sku.shelfLifeDays;
  let multiBuy = null;

  if (storeType === "budget" && weeklyOffers.budgetFreshPicks?.includes(sku.id)) {
    activePrice = roundToFivePence(standardPrice * 0.85);
    badge = "FRESH PICK -15%";
  }

  if (storeType === "big") {
    if (weeklyOffers.bigLoyaltyDeals?.[sku.id]) {
      if (hasLoyaltyCard) {
        activePrice = weeklyOffers.bigLoyaltyDeals[sku.id];
        badge = "LOYALTY DEAL";
      } else {
        badge = `LOYALTY £${(weeklyOffers.bigLoyaltyDeals[sku.id] / 100).toFixed(2)}`;
      }
    } else if (weeklyOffers.activeMultiBuys?.[sku.id]) {
      multiBuy = weeklyOffers.activeMultiBuys[sku.id];
      badge = `${multiBuy.qty} FOR £${(multiBuy.bundlePricePence / 100).toFixed(2)}`;
    }
  }

  const isYellowStickerTime = hourOfDay >= 19 && sku.yellowStickerEligible;
  if (isYellowStickerTime) {
    const markdown = storeType === "big" ? 0.45 : 0.75;
    const stickerPrice = roundToFivePence(standardPrice * markdown);
    if (stickerPrice < activePrice) {
      activePrice = stickerPrice;
      shelfLifeDays = 1;
      multiBuy = null;
      badge = "YELLOW STICKER";
    }
  }

  return {
    skuId: sku.id,
    name: sku.name,
    short: sku.short,
    standardPricePence: standardPrice,
    unitPricePence: activePrice,
    pencePerServing: Math.round(activePrice / sku.servings),
    servings: sku.servings,
    shelfLifeDays,
    multiBuy,
    badge,
  };
}

export function calculateBasketTotal(trolley, skusById, storeType, weeklyOffers, hourOfDay, hasLoyaltyCard = true) {
  let subtotalPence = 0;
  let totalSavingsPence = 0;
  const lineItems = [];

  for (const entry of trolley) {
    if (entry.qty <= 0) continue;
    const sku = skusById[entry.skuId];
    if (!sku) continue;
    const ticket = getShelfTicket(sku, storeType, weeklyOffers, hourOfDay, hasLoyaltyCard);

    let lineTotal = 0;
    if (ticket.multiBuy && entry.qty >= ticket.multiBuy.qty) {
      const bundles = Math.floor(entry.qty / ticket.multiBuy.qty);
      const remainder = entry.qty % ticket.multiBuy.qty;
      lineTotal = bundles * ticket.multiBuy.bundlePricePence + remainder * ticket.unitPricePence;
    } else {
      lineTotal = entry.qty * ticket.unitPricePence;
    }

    const fullPrice = entry.qty * ticket.standardPricePence;
    subtotalPence += lineTotal;
    totalSavingsPence += Math.max(0, fullPrice - lineTotal);

    lineItems.push({
      skuId: sku.id,
      name: sku.name,
      qty: entry.qty,
      servingsPerUnit: sku.servings,
      lineTotalPence: lineTotal,
      shelfLifeDays: ticket.shelfLifeDays,
      badge: ticket.badge,
    });
  }

  return { subtotalPence, totalSavingsPence, lineItems };
}
