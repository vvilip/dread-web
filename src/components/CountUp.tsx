import { animate, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'

interface Props {
  value: number
  format?: (value: number) => string
}

const defaultFormat = (value: number) => Math.round(value).toLocaleString('en-US')

export function CountUp({ value, format = defaultFormat }: Props) {
  const node = useRef<HTMLSpanElement>(null)
  const reduceMotion = useReducedMotion()
  const formatRef = useRef(format)

  useEffect(() => {
    formatRef.current = format
  }, [format])

  useEffect(() => {
    const element = node.current
    if (!element || reduceMotion) return
    const controls = animate(0, value, {
      duration: 0.6,
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (latest) => {
        element.textContent = formatRef.current(latest)
      },
      onComplete: () => {
        element.textContent = formatRef.current(value)
      },
    })
    return () => controls.stop()
  }, [value, reduceMotion])

  return <span ref={node}>{format(value)}</span>
}
