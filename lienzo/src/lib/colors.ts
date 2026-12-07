// Mineral accent palette: woods, clay, stone (label colours for cards / lines).
export const ACCENTS: { id: string; name: string; hex: string }[] = [
  { id: 'sand', name: 'Arce', hex: '#d4b27f' },
  { id: 'coral', name: 'Terracota', hex: '#b4684a' },
  { id: 'rose', name: 'Arcilla', hex: '#c3958a' },
  { id: 'violet', name: 'Lavanda', hex: '#8a85a3' },
  { id: 'sky', name: 'Acero', hex: '#7b95a6' },
  { id: 'sage', name: 'Salvia', hex: '#8b9a7c' },
  { id: 'olive', name: 'Oliva', hex: '#9c9161' },
  { id: 'slate', name: 'Pizarra', hex: '#6d6e72' },
]

export const accentHex = (id: string | null | undefined): string | null =>
  id ? (ACCENTS.find((a) => a.id === id)?.hex ?? (id.startsWith('#') ? id : null)) : null
