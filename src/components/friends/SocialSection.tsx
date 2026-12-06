import { motion } from 'motion/react'
import { useId, type ReactNode } from 'react'
import { spring } from '../../styles/motion'

interface Props {
  title: string
  children: ReactNode
}

export function SocialSection({ title, children }: Props) {
  const id = useId()
  return (
    <motion.section
      className="stats-card social"
      aria-labelledby={id}
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring}
    >
      <div className="stats-card__head">
        <h2 id={id}>{title}</h2>
      </div>
      {children}
    </motion.section>
  )
}

export function SocialList({ children }: { children: ReactNode }) {
  return <ul className="social__list">{children}</ul>
}

interface RowProps {
  primary: ReactNode
  secondary?: string
  children?: ReactNode
}

export function SocialRow({ primary, secondary, children }: RowProps) {
  return (
    <li className="social__row">
      <span className="social__who">
        <strong>{primary}</strong>
        {secondary && <small>{secondary}</small>}
      </span>
      <div className="social__actions">{children}</div>
    </li>
  )
}
