import { useMemo, useState } from 'react'
import SavingsChart from './components/SavingsChart'
import { formatCompact, formatMoney, formatPercent } from './lib/format'
import { calculateRetirement } from './lib/retirement'
import type { RetirementInputs, RetirementStatus } from './lib/retirement'
import './App.css'

const DEFAULTS: RetirementInputs = {
  currentAge: 28,
  targetAge: 60,
  monthlyIncome: 12000,
  monthlyExpense: 7000,
  annualRatePercent: 3.5,
}

const RATE_PRESETS = [2, 3.5, 5, 8]

const STATUS_TEXT: Record<RetirementStatus, { title: string; tone: string }> = {
  success: { title: '可以在计划年龄前实现财务自由', tone: 'good' },
  late: { title: '当前收支无法如期实现，需要延后退休', tone: 'warn' },
  impossible: { title: '当前收入结构无法实现利息覆盖生活成本', tone: 'bad' },
  invalid: { title: '输入参数不完整或不合理', tone: 'bad' },
}

interface FieldProps {
  id: string
  label: string
  hint?: string
  prefix?: string
  suffix?: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
  slider?: boolean
}

function Field({
  id,
  label,
  hint,
  prefix,
  suffix,
  value,
  min,
  max,
  step,
  onChange,
  slider = false,
}: FieldProps) {
  return (
    <div className="field">
      <div className="field-head">
        <label htmlFor={id}>{label}</label>
        {hint && <span className="field-hint">{hint}</span>}
      </div>
      <div className="field-control">
        {prefix && <span className="field-affix">{prefix}</span>}
        <input
          id={id}
          type="number"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        {suffix && <span className="field-affix">{suffix}</span>}
      </div>
      {slider && (
        <input
          className="field-slider"
          type="range"
          aria-label={`${label}滑块`}
          value={Math.min(max, Math.max(min, value))}
          min={min}
          max={max}
          step={step}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      )}
    </div>
  )
}

