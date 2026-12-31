import type { Composition, Ink } from './composition.ts'

// Estimate the framing from large panels and images on the proof canvas.
// An edge-to-edge background, a ring around an icon or a clipping path
// should not decide whether the camera appears to move closer.
export function panelScale() {
  let panel: Ink | undefined
  let poses: (Ink | undefined)[] = []

  function record(box: Ink) {
    const { x, y, width, height } = box
    const area = width * height

    if (
      x < 0 ||
      x > 1080 ||
      y < 90 ||
      y > 1830 ||
      width > 2000 ||
      height > 2330 ||
      Math.min(width, height) < 258 ||
      area < 225000 ||
      area > 2560000 ||
      width / height > 3.9 ||
      width / height < 0.25
    ) {
      return
    }

    if (!panel || area > panel.width * panel.height) {
      panel = box
    }
  }

  return {
    record,
    sample() {
      poses.push(panel)
      panel = undefined
    },
    finish() {
      const shot = poses

      poses = []
      panel = undefined

      return direction(shot)
    },
  }
}

function direction(poses: (Ink | undefined)[]): Composition['framing'] {
  const first = poses[0]

  if (!first || poses.length < 3) {
    return
  }

  const scale: number[] = []

  for (const pose of poses) {
    if (!pose || Math.hypot(pose.x - first.x, pose.y - first.y) > 350) {
      return
    }

    // Reject a change of subject, a large pan or a different aspect ratio.
    const ratio = pose.width / pose.height / (first.width / first.height)

    if (Math.abs(Math.log(ratio)) > 0.1) {
      return
    }

    scale.push(Math.sqrt((pose.width * pose.height) / (first.width * first.height)))
  }

  const change = scale[scale.length - 1] - 1

  if (
    Math.abs(change) < 0.11 ||
    scale.some((s, i) => i > 0 && Math.sign(change) * (s - scale[i - 1]) < -0.04)
  ) {
    return
  }

  return change > 0 ? 'closer' : 'wider'
}

// Count all story shots, including those without a measurable subject.
// A visual rhyme within a chapter might be intentional. Show the editor
// where to look without turning a camera direction into a quota.
export function framingNotes(stages: readonly Composition[][]) {
  function repeated(shots: Composition[], location: string) {
    for (const direction of ['closer', 'wider'] as const) {
      const count = shots.filter((s) => s.framing === direction).length

      if (count >= 4 && count >= 0.75 * shots.length) {
        const move = direction === 'closer' ? 'move closer' : 'pull back'

        return `${location} appears to ${move} in ${count} of ${shots.length} shots. Compare the opening and landing walls. Try a change driven by the subject, such as a tool drawing its result in place. Avoid reversing the same move on alternate shots.`
      }
    }
  }

  const whole = repeated(stages.flat(), 'The story edit')

  if (whole) {
    return [whole]
  }

  return stages.flatMap((shots, i) => repeated(shots, 'Reel ' + (i + 1)) ?? [])
}
