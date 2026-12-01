import { isValidInputs } from './retirement.ts'
import type { RetirementInputs } from './retirement.ts'

/**
 * 将 8 个输入参数压成一个逗号分隔的紧凑串，存到查询参数 ?d=... 中。
 * 利率类参数 ×10 后取整（精度 0.1%），因此地址里只出现整数，
 * 例如 ?d=28,65,12000,7000,35,30,30,800。
 */

export const URL_PARAM_KEY = 'd'

const SCALE = 10
const FIELDS: (keyof RetirementInputs)[] = [
  'currentAge',
  'targetAge',
  'monthlyIncome',
  'monthlyExpense',
  'annualRatePercent',
  'inflationPercent',
  'xPercent',
  'interestSharePercent',
]
const SCALED_FIELDS = new Set<keyof RetirementInputs>([
  'annualRatePercent',
  'inflationPercent',
  'xPercent',
  'interestSharePercent',
])

export function encodeInputs(input: RetirementInputs): string {
  return FIELDS.map((key) =>
    SCALED_FIELDS.has(key) ? String(Math.round(input[key] * SCALE)) : String(Math.round(input[key])),
  ).join(',')
}

export function decodeInputs(raw: string | null): RetirementInputs | null {
  if (!raw) return null
  const parts = raw.split(',')
  if (parts.length !== FIELDS.length) return null

  const values = parts.map((part) => Number(part.trim()))
  if (values.some((value) => !Number.isFinite(value))) return null

  const decoded = {} as RetirementInputs
  FIELDS.forEach((key, index) => {
    decoded[key] = SCALED_FIELDS.has(key) ? values[index] / SCALE : values[index]
  })

  return isValidInputs(decoded) ? decoded : null
}

export function readInputsFromUrl(): RetirementInputs | null {
  if (typeof window === 'undefined') return null
  return decodeInputs(new URLSearchParams(window.location.search).get(URL_PARAM_KEY))
}

export function buildShareUrl(input: RetirementInputs): string {
  if (typeof window === 'undefined') return ''
  const url = new URL(window.location.href)
  url.searchParams.set(URL_PARAM_KEY, encodeInputs(input))
  return url.toString()
}

export function writeInputsToUrl(input: RetirementInputs): void {
  const url = buildShareUrl(input)
  if (url) window.history.replaceState(null, '', url)
}
