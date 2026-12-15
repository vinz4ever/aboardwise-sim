const UK_PAYE_MONTHLY = {
  personalAllowancePence: Math.round(1257000 / 12),
  higherRateThresholdPence: Math.round(5027000 / 12),
  pensionLowerLimitPence: Math.round(624000 / 12),
  basicTaxRate: 0.20,
  higherTaxRate: 0.40,
  basicNiRate: 0.08,
  higherNiRate: 0.02,
};

export function calculateMonthlyPayslip({
  annualSalaryPence = 2500000,
  overtimeHours = 0,
  overtimeMultiplier = 1.25,
  contractWeeklyHours = 37.5,
  pensionEnrolled = true,
  pensionRate = 0.05,
}) {
  const baseMonthlyGross = Math.round(annualSalaryPence / 12);
  const hourlyRatePence = annualSalaryPence / (contractWeeklyHours * 52);
  const overtimeGross = Math.round(overtimeHours * hourlyRatePence * overtimeMultiplier);
  const totalGross = baseMonthlyGross + overtimeGross;

  const basicBandWidth =
    UK_PAYE_MONTHLY.higherRateThresholdPence - UK_PAYE_MONTHLY.personalAllowancePence;
  const taxablePay = Math.max(0, totalGross - UK_PAYE_MONTHLY.personalAllowancePence);
  const basicTaxable = Math.min(taxablePay, basicBandWidth);
  const higherTaxable = Math.max(0, taxablePay - basicBandWidth);

  const incomeTax = Math.round(
    basicTaxable * UK_PAYE_MONTHLY.basicTaxRate +
    higherTaxable * UK_PAYE_MONTHLY.higherTaxRate
  );

  const nationalInsurance = Math.round(
    basicTaxable * UK_PAYE_MONTHLY.basicNiRate +
    higherTaxable * UK_PAYE_MONTHLY.higherNiRate
  );

  let pension = 0;
  if (pensionEnrolled) {
    const cappedGross = Math.min(totalGross, UK_PAYE_MONTHLY.higherRateThresholdPence);
    const qualifyingEarnings = Math.max(0, cappedGross - UK_PAYE_MONTHLY.pensionLowerLimitPence);
    pension = Math.round(qualifyingEarnings * pensionRate);
  }

  const netTakeHome = totalGross - incomeTax - nationalInsurance - pension;

  return {
    baseMonthlyGrossPence: baseMonthlyGross,
    overtimeGrossPence: overtimeGross,
    totalGrossPence: totalGross,
    incomeTaxPence: incomeTax,
    nationalInsurancePence: nationalInsurance,
    pensionPence: pension,
    netTakeHomePence: netTakeHome,
  };
}

export function calculatePendingPayslipForecast(player, clock) {
  const baseOnly = calculateMonthlyPayslip({
    annualSalaryPence: player.annualSalaryPence,
    overtimeHours: 0,
    pensionEnrolled: player.pensionEnrolled,
  });
  const withOvertime = calculateMonthlyPayslip({
    annualSalaryPence: player.annualSalaryPence,
    overtimeHours: player.overtimeHoursThisMonth || 0,
    pensionEnrolled: player.pensionEnrolled,
  });

  const dayInMonth = (clock.week - 1) * 4 + clock.dayOfWeek + 1;
  const daysUntilPayday = Math.max(1, 17 - dayInMonth);

  return {
    ...withOvertime,
    overtimeHours: player.overtimeHoursThisMonth || 0,
    overtimeNetBonusPence: Math.max(0, withOvertime.netTakeHomePence - baseOnly.netTakeHomePence),
    daysUntilPayday,
  };
}
