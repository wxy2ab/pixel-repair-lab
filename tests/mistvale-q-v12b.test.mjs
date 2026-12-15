import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {M,dir} from '../scripts/mistvale-v12b-runtime.mjs'
import {openings,labels} from '../scripts/mistvale-v12b-maps.mjs'
import {rows,sha,src} from '../scripts/mistvale-parallel.mjs'

const one={actions:1,trade:1}
const start=(options={})=>M.createExpedition(M.scenario({seed:109700013,size:3,fog:'all',
  mode:'war',race:0,richness:2,sides:2,neutral:'off',frontier:'off',difficulty:2,length:1,
  victory:'leaders',townLimits:one,...options}))
const data=name=>new URL(name,dir)
const script=name=>new URL('../scripts/'+name+'.mjs',import.meta.url)

test('The two training sets reproduce the published weights without test labels',()=>{
  execFileSync(process.execPath,[fileURLToPath(script('train-mistvale-v12b')),'--verify'])
  const stats=JSON.parse(src(data('fit.json')))
  assert.equal(stats.duel.pairedOpenings,144)
  assert.equal(stats.melee.pairedOpenings,168)
  for(const label of labels){
    const model=M.v12LeagueModel[label]
    assert.ok(model.lambda>0&&model.width>0)
    assert.equal(model.units.length,stats[label].pairedOpenings)
    assert.equal(model.base.length,M.v12LeagueNames[label].length)
    for(const [x,weights] of model.units){
      assert.equal(x.length,model.metric.length)
      assert.equal(weights.length,model.base.length)
      assert.ok([...x,...weights].every(Number.isFinite))
    }
  }
})

test('Main and supplemental panels have disjoint seeds and terrain, with every duel pairing represented',()=>{
  const ids=new Set(),terrain=new Set()
  for(const label of labels)for(const train of [true,false]){
    for(const {opponent,races,...cfg} of openings(label,train)){
      const map=M.mapOf(start({...cfg,townLimits:cfg.townLimits??{}}))
      const hash=sha(JSON.stringify(map.tiles))
      assert.ok(!terrain.has(hash)&&!ids.has(cfg.seed))
      terrain.add(hash)
      ids.add(cfg.seed)
    }
  }
  assert.equal(terrain.size,216)
  const {games,summary}=JSON.parse(src(data('balanced.json')))
  assert.equal(games.length,180)
  assert.equal(summary.fog.games,120)
  assert.ok(summary.factions.every(r=>r.games===30))
  const pairs=new Map()
  for(let j=0;j<games.length;j+=2){
    const a=games[j],b=games[j+1],{opponent,...config}=a.config
    assert.deepEqual([a.seat,b.seat],[0,1])
    assert.deepEqual(a.config,b.config)
    assert.equal(a.openingHash,b.openingHash)
    assert.deepEqual(a.config.townLimits,one)
    const hash=sha(JSON.stringify(M.mapOf(start(config)).tiles))
    assert.ok(!terrain.has(hash)&&!ids.has(config.seed))
    terrain.add(hash)
    ids.add(config.seed)
    const key=[config.race,opponent].sort().join('/')
    pairs.set(key,(pairs.get(key)??0)+1)
  }
  assert.equal(pairs.size,15)
  assert.ok([...pairs.values()].every(count=>count===6))
  assert.equal(terrain.size,306)
})

test('Held-out schedules have complete seat rotation, legal outcomes and frozen opponents',()=>{
  execFileSync(process.execPath,[fileURLToPath(script('audit-mistvale-v12b')),'--verify'])
  const report=JSON.parse(src(data('generalization.json')))
  assert.deepEqual([2,3,4].map(n=>report[n].all.games),[96,72,96])
  for(const n of [3,4]){
    assert.equal(report[n].city.maps,12)
    assert.equal(report[n].sweep.maps,12)
    assert.equal(report[n].single.maps,12)
    assert.equal(report[n].fog.maps,20)
  }
  for(const label of labels)for(const train of [true,false]){
    const prefix=train?'sample':'evaluate'
    const melee=label==='melee'
    const list=[script(prefix+'-mistvale-v12b'),script('mistvale-v12b-match'),
      script('mistvale-v12b-maps'),script(melee?'mistvale-free-for-all':'mistvale-league')]
    const deps=['v11-command','v11-policy','v11-weights','v12-budget','v12-command',
      'v12-policy','v12-fortress','v12-league',...(melee?['v12-fronts','v12-wide']:[]),
      ...(train?[]:['v12b-policy','v12-league-weights'])]
    list.push(...deps.map(n=>new URL('../games/mistvale/'+n+'.js',import.meta.url)))
    const saved=JSON.parse(src(data(label+(train?'-train':'-test')+'.json')))
    assert.equal(saved.digest,sha(list.map(f=>sha(src(f))).join('-')))
  }
})

