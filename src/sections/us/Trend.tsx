import { useId, useState } from 'react'
import { fromIsoDate } from '@/lib/dates'
import { CLOSENESS, compared, ENERGY, trend, type Week } from '@/lib/us'
import { Choice, cx, Fold } from '@/ui'
import styles from './us.module.css'

const W = 600
const H = 220
const PAD = { left: 8, right: 14, top: 12, bottom: 8 }
type What = 'closeness' | 'energy'
const WORDS = { closeness: CLOSENESS, energy: ENERGY }
const day = (iso: string) => fromIsoDate(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
const mark = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 1 })

/** One line for the two of you over time. Point or use the arrow keys to read a week. */
export function Trend({ weeks, explain }: { weeks: Week[]; explain?: boolean }) {
  const [what, setWhat] = useState<What>('closeness')
  const [at, setAt] = useState<number | null>(null)
  const id = useId()
  const points = trend(weeks, what).slice(-26)
  if (points.length < 3) {
    if (!explain) return null
    const left = 3 - points.length
    return <p className="tile body-m quiet">After {left} more {left === 1 ? 'week' : 'weeks'} that you both check in, you see how the two of you are doing over time.</p>
  }
  const x = (i: number) => PAD.left + (i / (points.length - 1)) * (W - PAD.left - PAD.right)
  const y = (v: number) => PAD.top + ((5 - v) / 4) * (H - PAD.top - PAD.bottom)
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join('')
  const shown = points[at ?? points.length - 1]!
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - box.left) / box.width) * W
    setAt(Math.max(0, Math.min(points.length - 1, Math.round(((px - PAD.left) / (W - PAD.left - PAD.right)) * (points.length - 1)))))
  }
  const key = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!step) return
    e.preventDefault()
    setAt((i) => Math.max(0, Math.min(points.length - 1, (i ?? points.length - 1) + step)))
  }
  const words = WORDS[what]
  return (
    <section className={cx('tile', styles.trend)} aria-labelledby={id}>
      <div className={styles.trendHead}>
        <h2 id={id} className="title-l">The two of you, over time</h2>
        <Choice<What> label="Show" hideLabel value={what} className={styles.what} onChange={(v) => { setWhat(v); setAt(null) }} options={[{ id: 'closeness', label: 'Closeness' }, { id: 'energy', label: 'Energy' }]} />
      </div>
      <p aria-live="polite">{at === null ? <span className="title-m">{compared(points, what)}</span>
        : <><span className="title-m">{words[Math.round(shown.value) - 1]}</span><span className="body-m quiet">, week of {day(shown.week)}</span></>}</p>
      <div className={styles.plot}>
        <span className="body-s quiet">{words[4]}</span>
        <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${what === 'closeness' ? 'Closeness' : 'Energy'} by week. Use the left and right arrow keys to read each week.`} tabIndex={0}
          onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)} onKeyDown={key} onBlur={() => setAt(null)}>
          {[1, 2, 3, 4, 5].map((v) => <line key={v} x1={0} x2={W} y1={y(v)} y2={y(v)} className={styles.grid} />)}
          {at !== null && <line x1={x(at)} x2={x(at)} y1={0} y2={H} className={styles.crosshair} />}
          <path d={`${line}L${x(points.length - 1)} ${y(1)}L${x(0)} ${y(1)}Z`} className={styles.area} />
          <path d={line} className={styles.line} />
          <circle cx={x(at ?? points.length - 1)} cy={y(shown.value)} r={7} className={styles.dot} />
        </svg>
        <span className="body-s quiet">{words[0]}</span>
      </div>
      <div className={styles.axis}><span className="body-s quiet">{day(points[0]!.week)}</span><span className="body-s quiet">{day(points.at(-1)!.week)}</span></div>
      <Fold quiet label="See the numbers" className={styles.table}>
        <table>
          <thead><tr><th scope="col">Week of</th><th scope="col">Middle of your two marks</th></tr></thead>
          <tbody>{[...points].reverse().map((p) => <tr key={p.week}><th scope="row">{day(p.week)}</th><td className="nums">{mark(p.value)}</td></tr>)}</tbody>
        </table>
      </Fold>
    </section>
  )
}
