export function calculateCruiseQuote(itinerary, options, cruiseConfig, currentGameDay) {
  const {
    cabinType = "inside",
    season = "shoulder",
    bookingWindow = "earlySaver",
    transferType = "coach",
    includeDrinksPackage = false,
    includeInsurance = true,
    plannedOfficialExcursions = 0,
    departureDayOffset = 8,
  } = options;

  const cabin = cruiseConfig.multipliers.cabin[cabinType];
  const seasonObj = cruiseConfig.multipliers.season[season];
  const windowObj = cruiseConfig.multipliers.bookingWindow[bookingWindow];
  const addons = cruiseConfig.addons;

  const headlineFarePence = Math.round(
    itinerary.baseFarePence * cabin.factor * seasonObj.factor * windowObj.factor
  );

  const depositDueNowPence = Math.round(headlineFarePence * windowObj.depositRatio);
  const remainingBalancePence = headlineFarePence - depositDueNowPence;

  const departureDay = currentGameDay + departureDayOffset;
  const balanceDueDay =
    remainingBalancePence > 0 ? Math.max(currentGameDay + 1, departureDay - 3) : null;

  const transferCostPence = addons.portTransfer[transferType].pricePence;
  const drinksPackageCostPence = includeDrinksPackage
    ? addons.drinksPackagePerNightPence * itinerary.nights
    : 0;
  const insuranceCostPence = includeInsurance ? addons.insuranceBasePence : 0;
  const prebookedExcursionsPence =
    plannedOfficialExcursions * addons.officialExcursionPerPortPence;

  const addonsTotalPence =
    transferCostPence +
    drinksPackageCostPence +
    insuranceCostPence +
    prebookedExcursionsPence;

  const trueTotalCostPence = headlineFarePence + addonsTotalPence;
  const drinksBreakEvenPerDay = Number(
    (addons.drinksPackagePerNightPence / addons.avgPaygDrinkPence).toFixed(1)
  );

  const totalStressReset = Math.min(
    100,
    itinerary.baseStressReset + cabin.dailyStressBonus * itinerary.playableSeaDays
  );

  return {
    itineraryId: itinerary.id,
    title: itinerary.title,
    portName: itinerary.portName,
    souvenirName: itinerary.souvenirName,
    nights: itinerary.nights,
    cabinType,
    cabinLabel: cabin.label,
    transferType,
    includeDrinksPackage,
    includeInsurance,
    plannedOfficialExcursions,
    headlineFarePence,
    depositDueNowPence,
    remainingBalancePence,
    balanceDueDay,
    departureDay,
    addonsBreakdown: {
      transferCostPence,
      drinksPackageCostPence,
      insuranceCostPence,
      prebookedExcursionsPence,
      addonsTotalPence,
    },
    trueTotalCostPence,
    drinksBreakEvenPerDay,
    annualLeaveRequired: itinerary.annualLeaveRequired,
    uninsuredRiskActive: !includeInsurance,
    totalStressReset,
  };
}
