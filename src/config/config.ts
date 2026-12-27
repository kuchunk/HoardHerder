import type { Store } from '../storage/store'
import { FONT_STACKS } from './fonts'

export interface AppConfig {
  header: string
  subHeader: string
  description: string
  colors: { primary: string; secondary: string; background: string }
  fontColors: { primary: string; secondary: string }
  fontOptions: string[]
  fonts: { primary: string; secondary: string }
}

export const DEFAULT_CONFIG: AppConfig = {
  header: 'Hoard Herder',
  subHeader: 'My vinyl collection',
  description: '',
  colors: { primary: '#12057E', secondary: '#FF00A7', background: '#0B0633' },
  fontColors: { primary: '#FFF400', secondary: '#FFFFFF' },
  fontOptions: ['System', 'Inter', 'Oswald', 'Merriweather', 'Bebas Neue', 'Righteous', 'DM Sans', 'Anton', 'Work Sans', 'Abril Fatface', 'Lora', 'Nunito', 'Shrikhand'],
  fonts: { primary: 'Inter', secondary: 'Oswald' },
}

const TIMEOUT_MS = 8_000

type Loose = Record<string, unknown>

function isObject(value: unknown): value is Loose {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Fills anything missing or invalid with its default, so a typo cannot break the app. */
export function parseConfig(raw: unknown): AppConfig {
  const source = isObject(raw) ? raw : {}
  const d = DEFAULT_CONFIG
  const text = (key: 'header' | 'subHeader' | 'description') => {
    const value = source[key]
    return typeof value === 'string' ? value : d[key]
  }
  const pair = (key: 'colors' | 'fontColors' | 'fonts', valid: (v: string) => boolean) => {
    const given = isObject(source[key]) ? source[key] : {}
    const pick = (slot: 'primary' | 'secondary') => {
      const value = given[slot]
      return typeof value === 'string' && valid(value) ? value : d[key][slot]
    }
    return { primary: pick('primary'), secondary: pick('secondary') }
  }
  const isColor = (v: string) => /^#[0-9a-f]{6}$/i.test(v)
  const given = isObject(source.colors) ? source.colors.background : undefined
  const background = typeof given === 'string' && isColor(given) ? given : d.colors.background
  const offered = Array.isArray(source.fontOptions)
    ? source.fontOptions.filter((v): v is string => typeof v === 'string' && Object.hasOwn(FONT_STACKS, v))
    : []
  const fontOptions = offered.length > 0 ? offered : d.fontOptions
  return {
    header: text('header'),
    subHeader: text('subHeader'),
    description: text('description'),
    colors: { ...pair('colors', isColor), background },
    fontColors: pair('fontColors', isColor),
    fontOptions,
    fonts: pair('fonts', v => fontOptions.includes(v)),
  }
}

export async function cachedConfig(store: Store): Promise<AppConfig> {
  return parseConfig(await store.getMeta('config').catch(() => undefined))
}

/** Returns undefined, leaving the cached copy alone, when no usable config could be fetched. */
export async function refreshConfig(store: Store, fetchImpl: typeof fetch = (i, o) => fetch(i, o)): Promise<AppConfig | undefined> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const response = await fetchImpl(`${import.meta.env.BASE_URL}config/app.config.json`, {
      cache: 'no-store',
      signal: controller.signal,
    })
    if (!response.ok) return undefined
    const raw: unknown = await response.json()
    if (!isObject(raw)) return undefined
    await store.setMeta('config', raw)
    return parseConfig(raw)
  } catch {
    return undefined
  } finally {
    clearTimeout(timer)
  }
}