test('Each race plays every seat on each side count, and commanders do not see opponent money or cloaked armies',()=>{
  for(const label of labels)for(const split of ['train','test']){
    const games=rows(data(label+'-'+split+'.jsonl'))
    for(const n of label==='duel'?[2]:[3,4]){
      for(let j=0;j<n;j++){
        const seats=games.filter(r=>(r.config.sides??2)===n&&r.seat===j)
        const races=seats.map(({config:c})=>(c.races??[c.race,c.opponent])[j])
        assert.equal(new Set(races).size,6)
      }
    }
  }
  for(const sides of [2,3,4]){
    const original=start({sides}),changed=structuredClone(original)
    changed.gold[1]+=1e5
    const hidden=changed.units.filter(u=>u.side&&!M.explored(changed,u))
    assert.ok(hidden.length)
    for(const u of hidden)u.hp=1
    assert.deepEqual(M.v12LeagueInputs(changed),M.v12LeagueInputs(original))
    assert.equal(M.v12bTurn(changed).index,M.v12bTurn(original).index)
    assert.deepEqual(M.v12bTurn(changed).next(changed),M.v12bTurn(original).next(original))
  }
})

test('All eight commitments recheck legal actions and cancel on an invalid or stale turn',async()=>{
  for(const sides of [2,3,4]){
    const label=sides===2?'duel':'melee'
    const opening=start(sides===2?{}:{sides,mode:'city',project:'either',victory:'eliminate'})
    const x=M.v12LeagueInputs(opening)
    for(const [k,name] of M.v12LeagueNames[label].entries()){
      const s=structuredClone(opening)
      const t=M.v12LeagueOption(s,label,k)
      assert.equal(t.plan.name,name)
      assert.equal(t.next({...s,round:2}),null)
      assert.equal(t.next({...s,side:1}),null)
      assert.equal(t.next({...s,phase:'won'}),null)
      assert.equal(await M.v12LeagueOption(s,label,k,true,()=>false),null)
      let actions=0
      while(!s.side&&s.phase==='playing'&&s.round===1){
        const a=t.next(s)
        assert.ok(a&&++actions<=150&&M.act(s,a))
        if(a.kind==='end')break
        assert.deepEqual(x,M.v12LeagueInputs(s))
        assert.ok(M.townCounts(s).trade<=1&&M.townCounts(s).actions<=1)
      }
    }
    const t=await M.v12bTurn(opening,M.v12bModel,true,()=>true)
    assert.equal(M.v12bNames[t.index],t.plan.name)
    assert.equal(M.v12bTurn(opening).index,t.index)
    assert.equal(await M.v12bTurn(opening,M.v12bModel,true,()=>false),null)
  }
})

test('Other duels preserve the V12.1 choice and unsupported boards decline the controller',()=>{
  for(const opts of [{townLimits:{}},{townLimits:{actions:3,trade:1}},{mode:'city'},{victory:'eliminate'}]){
    const s=start(opts),old=M.v12xTurn(s),now=M.v12bTurn(s)
    assert.equal(now.index,old.index)
    assert.deepEqual(now.next(s),old.next(s))
  }
  assert.equal(M.v12bTurn(start({size:1})),null)
  assert.equal(M.v12bTurn({...start(),side:1}),null)
})

test('The historical replay preserves the two older 1+1 baselines',()=>{
  const {records,combined}=JSON.parse(src(data('historical.json')))
  assert.equal(records.length,44)
  assert.deepEqual(combined.v12x,{wins:20,draws:6,losses:18})
  assert.equal(combined.v12b.wins,records.filter(g=>g.seat===g.result.winner).length)
  for(const record of records)assert.deepEqual(record.config.townLimits,one)
})
