import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import type { MonthRow } from '../lib/report'
import { periodLabel, shortMonth, tl, tlShort } from '../lib/format'

/* Grafik paleti: kategorik 1. ve 2. slot (dataviz referans paleti, doğrulandı) */
const C_INCOME = 'var(--series-1)'
const C_EXPENSE = 'var(--series-2)'

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(300)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.floor(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

/** "Güzel" eksen adımları */
function niceTicks(min: number, max: number, count = 4) {
  if (max === min) max = min + 1
  const raw = (max - min) / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  const lo = Math.floor(min / step) * step
  const hi = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 100) / 100)
  return ticks
}

/** Üst köşeleri yuvarlatılmış, tabana oturan çubuk */
function barPath(x: number, y: number, w: number, h: number, r = 4) {
  if (h <= 0) return ''
  const rr = Math.min(r, w / 2, h)
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`
}

export function ChartCard({ title, sub, legend, table, children }: { title: string; sub?: ReactNode; legend?: ReactNode; table: ReactNode; children: ReactNode }) {
  const [asTable, setAsTable] = useState(false)
  return (
    <section className="card viz-card">
      <div className="viz-head">
        <div>
          <h2>{title}</h2>
          {sub && <div className="muted small">{sub}</div>}
        </div>
        <div className="viz-toggle" role="group" aria-label="Görünüm">
          <button className={!asTable ? 'on' : ''} onClick={() => setAsTable(false)}>Grafik</button>
          <button className={asTable ? 'on' : ''} onClick={() => setAsTable(true)}>Tablo</button>
        </div>
      </div>
      {!asTable && legend}
      {asTable ? <div className="viz-table">{table}</div> : children}
    </section>
  )
}

export function Legend({ items }: { items: [string, string][] }) {
  return (
    <div className="viz-legend">
      {items.map(([label, color]) => (
        <span key={label}>
          <i style={{ background: color }} /> {label}
        </span>
      ))}
    </div>
  )
}

/* ------------ Aylık gelir / gider (gruplu çubuk) ------------ */

export function IncomeExpenseChart({ rows, height = 260 }: { rows: MonthRow[]; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const pad = { l: 64, r: 12, t: 10, b: 28 }
  const iw = width - pad.l - pad.r
  const ih = height - pad.t - pad.b
  const max = Math.max(1, ...rows.flatMap((r) => [r.income, r.expense]))
  const ticks = niceTicks(0, max)
  const top = ticks[ticks.length - 1]
  const y = (v: number) => pad.t + ih - (v / top) * ih
  const band = iw / rows.length
  const gap = 2
  const bw = Math.max(3, Math.min(22, (band * 0.7 - gap) / 2))
  const every = width < 520 ? 2 : 1
  const h = hover !== null ? rows[hover] : null

  return (
    <div ref={ref} className="viz-wrap" onMouseLeave={() => setHover(null)}>
      <svg width={width} height={height} role="img" aria-label="Aylık gelir ve gider grafiği">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} className={t === 0 ? 'viz-base' : 'viz-grid'} />
            <text x={pad.l - 8} y={y(t)} className="viz-axis" textAnchor="end" dominantBaseline="middle">{tlShort(t)}</text>
          </g>
        ))}
        {rows.map((r, i) => {
          const cx = pad.l + band * i + band / 2
          return (
            <g key={r.period}>
              {hover === i && <rect x={pad.l + band * i} y={pad.t} width={band} height={ih} className="viz-hoverband" />}
              <path d={barPath(cx - bw - gap / 2, y(r.income), bw, y(0) - y(r.income))} fill={C_INCOME} />
              <path d={barPath(cx + gap / 2, y(r.expense), bw, y(0) - y(r.expense))} fill={C_EXPENSE} />
              {i % every === (rows.length - 1) % every && (
                <text x={cx} y={height - 8} className="viz-axis" textAnchor="middle">{shortMonth(r.period)}</text>
              )}
              <rect x={pad.l + band * i} y={pad.t} width={band} height={ih} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
            </g>
          )
        })}
      </svg>
      {h && hover !== null && (
        <Tooltip x={pad.l + band * hover + band / 2} width={width}>
          <strong>{periodLabel(h.period)}</strong>
          <TipRow color={C_INCOME} label="Gelir (tahsilat)" value={tl(h.income)} />
          <TipRow color={C_EXPENSE} label="Gider" value={tl(h.expense)} />
          <div className="viz-tip-sep" />
          <TipRow label="Net" value={tl(h.income - h.expense)} />
        </Tooltip>
      )}
    </div>
  )
}

export function IncomeExpenseTable({ rows }: { rows: MonthRow[] }) {
  return (
    <table>
      <thead>
        <tr><th>Dönem</th><th className="num">Gelir</th><th className="num">Gider</th><th className="num">Net</th><th className="num">Ay sonu kasa</th></tr>
      </thead>
      <tbody>
        {[...rows].reverse().map((r) => (
          <tr key={r.period}>
            <td>{periodLabel(r.period)}</td>
            <td className="num">{tl(r.income)}</td>
            <td className="num">{tl(r.expense)}</td>
            <td className="num">{tl(r.income - r.expense)}</td>
            <td className="num"><b>{tl(r.balance)}</b></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/* ------------ Kasa bakiyesi (çizgi) ------------ */

export function BalanceChart({ rows, height = 220 }: { rows: MonthRow[]; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const pad = { l: 64, r: 16, t: 14, b: 28 }
  const iw = width - pad.l - pad.r
  const ih = height - pad.t - pad.b
  const vals = rows.map((r) => r.balance)
  const ticks = niceTicks(Math.min(0, ...vals), Math.max(1, ...vals))
  const lo = ticks[0]
  const hi = ticks[ticks.length - 1]
  const y = (v: number) => pad.t + ih - ((v - lo) / (hi - lo)) * ih
  const x = (i: number) => pad.l + (rows.length === 1 ? iw / 2 : (iw * i) / (rows.length - 1))
  const line = rows.map((r, i) => `${i ? 'L' : 'M'}${x(i)},${y(r.balance)}`).join('')
  const area = `${line}L${x(rows.length - 1)},${y(Math.max(lo, 0))}L${x(0)},${y(Math.max(lo, 0))}Z`
  const every = width < 520 ? 2 : 1
  const h = hover !== null ? rows[hover] : null

  const onMove = (e: MouseEvent<SVGRectElement>) => {
    const bx = e.currentTarget.getBoundingClientRect()
    const rel = (e.clientX - bx.left) / bx.width
    setHover(Math.max(0, Math.min(rows.length - 1, Math.round(rel * (rows.length - 1)))))
  }

  return (
    <div ref={ref} className="viz-wrap" onMouseLeave={() => setHover(null)}>
      <svg width={width} height={height} role="img" aria-label="Kasa bakiyesi grafiği">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} className={t === 0 ? 'viz-base' : 'viz-grid'} />
            <text x={pad.l - 8} y={y(t)} className="viz-axis" textAnchor="end" dominantBaseline="middle">{tlShort(t)}</text>
          </g>
        ))}
        <path d={area} fill={C_INCOME} opacity={0.08} />
        <path d={line} fill="none" stroke={C_INCOME} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {rows.map((r, i) =>
          i % every === (rows.length - 1) % every ? (
            <text key={r.period} x={x(i)} y={height - 8} className="viz-axis" textAnchor="middle">{shortMonth(r.period)}</text>
          ) : null,
        )}
        {/* son değer: seçici doğrudan etiket */}
        <circle cx={x(rows.length - 1)} cy={y(vals[vals.length - 1])} r={4} fill={C_INCOME} stroke="var(--surface-1)" strokeWidth={2} />
        {h && hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} className="viz-cross" />
            <circle cx={x(hover)} cy={y(h.balance)} r={5} fill={C_INCOME} stroke="var(--surface-1)" strokeWidth={2} />
          </g>
        )}
        <rect x={pad.l} y={pad.t} width={iw} height={ih} fill="transparent" onMouseMove={onMove} onClick={onMove} />
      </svg>
      {h && hover !== null && (
        <Tooltip x={x(hover)} width={width}>
          <strong>{periodLabel(h.period)} sonu</strong>
          <TipRow color={C_INCOME} label="Kasa bakiyesi" value={tl(h.balance)} />
        </Tooltip>
      )}
    </div>
  )
}

/* ------------ Gider dağılımı (yatay çubuk) ------------ */

export function CategoryBars({ items }: { items: { label: string; value: number }[] }) {
  const total = items.reduce((s, x) => s + x.value, 0)
  const max = Math.max(1, ...items.map((x) => x.value))
  const [hover, setHover] = useState<string | null>(null)
  if (!items.length) return <div className="empty">Bu dönemde gider yok.</div>
  return (
    <div className="viz-hbars">
      {items.map((x) => (
        <div
          key={x.label}
          className={`viz-hbar ${hover === x.label ? 'on' : ''}`}
          onMouseEnter={() => setHover(x.label)}
          onMouseLeave={() => setHover(null)}
          title={`${x.label}: ${tl(x.value)} (%${Math.round((x.value / total) * 100)})`}
        >
          <span className="viz-hbar-label">{x.label}</span>
          <span className="viz-hbar-track">
            <i style={{ width: `${(x.value / max) * 100}%` }} />
          </span>
          <span className="viz-hbar-val">
            {tl(x.value)} <em>%{Math.round((x.value / total) * 100)}</em>
          </span>
        </div>
      ))}
    </div>
  )
}

export function CategoryTable({ items }: { items: { label: string; value: number }[] }) {
  const total = items.reduce((s, x) => s + x.value, 0)
  return (
    <table>
      <thead><tr><th>Kategori</th><th className="num">Tutar</th><th className="num">Pay</th></tr></thead>
      <tbody>
        {items.map((x) => (
          <tr key={x.label}><td>{x.label}</td><td className="num">{tl(x.value)}</td><td className="num">%{total ? Math.round((x.value / total) * 100) : 0}</td></tr>
        ))}
        <tr><td><b>Toplam</b></td><td className="num"><b>{tl(total)}</b></td><td /></tr>
      </tbody>
    </table>
  )
}

/* ------------ Tooltip ------------ */

function Tooltip({ x, width, children }: { x: number; width: number; children: ReactNode }) {
  const left = Math.min(Math.max(x, 90), width - 90)
  return (
    <div className="viz-tip" style={{ left }}>
      {children}
    </div>
  )
}

function TipRow({ color, label, value }: { color?: string; label: string; value: string }) {
  return (
    <div className="viz-tip-row">
      <span>{color && <i style={{ background: color }} />}{label}</span>
      <b>{value}</b>
    </div>
  )
}
