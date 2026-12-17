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

export function selectedTextAt(target: EventTarget | null): string {
  // The book renders in an iframe, whose nodes are not instances of this window's Node.
  const node = target as Partial<Node> | null
  const doc = node?.ownerDocument ?? (node as Document | null)
  return doc?.getSelection?.()?.toString().trim() ?? ''
}
