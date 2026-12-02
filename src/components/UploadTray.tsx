import { AnimatePresence, motion } from 'motion/react'
import { spring } from '../styles/motion'
import { ProgressBar } from './ProgressBar'

export interface UploadItem {
  id: number
  name: string
  progress: number
  status: 'preparing' | 'uploading' | 'done' | 'failed'
  error?: string
}

const STATUS_TEXT: Record<UploadItem['status'], string> = {
  preparing: 'Preparing cover…',
  uploading: 'Uploading',
  done: 'Added',
  failed: 'Failed',
}

export function UploadTray({ items }: { items: UploadItem[] }) {
  return (
    <div className="upload-tray" aria-live="polite">
      <AnimatePresence>
        {items.map((item) => (
          <motion.div
            key={item.id}
            layout
            className={`upload upload--${item.status}`}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24, transition: { duration: 0.18 } }}
            transition={spring}
          >
            <div className="upload__row">
              <span className="upload__name">{item.name}</span>
              <span className="upload__status">
                {item.status === 'uploading'
                  ? `${Math.round(item.progress * 100)}%`
                  : (item.error ?? STATUS_TEXT[item.status])}
              </span>
            </div>
            <ProgressBar value={item.status === 'done' ? 1 : item.progress} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
