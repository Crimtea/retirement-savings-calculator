import { formatCompact } from '../lib/format'
import type { RetirementYear } from '../lib/retirement'

interface CashflowChartProps {
  years: RetirementYear[]
}

const WIDTH = 760
const HEIGHT = 300
const PADDING = { left: 62, right: 24, top: 24, bottom: 40 }
const PLOT_WIDTH = WIDTH - PADDING.left - PADDING.right
const PLOT_HEIGHT = HEIGHT - PADDING.top - PADDING.bottom

export default function CashflowChart({ years }: CashflowChartProps) {
  if (years.length === 0) {
    return <div className="chart-empty">请先填写有效的输入。</div>
  }

  const firstAge = years[0].age
  const lastAge = years[years.length - 1].age
  const ageSpan = Math.max(1, lastAge - firstAge)
  const maxValue = Math.max(...years.map((year) => Math.max(year.available, year.expense)), 1) * 1.12
  const x = (age: number) => PADDING.left + ((age - firstAge) / ageSpan) * PLOT_WIDTH
  const y = (value: number) => PADDING.top + (1 - value / maxValue) * PLOT_HEIGHT

  const availableLine = years.map((year) => `${x(year.age)},${y(year.available)}`).join(' ')
  const expenseY = y(years[0].expense)
  const xTickStep = Math.max(1, Math.ceil(ageSpan / 6))
  const xTicks: number[] = []
  for (let age = firstAge; age <= lastAge; age += xTickStep) xTicks.push(age)
  if (xTicks[xTicks.length - 1] !== lastAge) xTicks.push(lastAge)

  return (
    <div className="chart-wrap">
      <svg
        className="chart"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="退休后每年可支取本金加利息与生活支出的对比"
      >
        {[0, 1, 2, 3, 4].map((step) => {
          const gridY = PADDING.top + (PLOT_HEIGHT * step) / 4
          return (
            <g key={step}>
              <line
                x1={PADDING.left}
                y1={gridY}
                x2={WIDTH - PADDING.right}
                y2={gridY}
                stroke="#e6ebf2"
                strokeWidth="1"
              />
              <text x={PADDING.left - 10} y={gridY + 4} textAnchor="end" className="chart-label">
                {formatCompact(maxValue * (1 - step / 4))}
              </text>
            </g>
          )
        })}

        {xTicks.map((age) => (
          <text key={age} x={x(age)} y={HEIGHT - 14} textAnchor="middle" className="chart-label">
            {age}岁
          </text>
        ))}

        <line
          x1={PADDING.left}
          y1={expenseY}
          x2={WIDTH - PADDING.right}
          y2={expenseY}
          stroke="#ea9a2d"
          strokeWidth="2"
          strokeDasharray="6 5"
        />
        <text
          x={WIDTH - PADDING.right}
          y={expenseY - 8}
          textAnchor="end"
          className="chart-label chart-label--target"
        >
          年生活支出 {formatCompact(years[0].expense)}
        </text>

        <polyline
          points={availableLine}
          fill="none"
          stroke="#2563eb"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {years
          .filter((year) => !year.meets)
          .map((year) => (
            <circle
              key={year.age}
              cx={x(year.age)}
              cy={y(year.available)}
              r="4"
              fill="#dc2626"
            />
          ))}
      </svg>
      <div className="chart-legend">
        <span><i className="legend-dot legend-dot--blue" />年可支取本金 + 利息</span>
        <span><i className="legend-dot legend-dot--orange" />年生活支出</span>
        <span><i className="legend-dot legend-dot--red" />不足年份</span>
      </div>
    </div>
  )
}
