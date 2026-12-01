import { formatCompact } from '../lib/format'
import type { AccumulationPoint } from '../lib/retirement'

interface SavingsChartProps {
  points: AccumulationPoint[]
  requiredTotalSavings: number
  targetAge: number
  minRetirementAge: number | null
}

const WIDTH = 760
const HEIGHT = 320
const PADDING = { left: 62, right: 24, top: 24, bottom: 40 }
const PLOT_WIDTH = WIDTH - PADDING.left - PADDING.right
const PLOT_HEIGHT = HEIGHT - PADDING.top - PADDING.bottom

export default function SavingsChart({
  points,
  requiredTotalSavings,
  targetAge,
  minRetirementAge,
}: SavingsChartProps) {
  if (points.length < 2) {
    return <div className="chart-empty">请先填写有效的输入，图表将在计算完成后显示。</div>
  }

  const firstAge = points[0].age
  const lastAge = Math.max(points[points.length - 1].age, targetAge)
  const ageSpan = Math.max(1, lastAge - firstAge)
  const maxValue = Math.max(
    ...points.map((point) => point.total),
    Number.isFinite(requiredTotalSavings) ? requiredTotalSavings : 0,
  )
  const yMax = Math.max(1, maxValue) * 1.08
  const x = (age: number) => PADDING.left + ((age - firstAge) / ageSpan) * PLOT_WIDTH
  const y = (value: number) => PADDING.top + (1 - value / yMax) * PLOT_HEIGHT

  const totalLine = points.map((point) => `${x(point.age)},${y(point.total)}`).join(' ')
  const interestLine = points
    .map((point) => `${x(point.age)},${y(point.interestBearing)}`)
    .join(' ')
  const area = `${x(firstAge)},${y(0)} ${totalLine} ${x(points[points.length - 1].age)},${y(0)}`
  const requiredY =
    Number.isFinite(requiredTotalSavings) && requiredTotalSavings <= yMax
      ? y(requiredTotalSavings)
      : null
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
        aria-label="退休前总存款与生息存款增长曲线"
      >
        <defs>
          <linearGradient id="savingsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
          </linearGradient>
        </defs>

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
                {formatCompact(yMax * (1 - step / 4))}
              </text>
            </g>
          )
        })}

        {xTicks.map((age) => (
          <text key={age} x={x(age)} y={HEIGHT - 14} textAnchor="middle" className="chart-label">
            {age}岁
          </text>
        ))}

        <polygon points={area} fill="url(#savingsFill)" />
        <polyline
          points={totalLine}
          fill="none"
          stroke="#2563eb"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <polyline
          points={interestLine}
          fill="none"
          stroke="#16a34a"
          strokeWidth="2"
          strokeDasharray="5 4"
          strokeLinejoin="round"
        />

        {requiredY !== null && (
          <g>
            <line
              x1={PADDING.left}
              y1={requiredY}
              x2={WIDTH - PADDING.right}
              y2={requiredY}
              stroke="#ea9a2d"
              strokeWidth="2"
              strokeDasharray="6 5"
            />
            <text
              x={WIDTH - PADDING.right}
              y={requiredY - 8}
              textAnchor="end"
              className="chart-label chart-label--target"
            >
              所需本金 {formatCompact(requiredTotalSavings)}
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
              stroke="#8b5cf6"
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
        <span><i className="legend-dot legend-dot--blue" />总存款</span>
        <span><i className="legend-dot legend-dot--green" />其中生息部分</span>
        <span><i className="legend-dot legend-dot--orange" />退休所需本金</span>
        <span><i className="legend-dot legend-dot--purple" />最小退休年龄</span>
      </div>
    </div>
  )
}
