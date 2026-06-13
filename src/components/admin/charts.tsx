import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { NamedMetric, TimeSeriesPoint } from '@/types'

const ACCENT = '#00e599'
const BLUE = '#4d9fff'
const GRID = 'var(--hairline)'
const AXIS = 'var(--fg-subtle)'

const tooltipStyle = {
  borderRadius: 12,
  border: '1px solid var(--hairline-strong)',
  background: 'var(--surface)',
  color: 'var(--fg)',
  fontSize: 12,
  fontFamily: 'var(--font-mono)',
  boxShadow: '0 8px 30px rgba(0,0,0,0.12)',
}

function shortDate(value: string): string {
  const d = new Date(value)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

interface SeriesProps {
  data: TimeSeriesPoint[]
  height?: number
  color?: 'accent' | 'blue'
}

export function TrendArea({ data, height = 220, color = 'accent' }: SeriesProps) {
  const stroke = color === 'accent' ? ACCENT : BLUE
  const gradId = `area-${color}`
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity={0.35} />
            <stop offset="100%" stopColor={stroke} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={shortDate}
          tick={{ fill: AXIS, fontSize: 11, fontFamily: 'var(--font-mono)' }}
          axisLine={false}
          tickLine={false}
          minTickGap={24}
        />
        <YAxis
          tick={{ fill: AXIS, fontSize: 11, fontFamily: 'var(--font-mono)' }}
          axisLine={false}
          tickLine={false}
          width={48}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          labelFormatter={(label) => shortDate(String(label))}
          cursor={{ stroke: GRID }}
        />
        <Area
          type="monotone"
          dataKey="value"
          stroke={stroke}
          strokeWidth={2}
          fill={`url(#${gradId})`}
          dot={false}
          activeDot={{ r: 4, fill: stroke }}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function TrendLine({ data, height = 220, color = 'blue' }: SeriesProps) {
  const stroke = color === 'accent' ? ACCENT : BLUE
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={shortDate}
          tick={{ fill: AXIS, fontSize: 11, fontFamily: 'var(--font-mono)' }}
          axisLine={false}
          tickLine={false}
          minTickGap={24}
        />
        <YAxis
          tick={{ fill: AXIS, fontSize: 11, fontFamily: 'var(--font-mono)' }}
          axisLine={false}
          tickLine={false}
          width={48}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          labelFormatter={(label) => shortDate(String(label))}
          cursor={{ stroke: GRID }}
        />
        <Line
          type="monotone"
          dataKey="value"
          stroke={stroke}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4, fill: stroke }}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}

interface MetricBarProps {
  data: NamedMetric[]
  height?: number
  color?: 'accent' | 'blue'
  layout?: 'horizontal' | 'vertical'
  valuePrefix?: string
}

export function MetricBar({
  data,
  height = 260,
  color = 'accent',
  layout = 'vertical',
  valuePrefix = '',
}: MetricBarProps) {
  const fill = color === 'accent' ? ACCENT : BLUE
  const isVertical = layout === 'vertical'
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        layout={isVertical ? 'vertical' : 'horizontal'}
        margin={{ top: 8, right: 12, bottom: 0, left: isVertical ? 24 : -18 }}
      >
        <CartesianGrid stroke={GRID} horizontal={!isVertical} vertical={isVertical} />
        {isVertical ? (
          <>
            <XAxis
              type="number"
              tick={{ fill: AXIS, fontSize: 11, fontFamily: 'var(--font-mono)' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => `${valuePrefix}${v}`}
            />
            <YAxis
              type="category"
              dataKey="name"
              tick={{ fill: AXIS, fontSize: 11, fontFamily: 'var(--font-mono)' }}
              axisLine={false}
              tickLine={false}
              width={92}
            />
          </>
        ) : (
          <>
            <XAxis
              dataKey="name"
              tick={{ fill: AXIS, fontSize: 11, fontFamily: 'var(--font-mono)' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: AXIS, fontSize: 11, fontFamily: 'var(--font-mono)' }}
              axisLine={false}
              tickLine={false}
              width={48}
            />
          </>
        )}
        <Tooltip
          contentStyle={tooltipStyle}
          cursor={{ fill: 'var(--shell)' }}
          formatter={(v) => [`${valuePrefix}${Number(v).toLocaleString()}`, 'Value']}
        />
        <Bar dataKey="value" radius={6} fill={fill}>
          {data.map((_, i) => (
            <Cell key={i} fill={i % 2 === 0 ? fill : color === 'accent' ? BLUE : ACCENT} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
