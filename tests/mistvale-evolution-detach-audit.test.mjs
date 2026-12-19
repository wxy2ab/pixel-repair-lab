import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {detector,totals} from '../scripts/mistvale-evolution-detach-audit.mjs'
import {publicField} from '../scripts/mistvale-evolution-detach-lanes.mjs'

// Same public board in both cases. The shorter path in the first world
// crosses one hidden hex. There is also a completely public known detour.
function scene(hidden){
  const w=12,h=12
  const tiles=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>{
    if(x===6&&y===7)return hidden
    return (x===6&&[6,8,9].includes(y)||x===5&&[6,7].includes(y)||x===1&&y===1)?'.':'m'
  }).join(''))
  const layer={w,h,tiles},map={...layer,layers:[layer]}
  const A={stats:M.stats,skillTurn:()=>{},scenarioMap:()=>map,v4Visible:s=>s,
    explored:(s,p)=>s.fog[0][p.y*w+p.x]==='0'}
  runInNewContext(readFileSync(new URL('../games/mistvale/engine.js',import.meta.url),'utf8'),{MV:A})
  const enemy={id:2,type:'infantry',hp:25,x:6,y:6,mp:5,side:1,acted:false}
  const own={...enemy,id:1,side:0,y:9,acted:true}
  const lord={...own,type:'leader',x:1,y:1,id:3}
  const live={phase:'playing',round:5,side:0,units:[own,lord,enemy],config:{},fog:['0'.repeat(90)+'1'+'0'.repeat(w*h-91)]}
  return {A,live}
}

test('active staged local can disagree on identical observations, while projected paths agree',()=>{
  const [plain,rock]=['.','m'].map(hidden=>{
    const {A,live}=scene(hidden)
    return {field:publicField(A,live).tiles,hit:detector(A)(live)}
  })
  assert.deepEqual(plain.field,rock.field)
  assert.equal(plain.hit.kind,'boolean')
  assert.equal(plain.hit.actual,null)
  assert.equal(rock.hit.kind,'same')
  assert.deepEqual(plain.hit.projected,rock.hit.actual)
  assert.equal(plain.hit.first,null)
  assert.equal(rock.hit.first,5)
})

test('contact window follows the actual closure, skips remnants and expires at first + 4',()=>{
  const {A,live}=scene('m'),query=detector(A)
  assert.equal(query({...live,round:3}),undefined)
  assert.equal(query({...live,units:live.units.filter(u=>u.type!=='leader')}),undefined)
  assert.equal(query(live).first,5)
  assert.equal(query({...live,round:8}).first,5)
  assert.equal(query({...live,round:9}),undefined)
  assert.equal(detector(A)({...live,round:31}),undefined)
})

test('identity changes alone do not count as trigger changes, repeated seats share a physical map',()=>{
  const row=keys=>({i:12,seats:[{turns:4,contact:2,fog:4,changed:keys.map(kind=>({kind}))}]})
  assert.deepEqual(totals([row(['identity']),row(['boolean','boolean']),row(['boolean'])]),
    {games:3,maps:1,seats:3,turns:12,contact:6,fog:12,changed:4,boolTurns:3,boolSeats:2,boolMaps:1})
})
