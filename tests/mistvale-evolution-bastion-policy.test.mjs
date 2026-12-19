import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {field,formation,destination} from '../scripts/mistvale-evolution-bastion-policy.mjs'
import {muster,place} from '../scripts/mistvale-evolution-bastion-muster.mjs'
import {volley} from '../scripts/mistvale-evolution-bastion-relief.mjs'

const engine={distance:M.distance,mapOf:()=>({tiles:Array(9).fill('.........')}),
  canScreen:M.canScreen,formation:M.formation,stats:()=>({heal:0}),v4Visible:s=>s}
const unit=(id,x,y,type='infantry')=>({id,x,y,type,side:0,branch:0,mp:5,hp:30})
const leader=unit(1,8,0,'leader')
const spec={start:4,stop:7,force:12,wait:1,gear:false,guard:30,fast:0,dx:2,dy:0,arrows:3}

test('Screening does not remove the available firing cells. Occupying them does.',()=>{
  const s={units:[leader,unit(2,7,0),unit(3,8,1)]}
  assert.deepEqual(destination(engine,s,unit(9,7,3),'corner'),{x:8,y:0,z:0})
  assert.deepEqual(formation(engine,s,leader),{
    adjacent:[2,3],guards:[2,3],heal:[],gaps:0,shots:9,uncovered:0})
  for(const p of field(engine,s,leader))if(p.d>1)s.units.push(unit(s.units.length+1,p.x,p.y,'archer'))
  assert.equal(formation(engine,s,leader).shots,0)
  s.units.at(-1).hp=0
  assert.equal(formation(engine,s,leader).shots,1)
  const hidden=s.units.at(-1)
  const fog={...engine,explored:(_,p)=>M.distance(hidden,p)!==0}
  assert.equal(formation(fog,{...s,fog:true},leader).shots,0)
})

test('Preserve occupied slots, filter paths through fog, and never move a recorded escort twice',()=>{
  const s={units:[leader,unit(2,7,0),unit(3,4,0)],phase:'playing',side:0,fog:true}
  const mock={...engine,explored:(_,p)=>p.y===0,
    moves:(_,id)=>{
      assert.equal(id,3)
      return [{x:8,y:1,cost:4,path:[{x:8,y:1}]},{x:6,y:0,cost:2,path:[{x:5,y:0},{x:6,y:0}]}]
    }}
  assert.deepEqual(place(mock,s,leader,spec,new Set(),true),{kind:'move',id:3,x:6,y:0,z:0})
  assert.equal(place(mock,s,leader,spec,new Set([3]),true),undefined)
})

test('Muster only acts in the selected window, uses live legal prices and refuses unquoted trades',()=>{
  const s={round:4,units:[unit(1,6,2,'leader')],fog:true}
  const mock={...engine,explored:(_,p)=>p.x!==8,recruitCells:()=>[{x:8,y:0},{x:7,y:2}],
    recruitTypes:()=>['infantry','archer'],twilightUnit:(_,u)=>u,
    stats:u=>u.type==='archer'?{cost:14,reach:3}:{cost:12,reach:1},
    v11Orders:{pay:(_,a,cost)=>{assert.equal(cost.gold,14);return a}}}
  const fallback={},ctx={fallback:()=>fallback,notify:()=>{}}
  const start=muster(mock,ctx,spec,[])
  for(const round of [3,8])assert.equal(start({round}),fallback)
  assert.deepEqual(start(s).next(),{kind:'recruit',type:'archer',x:7,y:2,z:0})
  mock.v11Orders.pay=()=>({kind:'economy',op:'trade'})
  mock.economy={quote:()=>null}
  assert.throws(()=>start(s).next(),/Unquoted/)
})

test('Stationary response uses current targets, excluding hidden foes and spent units',()=>{
  const s={fog:true,units:[leader,unit(2,7,0,'archer'),
    {...unit(3,5,0,'leader'),side:1},{...unit(4,5,1),side:1}]}
  const mock={...engine,targets:(_,id)=>id===2?[3,4]:[],explored:(_,p)=>p.id!==3,
    stats:()=>({attacks:[{}],reach:2}),expected:t=>t,
    preview:(_,id,t)=>{assert.equal(t,4);return {attacker:5,defender:1}}}
  assert.deepEqual(volley(mock,s).action,{kind:'attack',id:2,target:4,attack:0})
  s.units[1].acted=true
  assert.equal(volley(mock,s),undefined)
})

