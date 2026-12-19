import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {home} from './mistvale-evolution-truce-games.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
const revision=version([import.meta.url,'mistvale-evolution-truce-reserve.mjs','mistvale-evolution-truce-archive.mjs'])
const id=t=>t.i+'/'+t.seat
function exportRows(n,verify){
  const key='d7c17392fc2d85eb4aab534cc0b8dfd41ed64edb379fbbb1c61fb3147283f4a7',base=join(home,'reserve',key),dir=join(base,'through-'+n)
  const plan=get(base,'plan'),s=get(dir,'summary'),rows=get(dir,'rows')
  assert.equal(digest(plan),key)
  assert.equal(key,s.key)
  assert.equal(digest(rows),s.hash)
  assert.equal(digest(get(dir,'model')),s.model)
  assert.deepEqual(s.all,totals(rows))
  const from=join(home,'archive',plan.prior),archive=get(from,'summary')
  assert.equal(digest(get(from,'plan')),plan.prior)
  assert.equal(archive.hash,plan.before)
  const original=readFileSync(join(from,'seats.csv'),'utf8')
  assert.equal(digest(original),archive.csv.seats)
  const [header,...data]=original.trim().split('\r\n')
  const cut=line=>line.split(',').slice(0,-3)
  const old=new Map(data.map(line=>[line.split(',').slice(1,3).join('/'),cut(line)]))
  const seats=[[...cut(header),'extra_trials','new_win_wave','solutions','safest','fastest']]
  const trials=[['wave','map','seat','players','round','offset','skipped','type','estimate','commands','result','rounds','losses','trace']]
  const wins=[['batch','map','seat','players','route','rounds','losses','pareto','fastest','safest','trace_hash','file']]
  const by=new Map(),done=new Set(),groups=[]
  for(const wave of s.wave){
    const source=get(base,wave.arm+'-results')
    assert.equal(digest(source),wave.hash)
    assert.deepEqual(get(base,wave.arm+'-summary'),wave)
    const counters={}
    for(const t of source){
      const k=id(t),trial=t.trials[wave.arm],r=t.results[wave.arm]
      const {cut,link,value,s}=trial
      assert.ok(!done.has(k))
      if(!by.has(k))by.set(k,new Set())
      assert.ok(!by.get(k).has(cut.offset))
      by.get(k).add(cut.offset)
      const file=join(base,wave.arm,t.i+'-'+t.seat+'.json.gz')
      const {request,game,link:saved}=packed(file)
      assert.equal(link,saved)
      assert.equal(link,digest([request,game]))
      assert.deepEqual(terminal(game.data,t.seat),r)
      if(r.win)done.add(k)
      const g=counters[s.group]??={tried:0,won:0}
      g.tried++
      g.won+=Number(r.win)
      trials.push([wave.arm,t.i,t.seat,t.players,cut.round,cut.offset,cut.action.op??cut.action.kind,
        cut.action.type??cut.action.item??'',value,r.actions,r.win?'win':r.timeout?'timeout':'loss',r.rounds,r.losses,r.hash])
    }
    groups.push({wave:wave.arm,counters})
  }
  const pending=[]
  for(const t of rows){
    const at=t.wins.find(w=>/^economy-\d+$/.test(w.arm))
    assert.equal(done.has(id(t)),!!at)
    if(!t.wins.length)pending.push(id(t))
    seats.push([...old.get(id(t)),by.get(id(t))?.size??0,at?.arm,t.wins.length,t.safest,t.fastest])
    for(const {arm,score:r,witnessed:w} of t.wins){
      assert.ok(existsSync(join(root,w.path)))
      wins.push([t.index,t.i,t.seat,t.players,arm,r.rounds,r.losses,+t.front.includes(arm),
        +(t.fastest===arm),+(t.safest===arm),r.hash,w.path])
    }
  }
  assert.equal(digest(pending),s.pending)
  assert.equal(done.size,s.all.won-archive.all.won)
  assert.equal(wins.length,s.all.witnesses+1)
  const csv={}
  for(const [name,x] of Object.entries({seats,trials,wins})){
    assert.ok(x.every(t=>t.length===x[0].length&&t.every(v=>!/[,"\r\n]/.test(String(v)))))
    const file=join(dir,name+'.csv'),content=x.map(t=>t.join(',')).join('\r\n')+'\r\n'
    if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),content)
    else writeFileSync(file,content,{flag:'wx'})
    csv[name]=digest(content)
  }
  const tables={revision,csv,hash:s.hash,groups,additional:done.size}
  write(dir,'tables',tables,verify)
  console.log(JSON.stringify({n,count:trials.length-1,added:done.size,all:s.all}))
}
if(import.meta.main)exportRows(Number(process.argv[2]),process.argv.includes('--verify'))
