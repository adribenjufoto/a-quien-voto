// Muted, paper-like accent palette (label colours for cards / lines).
export const ACCENTS: { id: string; name: string; hex: string }[] = [
  { id: 'sand', name: 'Arena', hex: '#e8b04b' },
  { id: 'coral', name: 'Coral', hex: '#e07a5f' },
  { id: 'rose', name: 'Rosa', hex: '#d67ba8' },
  { id: 'violet', name: 'Violeta', hex: '#9a86d6' },
  { id: 'sky', name: 'Cielo', hex: '#5fa8d3' },
  { id: 'sage', name: 'Salvia', hex: '#7fb08a' },
  { id: 'olive', name: 'Oliva', hex: '#a3a65b' },
  { id: 'slate', name: 'Pizarra', hex: '#7d8590' },
]

export const accentHex = (id: string | null | undefined): string | null =>
  id ? (ACCENTS.find((a) => a.id === id)?.hex ?? (id.startsWith('#') ? id : null)) : null
