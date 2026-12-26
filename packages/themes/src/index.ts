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
    surface: '#EDF1F5',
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
    surface: '#E8EFF7',
    muted: '#BFCCDC',
    background: '#FFFFFF',
    foreground: '#1F2937',
  },
})

export const versoWarm = defineTheme({
  name: 'verso-warm',
  colors: {
    primary: '#9F4A1F',
    secondary: '#E8B26A',
    classic: '#FAF6F1',
    accent: '#2F7A6A',
    surface: '#F5EADE',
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
    surface: '#EFEFED',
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
    secondary: '#5F9068',
    classic: '#F0EAD2',
    accent: '#C4532F',
    surface: '#EDE8D2',
    muted: '#B3BA98',
    background: '#F7F3E3',
    foreground: '#1F2E27',
  },
})

// Dark: hot magenta and electric cyan on a near-black page.
export const versoNeon = defineTheme({
  name: 'verso-neon',
  colors: {
    primary: '#FF3D91',
    secondary: '#00E5FF',
    classic: '#080A17',
    accent: '#C7FF3D',
    surface: '#1D2347',
    muted: '#5C6688',
    background: '#080A17',
    foreground: '#E8F4FF',
  },
})

// Dark: rust red and dust pink on deep ochre.
export const versoMars = defineTheme({
  name: 'verso-mars',
  colors: {
    primary: '#E86A4A',
    secondary: '#F5A582',
    classic: '#150B07',
    accent: '#F2C94C',
    surface: '#38211A',
    muted: '#7A4A3A',
    background: '#150B07',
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
