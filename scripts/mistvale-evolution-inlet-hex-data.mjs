import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,grid,stage,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {predict,readModel} from './mistvale-evolution-inlet-purse-frozen.mjs'
import {panel} from './mistvale-evolution-inlet-bastion-fit.mjs'
import {encode} from './mistvale-evolution-inlet-bastion-choices.mjs'
import {channels,adjacency} from './mistvale-evolution-inlet-hex-plane.mjs'
import {read} from './mistvale-evolution-inlet-hex-input.mjs'
const revision=version([...sources('mistvale-evolution-inlet-hex-data.mjs')])
export const root=join(home,'hex-data',revision)
const eq=assert.deepEqual
export const arms=['base','caravan','foundry','guild','line']
export function capture(M,mask,map,data){
  const g=open(map.config),out=map.seats.map(()=>({})),seen=new Set()
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),data.repairs],[data.combat,map.terrain,[]])
    for(const [offset,[seat,round,a]] of data.trace.entries()){
      if(round>5)break
      eq([g.side,g.s.round],[seat,round])
      const id=seat+'/'+round,r=out[seat]
      if((round===1||round===5)&&!seen.has(id)){
        seen.add(id)
        const v=g.view()
        v.config.seed=0
        const x=mask.wrap(live=>({next:()=>read(M,live,round===1?null:r.start.invest)}))(v).next(v)
        if(x){
          const values=Buffer.from(x.board.values.buffer).toString('base64')
          r[round===1?'start':'draft']={...x,board:{...x.board,values},offset}
        }
        if(seen.size===out.length*2)break
      }
      assert.ok(g.act(a))
    }
    return out
  }finally{g.dispose()}
}
function batch(index,M,mask,rows,model){
  const src=stage(index),dir=join(grid,String(index),src.stamp.grid)
  const current={plan:get(dir,'plan'),rows:get(dir,'rows'),dir,grid:src.stamp.grid}
  const out=[],sizes=new Set()
  for(const [i,group] of Map.groupBy(rows,t=>t.i)){
    const map=src.maps.get(i),j=current.rows.findIndex(t=>t.i===i)
    const {one,link}=artifact(current,j,'base'),{data}=one
    const views=capture(M,mask,map,data)
    for(const t of group){
      const {seat,rule,race,invest,terrain,results}=t
      const {start,draft=null}=views[seat]
      eq([map.terrain,terminal(data,seat),start.invest,!!draft],[terrain,results.base,invest,!!t.enlist])
      const early={rule,race,invest,field:t.start}
      eq(start.x,encode('matrix',early))
      if(draft){
        eq([draft.offset,digest(data.trace.slice(0,draft.offset))],[t.enlist.offset,t.enlist.prefix])
        eq(draft.x,encode('matrix',early,{enlist:t.enlist,field:t.draft.x}))
      }
      for(const q of [start,draft])if(q){
        const {w,h,c,values,anchor}=q.board
        eq([c,Buffer.byteLength(values,'base64')],[channels.length,w*h*c])
        assert.ok(anchor>=0&&anchor<w*h&&q.x.every(Number.isFinite))
        sizes.add(w+'/'+h)
        delete q.invest
      }
      const purse=predict(model,invest,rule,race)
      assert.ok(arms.includes(purse))
      out.push({index,i,seat,players:map.players,terrain,link,purse,rule,race,start,draft,results})
    }
  }
  eq(out.length,72)
  const edges=Object.fromEntries([...sizes].map(key=>[key,Array.from(adjacency(...key.split('/').map(Number)))]))
  return {index,revision,rows:out,edges}
}
export function run(last,verify){
  assert.ok(Number.isInteger(last)&&last>=184&&last<=210)
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const M=native(),purse=readModel(),{source,train,cal,test}=panel(),pages=[]
    const plan={split:'search',source,revision,arms,channels,purse:digest(purse),scale:127,train:[184,200],cal:[201,204],test:[205,210]}
    save(root,'plan',plan,verify)
    console.log(root)
    undo=installKnownForts(M);mask=protectedView(M)
    const rows=[...train,...cal,...test]
    for(let index=184;index<=last;index++){
      const file=join(root,'batch-'+index+'.json.gz')
      if(!verify&&existsSync(join(root,'STOP')))return
      const done=existsSync(file),page=done&&!verify?packed(file):batch(index,M,mask,rows.filter(t=>t.index===index),purse)
      eq([page.index,page.revision,page.rows.length],[index,revision,72])
      if(!done&&!verify)compress(file,page)
      const key=digest(page)
      eq(key,digest(packed(file)))
      pages.push(key)
      save(root,'page-'+index,{index,key,source,plan:digest(plan)},verify)
      console.log(JSON.stringify({index,boards:page.rows.filter(t=>t.draft).length+72,dimensions:Object.keys(page.edges)}))
    }
    if(last===210)save(root,'summary',{plan:digest(plan),pages,seats:rows.length},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(Number(process.argv[2]??210),process.argv[3]==='--verify')
