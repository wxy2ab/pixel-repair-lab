// Trials that have been worked out before, so nobody waits twice for the same one, and the hook that works out whatever is missing.
import { useEffect, useReducer, useState } from 'react'
import { codeOf, workOut, type Job, type Outcome, type Setup } from '../../lab'
import type { Pair } from './words'

const known = new Map<string, Outcome>(), MOST = 600
const keyOf = ({ setup, who }: Job) => who + '.' + codeOf(setup)
export const recall = (job: Job) => known.get(keyOf(job))
export function keep(job: Job, outcome: Outcome) {
  if (known.size >= MOST) known.delete(known.keys().next().value!)
  known.set(keyOf(job), outcome)
}
export function pairOf(setup: Setup): Pair | null { const a = recall({ setup, who: 'a' }), b = recall({ setup, who: 'b' }); return a && b ? { setup, a, b } : null }

export interface Work { /** From 0 to 1. */ share: number; done: boolean; failed: boolean; again: () => void }
/** Works out whatever is not known yet, a few milliseconds at a time, for as long as `on` is set and somebody is looking. */
export function useWork(jobs: readonly Job[], on = true): Work {
  const key = jobs.map(keyOf).join(), done = jobs.every(recall), [share, setShare] = useState(0), [failed, setFailed] = useState(false), [round, again] = useReducer((n: number) => n + 1, 0), [, look] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    const list = jobs.filter(job => !recall(job)), all = jobs.length, before = all - list.length
    if (!on || !list.length) return
    let told = 0
    setFailed(false); setShare(before / all)
    return workOut(list, {
      // More often than this nobody can read it, and every time the page is drawn anew.
      progress: part => { const now = performance.now(); if (part === 1 || now - told > 80) { told = now; setShare((before + part * list.length) / all) } },
      // The outcomes are kept outside, where React cannot see them come in, so it has to be told.
      each: (outcome, k) => { keep(list[k], outcome); told = 0; look() }, done: () => setShare(1), failed: error => { console.error(error); setFailed(true) },
    })
  }, [key, on, round]) // eslint-disable-line react-hooks/exhaustive-deps
  return { share: done ? 1 : share, done, failed, again }
}
