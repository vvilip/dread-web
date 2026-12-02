export function isBookFile(file: File): boolean {
  const name = file.name.toLowerCase()
  return (
    name.endsWith('.pdf') ||
    name.endsWith('.epub') ||
    file.type === 'application/pdf' ||
    file.type === 'application/epub+zip'
  )
}

export function titleFromFilename(name: string): string {
  return name
    .replace(/\.(pdf|epub)$/i, '')
    .replace(/[_]+/g, ' ')
    .trim()
}
