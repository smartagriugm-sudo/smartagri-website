import { describe, expect, it } from 'vitest'
import { safeRedirect } from './redirects'

const BACKSLASH = String.fromCharCode(92)
const TAB = String.fromCharCode(9)
const NEWLINE = String.fromCharCode(10)

describe('safeRedirect', () => {
  it('keeps a path on this site', () => {
    expect(safeRedirect('/erp/alarms?x=1')).toBe('/erp/alarms?x=1')
  })
  it('refuses anything that a browser would read as another site', () => {
    const bad = ['https://evil.example', '//evil.example', `/${BACKSLASH}evil.example`, `/${TAB}/evil.example`, `/${NEWLINE}/evil.example`, 'evil', 42, undefined]
    for (const value of bad) expect(safeRedirect(value)).toBeUndefined()
  })
})