export default function App() {
  const [inputs, setInputs] = useState<RetirementInputs>(DEFAULTS)
  const result = useMemo(() => calculateRetirement(inputs), [inputs])

  const setField = (key: keyof RetirementInputs) => (value: number) => {
    setInputs((previous) => ({ ...previous, [key]: value }))
  }

  const status = STATUS_TEXT[result.status]
  const workedYears = inputs.targetAge - inputs.currentAge
  const principalDeposited = result.monthlySavings * workedYears * 12
  const interestEarned = Math.max(0, result.totalSavings - principalDeposited)
  const shortfall = Number.isFinite(result.fiTarget)
    ? Math.max(0, result.fiTarget - result.totalSavings)
    : 0
  const coverageText =
    result.status === 'invalid'
      ? '—'
      : inputs.monthlyExpense === 0
        ? '无生活成本'
        : formatPercent(result.coverage)

  let message = ''
  if (result.status === 'success' && result.minRetirementAge !== null) {
    message = `按当前收支，最快 ${result.minRetirementAge} 岁即可让利息覆盖生活成本，比计划提前 ${inputs.targetAge - result.minRetirementAge} 年。`
  } else if (result.status === 'late' && result.minRetirementAge !== null) {
    message = `最早需要到 ${result.minRetirementAge} 岁才能靠利息覆盖生活成本，比计划晚 ${result.minRetirementAge - inputs.targetAge} 年。`
    if (result.minRetirementAge > 80) {
      message += ' 该年龄已远超常规退休年龄，建议提高储蓄率或降低支出。'
    }
  } else if (result.status === 'impossible') {
    message =
      result.monthlySavings <= 0
        ? '当前月薪不高于每月支出，没有结余可用于储蓄，无法通过利息覆盖生活成本。'
        : inputs.annualRatePercent === 0
          ? '年利率为 0，利息收入始终为 0，无法覆盖生活成本。'
          : '当前参数下无法在合理年龄内实现，请提高储蓄率或调整预期。'
  } else if (result.status === 'invalid') {
    message = '请检查输入：年龄需在 18–100 岁之间，退休年龄需大于当前年龄，月薪需大于 0，年利率需在 0%–30% 之间。'
  }

  return (
    <div className="app">
      <header className="page-header">
        <div>
          <p className="eyebrow">RETIREMENT PLANNER</p>
          <h1>退休储蓄计算机</h1>
          <p className="subtitle">
            输入收入与支出，算清每月能存多少、本金如何增长，以及最早几岁能靠利息覆盖生活成本。
          </p>
        </div>
        <button className="reset-button" type="button" onClick={() => setInputs(DEFAULTS)}>
          恢复默认值
        </button>
      </header>

      <main className="layout">
        <section className="panel input-panel" aria-label="输入参数">
          <h2>基本参数</h2>
          <Field
            id="currentAge"
            label="当前年龄"
            value={inputs.currentAge}
            min={18}
            max={100}
            step={1}
            suffix="岁"
            slider
            onChange={setField('currentAge')}
          />
          <Field
            id="targetAge"
            label="预计退休年龄"
            value={inputs.targetAge}
            min={19}
            max={100}
            step={1}
            suffix="岁"
            slider
            onChange={setField('targetAge')}
          />
          <Field
            id="monthlyIncome"
            label="当前月薪"
            hint="税前到手收入"
            value={inputs.monthlyIncome}
            min={0}
            max={1000000}
            step={100}
            prefix="¥"
            onChange={setField('monthlyIncome')}
          />
          <Field
            id="monthlyExpense"
            label="每月支出"
            hint="退休后维持的生活水平"
            value={inputs.monthlyExpense}
            min={0}
            max={1000000}
            step={100}
            prefix="¥"
            onChange={setField('monthlyExpense')}
          />
          <div className="rate-field">
            <Field
              id="annualRate"
              label="预期年利率"
              hint="用于本金复利与利息测算"
              value={inputs.annualRatePercent}
              min={0}
              max={30}
              step={0.1}
              suffix="%"
              slider
              onChange={setField('annualRatePercent')}
            />
            <div className="rate-presets">
              {RATE_PRESETS.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  className={inputs.annualRatePercent === rate ? 'preset preset--active' : 'preset'}
                  onClick={() => setField('annualRatePercent')(rate)}
                >
                  {rate}%
                </button>
              ))}
            </div>
          </div>
          <p className="panel-note">假设每月结余全部用于储蓄，并按月复利计息。</p>
        </section>

        <section className="results" aria-label="计算结果">
          <div className={`status-banner status-banner--${status.tone}`} role="status">
            <span className="status-dot" />
            <div>
              <strong>{status.title}</strong>
              <p>{message}</p>
            </div>
          </div>

          <div className="metric-grid">
            <article className="metric-card">
              <span className="metric-label">每月存款</span>
              <strong className="metric-value">{formatMoney(result.monthlySavings)}</strong>
              <span className="metric-sub">储蓄率 {formatPercent(result.savingsRate)}</span>
            </article>
            <article className="metric-card">
              <span className="metric-label">{workedYears} 年后总存款</span>
              <strong className="metric-value">{formatMoney(result.totalSavings)}</strong>
              <span className="metric-sub">
                本金 {formatCompact(principalDeposited)} · 利息 {formatCompact(interestEarned)}
              </span>
            </article>
            <article className="metric-card">
              <span className="metric-label">退休时年利息</span>
              <strong className="metric-value">{formatMoney(result.annualInterest)}</strong>
              <span className="metric-sub">年生活成本 {formatMoney(result.annualExpense)}</span>
            </article>
            <article className="metric-card metric-card--highlight">
              <span className="metric-label">最小退休年龄</span>
              <strong className="metric-value">
                {result.minRetirementAge === null ? '—' : `${result.minRetirementAge} 岁`}
              </strong>
              <span className="metric-sub">
                {result.yearsToFi === null ? '当前条件下无法实现' : `约需 ${result.yearsToFi} 年积累`}
              </span>
            </article>
          </div>

          <div className="panel coverage-panel">
            <div className="coverage-head">
              <h2>利息对生活成本的覆盖</h2>
              <strong>{coverageText}</strong>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${Math.min(100, Math.max(0, result.coverage * 100))}%` }}
              />
              <span className="progress-marker" />
            </div>
            <p className="progress-caption">达到 100% 即意味着利息收入可以完全覆盖生活成本。</p>
          </div>

          <div className="panel chart-panel">
            <h2>本金增长曲线</h2>
            <SavingsChart
              timeline={result.timeline}
              fiTarget={result.fiTarget}
              targetAge={inputs.targetAge}
              minRetirementAge={result.minRetirementAge}
            />
          </div>

          <div className="panel detail-panel">
            <h2>测算明细</h2>
            <dl>
              <div>
                <dt>财务自由目标本金</dt>
                <dd>{formatMoney(result.fiTarget)}</dd>
              </div>
              <div>
                <dt>计划退休时本金缺口</dt>
                <dd>{formatMoney(shortfall)}</dd>
              </div>
              <div>
                <dt>按计划退休所需月存款</dt>
                <dd>
                  {formatMoney(result.requiredMonthlySavings ?? NaN)}
                  {result.requiredMonthlySavings !== null &&
                    result.requiredMonthlySavings > result.monthlySavings && (
                      <span className="detail-extra">（需增加 {formatMoney(result.requiredMonthlySavings - result.monthlySavings)}/月）</span>
                    )}
                </dd>
              </div>
              <div>
                <dt>每月复利</dt>
                <dd>{formatPercent(result.monthlyRate, 3)}</dd>
              </div>
            </dl>
          </div>

          <p className="disclaimer">
            计算口径：每月存款 = 月薪 − 月支出；本金按月复利累积；年利息 = 退休时本金 × 年利率；最小退休年龄为首次满足「年利息 ≥ 年生活成本」的整数年龄。结果未考虑通胀、税费与投资收益波动，仅供规划参考。
          </p>
        </section>
      </main>
    </div>
  )
}
