import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {M,dir} from '../scripts/mistvale-v12c-runtime.mjs'
import {schedule,faction} from '../scripts/mistvale-v12c-maps.mjs'
import {rows,sha,src} from '../scripts/mistvale-parallel.mjs'

const read=file=>new URL(file,dir)
const json=file=>JSON.parse(src(read(file+'.json')))
const script=name=>new URL('../scripts/'+name+'.mjs',import.meta.url)
function verify(name,...args){
  return execFileSync(process.execPath,[fileURLToPath(script(name)),...args],{encoding:'utf8'})
}
const start=(options={})=>M.createExpedition(M.scenario({seed:146003573,size:3,fog:'all',
  mode:'war',race:0,richness:2,sides:2,neutral:'off',frontier:'off',difficulty:2,length:1,
  victory:'leaders',townLimits:{actions:1,trade:1},...options}))

test('Tidekin pricing and promotion are shared by all seats, with amphibious mobility intact',()=>{
  for(const side of [0,1,2,3]){
    const ranks=[0,1,2].map(branch=>M.stats({side,type:'reefbow',branch}))
    for(const rank of ranks){
      assert.equal(rank.cost,15)
      assert.equal(rank.mobility.water,'aquatic')
      assert.equal(rank.mobility.hills,3)
      assert.equal(rank.reach,Math.max(...rank.attacks.map(a=>a.reach)))
    }
    assert.deepEqual(ranks.map(r=>r.reach),[3,4,2])
    assert.deepEqual(ranks.map(r=>r.hp),[27,35,40])
    assert.equal(ranks[0].attacks[0].damage,8)
    assert.equal(ranks[0].physicalDefense,5)
    assert.equal(ranks[0].evade??0,0)
  }
  const s=start({race:4})
  s.gold[0]=14
  const a={kind:'recruit',type:'reefbow',...M.recruitCells(s)[0]}
  assert.equal(M.act(s,a),null)
  s.gold[0]=15
  assert.ok(M.act(s,a))
  assert.equal(s.gold[0],0)
  assert.ok(M.valid(s))
})

test('New strategies use public features and support interruption, reloading and legal one-slot spending',async()=>{
  const settings=[
    {race:4},{race:1},{sides:3,race:4,mode:'city',victory:'eliminate',project:'trade'},
    {sides:3,race:2},{sides:4,race:5,mode:'city',victory:'eliminate',project:'beacon'}]
  for(const opts of settings){
    const s=start(opts),other=structuredClone(s),head=M.v12MarshalGroup(s)
    const x=M.v12MarshalInputs(s)
    assert.equal(x[20],opts.race)
    other.gold[1]+=1e4
    for(const u of other.units.filter(t=>t.side&&!M.explored(other,t)))u.hp=1
    assert.deepEqual(M.v12MarshalInputs(other),x)
    const turn=M.v12cTurn(s)
    assert.equal(turn.plan.name,M.v12cNames[turn.index])
    assert.equal(turn.index,M.v12cTurn(other).index)
    const asyncTurn=await M.v12cTurn(s,M.v12cModel,true,()=>true)
    assert.equal(turn.index,asyncTurn.index)
    assert.deepEqual(turn.next(s),asyncTurn.next(s))
    assert.equal(await M.v12cTurn(s,M.v12cModel,true,()=>false),null)
    for(const plan of M.v12cPlans[head]){
      const live=structuredClone(s)
      const d=M.v12cOption(live,plan)
      assert.equal(d.next({...live,round:2}),null)
      assert.equal(d.next({...live,side:1}),null)
      assert.equal(d.next({...live,phase:'won'}),null)
      let commands=0
      while(!live.side&&live.round===1&&live.phase==='playing'){
        const a=d.next(live)
        assert.ok(a&&++commands<150&&M.act(live,a),JSON.stringify({opts,plan,a}))
        const use=M.townCounts(live)
        assert.ok(use.trade<=1&&use.actions<=1)
        if(a.kind!=='end'){
          assert.deepEqual(M.v12MarshalInputs(live),x)
          assert.equal(M.v12cTurn(live).index,turn.index)
        }
      }
      assert.ok(M.valid(live))
    }
  }
  for(const cfg of [{mode:'city'},{victory:'eliminate'}]){
    const s=start(cfg)
    assert.deepEqual(M.v12cTurn(s).next(s),M.v12bTurn(s).next(s))
  }
  assert.equal(M.v12cTurn(start({size:2})),null)
})

