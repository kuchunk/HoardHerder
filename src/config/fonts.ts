import '@fontsource/bebas-neue/latin-400.css'
import '@fontsource/bebas-neue/latin-ext-400.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-ext-400.css'
import '@fontsource/inter/latin-ext-600.css'
import '@fontsource/merriweather/latin-400.css'
import '@fontsource/merriweather/latin-700.css'
import '@fontsource/merriweather/latin-ext-400.css'
import '@fontsource/merriweather/latin-ext-700.css'
import '@fontsource/oswald/latin-500.css'
import '@fontsource/oswald/latin-ext-500.css'

/** Fonts shipped with the app, so they work offline. To add one, import its files above. */
export const FONT_STACKS: Record<string, string> = {
  System: 'system-ui, sans-serif',
  Inter: "'Inter', system-ui, sans-serif",
  Oswald: "'Oswald', system-ui, sans-serif",
  Merriweather: "'Merriweather', Georgia, serif",
  'Bebas Neue': "'Bebas Neue', system-ui, sans-serif",
}
