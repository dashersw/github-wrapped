import { DateTime } from 'luxon'

import type { Card, Stats, Config, Stat } from './types.ts'

export function demo(year: number): Stats {
  let seed = 44
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const days = Array.from({ length: DateTime.utc(year).daysInYear }, () =>
    random() > 0.22 ? 1 + Math.floor(random() * 53) : 0,
  )
  const hours = Array<number>(24).fill(0)
  const total = days.reduce((a, b) => a + b, 0)

  for (let i = 0; i < total; i++) {
    hours[Math.floor(random() * 24)]++
  }

  return {
    days,
    hours,
    projects: 8,
    repos: 32,
    orgs: 3,
    private: Math.floor(total / 3),
    personalPrivateRepos: 5,
  }
}

export function monthlyTotals(days: readonly number[], year: number) {
  const months = Array<number>(12).fill(0)
  let offset = 0

  for (let m = 0; m < 12 && offset < days.length; m++) {
    const length = DateTime.utc(year, m + 1, 1).daysInMonth

    if (!length) {
      throw new Error('Invalid calendar year.')
    }

    const end = offset + length

    for (; offset < end && offset < days.length; offset++) {
      months[m] += days[offset]
    }
  }

  return months
}

export type Fact = Pick<Card, 'title' | 'line1' | 'line2' | 'metric'> & { stat: Stat }

export function facts(data: Stats, year: number, includePrivate = false): Fact[] {
  const { days, hours } = data
  const total = days.reduce((a, b) => a + b, 0)

  if (!total) {
    throw new Error('No matching commits in the selected year.')
  }

  const dates = days.map((_, i) => DateTime.utc(year, 1, 1).plus({ days: i }).setLocale('en'))
  const months = monthlyTotals(days, year)
  let run = 0
  let streak = 0

  days.forEach((v) => {
    run = v ? run + 1 : 0
    streak = Math.max(streak, run)
  })
  const peak = (values: number[]) => values.indexOf(Math.max(...values))
  const hour = String(peak(hours)).padStart(2, '0')
  const format = (n: number) => n.toLocaleString('en-US')
  const card = (
    stat: Stat,
    title: string,
    line1: string,
    line2: string,
    metric: Card['metric'] = 'line1',
  ): Fact => ({ stat, title, line1, line2, metric })

  const result = [
    card(
      'commits',
      `${format(total)} commits`,
      `${days.filter(Boolean).length} active days`,
      `Jan 1 to ${dates[dates.length - 1].toFormat('MMM dd')}`,
      'title',
    ),
    card('streak', 'On repeat', `${streak} days in a row`, 'My longest commit streak'),
    card(
      'day',
      'Peak day',
      dates[peak(days)].toFormat('MMMM dd'),
      `${format(Math.max(...days))} commits`,
      'line2',
    ),
    card(
      'month',
      'Top month',
      DateTime.utc(year, peak(months) + 1)
        .setLocale('en')
        .toFormat('MMMM'),
      `${format(Math.max(...months))} commits`,
      'line2',
    ),
    card(
      'hour',
      'Peak hour',
      `${hour}:00 to ${hour}:59`,
      `${format(Math.max(...hours))} commits`,
      'line2',
    ),
    card(
      'projects',
      'New projects',
      `${data.projects} public repos`,
      'Original repositories I created',
    ),
  ]

  if ('repos' in data) {
    result.push(
      card('pushes', 'I pushed to', `${data.repos} repositories`, `${data.orgs} organizations`),
    )
  }

  if (includePrivate) {
    result.push(
      card('private', 'The vault', `${format(data.private)} commits`, 'Only in private histories'),
    )
  }

  return result
}

const defaults = {
  commits: 'orbit',
  streak: 'calendar',
  day: 'peaks',
  month: 'stairs',
  hour: 'hourglass',
  projects: 'bloom',
  pushes: 'branches',
  private: 'shutter',
} satisfies Record<Stat, Card['motion']>

export function cards(
  data: Stats,
  year: number,
  includePrivate = false,
  designs: Config['stats_design'] = {},
): Card[] {
  return facts(data, year, includePrivate).map(({ stat, ...copy }) => {
    const { theme, art, image, motion } = designs[stat] ?? {}

    return {
      ...copy,
      theme,
      art,
      image,
      motion: motion ?? (art || image ? undefined : defaults[stat]),
    }
  })
}
