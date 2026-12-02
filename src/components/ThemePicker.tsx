import { motion } from 'motion/react'
import type { ThemePreference } from '../state/settings'
import { spring } from '../styles/motion'

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'sepia', label: 'Sepia' },
  { value: 'dark', label: 'Dark' },
]

interface Props {
  value: ThemePreference
  onChange: (value: ThemePreference) => void
  id?: string
}

export function ThemePicker({ value, onChange, id = 'theme' }: Props) {
  return (
    <div className="segmented" role="radiogroup" aria-label="Theme">
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          className="segmented__option"
          onClick={() => onChange(option.value)}
        >
          {value === option.value && (
            <motion.span
              layoutId={`${id}-thumb`}
              className="segmented__thumb"
              transition={spring}
            />
          )}
          <span className="segmented__label">{option.label}</span>
        </button>
      ))}
    </div>
  )
}
