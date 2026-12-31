import type { Fact } from './cards.ts'

type Facts = readonly Readonly<Fact>[]

function label(text: string) {
  return text.toLowerCase().trim().replace(/\s+/g, ' ')
}

function digits(text: string) {
  const values = text.match(/\d{1,3}(?:[.,\u00a0\u2009\u202f ]\d{3})+\b|\d+/g) ?? []

  return values.map((value) => value.replace(/\D/g, ''))
}

// For peak facts the first line is a date or time. The commit count lives
// in the second line. Look for actual ink in the same frame and cue. A date
// printed twice is still just a date, even if its day equals the count.
export function peakCopy(facts: Facts) {
  const peaks = facts
    .filter((f) => f.stat === 'day' || f.stat === 'hour' || f.stat === 'month')
    .map((f) => ({
      field: f.stat,
      label: label(f.line1),
      value: digits(f.line2)[0],
    }))
  const words = new Set<string>()
  const seen = new Set<string>()
  const paired = new Set<string>()

  return {
    read(text: string) {
      words.add(label(text))
    },
    frame() {
      for (const peak of peaks) {
        if (!words.has(peak.label)) {
          continue
        }

        seen.add(peak.field)

        for (const word of words) {
          if (word !== peak.label && digits(word).includes(peak.value)) {
            paired.add(peak.field)
          }
        }
      }

      words.clear()
    },
    finish(location: string) {
      for (const field of seen) {
        if (!paired.has(field)) {
          console.warn(
            location +
              ' shows the peak ' +
              field +
              ' label without a matching visible commit count. Check line1 and line2 together. Verify custom lettering by eye.',
          )
        }
      }

      seen.clear()
      paired.clear()
    },
  }
}
