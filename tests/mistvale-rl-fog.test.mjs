import test from 'node:test'
import assert from 'node:assert/strict'
import {forecast,mix,path} from '../scripts/mistvale-rl-fog.mjs'
import {adapter,inspect} from '../scripts/mistvale-rl-fog-choice.mjs'
import {action} from '../scripts/mistvale-evolution-inlet-watchtower-policy.mjs'
import {source,control,has} from '../scripts/mistvale-evolution-inlet-lance-control.mjs'
import {replay} from '../scripts/mistvale-evolution-inlet-selfplay-replay.mjs'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'

const eq=assert.deepEqual
const keys=['dealt','taken','kill','loss']
const values=x=>keys.map(k=>x[k])
const command=Object.freeze({kind:'attack',id:73,target:7,attack:0})
const weights={all:[1,0,0],'2/3/4':[0,.5,.5]}
const odds=(dealt,taken=5,kill=.25,loss=.125)=>({dealt,taken,kill,loss,revive:0,enemyRevive:0})

test('fog mixture selects the narrowest available cell and preserves unrelated odds',()=>{
  const rounds=[1,6,7,10,11,14,15,20,21,30,31]
  eq(rounds.map(r=>path(r,3,4)[1]),['p0','p0','p1','p1','p2','p2','p3','p3','p4','p4','p5'])
  eq(path(14,3,4),['all','p2','2/3','2/3/4'])
  const base=Object.freeze({...odds(40,4,1,0),revive:.25})
  const row={own:3,c3:odds(20,8,.5,.25),c4:odds(8,16,0,1)}
  const table={all:[1,0,0],p2:[0,1,0],'2/3':[0,0,1],'2/3/4':[.25,.25,.5]}
  eq(mix(table,base,row,14,4),{...base,dealt:19,taken:11,kill:.375,loss:.5625})
  eq(values(mix(table,base,row,14,3)),values(row.c4))
  eq(values(mix(table,base,{...row,own:2},14,3)),values(row.c3))
  eq(mix(table,base,row,15,4),base)
  assert.equal(mix(null,base,{known:true},14,4),base)
  for(const w of [undefined,[1,0],[1.1,-.1,0],[1,0,.25],[NaN,0,1]]){
    assert.throws(()=>mix({all:w},base,row,14,4),/fog weights/)
  }
  assert.throws(()=>mix(table,base,{...row,c4:odds(Infinity)},14,4),/Invalid forecast/)
})

function fixture({known=false,capital=null,hidden=false,phoenix=false}={}){
  const calls=[]
  const spawn={x:4,y:0,side:2,type:'leader'}
  const map={w:6,h:1,tiles:['......'],spawns:[spawn,{x:5,y:0,side:1,type:'leader'}]}
  const actor={x:1,y:0,hp:40,id:73,side:0,type:'archer'}
  const target={x:0,y:0,hp:40,id:7,side:2,type:'infantry',gear:phoenix?'phoenix':null}
  const alternative={x:2,y:0,hp:40,id:8,side:1,type:'infantry'}
  const capitals=Object.freeze([{type:'citadel',level:3},null,capital])
  const config={sides:4,victory:'leaders'}
  Object.defineProperty(config,'seed',{get(){assert.fail('Map seed used')}})
  const v=Object.freeze({fog:true,phase:'playing',side:0,round:14,config,
    eco:Object.freeze({capitals}),units:[actor,target,alternative]})
  const M={
    v4Visible:s=>s,mapOf:()=>map,
    explored:(s,p)=>p.x===4?known:!(hidden&&p.x===0),
    preview(s,id,to,attack){
      eq([id,attack],[73,0])
      eq(s.eco.capitals[0],capitals[0])
      assert.equal(s.eco.capitals[1],null)
      const city=s.eco.capitals[2]
      calls.push([to,city?.level??0])
      if(to===8)return odds(27)
      if(city)assert.equal(city.type,'citadel')
      return odds(city?.level===4?12:city?.level===3?18:30)
    },
    exchangeOdds:(u,t,duel)=>duel,forecast:()=>odds(9,0,0,0),
    stats:()=>({reach:1,attacks:[{reach:1}],heal:0}),
    distance:(a,b)=>Math.abs(a.x-b.x),sight:()=>true,formation:()=> 'line'
  }
  return {M,v,calls}
}

