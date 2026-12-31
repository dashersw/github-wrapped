import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { motions } from './motion.ts'
import { resolveTheme } from './themes.ts'
import type { Artwork, Design } from './types.ts'

// An executable module can only be selected explicitly by the local CLI caller.
export async function loadArtwork(path?: string): Promise<Artwork> {
  if (!path) {
    return {}
  }

  const { default: entries } = await import(pathToFileURL(resolve(path)).href)

  if (
    !entries ||
    typeof entries !== 'object' ||
    Array.isArray(entries) ||
    Object.values(entries).some((fn) => typeof fn !== 'function')
  ) {
    throw new Error('Artwork modules must export a default map of drawing functions.')
  }

  return entries
}

export function checkDesign(design: Design, artwork: Artwork) {
  resolveTheme(design.theme)
  if (design.art !== undefined) {
    if (
      typeof design.art !== 'string' ||
      !design.art.trim() ||
      !Object.hasOwn(artwork, design.art)
    ) {
      throw new Error(
        'Unknown art. Pass --artwork with a trusted local module exporting this name.',
      )
    }

    if (design.motion !== undefined) {
      throw new Error('Choose either art or motion per card.')
    }
  }

  if (design.motion !== undefined && !motions.includes(design.motion)) {
    throw new Error('Unknown motion. Choose ' + motions.join(', '))
  }
}
