import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {trials as sector} from '../scripts/mistvale-evolution-vigil-sector-games.mjs'
import {trials as angle} from '../scripts/mistvale-evolution-vigil-angle-games.mjs'
import {review} from '../scripts/mistvale-evolution-vigil-sector-check.mjs'
import {contrast} from '../scripts/mistvale-evolution-vigil-confirm.mjs'

test('the matched-stream summary counts joint wins separately from gains',()=>{
  const cases=[[false,true,false],[true,true,false],[false,false,true]].map(([base,vigil,sector],i)=>
    ({stream:i+4,results:{base:{win:base},vigil:{win:vigil},sector:{win:sector}}}))
  assert.deepEqual(contrast(cases),{
    base:{wins:[5],n:3,gain:0,loss:0},
    vigil:{wins:[4,5],n:3,gain:1,loss:0},
    sector:{wins:[6],n:3,gain:1,loss:1}
  })
})
const snapshot=join(sector.dir,'sensitivity','4-24',
  '34fdd35a274ada7eeebf31bc697f4e6d32fc82f78400c569c25ff799a9e27e9a','summary.json')
test('paired exploratory streams retain the threatened ray until the opponent acts',
  {skip:!existsSync(snapshot)&&'Optional training evidence unavailable'},()=>{
    const {rows}=review({verify:true})
    assert.deepEqual(rows.map(t=>t.stream),[1,2,3])
    for(const {change,attacks,result} of rows){
      assert.equal(result.win,true)
      assert.equal(change.before[2].kind,'move')
      assert.equal(change.after[2].kind,'end')
      assert.equal(change.before[2].id,23)
      assert.equal(change.before[1],6)
      const incoming=attacks.filter(t=>t.round===7)
      assert.ok(incoming.some(t=>t.screens.some(u=>u.id===23&&u.x===1&&u.y===0)))
      assert.ok(incoming.at(-1).after>0)
    }
  })
test('both directional archives bind legal event traces to the original 69 training seats',
  {skip:!existsSync(join(sector.dir,'vigil-sector','hard','summary.json'))&&'Optional training archive unavailable'},()=>{
    const a=angle.readTrial('hard','vigil-angle'),b=sector.readTrial('hard','vigil-sector')
    assert.deepEqual(a.plan.tasks,b.plan.tasks)
    for(const [api,db] of [[angle,a],[sector,b]]){
      assert.equal(db.jobs.length,69)
      let corrected=0
      for(const job of db.jobs){
        const {row,data}=api.unpack(job)
        assert.deepEqual(row,db.rows[job.j])
        for(const t of data.events.filter(e=>e.protection)){
          const {before,after,saved,phase}=t.protection
          assert.ok(before.total>after.total)
          assert.equal(saved,Math.round((before.total-after.total)*1000)/1000)
          assert.equal(t.action.kind,'move')
          if(phase==='final'){
            corrected++
            assert.equal(data.trace[t.offset+1][2].kind,'end')
          }
        }
      }
      assert.ok(corrected>0)
    }
  })
