export interface RetirementInputs {
  currentAge: number
  targetAge: number
  monthlyIncome: number
  monthlyExpense: number
  annualRatePercent: number
}

export type RetirementStatus = 'success' | 'late' | 'impossible' | 'invalid'

export interface YearPoint {
  age: number
  balance: number
  annualInterest: number
}

export interface RetirementResult {
  status: RetirementStatus
  monthlySavings: number
  savingsRate: number
  annualExpense: number
  monthlyRate: number
  totalSavings: number
  annualInterest: number
  coverage: number
  fiTarget: number
  minRetirementAge: number | null
  yearsToFi: number | null
  requiredMonthlySavings: number | null
  timeline: YearPoint[]
}

const MONTHS_PER_YEAR = 12

/** 每月等额存款在月复利下的期末本利和 */
export function futureValue(monthlyDeposit: number, monthlyRate: number, months: number): number {
  if (months <= 0 || monthlyDeposit <= 0) return 0
  if (monthlyRate === 0) return monthlyDeposit * months
  return monthlyDeposit * ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate)
}

function emptyResult(status: RetirementStatus): RetirementResult {
  return {
    status,
    monthlySavings: 0,
    savingsRate: 0,
    annualExpense: 0,
    monthlyRate: 0,
    totalSavings: 0,
    annualInterest: 0,
    coverage: 0,
    fiTarget: Infinity,
    minRetirementAge: null,
    yearsToFi: null,
    requiredMonthlySavings: null,
    timeline: [],
  }
}

export function calculateRetirement(input: RetirementInputs): RetirementResult {
  const { currentAge, targetAge, monthlyIncome, monthlyExpense, annualRatePercent } = input

  const invalid =
    !Number.isFinite(currentAge) ||
    currentAge < 18 ||
    currentAge > 100 ||
    !Number.isFinite(targetAge) ||
    targetAge <= currentAge ||
    targetAge > 100 ||
    !Number.isFinite(monthlyIncome) ||
    monthlyIncome <= 0 ||
    !Number.isFinite(monthlyExpense) ||
    monthlyExpense < 0 ||
    !Number.isFinite(annualRatePercent) ||
    annualRatePercent < 0 ||
    annualRatePercent > 30

  if (invalid) return emptyResult('invalid')

  const annualRate = annualRatePercent / 100
  const monthlyRate = annualRate / MONTHS_PER_YEAR
  const monthlySavings = Math.max(0, monthlyIncome - monthlyExpense)
  const annualExpense = monthlyExpense * MONTHS_PER_YEAR
  const monthsToTarget = Math.round((targetAge - currentAge) * MONTHS_PER_YEAR)

  const totalSavings = futureValue(monthlySavings, monthlyRate, monthsToTarget)
  const annualInterest = totalSavings * annualRate
  const coverage = annualExpense > 0 ? annualInterest / annualExpense : Infinity
  // FI 目标本金：本金 × 年利率 >= 年生活成本
  const fiTarget = annualRate > 0 ? annualExpense / annualRate : Infinity

  // 解 futureValue(P, r, n) >= fiTarget 得到所需月数。
  // 由于 fiTarget × r = 月支出，公式可简化为 n = ln(1 + 月支出/月存款) / ln(1 + r)。
  let monthsToFi: number | null = null
  if (annualExpense === 0) {
    monthsToFi = 0
  } else if (annualRate > 0 && monthlySavings > 0) {
    const ratio = 1 + monthlyExpense / monthlySavings
    monthsToFi = Math.log(ratio) / Math.log(1 + monthlyRate)
  }

  const minRetirementAge =
    monthsToFi === null ? null : currentAge + Math.ceil(monthsToFi / MONTHS_PER_YEAR)
  const yearsToFi =
    monthsToFi === null ? null : Math.ceil(monthsToFi / MONTHS_PER_YEAR)

  // 若想在计划年龄退休，每月至少需要存多少
  let requiredMonthlySavings: number | null = null
  if (monthsToTarget > 0) {
    if (annualRate > 0) {
      const factor = Math.pow(1 + monthlyRate, monthsToTarget) - 1
      requiredMonthlySavings = factor > 0 ? (fiTarget * monthlyRate) / factor : 0
    } else {
      requiredMonthlySavings = fiTarget / monthsToTarget
    }
  }

  let status: RetirementStatus = 'impossible'
  if (minRetirementAge !== null && minRetirementAge <= targetAge) status = 'success'
  else if (minRetirementAge !== null) status = 'late'

  // 图表时间轴：覆盖计划退休年龄与最小退休年龄中较晚者
  const lastAge = Math.min(
    100,
    Math.ceil(Math.max(targetAge, minRetirementAge ?? targetAge)),
  )
  const timeline: YearPoint[] = []
  for (let age = Math.ceil(currentAge); age <= lastAge; age += 1) {
    const balance = futureValue(monthlySavings, monthlyRate, (age - currentAge) * MONTHS_PER_YEAR)
    timeline.push({ age, balance, annualInterest: balance * annualRate })
  }

  return {
    status,
    monthlySavings,
    savingsRate: monthlyIncome > 0 ? monthlySavings / monthlyIncome : 0,
    annualExpense,
    monthlyRate,
    totalSavings,
    annualInterest,
    coverage,
    fiTarget,
    minRetirementAge,
    yearsToFi,
    requiredMonthlySavings,
    timeline,
  }
}
