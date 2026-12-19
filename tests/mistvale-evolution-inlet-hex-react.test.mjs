import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {artifact} from '../scripts/mistvale-evolution-inlet-grid-snap.mjs'
import {get,grid,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {observe} from '../scripts/mistvale-evolution-inlet-corridor-view.mjs'
import {root as late} from '../scripts/mistvale-evolution-inlet-hex-late.mjs'
import {readRisk} from '../scripts/mistvale-evolution-inlet-hex-risk.mjs'
import {risk} from '../scripts/mistvale-evolution-inlet-hex-vector.mjs'
import {judge,respond,preview,live,defenses} from '../scripts/mistvale-evolution-inlet-hex-guard.mjs'
import {report} from '../scripts/mistvale-evolution-inlet-hex-react.mjs'

const eq=assert.deepEqual
// Only the first sealed SEARCH training batch. Never load the experiment under test.
function batch(){
  const s=get(late,'summary'),page=get(late,'batch-184')
  eq([digest(s),digest(page),digest(page.rows),page.index],
    ['7a2da23b4d4f2113a667c1616e710833c36e50b5649b40ee18ce1f632f309251',s.pages[0],page.hash,184])
  return page
}
test('real public windows match the two frozen heads, including both kinds of single alert',()=>{
  const heads=new Map([2,3,4].map(n=>[n,readRisk(n)])),cases=new Set()
  let n=0
  for(const g of batch().rows)for(const {x} of g.points){
    const h=heads.get(g.players),a=judge(h,x)
    const k=risk(h.killed,x),d=risk(h.hurt,x)
    const lethal=k>=h.threshold,injury=d>=h.damage
    eq([a.killed,a.hurt,a.alert],[k,d,lethal||injury])
    const {path:p,base:b}=x
    const fire=(.6*p.damage1+.25*p.damage2+.15*p.damage3)/Math.max(1,b.hp)
    eq([a.fire,a.score],[fire,1.6*k+.45*d+.13*Math.min(3,fire)+.003*p.cover-.0007*b.evade])
    cases.add(Number(lethal)*2+Number(injury));n++
  }
  eq(n,228)
  eq(cases,new Set([0,1,2,3]))
})
test('either threshold is inclusive, a score below both cannot trigger',()=>{
  const h=readRisk(2),{x}=batch().rows[0].points[0]
  const {killed:k,hurt:d}=judge(h,x)
  const gate=(threshold,damage)=>judge({...h,threshold,damage},x).alert
  assert.ok(k>0&&d>0&&k<1&&d<1)
  eq([gate(k,1),gate(1,d),gate(k,d),gate((1+k)/2,(1+d)/2)],[true,true,true,false])
})
test('only 15 through 22 may inspect the board, and a closed response stays closed',()=>{
  const visited=[],M={v4Visible(v){visited.push(v.round);return {units:[]}}}
  for(const round of [7,14,15,22,23,30]){
    for(const mode of defenses){
      eq(respond(M,{round},{held:new Set()},null,mode),undefined)
      eq(respond(M,{round},{closed:true},null,mode),undefined)
    }
  }
  eq(visited,[15,15,22,22])
  assert.throws(()=>live({},'unknown'),/Unknown reaction/)
})

test('fogged original turn agrees with archived view and preview, without replacing the base orders',()=>{
  const page=batch(),j=page.rows.findIndex(t=>t.i===6627),sample=page.rows[j]
  const point=sample.points.find(t=>t.seat===0&&t.round===19)
  const dir=join(grid,'184',page.grid.grid),plan=get(dir,'plan')
  eq([plan.config.split,digest(plan)],['search',page.grid.grid])
  const map=plan.maps.find(t=>t.i===sample.i)
  const {one,link}=artifact({dir,plan,grid:page.grid.grid},plan.tasks.findIndex(t=>t.i===map.i),'base')
  eq([link,one.data.hash,map.terrain],[page.receipts[j].link,page.receipts[j].trace,sample.terrain])
  eq(one.data.trace[point.offset],[0,19,{kind:'end'}])
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  const g=open(map.config),h=readRisk(2)
  try{
    for(const [seat,round,a] of one.data.trace.slice(0,point.offset)){
      eq([g.side,g.s.round],[seat,round])
      assert.ok(g.act(a))
    }
    const v=g.view()
    v.config.seed=0
    eq([g.side,g.s.round,!!v.fog,v.commands[0].used],[0,19,true,true])
    const inspect=mask.wrap(frame=>({next:()=>({x:observe(M,frame),actions:preview(M,frame,h)})}))
    const before=digest(v),{x,actions}=inspect(v).next(v)
    eq(digest(v),before)
    eq(x,point.x)
    const q=judge(h,x)
    eq([q.alert,q.killed<h.threshold,q.hurt>=h.damage],[true,true,true])
    eq([actions.ward,actions.formation?.kind],[null,'move'])
    function controller(mode,frame){
      const notes=[],original=[{kind:'attack',id:100,target:202},{kind:'end'}]
      const base=()=>({next:()=>original.shift()??assert.fail('base was advanced past end')})
      const start=mask.wrap(live(h,mode)(M,{notify:e=>notes.push(e)},base,()=>{}))
      return {turn:start(frame),notes}
    }
    // The synthetic attack is a sentinel returned by the stub, never played.
    const c=controller('formation',v)
    eq(c.turn.next(v),{kind:'attack',id:100,target:202})
    eq(c.notes,[])
    eq(c.turn.next(v),actions.formation)
    eq([c.notes.length,c.notes[0].stage,c.notes[0].before.alert],[1,'closing',true])
    eq(digest(v),before)

    // Separate synthetic command budget. The real recorded order was already used.
    const extra=g.view()
    extra.config.seed=0
    extra.commands[0]={used:false,points:M.commandTypes.ward.cost}
    const ward={kind:'order',order:'ward',id:point.id}
    eq(inspect(extra).next(extra).actions.ward,ward)
    const w=controller('ward',extra)
    eq(w.turn.next(extra).kind,'attack')
    eq(w.turn.next(extra),ward)
    eq(w.turn.next(extra),{kind:'end'})
    eq(w.notes.map(t=>t.step),['ward'])
    eq(digest(v),before)
  }finally{g.dispose();mask.close();undo()}
})

test('report counts every rotated seat including unchanged games, draws and timeouts',()=>{
  const result=(hash,win=false,timeout=false)=>({hash,win,timeout})
  const rows=[]
  function add(i,seat,n,base,ward=base,formation=base){
    const item=y=>({reused:y===base,y})
    rows.push({i,seat,n,base,ward:item(ward),formation:item(formation)})
  }
  // The four seats share a single completed baseline, and both timed-out
  // seats below share another. No seat or no-op may disappear in report().
  add(1,0,4,result('a',true),result('b',false,true))
  add(1,1,4,result('a'),result('c',true),result('d',false,true))
  add(1,2,4,result('a'),result('e'),result('f',true))
  add(1,3,4,result('a'))
  add(2,0,2,result('g',false,true),result('h',true))
  add(2,1,2,result('g',false,true),result('g',false,true),result('i'))
  eq(report(rows),{n:6,base:1,timeout:2,
    ward:{wins:2,gained:2,lost:1,timeouts:2,changed:4},
    formation:{wins:2,gained:1,lost:0,timeouts:2,changed:3}})
  const all=report(rows)
  for(const k of defenses)eq(all[k].wins,all.base+all[k].gained-all[k].lost)
  eq(report([]),{n:0,base:0,timeout:0,
    ward:{wins:0,gained:0,lost:0,timeouts:0,changed:0},
    formation:{wins:0,gained:0,lost:0,timeouts:0,changed:0}})
})
