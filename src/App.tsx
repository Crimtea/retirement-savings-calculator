import { useEffect, useMemo, useState } from 'react'
import CashflowChart from './components/CashflowChart'
import SavingsChart from './components/SavingsChart'
import { formatCompact, formatMoney, formatPercent } from './lib/format'
import { calculateRetirement, LIFESPAN } from './lib/retirement'
import type { RetirementInputs, RetirementStatus } from './lib/retirement'
import {
  buildShareUrl,
  encodeInputs,
  readInputsFromUrl,
  URL_PARAM_KEY,
  writeInputsToUrl,
} from './lib/urlState'
import './App.css'

const DEFAULTS: RetirementInputs = {
  currentAge: 28,
  targetAge: 65,
  monthlyIncome: 12000,
  monthlyExpense: 7000,
  annualRatePercent: 3.5,
  inflationPercent: 3,
  xPercent: 3,
  interestSharePercent: 80,
}

const STATUS_TEXT: Record<RetirementStatus, { title: string; tone: string }> = {
  success: { title: '可以在计划年龄前完成退休', tone: 'good' },
  late: { title: '当前参数下需要延后退休', tone: 'warn' },
  impossible: { title: '当前参数下无法完成退休计算', tone: 'bad' },
  invalid: { title: '输入参数不完整或不合理', tone: 'bad' },
}

