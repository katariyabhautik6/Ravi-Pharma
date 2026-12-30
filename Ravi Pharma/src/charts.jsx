import { useEffect, useRef, useState } from 'react'
import { money } from './ui.jsx'

export const compact = (n) => '₹' + Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(n)

function useWidth() {
  const ref = useRef(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    watch.observe(ref.current)
    return () => watch.disconnect()
  }, [])
  return [ref, width]
}

const niceMax = (v) => {
  const step = 10 ** Math.floor(Math.log10(v || 1))
  return [1, 2, 4, 5, 8, 10].map((m) => m * step).find((m) => m >= v) || 10 * step
}

const Tip = ({ x, width, children }) => <div className="chart-tip" style={{ left: Math.max(70, Math.min(x, width - 70)) }}>{children}</div>

export function Sparkline({ values, color }) {
  const max = Math.max(...values, 1)
  const points = values.map((v, i) => `${(i / Math.max(values.length - 1, 1)) * 100},${26 - (v / max) * 22}`).join(' ')
  return (
    <svg className="spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
      <polygon className="spark-fill" points={`0,28 ${points} 100,28`} fill={color} opacity=".1" />
      <polyline className="spark-line" pathLength="100" points={points} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  )
}

/* Shared frame: gridlines, value labels and x labels. */
function Axes({ width, height, max, labels, x, every = 1 }) {
  return (
    <g>
      {[0, 0.25, 0.5, 0.75, 1].map((t) => {
        const y = 8 + (1 - t) * (height - 30)
        return (
          <g key={t}>
            <line x1="44" x2={width} y1={y} y2={y} className="grid-line" />
            <text x="36" y={y + 3} textAnchor="end">{compact(max * t)}</text>
          </g>
        )
      })}
      {labels.map((l, i) => i % every === 0 && <text key={i} x={x(i)} y={height - 4} textAnchor="middle">{l}</text>)}
    </g>
  )
}

export function AreaChart({ data, name, height = 210 }) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState(null)
  const max = niceMax(Math.max(...data.map((d) => d.value), 1))
  const step = (width - 68) / Math.max(data.length - 1, 1)
  const x = (i) => 56 + i * step
  const y = (v) => 8 + (1 - v / max) * (height - 30)
  const line = data.map((d, i) => `${x(i)},${y(d.value)}`).join(' ')
  const move = (e) => {
    const i = Math.round((e.clientX - e.currentTarget.getBoundingClientRect().left - 56) / step)
    setHover(Math.max(0, Math.min(data.length - 1, i)))
  }
  const animKey = data.map((d) => d.key).join(',')
  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg width={width} height={height} onPointerMove={move} onPointerLeave={() => setHover(null)} role="img" aria-label={`${name} over time`}>
          <Axes width={width} height={height} max={max} labels={data.map((d) => d.label)} x={x} every={data.length > 12 ? 5 : 1} />
          <g key={animKey}>
            <polygon points={`${x(0)},${y(0)} ${line} ${x(data.length - 1)},${y(0)}`} className="area-fill" />
            <polyline points={line} pathLength="100" className="area-line" />
            {data.map((d, i) => (
              <circle key={d.key} cx={x(i)} cy={y(d.value)} r={data.length > 12 ? 2.4 : 3.5}
                className="area-pt" style={{ animationDelay: `${160 + i * (data.length > 12 ? 22 : 95)}ms` }} />
            ))}
          </g>
          {hover !== null && (
            <>
              <line x1={x(hover)} x2={x(hover)} y1="8" y2={height - 22} className="cross" />
              <circle cx={x(hover)} cy={y(data[hover].value)} r="4" className="area-dot" />
            </>
          )}
        </svg>
      )}
      {hover !== null && <Tip x={x(hover)} width={width}><small>{data[hover].title}</small><b>{money(data[hover].value)}</b></Tip>}
    </div>
  )
}

