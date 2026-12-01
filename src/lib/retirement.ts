/**
 * 退休储蓄计算核心（实际购买力口径）
 *
 * x 的定义：实际收入年增长率，即扣除通胀后月薪的购买力增长速度。
 *   - 名义月薪增长率 = (1 + 通胀率) × (1 + x) − 1
 *   - 名义支出增长率 = 通胀率
 *   - 折算到今天的购买力后：月薪每年 × (1 + x)，支出保持不变，
 *     因此月存款随 x 变化，不再是固定值；通胀对支出的影响被消除。
 */

export const LIFESPAN = 100
export const LIVING_PRINCIPAL_SHARE = 0.5

export interface RetirementInputs {
  currentAge: number
  targetAge: number
  monthlyIncome: number
  monthlyExpense: number
  annualRatePercent: number
  inflationPercent: number
  xPercent: number
  interestSharePercent: number
}

export type RetirementStatus = 'success' | 'late' | 'impossible' | 'invalid'

export interface AccumulationPoint {
  age: number
  total: number
  interestBearing: number
  cash: number
}

export interface RetirementYear {
  age: number
  interestBearing: number
  cashBalance: number
  interest: number
  withdrawal: number
  available: number
  expense: number
  meets: boolean
}

export interface RetirementResult {
  status: RetirementStatus
  monthlySavingsNow: number
  monthlySavingsAtRetirement: number
  savingsGrowthFactor: number
  nominalWageGrowth: number
  realAnnualRate: number
  totalSavings: number
  interestBearingSavings: number
  cashSavings: number
  annualWithdrawal: number
  finalYearInterest: number
  finalYearAvailable: number
  annualExpense: number
  coverage: number
  requiredTotalSavings: number
  yearsToRetirement: number
  minRetirementAge: number | null
  accumulation: AccumulationPoint[]
  retirementYears: RetirementYear[]
}

interface Accumulation {
  interestBearing: number
  cash: number
  points: AccumulationPoint[]
}

interface RetirementEvaluation {
  meets: boolean
  years: RetirementYear[]
  annualWithdrawal: number
  finalYearInterest: number
  finalYearAvailable: number
}

function emptyResult(status: RetirementStatus): RetirementResult {
  return {
    status,
    monthlySavingsNow: 0,
    monthlySavingsAtRetirement: 0,
    savingsGrowthFactor: 1,
    nominalWageGrowth: 0,
    realAnnualRate: 0,
    totalSavings: 0,
    interestBearingSavings: 0,
    cashSavings: 0,
    annualWithdrawal: 0,
    finalYearInterest: 0,
    finalYearAvailable: 0,
    annualExpense: 0,
    coverage: 0,
    requiredTotalSavings: Infinity,
    yearsToRetirement: 0,
    minRetirementAge: null,
    accumulation: [],
    retirementYears: [],
  }
}

/** 名义年利率折算为扣除通胀后的实际年利率 */
export function toRealRate(nominalPercent: number, inflationPercent: number): number {
  return (1 + nominalPercent / 100) / (1 + inflationPercent / 100) - 1
}

/** t 年末的每月存款（今天的购买力） */
export function monthlyDepositAt(
  monthlyIncome: number,
  monthlyExpense: number,
  x: number,
  years: number,
): number {
  return Math.max(0, monthlyIncome * Math.pow(1 + x, years) - monthlyExpense)
}

function simulateAccumulation(
  input: RetirementInputs,
  retirementAge: number,
  realAnnualRate: number,
  interestShare: number,
): Accumulation {
  const { currentAge, monthlyIncome, monthlyExpense } = input
  const x = input.xPercent / 100
  const monthlyRate = Math.pow(1 + realAnnualRate, 1 / 12) - 1
  const months = Math.round((retirementAge - currentAge) * 12)

  let interestBearing = 0
  let cash = 0
  const points: AccumulationPoint[] = [
    { age: currentAge, total: 0, interestBearing: 0, cash: 0 },
  ]

  for (let month = 0; month < months; month += 1) {
    const deposit = monthlyDepositAt(monthlyIncome, monthlyExpense, x, month / 12)
    interestBearing = interestBearing * (1 + monthlyRate) + deposit * interestShare
    cash += deposit * (1 - interestShare)

    if ((month + 1) % 12 === 0) {
      points.push({
        age: currentAge + (month + 1) / 12,
        total: interestBearing + cash,
        interestBearing,
        cash,
      })
    }
  }

  return { interestBearing, cash, points }
}

/**
 * 退休期逐年模拟：每年从总存款的一半中取出 1/(寿命−退休年龄)，
 * 生息本金按占比同步减少，因此年利息逐年下降。
 */
