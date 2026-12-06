import type { PDFDocumentProxy } from 'pdfjs-dist'
import { useEffect, useState } from 'react'
import { pdfjs } from '../lib/pdf'

export function usePdf(data: ArrayBuffer) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null)
  useEffect(() => {
    let active = true
    const task = pdfjs.getDocument({ data: new Uint8Array(data.slice(0)) })
    task.promise.then(
      (doc) => active && setPdf(doc),
      (error: unknown) => {
        if (active) throw error
      },
    )
    return () => {
      active = false
      void task.destroy()
    }
  }, [data])
  return pdf
}
