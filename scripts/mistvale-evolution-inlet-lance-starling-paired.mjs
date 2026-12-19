import assert from 'node:assert/strict'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {menu,observe} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {scale} from './mistvale-evolution-inlet-lance-delay-learn.mjs'
import {read} from './mistvale-evolution-inlet-lance-harbor-data.mjs'
import {read as stronger,root as fill} from './mistvale-evolution-inlet-lance-harbor-fill.mjs'
import {root as study} from './mistvale-evolution-inlet-lance-starling-study.mjs'
import {root as corrected} from './mistvale-evolution-inlet-lance-starling-correct.mjs'
import {routes,entries} from './mistvale-evolution-inlet-lance-starling-policy.mjs'
import {create,teach,freeze,choices} from './mistvale-evolution-inlet-lance-starling-pairs.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-starling-paired.mjs')].sort())
export const root=join(home,'lance-starling-paired',revision)
const variants=['paid','full']
function count(out,plans,ys){
  const b=ys[plans.keep]
  for(const [a,arm] of Object.entries(plans)){
    const y=ys[arm],t=out[a]??={n:0,wins:0,gain:0,lost:0,timeout:0,changed:0}
    t.n++;t.wins+=+y.win;t.gain+=+(!b.win&&y.win);t.lost+=+(b.win&&!y.win)
    t.timeout+=+y.timeout;t.changed+=+(b.hash!==y.hash)
  }
}
function choose(model,v){
  const out={keep:v.incumbent}
  for(const key of variants){
    const picked=choices(model[key],v)
    for(const [k,a] of Object.entries(picked))out[key+'_'+k]=a
  }
  return out
}
export function run(verify){
  const unlock=verify?()=>{}:lock(root)
  try{
    console.log(root)
    const pages=read(10),ref=get(study,'through-10'),s=get(study,'plan')
    const old=get(corrected,'summary'),models=get(corrected,'players')
    eq([s.split,ref.boards,digest(models),get(fill,'plan').split],['search',592,old.models,'search'])
    const plan={revision,split:'search',source:digest(ref),models:old.models,
      probe:digest(get(fill,'closed-95')),normalization:'Public warmup observations on R5 only',
      rule:'Each observed pair updates a separate head. Unobserved choices receive no gradients. The full control is a costlier diagnostic.'}
    const write=(k,v)=>save(root,k,v,verify)
    write('plan',plan)
    const warm=pages.filter(p=>p.group==='train').flatMap(p=>p.views)
      .filter(t=>t.view.c.n>2&&t.view.x&&t.view.now)
    const stats=scale(warm.map(t=>observe(t.view)),'joint')
    const state=entries(variants,k=>create(stats)),exported=()=>entries(variants,k=>freeze(state[k]))
    const historical={},later={},strong={},byN={3:{},4:{}}
    let chain=digest(plan),up=digest(s)
    for(const p of pages){
      const {tag,group}=p,data=p.labels()
      let n=0
      const model=exported(),record=[]
      for(const [terrain,map] of Map.groupBy(p.views.map((v,j)=>({...v,j})),v=>v.terrain)){
        if(map.length===2)continue
        const key=tag+'-'+n++,row=get(study,'closed-'+key)
        eq([row.chain,row.seal,row.record.terrain],[up,p.seal,terrain])
        up=digest(row)
        for(const [k,{view,j,seat,i}] of map.entries()){
          const t=row.paid[k],ys=data[j]
          eq([t.seat,t.incumbent,t.b,seat],[k,view.incumbent,ys[view.incumbent],k])
          for(const [a,y] of Object.entries(t.results))eq(ys[a],y)
          const paid={...t.results,[t.incumbent]:t.b}
          const picks=choose(model,view)
          if(['grid','series'].includes(group))count(historical,picks,ys)
          if(group==='later')count(later,picks,ys)
          record.push({i,seat,picks})
          teach(state.paid,view,paid)
          teach(state.full,view,ys)
        }
      }
      const checkpoint=get(study,tag)
      eq([checkpoint.chain,n],[up,16])
      up=digest(checkpoint)
      const out={tag,chain,up,record,policy:digest(model)}
      write(tag,out)
      chain=digest(out)
    }
    eq(up,ref.chain)
    const model=exported()
    write('players',model)
    const probe=[]
    for(let idx=0;idx<96;idx++){
      const t=stronger(idx),v=t.view
      if(!v||v.c.n===2)continue
      const picks=choose(model,v)
      for(const [k,p] of Object.entries(models))picks[k]=routes(p,v).auto
      count(strong,picks,t.results)
      count(byN[v.c.n],picks,t.results)
      probe.push({idx,j:t.j,stamp:t.stamp,seat:t.seat,picks})
    }
    eq([historical.keep.n,later.keep.n,strong.keep.n],[840,56,41])
    write('probe',probe)
    const labels=entries(variants,k=>entries(Object.keys(state[k].heads),a=>state[k].heads[a].count))
    const summary={chain,historical,later,strong,byN,labels,probe:digest(probe),model:digest(model)}
    write('summary',summary)
    console.log(chain,Object.entries(historical).map(([a,t])=>[a,t.wins,strong[a].wins]))
  }finally{unlock()}
}
if(import.meta.main){
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  run(process.argv[2]==='--verify')
}
