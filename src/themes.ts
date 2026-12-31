export interface Palette {
  paper: string
  ink: string
  primary: string
  secondary: string
  highlight: string
}

function palette(
  paper: string,
  ink: string,
  primary: string,
  secondary: string,
  highlight: string,
): Palette {
  return { paper, ink, primary, secondary, highlight }
}

// The order doubles as a light/dark running order for unthemed recaps.
export const themes = {
  saffron: palette('#ffbb29', '#291326', '#ee3d19', '#891a43', '#fff1af'),
  ultramarine: palette('#1727b9', '#f2faff', '#59fcfb', '#ad9bff', '#fe78c6'),
  ice: palette('#dffaff', '#10215c', '#1764fe', '#7b48db', '#24d7d2'),
  canopy: palette('#072d23', '#f3ffc5', '#38e391', '#ffbc47', '#e1ff57'),
  sorbet: palette('#ffc4d4', '#450e24', '#ea244a', '#ff7414', '#fff4cc'),
  carbon: palette('#171716', '#f6f2e7', '#ff5533', '#aeaaa1', '#ffdf61'),
  matcha: palette('#c5ef74', '#172d16', '#00875a', '#e55531', '#fff9c9'),
  nocturne: palette('#100931', '#eeeaff', '#a187ff', '#4640e5', '#6bfdf1'),
  silver: palette('#e0e0e0', '#171717', '#595959', '#999999', '#ffffff'),
  cabaret: palette('#520932', '#ffeaca', '#ff4488', '#fb803a', '#ffe45f'),
  linen: palette('#f4ead2', '#2b1d16', '#db4021', '#175c43', '#ffb911'),
  jungle: palette('#124632', '#ffefbf', '#c2ec42', '#ff8257', '#fff689'),
  poppy: palette('#ff5735', '#290f12', '#7a0e2e', '#ffb6cd', '#fff1b7'),
  lagoon: palette('#003a50', '#dafdfb', '#00f2b1', '#49a1ff', '#bd9dff'),
  periwinkle: palette('#c5c6ff', '#241057', '#5133f2', '#ad368b', '#5df8ff'),
  plum: palette('#321538', '#ffebfd', '#e586ff', '#ff495d', '#ffe27b'),
  mint: palette('#a3f6cc', '#062d25', '#007452', '#f74651', '#ffffd7'),
  roast: palette('#3d1b11', '#ffeecd', '#fc9048', '#e74e2c', '#ffe16f'),
  orchid: palette('#efbbfa', '#331138', '#922285', '#f94337', '#fff38e'),
  laser: palette('#10131e', '#fcfaff', '#ff2e95', '#3463ff', '#56f9ff'),
  glacier: palette('#6df4fa', '#001e39', '#007db7', '#5f30b9', '#e6fdff'),
  graphite: palette('#222320', '#fff5dc', '#ffdf28', '#b0c39b', '#fffdf3'),
  melon: palette('#ffac86', '#382018', '#d62247', '#6e2441', '#fffaaf'),
  classic: palette('#201021', '#fff1f6', '#e0ff51', '#ff5128', '#ff8fc4'),
}

export type ThemeName = keyof typeof themes
export type Theme = 'auto' | ThemeName | ThemeName[] | Palette
export const themeNames = Object.keys(themes) as ThemeName[]

function rgb(hex: string) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
}

export function mix(from: string, to: string, amount: number) {
  const k = Math.max(0, Math.min(1, amount))
  const end = rgb(to)

  return (
    '#' +
    rgb(from)
      .map((v, i) =>
        Math.round(v + (end[i] - v) * k)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

function luminance(color: string) {
  const [r, g, b] = rgb(color)
    .map((x) => x / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))

  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string) {
  const x = luminance(a) + 0.05
  const y = luminance(b) + 0.05

  return Math.max(x / y, y / x)
}

function named(name: ThemeName) {
  if (typeof name !== 'string' || !Object.hasOwn(themes, name)) {
    throw new Error('Unknown theme. Choose auto or ' + themeNames.join(', '))
  }

  return themes[name]
}

export function resolveTheme(theme: Theme = 'auto', index = 0): Palette {
  if (theme === 'auto') {
    return named(themeNames[index % themeNames.length])
  }

  if (Array.isArray(theme)) {
    if (!theme.length) {
      throw new Error('A theme list needs at least one name.')
    }

    return theme.map(named)[index % theme.length]
  }

  if (typeof theme === 'string') {
    const base = named(theme)
    // Keep the family's hues, alternating positive and negative space.
    const { paper, ink, primary, secondary, highlight } = base

    switch (index % 4) {
      case 1:
        return palette(ink, paper, secondary, primary, highlight)
      case 2:
        return palette(paper, ink, secondary, highlight, primary)
      case 3:
        return palette(ink, paper, highlight, primary, secondary)
      default:
        return base
    }
  }

  if (
    !theme ||
    typeof theme !== 'object' ||
    Object.keys(themes.classic).some((k) => {
      const value = theme[k as keyof Palette]

      return typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value)
    })
  ) {
    throw new Error(
      'A custom palette needs paper, ink, primary, secondary and highlight in #RRGGBB.',
    )
  }

  if (contrast(theme.paper, theme.ink) < 4.5) {
    throw new Error('Use at least 4.5:1 contrast between ink and paper.')
  }

  return theme
}
