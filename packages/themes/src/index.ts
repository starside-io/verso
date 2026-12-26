import { defineTheme } from '@starside-io/verso-runtime'

// Strategy-consulting look: white page, deep navy type, square corners, and a
// single teal accent kept for the one thing the reader should notice.
export const versoExecutive = defineTheme({
  name: 'verso-executive',
  colors: {
    primary: '#0B2545',
    secondary: '#5B7C99',
    classic: '#FFFFFF',
    accent: '#0F8B8D',
    surface: '#F2F5F8',
    muted: '#C5D0DB',
    background: '#FFFFFF',
    foreground: '#1E2A38',
  },
  radius: 0,
})

export const versoSlate = defineTheme({
  name: 'verso-slate',
  colors: {
    primary: '#1A3C6E',
    secondary: '#4A90D9',
    classic: '#F4F4F4',
    accent: '#E8A23C',
    surface: '#EDF2F8',
    muted: '#BFCCDC',
    background: '#FFFFFF',
    foreground: '#1F2937',
  },
})

export const versoWarm = defineTheme({
  name: 'verso-warm',
  colors: {
    primary: '#A84F22',
    secondary: '#E8B26A',
    classic: '#FAF6F1',
    accent: '#2F7A6A',
    surface: '#F3EAE0',
    muted: '#DCC9B4',
    background: '#FDFAF6',
    foreground: '#33281F',
  },
})

export const versoMono = defineTheme({
  name: 'verso-mono',
  colors: {
    primary: '#1C1C1C',
    secondary: '#6B6B6B',
    classic: '#FFFFFF',
    accent: '#E63946',
    surface: '#F3F3F2',
    muted: '#C9C9C6',
    background: '#FFFFFF',
    foreground: '#1C1C1C',
  },
  radius: 0,
})

export const versoForest = defineTheme({
  name: 'verso-forest',
  colors: {
    primary: '#2C5F4A',
    secondary: '#7CA982',
    classic: '#F0EAD2',
    accent: '#C4532F',
    surface: '#E9E4CD',
    muted: '#BFC4A8',
    background: '#F7F3E3',
    foreground: '#1F2E27',
  },
})

// Dark: hot magenta and electric cyan on a near-black page.
export const versoNeon = defineTheme({
  name: 'verso-neon',
  colors: {
    primary: '#FF2E88',
    secondary: '#00E5FF',
    classic: '#0B0E1F',
    accent: '#C7FF3D',
    surface: '#161B33',
    muted: '#5C6688',
    background: '#0B0E1F',
    foreground: '#E8F4FF',
  },
})

// Dark: rust red and dust pink on deep ochre.
export const versoMars = defineTheme({
  name: 'verso-mars',
  colors: {
    primary: '#E86A4A',
    secondary: '#F5A582',
    classic: '#1A0E0A',
    accent: '#F2C94C',
    surface: '#2B1812',
    muted: '#7A4A3A',
    background: '#1A0E0A',
    foreground: '#F5E6DD',
  },
})

export const builtInThemes = [
  versoSlate,
  versoExecutive,
  versoWarm,
  versoMono,
  versoForest,
  versoNeon,
  versoMars,
]
