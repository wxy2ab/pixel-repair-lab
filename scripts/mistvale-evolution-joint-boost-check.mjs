// Small, single-process legality and replay panel. Keep the failed games too.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {match,check,files} from './mistvale-evolution-rendezvous-play.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {boost} from './mistvale-evolution-joint-boost.mjs'

const M=runtime(),verify=process.argv.includes('--verify')
installKnownForts(M)
const ids=['1-92','2-13','2-76','4-24','7-88']
const db=hard(),rows=db.rows.filter(t=>ids.includes(t.id))
assert.deepEqual(rows.map(t=>t.id),ids)
const revision=version([import.meta.url,'mistvale-evolution-joint-boost.mjs',...files])
const key=digest([revision,db.key,rows.map(t=>[t.base.hash,t.proof])])
const dir=join(root,'training/mistvale/evolution/joint-boost',key)
const games=[]
console.log(dir)
for(const style of ['bank','early'])for(const t of rows){
  const {id,proof,base}=t,seat=proof.row.seat
  const data=match(M,proof,ctx=>boost(M,ctx,undefined,style))
  const game=check(t,data),path=join(dir,style,id+'.json.gz')
  if(!verify&&!existsSync(path))compress(path,data)
  const hash=digest(data)
  assert.equal(hash,digest(packed(path)))
  const used={},strikes=[]
  for(const {round,action:a} of data.events){
    if(a.kind==='use')used[a.item]=(used[a.item]??0)+1
    if(a.kind==='attack')strikes.push([round,a.id,a.target])
  }
  const row={id,style,hash,seat,baseline:terminal(base,seat),game,commands:data.events.length,
    outAt:[base.result.outAt[seat],data.result.outAt[seat]],used,strikes}
  games.push(row)
  console.log(JSON.stringify([id,style,game.win,row.outAt,used,strikes]))
}
write(dir,'summary',{revision,key,games},verify)
