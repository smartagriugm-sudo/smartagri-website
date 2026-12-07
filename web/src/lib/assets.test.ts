import { describe, expect, it } from 'vitest'
import { galleryThumb } from './assets'

describe('galleryThumb', () => {
  it('points a gallery photo at its 800px copy', () => {
    expect(galleryThumb('/brand/uploads/gallery/a/b-1.webp')).toBe('/brand/uploads/gallery/a/b-1.thumb.webp')
  })
  it('leaves other images alone', () => {
    expect(galleryThumb('/brand/hero.webp')).toBe('/brand/hero.webp')
    expect(galleryThumb('/brand/uploads/gallery/a/b.jpg')).toBe('/brand/uploads/gallery/a/b.jpg')
  })
})
