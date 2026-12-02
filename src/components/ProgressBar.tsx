import { motion } from 'motion/react'
import { softSpring } from '../styles/motion'

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const clamped = Math.min(1, Math.max(0, value))
  return (
    <div
      className="progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
    >
      <motion.div
        className="progress__fill"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: clamped }}
        transition={softSpring}
      />
    </div>
  )
}
