import { GlobalFonts } from '@napi-rs/canvas'
import { fileURLToPath } from 'node:url'

const files = {
  anton: 'anton/400Regular/Anton_400Regular.ttf',
  barlow: 'barlow-condensed/600SemiBold/BarlowCondensed_600SemiBold.ttf',
  barlowBold: 'barlow-condensed/800ExtraBold/BarlowCondensed_800ExtraBold.ttf',
  dmSerif: 'dm-serif-display/400Regular/DMSerifDisplay_400Regular.ttf',
  dmSerifItalic: 'dm-serif-display/400Regular_Italic/DMSerifDisplay_400Regular_Italic.ttf',
  interTight: 'inter-tight/700Bold/InterTight_700Bold.ttf',
  interTightHeavy: 'inter-tight/800ExtraBold/InterTight_800ExtraBold.ttf',
  racing: 'racing-sans-one/400Regular/RacingSansOne_400Regular.ttf',
  shrikhand: 'shrikhand/400Regular/Shrikhand_400Regular.ttf',
  spaceGrotesk: 'space-grotesk/700Bold/SpaceGrotesk_700Bold.ttf',
  spaceMono: 'space-mono/700Bold/SpaceMono_700Bold.ttf',
  unbounded: 'unbounded/900Black/Unbounded_900Black.ttf',
}

type Cut = keyof typeof files

const loaded = new Set<Cut>()

// Load only the cuts the artist picked. A stable alias prevents a system
// font with the same family name from silently substituting another weight.
export function face(cut: Cut) {
  const alias = 'Wrapped ' + cut

  if (!loaded.has(cut)) {
    if (!Object.hasOwn(files, cut)) {
      throw new Error('Choose an installed typeface or register your own font.')
    }

    const path = fileURLToPath(import.meta.resolve('@expo-google-fonts/' + files[cut]))

    if (!GlobalFonts.registerFromPath(path, alias)) {
      throw new Error('Could not register ' + cut)
    }

    loaded.add(cut)
  }

  return alias
}
