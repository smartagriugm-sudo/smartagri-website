import { describe, expect, it } from 'vitest'
import { dataErrorKind, dataErrorText } from './agrosphere-errors'

describe('dataErrorKind', () => {
  it('reads a dropped connection as network', () => {
    expect(dataErrorKind('TypeError: Failed to fetch')).toBe('network')
    expect(dataErrorKind('Load failed')).toBe('network')
  })
  it('reads an expired or refused session as session', () => {
    expect(dataErrorKind('JWT expired')).toBe('session')
    expect(dataErrorKind('permission denied for function x')).toBe('session')
  })
  it('reads missing rules as setup', () => {
    expect(dataErrorKind('Could not find the function public.agro_my_apps without parameters in the schema cache')).toBe('setup')
    expect(dataErrorKind('Sign-in is not configured on this deployment.')).toBe('setup')
    expect(dataErrorKind('permission denied for table edge_site')).toBe('setup')
  })
  it('falls back to other', () => {
    expect(dataErrorKind('something odd')).toBe('other')
  })
})

describe('dataErrorText', () => {
  it('speaks the chosen language and never repeats the raw message', () => {
    const raw = 'TypeError: Failed to fetch'
    expect(dataErrorText(raw, 'id')).toMatch(/Koneksi/)
    expect(dataErrorText(raw, 'en')).toMatch(/connection/)
    expect(dataErrorText(raw, 'en')).not.toContain(raw)
  })
})
