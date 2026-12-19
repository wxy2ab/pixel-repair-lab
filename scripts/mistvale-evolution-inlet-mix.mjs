// A 2 x 2 intervention: score the opening with or without opportunities
// to redirect, then allow or forbid redirecting on the real second shot.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {opponent,runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {queue} from './mistvale-evolution-inlet-gap-bank.mjs'
import {root as unwon,source} from './mistvale-evolution-inlet-unwon.mjs'
import {context,learn,compare} from './mistvale-evolution-inlet-variety-learn.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {hybrids,programme} from './mistvale-evolution-inlet-mix-policy.mjs'
import {references,split} from './mistvale-evolution-inlet-mix-source.mjs'

const revision=version([...sources('mistvale-evolution-inlet-mix.mjs')])
export const root=join(home,'mix',revision)
export const menu=['base','relay','screen','redirect','commit']
export function experiment(){
  const bank=queue(),pilot=source(76,get(unwon,'map-75').previous)
  const tasks=bank.maps.map((map,j)=>({map,j})).filter(t=>t.map.config.townLimits?.actions)
  const cells=tasks.map(t=>t.map.cell)
  assert.equal(tasks.length,62)
  assert.equal(new Set(cells).size,31)
  assert.deepEqual(cells.slice(0,31),cells.slice(31))
  const jobs=[{pilot:true,map:pilot.map,j:75},...tasks]
  validate(jobs.map(t=>t.map),'search')
  return {revision,engine:environment(),opponent,bank:bank.key,menu,jobs,learnMaps:31,split:'search'}
}
export function stats(rows,model){
  const rs=rows.map(t=>t.results)
  const out=compare(model,rs)
  for(const k of menu){
    out[k+'Wins']=rs.filter(r=>r[k].win).length
    out[k+'Late']=rs.filter(r=>r[k].timeout).length
  }
  const better=r=>Object.keys(hybrids).some(k=>['base','relay','screen'].every(a=>improves(r[a],r[k])))
  out.extraWins=rs.filter(r=>better(r)&&!r.base.win&&!r.relay.win&&!r.screen.win).length
  out.extraPolish=rs.filter(r=>better(r)&&(r.base.win||r.relay.win||r.screen.win)).length
  out.played=rows.reduce((s,t)=>s+t.played.length,0)
  out.shared=rows.reduce((s,t)=>s+Object.keys(t.aliases).length,0)
  return out
}
function seatTrial(M,mask,map,seat,dir,key,items,model,check,again){
  const results={},links={},aliases={},cuts={},played=[],actions={}
  function trial(label){
    if(results[label])return
    if(hybrids[label]){
      const [k]=hybrids[label]
      trial(k)
      const control=items[k].one
      const event=cuts[label]=split(M,mask,map,seat,control,label)
      if(!event){
        aliases[label]=k
        items[label]=items[k]
        if(again)assert.deepEqual(game(M,mask,map,seat,programme(label)).data,control.data)
      }
    }
    if(!items[label]){
      items[label]=runOne(M,mask,map,seat,label,dir,key,programme(label),check,again)
      played.push(label)
    }
    const {one,link}=items[label],y=terminal(one.data,seat)
    assert.deepEqual([one.data.combat,one.data.repairs],[items.base.one.data.combat,[]])
    for(const t of one.orders[seat])assert.deepEqual(one.data.trace[t.offset],[seat,t.round,t.action])
    const event=cuts[label]
    if(event){
      const {offset,after}=event
      const parent=items[hybrids[label][0]].one
      assert.deepEqual(one.data.trace.slice(0,offset),parent.data.trace.slice(0,offset))
      const command=one.orders[seat].find(t=>t.offset===offset&&t.stage==='command/volley')
      assert.deepEqual(command?.action??null,after)
    }
    if(!check&&!again&&played.includes(label)&&y.win){
      const prior=hybrids[label]?.[0]??'base'
      if(improves(results[prior],y))
        assert.equal(runOne(M,mask,map,seat,label,dir,key,programme(label),true,true).link,link)
    }
    results[label]=y;links[label]=link
    actions[label]=one.orders[seat].filter(t=>t.stage==='command/volley').map(t=>[t.round,t.offset,t.why,t.action.id,t.action.target])
  }
  trial('base')
  for(const k of model.order)trial(k)
  return {i:map.i,seat,results,links,aliases,played,cuts,actions}
}
export function rank(history,map,cap){
  const x=[...context(map.config),map.players,map.config.victory]
  return learn(history.slice(0,cap),x,menu)
}
export function run(limit,verify,again){
  const spec=experiment()
  assert.ok(Number.isInteger(limit)&&limit>=0&&limit<spec.jobs.length)
  const release=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    save(root,'plan',spec,verify)
    console.log(root)
    const history=[],totals=[{},{}]
    let chain=digest(spec)
    for(const [n,job] of spec.jobs.slice(0,limit+1).entries()){
      const {map,pilot}=job,dir=join(root,''+map.i)
      const name='map-'+n,check=verify||existsSync(join(root,name+'.json'))
      const model=rank(history,map,spec.learnMaps)
      const plan={chain,model,map,n,split:'search'},key=digest(plan)
      save(dir,'plan',plan,check)
      const items=references(job)
      const rows=map.seats.map(seat=>{
        const row=seatTrial(M,mask,map,seat,dir,key,items[seat],model,check,again)
        save(dir,'seat-'+seat,row,check)
        if(!check&&pilot)console.log(JSON.stringify({seat,cuts:row.cuts,results:row.results}))
        return row
      })
      const score=stats(rows,model)
      if(!pilot){
        const total=totals[Number(n>spec.learnMaps)]
        for(const [k,v] of Object.entries(score))total[k]=(total[k]??0)+v
        history.push({i:map.i,x:model.x,results:rows.map(t=>t.results)})
      }
      const page={chain,n,key,i:map.i,hash:digest(rows),score,totals}
      save(dir,'rows',rows,check)
      save(root,name,page,check)
      chain=digest(page)
      if(!check||n===limit)console.log(JSON.stringify({n,i:map.i,score,chain}))
      if(!verify&&n===0&&process.platform==='win32')setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
    }
    if(limit===spec.jobs.length-1)save(root,'summary',{chain,totals},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(Number(process.argv[2]??62),process.argv.includes('--verify'),process.argv.includes('--again'))
