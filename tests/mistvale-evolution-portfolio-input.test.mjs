import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {input} from '../scripts/mistvale-evolution-portfolio-input.mjs'
import {best} from '../scripts/mistvale-evolution-relay-learn.mjs'

// Pin the first fully confirmed eight-round snapshot instead of a moving
// latest file. A later immutable key may be supplied for the same audit.
const eighth='f095409cb361c26d6edae757fca39cc7a47639055fdba9c71b4db2ebdbb6c697'
const incomplete='7feb9aff07ee890a348671d0a6cd81d0f789c38de4a037ad77e963d82d0cb78e'
const key=process.env.MISTVALE_PORTFOLIO_KEY??eighth
const history=k=>new URL('../training/mistvale/evolution/branch/inventory/history/'+k+'.json',import.meta.url)

test('Only explicit immutable portfolio keys are accepted',async()=>{
  for(const id of [undefined,null,'latest','../latest',eighth.toUpperCase(),eighth+'0']){
    await assert.rejects(input(id),/Expected an inventory history key/)
  }
})

test('A partly completed focus round is ineligible even after four branch generations',
  {skip:!existsSync(history(incomplete))},async()=>{
    await assert.rejects(input(incomplete),/Incomplete focus generation/)
  })

test('Rejoin all eight training stages including losses and equivalent but distinct winning programs',
  {timeout:600000,skip:key===eighth&&!existsSync(history(key))},async t=>{
    const result=await input(key)
    const book=JSON.parse(readFileSync(history(key),'utf8'))
    const games=book.games.filter(g=>!g.win)
    assert.equal(result.key,key)
    assert.deepEqual(result.total,book.total)
    assert.equal(result.items.length,246)
    assert.deepEqual(result.items.map(g=>g.id),games.map(g=>g.id))
    let records=0,duplicates=0,wins=0,solved=0,ties=0
    for(const [j,{id,origin,task,proof,row}] of result.items.entries()){
      assert.equal(origin,games[j].origin)
      assert.equal(origin,task.origin)
      assert.equal(task.stage+'-'+task.i,id)
      assert.equal(proof.row.i,task.i)
      assert.equal(row.length,new Set(row.map(g=>g.link)).size)
      const top=row[best(row)]
      assert.equal(top.win,!!games[j].solvedBy)
      if(top.win)solved++
      const paths=new Set([proof.hash])
      for(const g of row){
        assert.equal(g.stream,0)
        assert.equal(g.combat,row[0].combat)
        assert.equal(g.seat,proof.row.seat)
        assert.equal(g.players,proof.row.config.sides)
        assert.equal(g.stage+'-'+g.i,id)
        assert.ok(Array.isArray(g.events)&&g.program.base)
        assert.equal(g.duplicate,paths.has(g.hash))
        paths.add(g.hash)
        records++
        if(g.duplicate)duplicates++
        if(g.win)wins++
        if(g.win&&g.link!==top.link&&['rounds','losses','actions'].every(k=>g[k]===top[k]))ties++
      }
    }
    assert.equal(solved,book.total.added)
    if(key===eighth){
      assert.deepEqual({records,wins,duplicates,solved},{records:3168,wins:258,duplicates:180,solved:102})
      assert.ok(ties>=8,'Equal-quality winners must not be dropped')
    }
    t.diagnostic(JSON.stringify({key,records,wins,duplicates,solved,ties}))
  })
