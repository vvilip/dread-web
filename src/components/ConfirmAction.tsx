import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { quick } from '../styles/motion'
import { AsyncButton } from './AsyncButton'

interface Props {
  label: string
  confirmLabel: string
  message: string
  onConfirm: () => Promise<void>
  className?: string
}

export function ConfirmAction({
  label,
  confirmLabel,
  message,
  onConfirm,
  className = 'button button--ghost-danger',
}: Props) {
  const [confirming, setConfirming] = useState(false)

  return (
    <AnimatePresence mode="wait" initial={false}>
      {confirming ? (
        <motion.div
          key="confirm"
          className="confirm"
          initial={{ opacity: 0, x: 8 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -8 }}
          transition={quick}
        >
          <span className="confirm__message">{message}</span>
          <AsyncButton className="button button--danger" onClick={onConfirm}>
            {confirmLabel}
          </AsyncButton>
          <button type="button" className="link-button" onClick={() => setConfirming(false)}>
            Cancel
          </button>
        </motion.div>
      ) : (
        <motion.button
          key="ask"
          type="button"
          className={className}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 8 }}
          transition={quick}
          onClick={() => setConfirming(true)}
        >
          {label}
        </motion.button>
      )}
    </AnimatePresence>
  )
}
