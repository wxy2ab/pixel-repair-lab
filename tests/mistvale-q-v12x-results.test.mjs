import {dir,M} from '../scripts/mistvale-v12x-runtime.mjs'
import {src,rows,sha} from '../scripts/mistvale-parallel.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
const file=name=>new URL(name,dir)
const json=name=>JSON.parse(src(file(name)))
const digest=x=>sha(JSON.stringify(x))

test('V12.1 development, training, regression and first-attempt panels share no map seeds',()=>{
  const seeds=new Set()
  function register(log,count){
    const local=new Set(log.map(t=>t.config.seed))
    assert.equal(local.size,count)
    for(const seed of local){
      assert.ok(!seeds.has(seed),'Repeated seed '+seed)
      seeds.add(seed)
    }
  }
  register(rows(file('budget.jsonl')),96)
  register(rows(file('wide/games.jsonl')),168)
  register(json('previous.json').games,48)
  register(rows(file('development/wide.jsonl')),96)
  register(json('development/frontier.json').results,48)
  register(rows(file('duel.jsonl')),60)
  register(rows(file('wide.jsonl')),96)
  register(json('frontier.json').results,48)
})

test('V12.1 results belong to the loaded models and each pair shares a start',()=>{
  for(const name of ['wide','duel']){
    const log=file(name+'.jsonl'),all=rows(log),report=json(name+'-report.json')
    assert.equal(report.recordsSHA256,sha(src(log)))
    assert.equal(report.models.v12x,digest(M.v12xModel))
    assert.equal(report.models.v11,digest(M.v11Model))
    assert.equal(all.length,report.games)
    for(const [one,two] of Object.values(Object.groupBy(all,g=>g.config.seed))){
      assert.deepEqual(one.config,two.config)
      assert.deepEqual(one.mapSHA256,two.mapSHA256)
      if(name==='duel'){
        assert.deepEqual([one.seat,two.seat],[0,1])
        assert.equal(one.turns[0].viewSHA256,two.turns[0].viewSHA256)
      }else{
        assert.deepEqual([one.policy,two.policy],['v11','v12x'])
        assert.equal(one.openingSHA256,two.openingSHA256)
      }
    }
  }
  const frontier=json('frontier.json')
  for(const {config:c} of frontier.results){
    assert.equal(c.fog,'all')
    assert.deepEqual(c.townLimits,{actions:1,trade:1})
    assert.equal(c.frontier,'all')
    assert.equal(c.neutral,'random')
  }
  for(const p of ['v11','v12x']){
    assert.equal(frontier.overall[p].wins,frontier.results.filter(g=>g[p].won).length)
    assert.equal(frontier.overall[p].decisive,frontier.results.filter(g=>g[p].decisive).length)
  }
})
