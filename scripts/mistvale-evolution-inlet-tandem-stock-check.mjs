import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {extend} from './mistvale-evolution-inlet-unlock.mjs'
import {coverage} from './mistvale-evolution-inlet-book.mjs'
import {version} from './mistvale-evolution-jobs.mjs'

const key='27957256ff765a73a874f49b6c454470d050656d80859634fd08f1601208945d'
const parent='1a1cf429fe2e75aadf8f2d64e3c2d9c9856ac0e1a58819859523ca23ae6ec38b'
const priorHash='f68c66ff2858596a38cf766484a31a26d52a5ae4af5f90374dee778d7ee6e653'
const source='inlet-tandem-stock',dir=join(home,'..',source,key)
const wins=get(dir,'rows'),hash=digest(wins),input=[source,key,'rows',hash]
const {rows}=extend(parent,priorHash,[input],version([import.meta.url]))
const target=rows.find(t=>t.i===3860&&t.seat===2)
assert.equal(coverage(rows).won,539)
assert.equal(target.won.length,9)
assert.deepEqual(new Set(target.won.map(t=>t.hash)),new Set(wins.map(t=>t.result.hash)))
console.log(JSON.stringify({input,coverage:coverage(rows),trajectories:target.won.length}))