function evaluateRetirement(
  interestBearingStart: number,
  cashStart: number,
  retirementAge: number,
  realAnnualRate: number,
  annualExpense: number,
): RetirementEvaluation {
  const years = LIFESPAN - retirementAge
  const total = interestBearingStart + cashStart
  const annualWithdrawal = (total * LIVING_PRINCIPAL_SHARE) / years

  let interestBearing = interestBearingStart
  let cash = cashStart
  let meets = true
  const history: RetirementYear[] = []

  for (let index = 0; index < years; index += 1) {
    const interest = interestBearing * realAnnualRate
    const available = annualWithdrawal + interest
    const yearMeets = available >= annualExpense
    if (!yearMeets) meets = false

    history.push({
      age: retirementAge + index,
      interestBearing,
      cashBalance: cash,
      interest,
      withdrawal: annualWithdrawal,
      available,
      expense: annualExpense,
      meets: yearMeets,
    })

    const balance = interestBearing + cash
    if (balance > 0) {
      interestBearing -= annualWithdrawal * (interestBearing / balance)
      cash -= annualWithdrawal * (cash / balance)
    }
    interestBearing = Math.max(0, interestBearing)
    cash = Math.max(0, cash)
  }

  const last = history[history.length - 1]
  return {
    meets,
    years: history,
    annualWithdrawal,
    finalYearInterest: last?.interest ?? 0,
    finalYearAvailable: last?.available ?? 0,
  }
}

/** 供 URL 状态读取等场景复用的参数校验 */
export function isValidInputs(input: RetirementInputs): boolean {
  const { currentAge, targetAge, monthlyIncome, monthlyExpense } = input
  return !(
    !Number.isFinite(currentAge) ||
    currentAge < 18 ||
    currentAge > 99 ||
    !Number.isFinite(targetAge) ||
    targetAge <= currentAge ||
    targetAge >= LIFESPAN ||
    !Number.isFinite(monthlyIncome) ||
    monthlyIncome <= 0 ||
    !Number.isFinite(monthlyExpense) ||
    monthlyExpense < 0 ||
    !Number.isFinite(input.annualRatePercent) ||
    input.annualRatePercent < 0 ||
    input.annualRatePercent > 30 ||
    !Number.isFinite(input.inflationPercent) ||
    input.inflationPercent < 0 ||
    input.inflationPercent > 30 ||
    !Number.isFinite(input.xPercent) ||
    input.xPercent < -20 ||
    input.xPercent > 30 ||
    !Number.isFinite(input.interestSharePercent) ||
    input.interestSharePercent < 0 ||
    input.interestSharePercent > 100
  )
}

export function calculateRetirement(input: RetirementInputs): RetirementResult {
  if (!isValidInputs(input)) return emptyResult('invalid')

  const { currentAge, targetAge, monthlyIncome, monthlyExpense } = input
  const x = input.xPercent / 100
  const interestShare = input.interestSharePercent / 100
  const realAnnualRate = toRealRate(input.annualRatePercent, input.inflationPercent)
  const nominalWageGrowth = (1 + input.inflationPercent / 100) * (1 + x) - 1
  const annualExpense = monthlyExpense * 12
  const yearsToRetirement = targetAge - currentAge

  const accumulation = simulateAccumulation(input, targetAge, realAnnualRate, interestShare)
  const evaluation = evaluateRetirement(
    accumulation.interestBearing,
    accumulation.cash,
    targetAge,
    realAnnualRate,
    annualExpense,
  )

  // 退休条件的最紧年份是最后一年：T/(2N) + T×p×(N+1)/(2N)×r >= 年支出
  const retirementYears = LIFESPAN - targetAge
  const requiredFactor = 1 + interestShare * (retirementYears + 1) * realAnnualRate
  const requiredTotalSavings =
    annualExpense === 0
      ? 0
      : requiredFactor > 0
        ? (2 * retirementYears * annualExpense) / requiredFactor
        : Infinity

  // 从当前年龄起逐年寻找首个满足条件的整数年龄
  let minRetirementAge: number | null = null
  for (let age = currentAge + 1; age < LIFESPAN; age += 1) {
    const trial = simulateAccumulation(input, age, realAnnualRate, interestShare)
    const passed = evaluateRetirement(
      trial.interestBearing,
      trial.cash,
      age,
      realAnnualRate,
      annualExpense,
    )
    if (passed.meets) {
      minRetirementAge = age
      break
    }
  }

  let status: RetirementStatus = 'impossible'
  if (minRetirementAge !== null && minRetirementAge <= targetAge) status = 'success'
  else if (minRetirementAge !== null) status = 'late'

  return {
    status,
    monthlySavingsNow: monthlyDepositAt(monthlyIncome, monthlyExpense, x, 0),
    monthlySavingsAtRetirement: monthlyDepositAt(
      monthlyIncome,
      monthlyExpense,
      x,
      yearsToRetirement,
    ),
    savingsGrowthFactor: Math.pow(1 + x, yearsToRetirement),
    nominalWageGrowth,
    realAnnualRate,
    totalSavings: accumulation.interestBearing + accumulation.cash,
    interestBearingSavings: accumulation.interestBearing,
    cashSavings: accumulation.cash,
    annualWithdrawal: evaluation.annualWithdrawal,
    finalYearInterest: evaluation.finalYearInterest,
    finalYearAvailable: evaluation.finalYearAvailable,
    annualExpense,
    coverage: annualExpense > 0 ? evaluation.finalYearAvailable / annualExpense : Infinity,
    requiredTotalSavings: Number.isFinite(requiredTotalSavings)
      ? Math.max(0, requiredTotalSavings)
      : Infinity,
    yearsToRetirement,
    minRetirementAge,
    accumulation: accumulation.points,
    retirementYears: evaluation.years,
  }
}