test('Training returns refit without reading either test panel and every seat matches the published rules',()=>{
  verify('train-mistvale-v12c','--verify')
  verify('audit-mistvale-v12c','--verify')
  const fit=json('fit')
  assert.equal(fit.modelSHA256,sha(JSON.stringify(M.v12MarshalModel)))
  assert.equal(fit.trainerSHA256,sha(src(script('train-mistvale-v12c'))))
  const train=schedule('train')
  assert.equal(train.length,430)
  assert.equal(train.reduce((n,g)=>n+M.v12MarshalOptions(g.pool,faction(g.config,g.seat)).length,0),1898)
  assert.equal(rows(read('train-reserves.jsonl')).length,150)
  for(const head of Object.keys(M.v12Plans)){
    const model=M.v12MarshalModel[head]
    assert.equal(model.prior.length,fit.stats[head].plans.length)
    if(model.arms)assert.deepEqual(model.arms,fit.stats[head].plans)
    assert.ok(model.prior.every(Number.isFinite)&&model.strength>0)
    assert.ok(model.axes.every(([i,v])=>i>=0&&i<21&&v>0))
    for(const [x,q] of model.points){
      assert.ok(x.length===21&&x.every(Number.isFinite))
      assert.ok(q.length===model.prior.length&&q.every(Number.isFinite))
    }
  }
})

test('Independent tests cover each faction, all opponent pairs and full-fog city elimination',()=>{
  const games=rows(read('test.jsonl')),prior=rows(read('baseline.jsonl'))
  assert.equal(games.length,334)
  assert.equal(prior.length,games.length)
  assert.equal(new Set(games.map(g=>g.terrainHash)).size,134)
  const duel=games.filter(g=>g.pool==='duel')
  const sea=duel.filter(g=>faction(g.config,g.seat)===4)
  assert.equal(sea.length,40)
  assert.equal(new Set(sea.map(g=>faction(g.config,1-g.seat))).size,5)
  const triad=games.filter(g=>g.pool==='triad')
  assert.equal(triad.length,108)
  assert.ok(triad.every(g=>g.config.sides===3&&g.config.victory==='eliminate'))
  assert.equal(triad.filter(g=>g.config.fog==='all').length,90)
  assert.equal(triad.filter(g=>g.config.mode==='city').length,54)
  assert.ok(triad.some(g=>g.config.mode==='city'&&g.config.fog==='all'&&g.config.townLimits?.actions===1))
  for(const set of [duel,triad,games.filter(g=>g.pool==='wide')]){
    assert.equal(new Set(set.map(g=>faction(g.config,g.seat))).size,6)
  }
  for(const [index,t] of games.entries()){
    assert.equal(t.openingHash,prior[index].openingHash)
    assert.ok(t.turns.every(n=>n>0))
  }
})

test('Follow-up seats are new, paired and evaluated with the frozen Tidekin head',()=>{
  const pilot=rows(read('pilot/test.jsonl'))
  const original=new Set(pilot.map(t=>t.terrainHash))
  const fresh=rows(read('coast-test.jsonl'))
  const fit=json('fit'),summary=json('coast')
  assert.equal(fit.stats.tide.count,150)
  assert.equal(rows(read('coast-train.jsonl')).length,400)
  assert.equal(fresh.length,160)
  assert.equal(new Set(fresh.map(t=>t.terrainHash)).size,80)
  assert.ok(fresh.every(t=>!original.has(t.terrainHash)&&faction(t.config,t.seat)===4))
  for(const [i,r] of fresh.entries()){
    if(!(i%2))continue
    const previous=fresh[i-1]
    assert.equal(r.openingHash,previous.openingHash)
    assert.equal(r.seat,previous.seat)
    assert.equal(r.selected,M.v12MarshalPick(r.x,'tide',M.v12MarshalModel.tide))
  }
  assert.equal(summary.one.v12c.games,40)
  assert.equal(summary.all.v12c.wins-summary.all.v12b.wins,summary.all.gained-summary.all.lost)
  for(const r of [0,1,2,3,5])assert.equal(summary['vs'+r].v12c.games,16)
})

test('Terrain and balance interventions use both seats and identical maps per comparison',()=>{
  const shared=new Map()
  for(const panel of ['study','extra','transfer','mirror']){
    const {games,stats}=json('shore-'+panel)
    assert.equal(games.length,stats.length*60)
    const hashes=panel==='mirror'?new Map():shared
    for(let i=0;i<games.length;i+=2){
      const a=games[i],b=games[i+1]
      assert.deepEqual([a.seat,b.seat],[0,1])
      assert.equal(a.terrainHash,b.terrainHash)
      assert.equal(a.config.race,4)
      assert.equal(b.config.opponent,4)
      assert.equal(a.config.opponent,b.config.race)
      const key=a.i+'/'+a.terrain
      if(hashes.has(key))assert.equal(a.terrainHash,hashes.get(key))
      hashes.set(key,a.terrainHash)
    }
    for(const stat of stats){
      const set=games.filter(g=>g.treatment===stat.treatment&&g.terrain===stat.terrain)
      assert.equal(set.length,60)
      assert.equal(set.filter(g=>g.seat===g.result.winner).length,stat.wins)
      assert.equal(set.filter(g=>g.result.winner===null).length,stat.draws)
    }
  }
})
