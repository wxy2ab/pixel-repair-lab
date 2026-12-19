// Read sealed games only. Record forecasts before acting, never inspect a random stream.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {out,prefix} from './mistvale-evolution-inlet-finish-origin.mjs'
import {setup} from './mistvale-evolution-inlet-finish-run.mjs'

const revision=version([...sources('mistvale-evolution-inlet-finish-audit.mjs')])
const legacy='79bc96814b937c1d14e0af2052906895f25ffcdd1ae4cc2cffd9014c8eb72c61'
function forecasts(M,mask,{map,seat,cut},one,report){
  const g=open(map.config),shots=[],rounds=[],events=[]
  const expected=report.own.filter(t=>t.offset>=cut)
  try{
    for(const [i,[k,round,a]] of one.data.trace.entries()){
      if(i>=cut&&k===seat&&round<=one.data.trace[cut-1][1]+3){
        const v=g.view()
        v.config.seed=0
        mask.wrap(live=>{
          const s=M.v4Visible(live),pool=s.commands[0],funds=M.v11Orders.funds(s)
          if(rounds.at(-1)?.round!==round)rounds.push({round,first:i+1,funds,points:pool.points})
          if(['end','use','promote','order','learn','build'].includes(a.kind))
            events.push({round,n:i+1,points:pool.points,funds,action:a})
          if(a.kind==='attack'){
            const u=s.units.find(q=>q.id===a.id),t=s.units.find(q=>q.id===a.target)
            if(t?.type==='leader'){
              const x=M.preview(s,a.id,a.target,a.attack)
              assert.ok(x)
              const {damage,strikes}=x.attacker,{dealt,kill,loss}=M.exchangeOdds(u,t,x)
              const actual=expected.find(t=>t.offset===i)
              assert.deepEqual([t.hp,t.id,u.id,round],[actual.hp,actual.target,actual.attacker,actual.round])
              shots.push({round,n:i+1,funds,points:pool.points,actor:u.id,type:u.type,
                x:u.x,y:u.y,target:t.id,hp:t.hp,damage,strikes,dealt,kill,loss,left:actual.left})
            }
          }
          return {next:()=>a}
        })(v)
      }
      g.act(a)
    }
    assert.deepEqual(shots.map(t=>t.n),expected.filter(t=>t.round<=one.data.trace[cut-1][1]+3).map(t=>t.offset+1))
  }finally{g.dispose()}
  return {rounds,events,shots}
}
export function audit(verify=false){
  const src=setup(),{ref}=src,{map,seat,cut}=src.plan,old=join(out,legacy)
  const rows=get(src.dir,'rows'),controls=get(old,'rows'),s=get(ref.dir,'summary')
  assert.deepEqual([digest(get(old,'plan')),get(old,'plan').parent,digest(controls),digest(rows)],
    [legacy,src.key,'4f2ee84e15af99a10d2b2c5d69454840395abbd236e004fb105f408dc0b3771c',
      '08b758bb05eb8e63689a6c0190be006d52dbe05591bb15b216cd44d896431bf2'])
  const plan={revision,parent:src.key,reference:ref.key,legacy,map:map.i,seat,cut,split:'search'}
  const key=digest(plan),dir=join(out,key)
  const M=native()
  installKnownForts(M)
  const mask=protectedView(M)
  try{
    const cases=[{arm:'public',link:s.public.link,report:s.public.report},...rows]
    const diagnostics=cases.map(({arm,link,report,common,result})=>{
      const source=arm==='public'?ref:src
      const item=verified(source.dir,source.key,map,seat,arm),{one,receipt}=item
      const d=one.data,outcome=terminal(d,seat),same=prefix(ref.archive.one.data.trace,d.trace)
      assert.deepEqual([item.link,receipt.hash,receipt.n,report.hash,d.repairs,d.combat,digest(d.trace.slice(0,cut))],
        [link,outcome.hash,outcome.actions,outcome.hash,[],src.plan.combat,src.plan.prefix])
      if(result)assert.deepEqual([result,common],[outcome,same])
      const control=controls.find(q=>q.arm===arm)
      assert.equal(!!control,outcome.win)
      if(control){
        const proof=verified(old,legacy,map,seat,arm)
        assert.deepEqual([control.prior,control.link,digest(proof.one),control.result,control.compared],
          [link,proof.link,digest(one),outcome,d.trace.length])
      }
      return {arm,link,result:outcome,firstChange:result?same+1:null,proof:control?.link??null,
        ...forecasts(M,mask,src.plan,one,report)}
    })
    write(dir,'plan',plan,verify)
    write(dir,'diagnostics',diagnostics,verify)
    const summary={key,hash:digest(diagnostics),uniqueSeats:1,winners:diagnostics.filter(t=>t.result.win).map(t=>t.arm)}
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
    for(const r of diagnostics)console.log(r.arm,r.shots.map(t=>[t.n,t.hp,t.left,t.damage,t.strikes,t.kill]))
  }finally{mask.close()}
}
if(import.meta.main)audit(process.argv.includes('--verify'))
