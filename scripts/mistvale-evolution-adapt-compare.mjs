// Join only completed seat rotations. Keep the original outcomes for all
// policies and a separate cumulative catalog of replayable winning games.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {home} from './mistvale-evolution-adapt-stats.mjs'
import {setup as broad} from './mistvale-evolution-adapt-games.mjs'
import {setup as narrow} from './mistvale-evolution-adapt-line-games.mjs'
const revision=version([import.meta.url,...['adapt-games','adapt-line-games','crossfire-index',
  'campaign-stats','pivot-elite','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const bank='83bb4905a1035fa3af26925491bbb29bc96bf1f02c731e2d9817b8eeb1c89f78'
export async function run(end,{follow=false,verify=false}={}){
  assert.ok(Number.isInteger(end)&&end>=33&&end<=38)
  const dir=join(home,'../sequence/bank',bank)
  let ledger=get(dir,'rows')
  assert.equal(digest(get(dir,'plan')),bank)
  assert.equal(get(dir,'summary').hash,digest(ledger))
  const seats=[],changes=[]
  for(let n=33;n<=end;n++){
    const current=new Map()
    for(const db of [broad(n),narrow(n)]){
      if(follow)for(let j=0;!existsSync(join(db.dir,'summary.json'));j++){
        assert.ok(j<300,'Unfinished matches')
        await sleep(10000)
      }
      const rec=get(db.dir,'rows'),meta=get(db.dir,'summary')
      assert.deepEqual(get(db.dir,'plan'),db.plan)
      assert.equal(meta.hash,digest(rec))
      assert.equal(rec.length,54)
      for(const t of rec){
        const id=t.i+'/'+t.seat
        const prev=current.get(id)
        if(prev)assert.deepEqual(prev.results.base,t.results.base)
        current.set(id,{...t,wins:[...(prev?.wins??[]),...t.wins],results:{...prev?.results,...t.results},trials:{...prev?.trials,...t.trials}})
      }
      const {merged,added}=add(ledger,rec)
      ledger=merged
      changes.push({n,matches:db.key,hash:meta.hash,added})
    }
    assert.equal(current.size,54)
    seats.push(...current.values())
    const plan={revision,n,bank,changes:changes.slice()},key=digest(plan),out=join(home,'comparison',key)
    const names=['base','guard','reserve','line']
    const summary={key,n,hash:digest(ledger),scores:digest(seats),...totals(ledger),
      play:report(seats,names),later:n===33?null:report(seats.filter(t=>t.index>33),names)}
    write(out,'plan',plan,verify)
    write(out,'rows',ledger,verify)
    write(out,'seats',seats,verify)
    const csv=['map,seat,players,arm,rounds,losses,trace,file']
    for(const t of ledger)for(const {arm,score:s,witnessed:w} of t.wins){
      const {request,game,link}=packed(join(root,w.path))
      assert.equal(w.link,link)
      assert.equal(link,digest([request,game]))
      assert.equal(game.data.terrain,t.terrain)
      assert.deepEqual(terminal(game.data,t.seat),s)
      csv.push([t.i,t.seat,t.players,arm,s.rounds,s.losses,s.hash,w.path].join(','))
    }
    const content=csv.join('\r\n')+'\r\n',file=join(out,'wins.csv')
    if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),content)
    else writeFileSync(file,content,{flag:'wx'})
    write(out,'summary',summary,verify)
    console.log(JSON.stringify({key,n,won:summary.won,arms:summary.play.all.arms,added:changes.slice(-2).map(t=>t.added)}))
  }
}
if(import.meta.main)await run(Number(process.argv[2]),{follow:process.argv.includes('--follow'),verify:process.argv.includes('--verify')})
