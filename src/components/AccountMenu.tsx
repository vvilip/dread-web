import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useSettings, type ThemePreference } from '../state/settings'
import { press, spring } from '../styles/motion'
import { Icon } from './Icon'
import { ThemePicker } from './ThemePicker'

interface Props {
  username: string
  onSignOut: () => void
}

export function AccountMenu({ username, onSignOut }: Props) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const { theme, setTheme } = useSettings()

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="menu" ref={root}>
      <motion.button
        type="button"
        className="icon-button"
        aria-label="Account and settings"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        whileTap={press}
      >
        <Icon name="user" />
      </motion.button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="menu__panel"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.12 } }}
            transition={spring}
          >
            <p className="menu__user">Signed in as {username}</p>
            <ThemePicker value={theme} onChange={(value: ThemePreference) => setTheme(value)} />
            <Link to="/friends" className="menu__item" onClick={() => setOpen(false)}>
              Friends
            </Link>
            <Link to="/quotes" className="menu__item" onClick={() => setOpen(false)}>
              Quotes
            </Link>
            <Link to="/stats" className="menu__item" onClick={() => setOpen(false)}>
              Reading stats
            </Link>
            <button type="button" className="menu__item" onClick={onSignOut}>
              Sign out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
