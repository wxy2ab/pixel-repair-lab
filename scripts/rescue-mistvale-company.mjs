// A bounded continuation only for the still-unbeaten training maps.
// Draw a new switch sequence each time, then mutate a winning prefix.
import {isMainThread,workerData,parentPort} from 'node:worker_threads'
import {readFileSync} from 'node:fs'
import {M,dir,read,save,parallel,game,qMap,draw} from './mistvale-company-runtime.mjs'
if(isMainThread){
  const list=JSON.parse(readFileSync(new URL('refine.json',dir))).jobs
  const jobs=list.filter(j=>j.part==='retry'&&!read(j.file).trials.some(t=>t.won))
    .map(j=>({...j,source:j.file,file:'extra-'+j.index+'.json.gz'}))
  await parallel(new URL(import.meta.url),jobs,Math.max(1,Math.min(5,jobs.length)))
  save('extra.json',{jobs})
}else for(const {index,source,file} of workerData){
  const row=read(source),{trials}=row,s=qMap(index)
  const seen=new Set(trials.map(t=>t.moves.join(',')))
  let firstWin=-1
  for(let i=0;i<32;i++){
    const path=[],prior=trials[row.best].moves
    const keep=firstWin<0?0:1+draw(index,i,372)%Math.min(4,prior.length)
    const result=game(s,state=>{
      const x=M.companyState(state),j=state.round-1
      const a=j<keep?prior[j]:draw(index,100+j,500+i)%M.companyNames.length
      path.push({x,a})
      return a
    },true,false)
    const seq=result.moves.join(',')
    if(seen.has(seq))continue
    seen.add(seq)
    if(result.score>trials[row.best].score)row.best=trials.length
    trials.push({...result,path,best:row.best})
    if(result.won&&firstWin<0)firstWin=i
    if(firstWin>=0&&i-firstWin>=2)break
  }
  save(file,row)
  console.log(index,trials.length,trials[row.best].won,trials[row.best].score)
  parentPort.postMessage({size:1})
}
