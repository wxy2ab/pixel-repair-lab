// Materialize a chronological SEARCH-only panel. Decision features and
// terminal labels live in separate files with a single upstream seal.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,home,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {panels,plan as prior,root as study,readFrozen} from './mistvale-evolution-inlet-lance-delay-study.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-harbor-data.mjs')].sort())
export const root=join(home,'lance-harbor-data',revision)
export const plan={revision,split:'search',source:digest(prior),reference:9,through:30}
export const ready=n=>existsSync(join(study,'through-'+n+'.json'))
const tags=n=>[...Array.from({length:27},(_,j)=>'grid-'+(j+184)),...Array.from({length:n},(_,j)=>'series-'+(j+1))]
const check=n=>assert.ok(Number.isSafeInteger(n)&&n>=9&&n<=30&&ready(n))
export function build(n,verify=false){
  check(n)
  const release=verify?()=>{}:lock(root)
  try{
    save(root,'plan',plan,verify)
    let chain=plan.source,count=0
    const {report}=readFrozen(n)
    for(const {tag,group,seal,windows,views,labels} of panels(n)){
      const page=get(study,tag),ys=labels()
      eq([tag,group,seal,windows,chain,views.length,ys.length],
        [tags(n)[count++],page.group,page.seal,page.windows,page.chain,72,72])
      chain=digest(page)
      const header={tag,group,source:chain,views:digest(views),labels:digest(ys)}
      save(root,'views-'+tag,views,verify)
      save(root,'labels-'+tag,ys,verify)
      save(root,tag,header,verify)
    }
    eq([count,chain],[27+n,report.chain])
    console.log(root,count,chain)
  }finally{release()}
}
export function read(n=9){
  check(n)
  eq(get(root,'plan'),plan)
  const {report}=readFrozen(n)
  let chain=plan.source
  const pages=tags(n).map(tag=>{
    const h=get(root,tag),orig=get(study,tag),views=get(root,'views-'+tag)
    eq([orig.chain,orig.tag,orig.group,digest(orig),digest(views)],[chain,h.tag,h.group,h.source,h.views])
    eq(h.tag,tag)
    chain=h.source
    function labels(){
      const ys=get(root,'labels-'+tag)
      eq(digest(ys),h.labels)
      // Bind both files to the original opening-and-outcome digest.
      const pairs=views.map(({i,seat,terrain,view:{c,x,incumbent}},j)=>
        ({i,seat,terrain,view:{c,x,incumbent},results:ys[j]}))
      eq(digest(pairs),orig.seal)
      return ys
    }
    return {tag,group:h.group,seal:digest(h),views,labels}
  })
  eq(chain,report.chain)
  return pages
}
if(import.meta.main){
  const n=+(process.argv[3]??9)
  assert.ok(['--run','--verify','--read'].includes(process.argv[2]))
  if(process.argv[2]!=='--read')build(n,process.argv[2]==='--verify')
  console.log('seats',read(n).reduce((a,p)=>a+p.labels().length,0))
}
