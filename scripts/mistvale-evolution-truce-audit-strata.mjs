// Stratify by rules first. Never pool multiple engagements as separate seats.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-truce-audit-replay.mjs'
const source='ea513b4a3802b2d00409393e0d7a8d12ede31bdbc8e8149c734e8c4b9e8ac37e'
const summarize=a=>{
  const n=f=>a.filter(f).length
  return {maps:new Set(a.map(t=>t.terrain)).size,n:a.length,wins:n(t=>t.win),sameTurn:n(t=>t.o.sameTurn),
    thirdHP:n(t=>t.o.earlyHP>0),thirdLord:n(t=>t.o.earlyLord>0),killedByThird:n(t=>t.o.thirdKilled)}
}
const by=(rows,f,fn=summarize)=>Object.fromEntries([...Map.groupBy(rows,f)].map(([k,a])=>[k,fn(a)]))
function split(rows){
  return {total:summarize(rows),period:by(rows,t=>t.index<=37?'33-37':'38-42'),
    players:by(rows,t=>t.players),support:by(rows,t=>t.x.nearby>=2),
    protected:by(rows,t=>t.x.screen>0||t.x.ward),
    potion:by(rows,t=>t.x.potion>0||t.x.potionCraft),
    troop:by(rows,t=>t.x.recruitReserve),
    follow:by(rows,t=>t.x.follow>=2),facing:by(rows,t=>t.x.facing),
    lordKeep:by(rows,t=>t.x.lordTile==='k'),thirdReach:by(rows,t=>t.x.thirdReach>0),
    ground:by(rows,t=>Math.sign(t.x.actorGround)),sameTurn:by(rows,t=>t.o.sameTurn)}
}
export function run(verify=false){
  const dir=join(home,source),get=k=>JSON.parse(readFileSync(join(dir,k+'.json'),'utf8'))
  const seal=get('seal'),rows=get('rows'),plan=get('plan')
  assert.equal(digest(plan),source)
  assert.deepEqual(seal,{key:source,hash:digest(rows)})
  assert.deepEqual(rows.map(t=>t.link),plan.tasks.map(t=>t.link))
  const selected=rows.filter(r=>r.points[0]?.active>=2).map(t=>({...t,x:t.points[0].public,o:t.points[0].outcome}))
  const revision=digest(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))
  const summary={seal,revision,all:split(selected),byRules:by(selected,t=>t.x.town?'limited':'open',split)}
  const target=join(dir,'rules',revision)
  write(target,'summary',summary,verify)
  console.log(JSON.stringify({target,hash:digest(summary),all:summary.all.total}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
