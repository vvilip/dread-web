import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { press, spring } from '../styles/motion'

interface Props {
  onClick: () => Promise<void>
  className?: string
  label?: string
  children: ReactNode
}

export function AsyncButton({ onClick, className = 'button', label, children }: Props) {
  const [busy, setBusy] = useState(false)

  async function run() {
    setBusy(true)
    try {
      await onClick()
    } finally {
      setBusy(false)
    }
  }

  return (
    <motion.button
      type="button"
      className={className}
      aria-label={label}
      disabled={busy}
      whileTap={press}
      transition={spring}
      onClick={() => void run()}
    >
      {children}
    </motion.button>
  )
}