/* series: [{name, color}]; data: [{label, title, values}] */
export function GroupedBars({ data, series, height = 210 }) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState(null)
  const max = niceMax(Math.max(...data.flatMap((d) => d.values), 1))
  const slot = (width - 48) / data.length
  const bar = Math.min(18, (slot - 16) / series.length)
  const x = (i) => 48 + slot * i + slot / 2
  const y = (v) => 8 + (1 - v / max) * (height - 30)
  return (
    <>
      <div className="legend">{series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>)}</div>
      <div className="chart" ref={ref}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={series.map((s) => s.name).join(' and ') + ' by month'}>
            <Axes width={width} height={height} max={max} labels={data.map((d) => d.label)} x={x} />
            {data.map((d, i) => (
              <g key={d.label} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
                <rect x={x(i) - slot / 2} y="0" width={slot} height={height} fill="transparent" />
                {d.values.map((v, k) => {
                  const left = x(i) - (series.length * bar + 2) / 2 + k * (bar + 2)
                  const h = y(0) - y(v)
                  const r = Math.min(4, h, bar / 2)
                  return h > 0 && <path key={k} className="bar-rect" style={{ animationDelay: `${i * 55 + k * 45}ms` }} fill={series[k].color} d={`M${left},${y(0)}V${y(v) + r}q0,${-r} ${r},${-r}h${bar - 2 * r}q${r},0 ${r},${r}V${y(0)}z`} />
                })}
              </g>
            ))}
          </svg>
        )}
        {hover !== null && (
          <Tip x={x(hover)} width={width}>
            <small>{data[hover].title}</small>
            {series.map((s, k) => <b key={s.name}><i style={{ background: s.color }} />{money(data[hover].values[k])}</b>)}
          </Tip>
        )}
      </div>
    </>
  )
}

/* slices: [{name, value}] */
export function Donut({ slices, unit }) {
  const [hover, setHover] = useState(null)
  const total = slices.reduce((s, x) => s + x.value, 0)
  const R = 62, C = 2 * Math.PI * R
  let start = 0
  const color = (s, i) => (s.name === 'Other' ? 'var(--muted)' : `var(--series-${i + 1})`)
  const shown = hover === null ? { name: 'Total ' + unit, value: total } : slices[hover]
  return (
    <>
      <div className="donut">
        <svg viewBox="0 0 160 160" width="170" height="170" role="img" aria-label={'Stock by dosage form'}>
          {slices.map((s, i) => {
            const length = total ? (s.value / total) * C : 0
            const offset = -start
            start += length
            return (
              <circle key={s.name} className="donut-slice" style={{ '--i': i }} cx="80" cy="80" r={R} fill="none" stroke={color(s, i)} strokeWidth={hover === i ? 22 : 18}
                opacity={hover !== null && hover !== i ? 0.5 : 1}
                strokeDasharray={`${Math.max(length - (slices.length > 1 ? 2 : 0), 0)} ${C}`} strokeDashoffset={offset} transform="rotate(-90 80 80)"
                onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} />
            )
          })}
        </svg>
        <div key={shown.name} className="donut-center"><small>{shown.name}</small><b>{shown.value.toLocaleString('en-IN')}</b></div>
      </div>
      <ul className="donut-legend">
        {slices.map((s, i) => (
          <li key={s.name}><i style={{ background: color(s, i) }} /><span>{s.name}</span><span>{s.value.toLocaleString('en-IN')}</span><b>{Math.round((s.value / total) * 100)}%</b></li>
        ))}
        {!slices.length && <li>No stock yet.</li>}
      </ul>
    </>
  )
}

export function HBars({ rows }) {
  const max = Math.max(...rows.map((r) => r.value), 1)
  return (
    <ul className="hbars">
      {rows.map((r, i) => (
        <li key={r.name} style={{ '--i': i }} title={`${r.name}: ${money(r.value)}, ${r.note}`}>
          <div><span>{r.name}</span><b>{money(r.value)}</b></div>
          <i><i style={{ width: (r.value / max) * 100 + '%' }} /></i>
          <small>{r.note}</small>
        </li>
      ))}
      {!rows.length && <li className="muted">No sales yet.</li>}
    </ul>
  )
}
