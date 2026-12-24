import { useQuery } from '@tanstack/react-query'
import { useCallback, useMemo } from 'react'
import { fileSent, removeFile, sendFile } from './files'
import { enqueue, type Job, onSent, registerSender, useOutbox } from './outbox'
import { type Area, problemOf, queryClient } from './query'
import { useSpace } from './space'
import { must, supabase, type Tables } from './supabase'

/**
 * The lists two people share: to-dos, dates, memories and wishes. Either of them can change anything in a list. A change
 * shows at once, is kept on this device, and sends itself, so a list works the same in a tunnel.
 */
export type ListName = 'tasks' | 'events' | 'memories' | 'bucket_items'
type Row<T extends ListName> = Tables[T]['Row']
export type Listed<T extends ListName> = Row<T> & { unsent?: 'sending' | 'refused' }

const AREA: Record<ListName, Area> = { tasks: 'plans', events: 'plans', memories: 'us', bucket_items: 'us' }

export interface Change { table: ListName; op: 'add' | 'change' | 'remove'; rowId: string; values: Record<string, unknown>; dropFile?: string | null }

export function applyChange<R extends { id: string }>(rows: R[], c: Change): R[] {
  if (c.op === 'remove') return rows.filter((r) => r.id !== c.rowId)
  if (c.op === 'add') return rows.some((r) => r.id === c.rowId) ? rows : [...rows, c.values as unknown as R]
  return rows.map((r) => (r.id === c.rowId ? { ...r, ...c.values } : r))
}

registerSender<Change>('row', async ({ coupleId, payload: c }) => {
  const table = supabase.from(c.table)
  const file = c.values.media_path as string | null | undefined
  if (file) await sendFile(file)
  // Before the row changes: either of you may delete a photo for as long as one of your memories points at it.
  if (c.dropFile) await removeFile(c.dropFile)
  if (c.op === 'add') {
    const result = await table.insert(c.values as never)
    if (result.error?.code !== '23505') must({ ...result, data: true }) // 23505: it already arrived
  } else if (c.op === 'change') {
    must({ ...(await table.update(c.values as never).eq('id', c.rowId)), data: true })
  }
  if (c.op === 'remove') must({ ...(await table.delete().eq('id', c.rowId)), data: true })
  if (file) await fileSent(file)
  // Put it in the list before the job goes away, so the row does not flicker while the list is fetched again.
  queryClient.setQueryData([AREA[c.table], coupleId, c.table], (rows: { id: string }[] | undefined) => rows && applyChange(rows, c))
})

onSent((job) => {
  if (job.kind === 'row') void queryClient.invalidateQueries({ queryKey: [AREA[(job.payload as Change).table], job.coupleId] })
})

export function useList<T extends ListName>(table: T) {
  const { couple } = useSpace()
  const outbox = useOutbox()
  const query = useQuery({
    queryKey: [AREA[table], couple?.id, table],
    queryFn: async () => must(await supabase.from(table as 'tasks').select('*').eq('couple_id', couple!.id)) as unknown as Row<T>[],
    enabled: !!couple,
  })
  const items = useMemo(() => {
    let rows = (query.data ?? []) as Listed<T>[]
    for (const job of outbox as Job<Change>[]) {
      if (job.kind !== 'row' || job.payload.table !== table || job.error) continue
      rows = applyChange(rows, job.payload)
      // Only worth mentioning once it did not go through at the first try.
      if (job.attempts > 0) rows = rows.map((r) => (r.id === job.payload.rowId ? { ...r, unsent: 'sending' } : r))
    }
    return rows
  }, [query.data, outbox, table])
  const error = problemOf(query)
  return { items, error: items.length ? null : error, isPending: query.isPending && !error && !items.length, refetch: query.refetch }
}

/** Add, change and remove rows of one list. `add` returns the new row's id. */
export function useListActions<T extends ListName>(table: T) {
  const { me, couple } = useSpace()
  const send = useCallback(
    (payload: Change) => enqueue<Change>({ id: payload.op === 'add' ? payload.rowId : crypto.randomUUID(), kind: 'row', userId: me.id, coupleId: couple!.id, payload }),
    [me.id, couple],
  )
  return useMemo(() => ({
    add(values: Partial<Row<T>>) {
      const id = crypto.randomUUID()
      send({ table, op: 'add', rowId: id, values: { id, couple_id: couple!.id, created_by: me.id, created_at: new Date().toISOString(), ...values } })
      return id
    },
    /** Undoes a delete. It comes back as something you added, because that is who may add it. */
    restore({ unsent: _unsent, ...row }: Listed<T>) {
      const id = crypto.randomUUID()
      send({ table, op: 'add', rowId: id, values: { ...row, id, created_by: me.id } })
    },
    change: (id: string, values: Partial<Row<T>>, dropFile?: string | null) => void send({ table, op: 'change', rowId: id, values, dropFile }),
    remove: (id: string, dropFile?: string | null) => void send({ table, op: 'remove', rowId: id, values: {}, dropFile }),
  }), [send, table, couple, me.id])
}
