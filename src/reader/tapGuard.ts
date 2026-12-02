const MAX_TAP_MOVEMENT = 6

export function shouldIgnoreTap({
  selectedText,
  moved,
}: {
  selectedText: string
  moved: number
}): boolean {
  return selectedText.trim().length > 0 || moved > MAX_TAP_MOVEMENT
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target.isContentEditable ||
    target.getAttribute('contenteditable') === 'true'
  )
}

export function hasTextSelection(): boolean {
  return (window.getSelection()?.toString().trim().length ?? 0) > 0
}
