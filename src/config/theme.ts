import type { AppConfig } from './config'
import { FONT_STACKS } from './fonts'

export function applyTheme(c: AppConfig, root: HTMLElement): void {
  const variables = {
    '--color-primary': c.colors.primary,
    '--color-secondary': c.colors.secondary,
    '--page': c.colors.background,
    '--text-primary': c.fontColors.primary,
    '--text-secondary': c.fontColors.secondary,
    '--font-primary': FONT_STACKS[c.fonts.primary],
    '--font-secondary': FONT_STACKS[c.fonts.secondary],
  }
  for (const [name, value] of Object.entries(variables)) root.style.setProperty(name, value)
  // Colors the strip behind the clock where the browser supports it.
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', c.colors.background)
}