// 依据公开的薪资增长差异做保守取值，一键设置「增长与收益」模块
const CITY_PRESETS = [
  { label: '一线城市', x: 4, inflation: 3.5, rate: 3.5, share: 85 },
  { label: '二线城市', x: 3, inflation: 3, rate: 3.5, share: 80 },
  { label: '三线城市', x: 2, inflation: 2.5, rate: 3, share: 70 },
]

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
  const [inputs, setInputs] = useState<RetirementInputs>(() => readInputsFromUrl() ?? DEFAULTS)
  const [copied, setCopied] = useState(false)
  const result = useMemo(() => calculateRetirement(inputs), [inputs])
  const shareUrl = buildShareUrl(inputs)

  useEffect(() => {
    writeInputsToUrl(inputs)
  }, [inputs])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl || window.location.href)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const setField = (key: keyof RetirementInputs) => (value: number) => {
    setInputs((previous) => ({ ...previous, [key]: value }))
  }

  const applyPreset = (preset: (typeof CITY_PRESETS)[number]) => {
    setInputs((previous) => ({
      ...previous,
      xPercent: preset.x,
      inflationPercent: preset.inflation,
      annualRatePercent: preset.rate,
      interestSharePercent: preset.share,
    }))
  }

  const activeTier = CITY_PRESETS.findIndex(
    (preset) =>
      inputs.xPercent === preset.x &&
      inputs.inflationPercent === preset.inflation &&
      inputs.annualRatePercent === preset.rate &&
      inputs.interestSharePercent === preset.share,
  )

  const status = STATUS_TEXT[result.status]
  const requiredGap = Math.max(0, result.requiredTotalSavings - result.totalSavings)
  const lastYearGap = Math.max(0, result.annualExpense - result.finalYearAvailable)
  const coverageText =
    result.status === 'invalid'
      ? '—'
      : inputs.monthlyExpense === 0
        ? '无生活成本'
        : formatPercent(result.coverage)

  let message = ''
  if (result.status === 'success' && result.minRetirementAge !== null) {
    message = `按当前参数，最早 ${result.minRetirementAge} 岁即可满足退休现金流，比计划提前 ${inputs.targetAge - result.minRetirementAge} 年。`
  } else if (result.status === 'late' && result.minRetirementAge !== null) {
    message = `最早需要 ${result.minRetirementAge} 岁才能满足退休现金流，比计划晚 ${result.minRetirementAge - inputs.targetAge} 年。`
  } else if (result.status === 'impossible') {
    message =
      result.monthlySavingsNow <= 0
        ? '当前月薪不高于每月支出，没有结余可用于积累退休本金。'
        : !Number.isFinite(result.requiredTotalSavings)
          ? '实际收益率为负且生息本金占比过低，本金无法支撑退休后的现金流。'
          : `请提高 x（收入实际增长）、生息占比或存款金额；当前最紧年份仍差 ${formatMoney(lastYearGap)}/年。`
  } else if (result.status === 'invalid') {
    message = '请检查输入：年龄需在 18–99 岁之间，退休年龄需大于当前年龄且低于 100 岁，月薪需大于 0。'
  }

  return (
    <div className="app">
      <header className="page-header">
        <div>
          <p className="eyebrow">RETIREMENT PLANNER · 购买力口径</p>
          <h1>退休储蓄计算机</h1>
          <p className="subtitle">
            把通胀和实际收入增长纳入模型：算出月存款如何变化、退休时能攒多少，以及 100 岁前每年「半数本金 + 递减利息」能否覆盖生活。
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
            max={99}
            step={1}
            suffix="岁"
            slider
            onChange={setField('currentAge')}
          />
          <Field
            id="targetAge"
            label="预计退休年龄"
            hint="须低于 100 岁"
            value={inputs.targetAge}
            min={19}
            max={99}
            step={1}
            suffix="岁"
            slider
            onChange={setField('targetAge')}
          />
          <Field
            id="monthlyIncome"
            label="当前月薪"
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
            hint="退休后维持的水平"
            value={inputs.monthlyExpense}
            min={0}
            max={1000000}
            step={100}
            prefix="¥"
            onChange={setField('monthlyExpense')}
          />

          <h2 className="section-title">增长与收益</h2>
          <div className="tier-presets">
            <span className="tier-label">城市线级预设</span>
            <div className="tier-buttons">
              {CITY_PRESETS.map((preset, index) => (
                <button
                  key={preset.label}
                  type="button"
                  className={activeTier === index ? 'tier-button tier-button--active' : 'tier-button'}
                  onClick={() => applyPreset(preset)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <p className="tier-hint">一键设置 x / 通胀 / 利率 / 生息占比，之后仍可手动微调。</p>
          </div>
          <Field
            id="x"
            label="x：实际收入年增长率"
            hint="扣除通胀后的月薪增速"
            value={inputs.xPercent}
            min={-20}
            max={30}
            step={0.5}
            suffix="%"
            slider
            onChange={setField('xPercent')}
          />
          <Field
            id="inflation"
            label="预期通胀率 π"
            hint="决定支出名义上涨"
            value={inputs.inflationPercent}
            min={0}
            max={30}
            step={0.1}
            suffix="%"
            slider
            onChange={setField('inflationPercent')}
          />
          <Field
            id="annualRate"
            label="名义年利率"
            value={inputs.annualRatePercent}
            min={0}
            max={30}
            step={0.1}
            suffix="%"
            onChange={setField('annualRatePercent')}
          />
          <Field
            id="interestShare"
            label="生息存款占比"
            hint="其余部分不计利息"
            value={inputs.interestSharePercent}
            min={0}
            max={100}
            step={5}
            suffix="%"
            slider
            onChange={setField('interestSharePercent')}
          />

          <div className="formula-note">
            <strong>x 的作用</strong>
            <p>
              名义月薪增速 = (1 + π)(1 + x) − 1，支出按 π 上涨。折算成今天的购买力后，支出不变、月薪每年 ×(1 + x)，因此每月存款随 x 增长；通胀造成的贬值影响被抵消。
            </p>
          </div>

          <div className="data-note">
            <strong>历史数据锚点（1980–2020）</strong>
            <p>
              全国职工平均货币工资由 762 元/年升至 97,379 元/年，名义年均 12.89%；同期 CPI 累计约 8.31 倍、年均 5.44%，扣除通胀后实际工资年均约 7.07%。公开薪资研究显示，2010–2020 年一线城市名义薪资增速约 8–10%、二线约 7%、三线及以下约 5–6%，预设据此做保守取值。
            </p>
            <p className="sources">
              来源：
              <a href="https://www.stats.gov.cn/sj/ndsj/2001c/e0520c.htm" target="_blank" rel="noreferrer">国家统计局：职工平均工资及指数</a>
              {' · '}
              <a href="https://www.kylc.com/stats/global/yearly_per_country/g_inflation_consumer_prices/chn.html" target="_blank" rel="noreferrer">全国历年 CPI 通胀率</a>
              {' · '}
              <a href="https://m.book118.com/html/2026/0410/7105043004011101.shtm" target="_blank" rel="noreferrer">分线级薪资增长研究</a>
            </p>
          </div>

          <div className="share-panel">
            <strong>分享 / 持久化链接</strong>
            <p>参数已压缩写入地址栏，刷新页面或打开此链接即可恢复。</p>
            <div className="share-row">
              <input
                readOnly
                value={shareUrl}
                aria-label="分享链接"
                onFocus={(event) => event.currentTarget.select()}
              />
              <button type="button" onClick={handleCopy}>
                {copied ? '已复制' : '复制'}
              </button>
            </div>
            <code>?{URL_PARAM_KEY}={encodeInputs(inputs)}</code>
          </div>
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
              <span className="metric-label">每月存款（现在 → 退休）</span>
              <strong className="metric-value">{formatMoney(result.monthlySavingsNow)}</strong>
              <span className="metric-sub">
                退休时约 {formatMoney(result.monthlySavingsAtRetirement)} · 购买力 ×{result.savingsGrowthFactor.toFixed(2)}
              </span>
            </article>
            <article className="metric-card">
              <span className="metric-label">{result.yearsToRetirement} 年后总存款</span>
              <strong className="metric-value">{formatMoney(result.totalSavings)}</strong>
              <span className="metric-sub">
                其中生息 {formatCompact(result.interestBearingSavings)} · 不生息 {formatCompact(result.cashSavings)}
              </span>
            </article>
            <article className="metric-card">
              <span className="metric-label">退休后每年可用</span>
              <strong className="metric-value">{formatMoney(result.annualWithdrawal + result.finalYearInterest)}</strong>
              <span className="metric-sub">末年：本金 {formatCompact(result.annualWithdrawal)} + 利息 {formatCompact(result.finalYearInterest)}</span>
            </article>
            <article className="metric-card metric-card--highlight">
              <span className="metric-label">最小退休年龄</span>
              <strong className="metric-value">
                {result.minRetirementAge === null ? '—' : `${result.minRetirementAge} 岁`}
              </strong>
              <span className="metric-sub">
                {result.minRetirementAge === null ? '无法达成' : `还需工作 ${Math.max(0, result.minRetirementAge - inputs.currentAge)} 年`}
              </span>
            </article>
          </div>

          <div className="panel coverage-panel">
            <div className="coverage-head">
              <h2>最紧年份（最后一年）的支出覆盖率</h2>
              <strong>{coverageText}</strong>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${Math.min(100, Math.max(0, result.coverage * 100))}%` }}
              />
              <span className="progress-marker" />
            </div>
            <p className="progress-caption">
              达到 100% 即表示 100 岁那年「本金支取 + 剩余利息」仍可覆盖年生活支出。
            </p>
          </div>

          <div className="panel chart-panel">
            <h2>退休前本金增长</h2>
            <SavingsChart
              points={result.accumulation}
              requiredTotalSavings={result.requiredTotalSavings}
              targetAge={inputs.targetAge}
              minRetirementAge={result.minRetirementAge}
            />
          </div>

          <div className="panel chart-panel">
            <h2>退休后现金流（{inputs.targetAge} → {LIFESPAN} 岁）</h2>
            <CashflowChart years={result.retirementYears} />
          </div>

          <div className="panel detail-panel">
            <h2>测算明细</h2>
            <dl>
              <div>
                <dt>名义月薪年增长率</dt>
                <dd>{formatPercent(result.nominalWageGrowth)}</dd>
              </div>
              <div>
                <dt>实际年利率（扣通胀）</dt>
                <dd>{formatPercent(result.realAnnualRate, 2)}</dd>
              </div>
              <div>
                <dt>退休所需总本金</dt>
                <dd>{formatMoney(result.requiredTotalSavings)}</dd>
              </div>
              <div>
                <dt>本金缺口</dt>
                <dd>{formatMoney(requiredGap)}</dd>
              </div>
              <div>
                <dt>每年支取本金</dt>
                <dd>{formatMoney(result.annualWithdrawal)}</dd>
              </div>
              <div>
                <dt>最后一年缺口</dt>
                <dd>{formatMoney(lastYearGap)}</dd>
              </div>
            </dl>
          </div>

          <p className="disclaimer">
            计算口径：所有金额折算为今天的购买力。退休前每月存款 = 月薪×(1+x)^t − 月支出，其中仅设定比例的本金按实际利率复利；退休后从总存款的一半中按年支取 1/(100−退休年龄)，剩余本金同步减少并导致利息逐年下降。未考虑税费、投资波动与寿命变化，仅供规划参考。
          </p>
        </section>
      </main>
    </div>
  )
}
