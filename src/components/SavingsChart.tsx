import { formatCompact } from '../lib/format'
import type { YearPoint } from '../lib/retirement'

interface SavingsChartProps {
  timeline: YearPoint[]
  fiTarget: number
  targetAge: number
  minRetirementAge: number | null
}

const WIDTH = 760
const HEIGHT = 320
const PADDING = { left: 62, right: 24, top: 24, bottom: 40 }
const PLOT_WIDTH = WIDTH - PADDING.left - PADDING.right
const PLOT_HEIGHT = HEIGHT - PADDING.top - PADDING.bottom

export default function SavingsChart({
  timeline,
  fiTarget,
  targetAge,
  minRetirementAge,
}: SavingsChartProps) {
  if (timeline.length === 0) {
    return <div className="chart-empty">请先填写有效的输入，图表将在计算完成后显示。</div>
  }

  const firstAge = timeline[0].age
  const lastAge = Math.max(timeline[timeline.length - 1].age, targetAge)
  const ageSpan = Math.max(1, lastAge - firstAge)
  const maxBalance = Math.max(...timeline.map((point) => point.balance))
  const yMax = Math.max(1, maxBalance, Number.isFinite(fiTarget) ? fiTarget : 0) * 1.08

  const x = (age: number) => PADDING.left + ((age - firstAge) / ageSpan) * PLOT_WIDTH
  const y = (value: number) => PADDING.top + (1 - value / yMax) * PLOT_HEIGHT

  const linePoints = timeline.map((point) => `${x(point.age)},${y(point.balance)}`).join(' ')
  const areaPoints = `${x(firstAge)},${y(0)} ${linePoints} ${x(timeline[timeline.length - 1].age)},${y(0)}`
  const fiY = Number.isFinite(fiTarget) && fiTarget <= yMax ? y(fiTarget) : null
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
        aria-label="储蓄余额随年龄增长曲线与财务自由目标线"
      >
        <defs>
          <linearGradient id="savingsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 1, 2, 3, 4].map((step) => {
          const gridY = PADDING.top + (PLOT_HEIGHT * step) / 4
          const value = yMax * (1 - step / 4)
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
                {formatCompact(value)}
              </text>
            </g>
          )
        })}

        {xTicks.map((age) => (
          <text key={age} x={x(age)} y={HEIGHT - 14} textAnchor="middle" className="chart-label">
            {age}岁
          </text>
        ))}

        <polygon points={areaPoints} fill="url(#savingsFill)" />
        <polyline
          points={linePoints}
          fill="none"
          stroke="#2563eb"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {fiY !== null && (
          <g>
            <line
              x1={PADDING.left}
              y1={fiY}
              x2={WIDTH - PADDING.right}
              y2={fiY}
              stroke="#ea9a2d"
              strokeWidth="2"
              strokeDasharray="6 5"
            />
            <text x={WIDTH - PADDING.right} y={fiY - 8} textAnchor="end" className="chart-label chart-label--target">
              FI 目标 {formatCompact(fiTarget)}
            </text>
          </g>
        )}

        {minRetirementAge !== null && minRetirementAge <= lastAge && (
          <g>
            <line
              x1={x(minRetirementAge)}
              y1={PADDING.top}
              x2={x(minRetirementAge)}
              y2={PADDING.top + PLOT_HEIGHT}
              stroke="#16a34a"
              strokeWidth="2"
              strokeDasharray="5 5"
            />
            <text
              x={Math.min(x(minRetirementAge) + 6, WIDTH - PADDING.right)}
              y={PADDING.top + 14}
              className="chart-label chart-label--min"
            >
              最早 {minRetirementAge} 岁
            </text>
          </g>
        )}
      </svg>
      <div className="chart-legend">
        <span><i className="legend-dot legend-dot--blue" />储蓄余额</span>
        <span><i className="legend-dot legend-dot--orange" />财务自由目标本金</span>
        <span><i className="legend-dot legend-dot--green" />最小退休年龄</span>
      </div>
    </div>
  )
}
