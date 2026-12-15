function formatUkForecourtPrice(rawPence) {
  return Number((Math.floor(rawPence) + 0.9).toFixed(1));
}

export function tickWeeklyFuelPrices(fuelState, config, rng = Math.random) {
  let { basePricePence, crunchWeeksRemaining } = fuelState;
  let newsHeadline = null;

  if (crunchWeeksRemaining === 0 && rng() < config.supplyCrunchChance) {
    crunchWeeksRemaining = config.supplyCrunchDurationWeeks;
    newsHeadline = "Global oil jitters push UK forecourt prices higher this week.";
  } else if (crunchWeeksRemaining > 0) {
    crunchWeeksRemaining -= 1;
  }

  const effectiveMean =
    config.meanPencePerLitre +
    (crunchWeeksRemaining > 0 ? config.supplyCrunchBonusPence : 0);

  const randomShock = (rng() * 2 - 1) * config.maxWeeklyStepPence;
  const meanPull = config.reversionStrength * (effectiveMean - basePricePence);

  const nextRaw = Math.min(
    config.maxPencePerLitre,
    Math.max(config.minPencePerLitre, basePricePence + randomShock + meanPull)
  );

  const nextBase = formatUkForecourtPrice(nextRaw);

  return {
    basePricePence: nextBase,
    crunchWeeksRemaining,
    newsHeadline,
    stations: {
      supermarket: formatUkForecourtPrice(nextBase + config.stationOffsetsPence.supermarket),
      local: nextBase,
      mainRoad: formatUkForecourtPrice(nextBase + config.stationOffsetsPence.mainRoad),
    },
  };
}

export function calculateFuelPurchasePence(litresPumped, stationPencePerLitre) {
  return Math.round(litresPumped * stationPencePerLitre);
}

export function calculateTripFuelLitres(miles, carConfig, isRushHour = false) {
  const baseLitres = miles / carConfig.milesPerLitre;
  const multiplier = isRushHour ? carConfig.rushHourBurnMultiplier : 1.0;
  return Number((baseLitres * multiplier).toFixed(2));
}