const key='e971fd91c84cc3a3e2e770e11f5162de6ec772aea9dce3c94d816e2bc35614ab'
const file='training/mistvale/evolution/duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/recovery/'+key+'/summary.json'
const packed=path=>JSON.parse(gunzipSync(readFileSync(path)))
test('Sealed training archive reproduces the two solves, eleven matched losses and all fingerprints',
  {skip:!existsSync(file)},()=>{
    const {key:found,...body}=JSON.parse(readFileSync(file))
    assert.equal(found,key)
    assert.equal(digest(body),key)
    assert.equal(body.previous,'cc8c64479acc47f1d55cf39cd8cc4e68c41e42c71d242d2923d58b094f321222')
    assert.deepEqual(body.training,{total:1024,before:984,after:986})
    assert.deepEqual(body.added,['1-92','2-76'])
    assert.equal(body.attempts.length,117)
    assert.equal(body.extra.length,6)
    assert.equal(new Set(body.extra.map(w=>w.result.hash)).size,5)
    const runs=new Map()
    for(const t of body.attempts){
      const {data,log,link}=packed(t.file)
      assert.equal(digest([t.key,data,log]),t.link)
      assert.equal(link,t.link)
      runs.set(t.link,{...t,log,trace:data.trace})
    }
    for(const w of body.extra){
      const {origin,data,link}=packed(w.file)
      assert.equal(digest([origin,data]),w.link)
      assert.equal(link,w.link)
      assert.deepEqual(runs.get(origin.source).trace,data.trace)
      assert.equal(w.result.winner,w.seat)
    }
    const controls=body.attempts.filter(t=>t.mode==='bastion-ablate')
    assert.equal(controls.length,11)
    const dir=controls[0].file.split('/games/')[0]
    const {selected}=JSON.parse(readFileSync(dir+'/plan.json'))
    const rows=JSON.parse(readFileSync(dir+'/rows.json'))
    for(const t of selected){
      const main=runs.get(t.link)
      const counter=t.id==='1-92'
      assert.equal(main.result.win,true)
      assert.equal(main.result.losses,0)
      assert.equal(main.result.rounds,counter?18:11)
      assert.equal(main.log.at(-1).shots,counter?1:0)
      const best=body.best.find(w=>w.id===t.id)
      assert.equal(best.result.losses,0)
      const draft=run=>run.trace.filter(([k,r,a])=>k===run.seat&&r===t.spec.policy.start&&
        a.kind==='recruit').map(line=>line[2].type)
      assert.deepEqual(draft(main),['archer','archer','archer','infantry','infantry','infantry'])
      if(counter){
        const reply=main.trace.filter(([k,r])=>k===main.seat&&r===8).map(line=>line[2])
        assert.deepEqual(reply.map(a=>[a.kind,a.id,a.target]),
          [['attack',22,3],['attack',20,3],['end',undefined,undefined]])
      }else{
        const alt=runs.get(best.origin.source)
        assert.equal(draft(alt).filter(type=>type==='archer').length,1)
        assert.deepEqual([alt.log.at(-1).gaps,alt.log.at(-1).shots],[1,1])
      }
      const matches=rows.filter(r=>r.id===t.id)
      assert.deepEqual(matches.map(r=>r.treatment),['noDraft','noMovement',...t.moves.keys()])
      for(const {link,treatment,actual} of matches){
        const run=runs.get(link)
        assert.equal(actual.out,counter?8:9)
        assert.equal(run.result.win,false)
        assert.deepEqual(draft(run),treatment==='noDraft'?[]:draft(main))
        if(typeof treatment==='number'){
          const offset=t.moves[treatment].offset
          assert.deepEqual(run.trace.slice(0,offset),main.trace.slice(0,offset))
          assert.equal(run.trace[offset][2].kind,'end')
        }
      }
    }
  })
