import type { ShotFrame } from '../src/sequence.ts'

// The stand-alone studies have their own fictional margins. Bind them into
// a single volume without changing their art or keeping a global clock.
export interface Imprint {
  year: number
  handle: string
  page: string
  count: number
  index: number
}

export interface StudioFrame extends ShotFrame {
  imprint?: Imprint
}