test('only an unexplored enemy capital gets disposable level 3 and 4 previews',()=>{
  const {M,v,calls}=fixture()
  eq(forecast(M,v,command,weights),odds(15))
  eq(calls,[[7,0],[7,3],[7,4]])
  assert.equal(v.eco.capitals[2],null)
  for(const config of [{known:true},{capital:{type:'citadel',level:2}},{hidden:true},{phoenix:true}]){
    const f=fixture(config)
    assert.equal(forecast(f.M,f.v,command,null),null)
    eq(f.calls,[])
  }
  assert.equal(forecast(M,{...v,fog:false},command,null),null)
  assert.equal(forecast(M,v,{kind:'move'},null),null)
  assert.equal(forecast({...M,preview:()=>null},v,command,null),null)
})

test('inspection retains the original command, and intervention keeps the attacker id once',()=>{
  const {M,v}=fixture()
  const event=inspect(M,v,command,weights)
  assert.ok(event)
  eq(event.prior,command)
  eq([event.priorAdvantage,event.advantage],[-3,12])
  eq(event.options.map(o=>[o.target,o.dealt,o.threat]),[[7,15,9],[8,27,9]])
  const swap={kind:'attack',id:73,target:8,attack:0}
  eq(action(event,event.style),swap)
  assert.equal(inspect(M,v,command,{all:[1,0,0]}),null)
  const notices=[]
  const parent=(_M,ctx)=>()=>({next(){
    ctx.notify({stage:'original',action:command})
    return command
  }})
  const turn=adapter(parent,weights)(M,{notify:e=>notices.push(e)},()=>({next:()=>command}))
  const driver=turn(v)
  eq(driver.next(v),swap)
  eq(driver.next(v),command)
  eq(notices.map(t=>[t.stage,t.event.prior,t.action]),[['watchtower',command,swap]])
})

test('protected SEARCH replay matches archived public city hypotheses on map 14',
  {skip:!has(14)&&'Local SEARCH control unavailable'},()=>{
    const src=source(14),{data}=control(src)
    eq(data.hash,'1d1a5a1cd1fcc1273b5d1cb4ef826a9de524ca009b05a224b1bf96358b9a7bda')
    const M=native(),undo=installKnownForts(M),mask=protectedView(M)
    const seen=[]
    try{
      replay(M,mask,src.m,data,(_k,r,a)=>a.kind==='attack'&&(r===12||r===14),(v,a,i)=>{
        if(![397,612,649].includes(i))return
        seen.push(i)
        const before=structuredClone(v.eco.capitals)
        // Public input fixture from impact-cities-v1/case-14 and impact-data.
        // No simulator labels are consulted by the controller or the test.
        if(i===612)assert.equal(forecast(M,v,a,null),null)
        if(i===397){
          eq([a.id,a.target],[49,16])
          const result=[0,1,2].map(k=>forecast(M,v,a,{all:[0,1,2].map(j=>+(j===k))}))
          eq(result.map(t=>t.dealt),[26.973612,26.9694,26.966015999999996])
          eq(forecast(M,v,a,weights).dealt,(result[1].dealt+result[2].dealt)/2)
        }
        if(i===649){
          eq([a.id,a.target],[44,61])
          eq(values(forecast(M,v,a,{all:[1,0,0]})),
            [30.800493768203268,13.17067505589322,.245007601471488,.6931627954457806])
          eq(values(forecast(M,v,a,{all:[0,1,0]})),
            [17.2373807887872,13.43732089586647,.03886233083903998,.9598086354190337])
        }
        eq(v.eco.capitals,before)
        return i===649
      })
      eq(seen,[397,612,649])
    }finally{mask.close();undo()}
  })
