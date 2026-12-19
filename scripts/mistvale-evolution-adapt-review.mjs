// The deployment decision is selected only from public match settings.
// Retrying a completed incumbent can also use its economic history.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,writeFileSync,readFileSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,root} from './mistvale-evolution-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {better} from './mistvale-evolution-sequence-learn.mjs'
import {home} from './mistvale-evolution-adapt-stats.mjs'
import {setup} from './mistvale-evolution-adapt-games.mjs'
import {load} from './mistvale-evolution-adapt-economy.mjs'
import {economy} from './mistvale-evolution-adapt-budget.mjs'
const bank='83bb4905a1035fa3af26925491bbb29bc96bf1f02c731e2d9817b8eeb1c89f78',source='6a41a8060fae8bfd7bbc733722625b1f5f3f6c2b17ab33280e7aa17d50cd2ea2'
const revision=version([import.meta.url,...['adapt-games','adapt-budget','sequence-learn','campaign-stats',
  'crossfire-index','pivot-elite','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const candidates=t=>t.players===2?['guard']:['guard','reserve']
export function inputs(t,eco){
  const live=[t.players+'',t.players+'/'+t.scene.town]
  const offline=[...live,...Object.entries({...t.scene,...economy(eco)}).map(([k,v])=>k+'='+v)]
  return {live,offline}
}
export function select(model,t,fields){
  const goal=t.results.base.win?'polish':'rescue'
  function order(kind,keys){
    const fit=arm=>keys.reduce((sum,k)=>{
      const r=model[kind+'/'+arm+'/'+k]
      return sum+(r?r.sum/(r.n+16):0)
    },0)/keys.length
    return candidates(t).map(arm=>({arm,value:fit(arm)})).sort((a,b)=>b.value-a.value)[0]
  }
  const player=order('play',fields.live)
  return {live:player.value>.005?player.arm:'base',retry:order(goal,fields.offline).arm}
}
export function fit(model,t,fields){
  const base=t.results.base
  const add=(keys,kind,arm,y)=>{
    for(const k of keys){
      const r=model[kind+'/'+arm+'/'+k]??={n:0,sum:0}
      r.n++;r.sum+=y
    }
  }
  for(const k of candidates(t)){
    const score=t.results[k]
    add(fields.live,'play',k,Number(score.win)-Number(base.win))
    add(fields.offline,base.win?'polish':'rescue',k,Number(better(base,score))-.15)
  }
}
export async function run(end,{follow=false,verify=false}={}){
  assert.ok(Number.isInteger(end)&&end>=33&&end<=38)
  const initial=join(home,'../sequence/bank',bank),dataset=join(home,'evidence',source)
  let all=get(initial,'rows')
  const tasks=get(dataset,'rows'),eco=load(),states=new Map(eco.rows.map(t=>[t.i+'/'+t.seat,t]))
  assert.equal(digest(all),get(initial,'summary').hash)
  assert.equal(digest(tasks),get(dataset,'summary').hash)
  const history=[],acc=[],model={}
  for(let n=33;n<=end;n++){
    const db=setup(n)
    const batch=tasks.filter(t=>t.index===n)
    const training=batch.map(t=>{
      const e=states.get(t.i+'/'+t.seat)
      assert.deepEqual([t.terrain,t.results.base.hash],[e.terrain,e.hash])
      const fields=inputs(t,e)
      return {i:t.i,seat:t.seat,fields,...select(model,t,fields)}
    })
    const seal={revision,n,bank,source,economy:eco.key,matches:db.key,before:digest(model),choices:digest(training)}
    const key=digest(seal),dir=join(home,'policy',key)
    write(dir,'plan',seal,verify)
    write(dir,'before',model,verify)
    write(dir,'choices',training,verify)
    console.log('choices',n,key)
    if(follow)for(let j=0;!existsSync(join(db.dir,'summary.json'));j++){
      assert.ok(j<300,'Missing rotation '+n)
      await sleep(10000)
    }
    const rows=get(db.dir,'rows'),meta=get(db.dir,'summary')
    assert.equal(digest(get(db.dir,'plan')),db.key)
    assert.equal(meta.hash,digest(rows))
    assert.equal(rows.length,54)
    for(const [j,t] of rows.entries()){
      const q=training[j],r=t.results
      assert.deepEqual([q.i,q.seat,batch[j].results.base],[t.i,t.seat,r.base])
      fit(model,t,q.fields)
      const action=r[q.retry]
      acc.push({...t,results:{...r,live:r[q.live],retry:better(r.base,action)?action:r.base}})
    }
    const {merged,added}=add(all,rows)
    all=merged
    history.push({n,key,output:digest(meta),after:digest(model),added})
    write(dir,'after',model,verify)
    write(dir,'result',history.at(-1),verify)
    const plan={revision,n,bank,source,batches:history.slice()}
    const id=digest(plan),out=join(home,'ledger',id)
    const names=['base','guard','reserve','live','retry']
    const play=report(acc,names)
    const summary={id,hash:digest(all),...totals(all),history:history.slice(),play}
    const csv=['map,seat,players,arm,rounds,losses,trace,file']
    for(const t of all)for(const {arm,score:s,witnessed:w} of t.wins){
      if(arm.startsWith('adapt-')){
        const {request,game,link}=packed(join(root,w.path))
        assert.equal(link,w.link)
        assert.equal(link,digest([request,game]))
        assert.equal(game.data.terrain,t.terrain)
        assert.deepEqual(terminal(game.data,t.seat),s)
      }
      csv.push([t.i,t.seat,t.players,arm,s.rounds,s.losses,s.hash,w.path].join(','))
    }
    const content=csv.join('\r\n')+'\r\n',file=join(out,'wins.csv')
    write(out,'plan',plan,verify)
    write(out,'rows',all,verify)
    if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),content)
    else writeFileSync(file,content,{flag:'wx'})
    write(out,'summary',summary,verify)
    console.log(JSON.stringify({n,id,won:summary.won,added,arms:play.all.arms}))
  }
}
if(import.meta.main)await run(Number(process.argv[2]),{follow:process.argv.includes('--follow'),verify:process.argv.includes('--verify')})
