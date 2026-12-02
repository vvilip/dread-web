import { useCallback, useEffect, useRef, useState } from 'react'

export function useAutoHide(delay = 2800) {
  const [visible, setVisible] = useState(true)
  const [pinned, setPinned] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const schedule = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setVisible(false), delay)
  }, [delay])

  const show = useCallback(() => {
    setVisible(true)
    schedule()
  }, [schedule])

  const toggle = useCallback(() => {
    setVisible((current) => {
      if (!current) schedule()
      return !current
    })
  }, [schedule])

  useEffect(() => {
    if (pinned) {
      if (timer.current) clearTimeout(timer.current)
      return
    }
    schedule()
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [pinned, schedule])

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const edge = 96
      if (event.clientY < edge || event.clientY > window.innerHeight - edge) show()
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [show])

  return { visible: visible || pinned, show, toggle, setPinned }
}
