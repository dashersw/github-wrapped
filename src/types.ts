import type { Motion } from './motion.ts'
import type { Theme, Palette } from './themes.ts'
import type { SKRSContext2D } from '@napi-rs/canvas'

export interface ArtworkFrame {
  ctx: SKRSContext2D
  colors: Readonly<Palette>
  t: number
  days: readonly number[]
  months: readonly number[]
}
export type Artwork = Record<string, (frame: ArtworkFrame) => void>

export interface Design {
  theme?: Theme
  image?: string
  motion?: Motion
  art?: string
}

export interface Card extends Design {
  title: string
  line1: string
  line2: string
  metric?: 'title' | 'line1' | 'line2'
}

export interface Reel {
  cards: Card[]
  music?: string
  theme?: Theme
}

export type Stat =
  'commits' | 'streak' | 'day' | 'month' | 'hour' | 'projects' | 'pushes' | 'private'

export interface Config {
  products?: { name: string; source: string }[]
  handle?: string
  font?: string
  theme?: Theme
  stats_theme?: Theme
  stats_design?: Partial<Record<Stat, Design>>
  stats_music?: string
  aliases?: Record<string, string>
  reels?: Reel[]
}

export interface Stats {
  days: number[]
  hours: number[]
  private: number
  personalPrivateRepos?: number
  projects: number
  repos?: number
  orgs?: number
}
