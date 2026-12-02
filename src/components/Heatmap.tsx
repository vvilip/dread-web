import { motion, useReducedMotion } from 'motion/react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { dayLabel, heatmapWeeks, monthLabels, type HeatCell } from '../lib/stats'
import type { StatsDay } from '../lib/types'

const WEEKDAYS = ['Mon', '', 'Wed', '', 'Fri', '', '']

interface Tip {
  text: string
  x: number
  y: number
}

export function Heatmap({ days, today }: { days: StatsDay[]; today?: Date }) {
  const weeks = useMemo(() => heatmapWeeks(days, today), [days, today])
  const months = useMemo(
    () =>
      monthLabels(weeks).filter(
        (month, index, all) => (all[index + 1]?.index ?? Infinity) - month.index >= 3,
      ),
    [weeks],
  )
  const scroller = useRef<HTMLDivElement>(null)
  const reduceMotion = useReducedMotion()
  const [tip, setTip] = useState<Tip | null>(null)

  useLayoutEffect(() => {
    const element = scroller.current
    if (!element) return
    const toNewest = () => {
      element.scrollLeft = element.scrollWidth
    }
    toNewest()
    window.addEventListener('resize', toNewest)
    return () => window.removeEventListener('resize', toNewest)
  }, [weeks])

  function show(cell: HeatCell, target: HTMLElement) {
    const host = scroller.current?.parentElement
    if (!host) return
    const box = target.getBoundingClientRect()
    const origin = host.getBoundingClientRect()
    setTip({
      text: dayLabel(cell),
      x: box.left - origin.left + box.width / 2,
      y: box.top - origin.top,
    })
  }

  return (
    <figure className="heatmap" aria-label="Pages read per day">
      <div className="heatmap__scroller" ref={scroller}>
        <div className="heatmap__grid">
          <div className="heatmap__months" aria-hidden="true">
            {months.map((month) => (
              <span
                key={`${month.index}-${month.label}`}
                style={{ gridColumnStart: month.index + 2 }}
              >
                {month.label}
              </span>
            ))}
          </div>
          <div className="heatmap__weekdays" aria-hidden="true">
            {WEEKDAYS.map((label, index) => (
              <span key={index}>{label}</span>
            ))}
          </div>
          {weeks.map((week, weekIndex) => (
            <motion.div
              key={week[0]?.date ?? weekIndex}
              className="heatmap__week"
              initial={reduceMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: reduceMotion ? 0 : weekIndex * 0.008 }}
            >
              {week.map((cell, dayIndex) =>
                cell ? (
                  <span
                    key={cell.date}
                    className="heatmap__cell"
                    data-level={cell.level}
                    aria-label={dayLabel(cell)}
                    role="img"
                    onPointerEnter={(event) => show(cell, event.currentTarget)}
                    onPointerLeave={() => setTip(null)}
                  />
                ) : (
                  <span key={`empty-${dayIndex}`} className="heatmap__cell heatmap__cell--future" />
                ),
              )}
            </motion.div>
          ))}
        </div>
      </div>
      {tip && (
        <motion.div
          className="heatmap__tip"
          style={{ left: tip.x, top: tip.y }}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.12 }}
          role="tooltip"
        >
          {tip.text}
        </motion.div>
      )}
      <figcaption className="heatmap__legend">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((level) => (
          <span key={level} className="heatmap__cell" data-level={level} aria-hidden="true" />
        ))}
        <span>More</span>
      </figcaption>
    </figure>
  )
}
