import type { InboxItem } from './talk'

/** What someone picked, as it is saved. `choices` names them when a question with several options got more than one. */
export interface Picked { choice: string | null; choices?: string[] | null }
type Question = Pick<InboxItem, 'kind' | 'options'>

/** Three options or more: take as many as fit. The others are one or the other, with "both" and "neither" beside them. */
export const takesSeveral = (q: Pick<InboxItem, 'kind'> | { kind: string }) => q.kind === 'choice'

/** The options that are ticked. An answer from before `choices` existed says "more than one" without saying which. */
export function pickedIds(q: { kind: string }, p: Picked | null | undefined): string[] {
  if (!p?.choice) return []
  if (p.choice === 'both' && takesSeveral(q)) return p.choices ?? []
  return [p.choice]
}

/** The other way around: what to save for these ticks. */
export function toPicked(q: Question, ids: string[]): Picked {
  if (!takesSeveral(q) || ids.length < 2) return { choice: ids[0] ?? null, choices: null }
  return { choice: 'both', choices: q.options.map((o) => o.id).filter((id) => ids.includes(id)) }
}

/** Tick or untick one. "None of these" cannot stand beside anything else. */
export function toggle(ids: string[], id: string): string[] {
  if (ids.includes(id)) return ids.filter((x) => x !== id)
  return id === 'neither' ? [id] : [...ids.filter((x) => x !== 'neither'), id]
}

/** Each thing they picked, in words. "Me" and "you" are stored from the writer's side, so a partner's pick has to be turned around. */
export function pickLabels(q: Question, p: Picked | null | undefined, names: { author: string; other: string }): string[] {
  if (!p?.choice) return []
  if (p.choice === 'neither') return [takesSeveral(q) ? 'None of these' : 'Neither']
  if (p.choice === 'both') {
    if (!takesSeveral(q)) return ['Both']
    const labels = q.options.filter((o) => p.choices?.includes(o.id)).map((o) => o.label)
    return labels.length ? labels : ['More than one of these']
  }
  if (q.kind === 'most_likely') return [p.choice === 'me' ? names.author : names.other]
  return q.options.filter((o) => o.id === p.choice).map((o) => o.label)
}

/** Did you both pick the same? With several, that means the same ones. */
export function agree(kind: string, mine: Picked | null | undefined, theirs: Picked | null | undefined): boolean {
  if (!mine?.choice || !theirs?.choice) return false
  const turned = kind === 'most_likely' ? ({ me: 'you', you: 'me' } as Record<string, string>)[theirs.choice] ?? theirs.choice : theirs.choice
  if (mine.choice !== turned) return false
  if (mine.choice !== 'both' || !takesSeveral({ kind })) return true
  return !!mine.choices && !!theirs.choices && [...mine.choices].sort().join() === [...theirs.choices].sort().join()
}

/** Not the same, but with something in common. Only possible where several can be picked. */
export function overlap(kind: string, mine: Picked | null | undefined, theirs: Picked | null | undefined): boolean {
  if (!takesSeveral({ kind }) || agree(kind, mine, theirs)) return false
  const other = pickedIds({ kind }, theirs)
  return pickedIds({ kind }, mine).some((id) => other.includes(id))
}
