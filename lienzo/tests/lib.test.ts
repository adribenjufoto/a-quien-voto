import { describe, expect, it } from 'vitest'
import { parseYouTubeId } from '../src/lib/youtube'
import { computeSnap, rectEdgePoint } from '../src/lib/geometry'
import { htmlToText } from '../src/lib/text'
import { computeRects, COLUMN } from '../src/canvas/layout'
import { makeElement } from '../src/model/factory'

describe('lib', () => {
  it('parses YouTube URLs', () => {
    expect(parseYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10')).toBe('dQw4w9WgXcQ')
    expect(parseYouTubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(parseYouTubeId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(parseYouTubeId('https://example.com/watch?v=dQw4w9WgXcQ')).toBeNull()
  })
  it('snaps to aligned edges', () => {
    const r = computeSnap({ x: 103, y: 50, w: 100, h: 40 }, [{ x: 100, y: 300, w: 100, h: 40 }], 6)
    expect(r.dx).toBe(-3)
    expect(r.guides.some((g) => g.axis === 'x')).toBe(true)
  })
  it('computes rect edge points', () => {
    expect(rectEdgePoint({ x: 0, y: 0, w: 100, h: 100 }, 500, 50, 0)).toEqual({ x: 100, y: 50 })
  })
  it('extracts text from html', () => {
    expect(htmlToText('<p>Hola &amp; adiós</p><p>dos</p>')).toBe('Hola & adiós\ndos')
  })
  it('stacks column children', () => {
    const col = makeElement('column', 'b', 100, 100)
    const a = makeElement('note', 'b', 0, 0, {}, { parentId: col.id, order: 0 })
    const b = makeElement('note', 'b', 0, 0, {}, { parentId: col.id, order: 1 })
    const rects = computeRects({ [col.id]: col, [a.id]: a, [b.id]: b }, { [a.id]: { w: 280, h: 50 }, [b.id]: { w: 280, h: 70 } })
    expect(rects.get(a.id)!.y).toBe(100 + COLUMN.header + COLUMN.pad)
    expect(rects.get(b.id)!.y).toBe(100 + COLUMN.header + COLUMN.pad + 50 + COLUMN.gap)
  })
})
