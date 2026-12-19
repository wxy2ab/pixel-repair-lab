// Reconstruct observable resources without advancing any AI. Includes
// the three alternative timings before and after the second deployment.
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,id} from './mistvale-evolution-relief-hard-games.mjs'
import {run as group} from './mistvale-evolution-relief-hard-group.mjs'
import {report as earlier} from './mistvale-evolution-relief-hard-report.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['relief-hard-report','relief-hard-group',
  'relief-hard-second','known-forts'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function state(M,v){
  const s=M.v4Visible(v)
  const own=s.units.filter(t=>!t.side&&t.hp>0)
  const slots=M.townLimits(s),usage=M.townCounts(s)
  const talents=u=>{
    const t=M.stats(u)
    return {id:u.id,role:M.formation(u),type:u.type,x:u.x,y:u.y,z:u.z??0,hp:u.hp,max:t.hp,acted:u.acted,
      mp:u.mp,speed:t.mp,reach:t.reach,gear:u.gear??null,hero:u.hero??null,order:u.order??null,
      points:M.skillPoints(u),skills:M.abilities(u).map(k=>[k,M.skillCost(k)]),attacks:t.attacks,
      bonds:u.hero?M.heroBonds(s,u).map(({type,branch,reason})=>({type,branch,reason:reason?.en??null})):[]}
  }
  return {cash:s.gold[0],stock:{...M.ecoStock(s,0)},bag:{...s.bag},budget:{...s.commands[0]},slots,usage,
    orders:Object.fromEntries(Object.entries(M.commandTypes).map(([k,t])=>[k,t.cost])),
    army:own.map(talents),sites:s.eco.sites.filter(t=>t&&!t.side).map(t=>({...t})),
    leaders:s.units.filter(t=>t.side&&t.type==='leader').map(t=>[t.id,t.x,t.y,t.hp]),
    hire:M.heroOffers(s).filter(t=>!t.hired).map(t=>[t.id,t.cost,t.reason?.en??null]),
    craft:Object.fromEntries(Object.entries(M.economy.recipes).map(([type,t])=>[type,
      {cost:t.cost,legal:!!M.economy.quote(s,{kind:'economy',op:'craft',type})}]))}
}
function cycle(M,job,data){
  const {seat,config}=job.proof.row,g=open(config),seen=new Set(),remnant=new Map(),cuts=[],shots=[]
  let turn
  try{
    for(const [offset,[k,r,a]]of data.trace.entries()){
      assert.equal(g.side,k);assert.equal(g.s.round,r)
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      if(!g.s.units.some(u=>!u.side&&u.type==='leader')&&remnant.get(k)!==r){
        g.remnantTurns[k]++;remnant.set(k,r)
      }
      let contact
      if(k===seat&&(r===36||r===37)){
        const t=g.s.units.find(u=>u.id===a.target)
        const fire=a.kind==='attack'&&t?.type==='leader'
        if(turn!==r||fire||a.item==='tailwind'||a.kind==='order'||a.kind==='bond'){
          const v=g.view();v.config.seed=0
          cuts.push({offset,round:r,action:a,...state(M,v)})
        }
        turn=r
        if(fire){
          const f=M.preview(g.s,a.id,t.id,a.attack)
          contact={offset,r,unit:a.id,lord:t.id,hp:t.hp,damage:f.attacker.damage,strikes:f.attacker.strikes,
            chance:f.attacker.chance,aim:M.expected(f.attacker)}
          shots.push(contact)
        }
      }
      g.act(a)
      if(contact)contact.after=g.s.units.find(u=>u.id===contact.lord)?.hp??0
    }
    assert.deepEqual(g.result(),data.result)
  }finally{g.dispose()}
  return {cuts,shots}
}
export function report(verify=false){
  const base=earlier({verify:true})
  const extra=group({verify:true}),original=extra.db.roots[id]
  const plan={revision,reference:base.summary,extra:extra.summary,key:original.link}
  const key=digest(plan),dir=join(home,'closing',key)
  write(dir,'plan',plan,verify)
  const M=runtime(),restore=installKnownForts(M),rows=[]
  try{
    const sources=[{arm:'line',link:original.link,data:original.data},...extra.all.map(t=>({arm:t.task.arm,...packed(t.file)}))]
    for(const {arm,link,data}of sources){
      const details=cycle(M,original.job,data)
      const row={arm,link,...details}
      write(dir,arm,row,verify)
      rows.push({arm,link,hash:digest(row),shots:details.shots,final:data.result})
    }
  }finally{restore()}
  const summary={key,rows:digest(rows),n:base.summary.n+extra.summary.n,changed:base.summary.changed+extra.summary.changed,
    unique:new Set([...base.rows.map(t=>t.result.result.hash),...extra.rows.map(t=>t.actual.result.hash)]).size,
    wins:extra.summary.wins}
  write(dir,'rows',rows,verify);write(dir,'summary',summary,verify)
  assert.equal(read(join(dir,'summary.json')).rows,digest(rows))
  console.log(JSON.stringify(summary))
  return {rows,summary}
}
if(import.meta.main)report(process.argv.includes('--verify'))
