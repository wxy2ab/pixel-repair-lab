import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-truce-games.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {contrasts} from './mistvale-evolution-truce-cost.mjs'
const source='407f0e675bc8169dec3ccb4b9f255d2978966d06e8eb81a43d4725bed83d3b2a'
const stats=['recruit','hireHero','upgrade','train','craft','use','attack']
const fields=['next_gold','units','heroes','recruit_gold','hero_gold',...stats,'attackers','result','rounds','losses','trace']
function columns(x,r){
  const list=op=>x.commands.filter(t=>(t.action.op??t.action.kind)===op)
    .map(t=>[t.r,t.action.type??t.action.hero,t.spent].join('/')).join('|')
  return [x.next,list('recruit'),list('hireHero'),x.cost.recruit??0,x.cost.hireHero??0,
    ...stats.map(k=>x.counts[k]??0),x.attackers,r.win?'win':r.timeout?'timeout':'loss',r.rounds,r.losses,r.hash]
}
export function style(row){
  const trend=k=>{
    const delta=(row.later.counts[k]??0)-(row.original.counts[k]??0)
    return delta>0?'up':delta<0?'down':'same'
  }
  return trend('recruit')+'_'+trend('hireHero')
}
if(import.meta.main){
  const data=join(home,'cost',source),rows=get(data,'rows'),summary=get(data,'summary')
  assert.equal(digest(get(data,'plan')),source)
  assert.equal(summary.key,source)
  assert.equal(summary.hash,digest(rows))
  assert.deepEqual(summary.comparison,contrasts(rows))
  const plan={source,hash:summary.hash,revision:version([import.meta.url,'mistvale-evolution-truce-cost.mjs'])}
  const key=digest(plan),dir=join(home,'spending',key),verify=process.argv.includes('--verify')
  write(dir,'plan',plan,verify)
  const header=['batch','map','seat','players','round','skip','start_gold','recruit_hero_change',
    ...['base','later'].flatMap(k=>fields.map(f=>k+'_'+f))]
  const table=[header],groups={}
  for(const t of rows){
    const name=style(t),group=groups[name]??={total:0,wins:[]}
    group.total++
    if(t.after.win)group.wins.push(t.i+'/'+t.seat)
    table.push([t.index,t.i,t.seat,t.players,t.cut.round,t.cut.action.op??t.cut.action.kind,t.original.start,
      name,...columns(t.original,t.before),...columns(t.later,t.after)])
  }
  assert.ok(table.every(t=>t.length===header.length&&t.every(v=>!/[,"\n\r]/.test(String(v)))))
  const csv=table.map(t=>t.join(',')).join('\r\n')+'\r\n',path=join(dir,'pairs.csv')
  if(existsSync(path)||verify)assert.equal(readFileSync(path,'utf8'),csv)
  else writeFileSync(path,csv,{flag:'wx'})
  const result={key,groups,csv:digest(csv)}
  write(dir,'summary',result,verify)
  console.log(JSON.stringify(result))
}
