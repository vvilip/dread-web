const COVER_WIDTH = 480

function isEpub(file: File): boolean {
  return file.type === 'application/epub+zip' || file.name.toLowerCase().endsWith('.epub')
}

function canvasToJpeg(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.85))
}

async function renderPdfCover(file: File): Promise<Blob | null> {
  const { pdfjs } = await import('./pdf')
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  const pdf = await task.promise
  try {
    const page = await pdf.getPage(1)
    const base = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: COVER_WIDTH / base.width })
    const canvas = document.createElement('canvas')
    canvas.width = Math.floor(viewport.width)
    canvas.height = Math.floor(viewport.height)
    await page.render({ canvas, viewport }).promise
    return await canvasToJpeg(canvas)
  } finally {
    await task.destroy()
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })
}

async function renderEpubCover(file: File): Promise<Blob | null> {
  const { default: ePub } = await import('epubjs')
  const book = ePub(await file.arrayBuffer())
  try {
    await book.ready
    const url = await book.coverUrl()
    if (!url) return null
    const image = await loadImage(url)
    const canvas = document.createElement('canvas')
    canvas.width = COVER_WIDTH
    canvas.height = Math.round((image.naturalHeight / image.naturalWidth) * COVER_WIDTH)
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await canvasToJpeg(canvas)
  } finally {
    book.destroy()
  }
}

export async function renderCover(file: File): Promise<Blob | null> {
  try {
    return await (isEpub(file) ? renderEpubCover(file) : renderPdfCover(file))
  } catch {
    return null
  }
}
