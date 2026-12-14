// Shared by the trainer and the offline game. Six Q estimates per member.
// A full game starts from a fresh state. The trained model never updates at play time.
;(()=>{
  'use strict'
  const M=globalThis.MV
  function companyForward(x,net,cache){
    if(x.length!==net.dims[0])throw Error('Company input size mismatch')
    let row=x,k=0
    const {w,dims}=net
    for(let l=1;l<dims.length;l++){
      const out=cache[l]??(cache[l]=new Float64Array(dims[l]))
      for(let i=0;i<out.length;i++){
        let z=0
        for(let j=0;j<row.length;j++)z+=row[j]*w[k++]
        out[i]=Math.tanh(z+w[k++])
      }
      row=out
    }
    return row
  }
  function companyChoice(x,model=M.companyModel){
    if(!x||!model)return null
    const values=M.companyNames.map(()=>0)
    const cache=[]
    for(const net of model.nets){
      const scores=companyForward(x,net,cache)
      for(let k=0;k<values.length;k++)values[k]+=scores[k]/model.nets.length
    }
    if(!values.every(Number.isFinite))throw Error('Invalid company Q')
    const q=Math.max(...values),index=values.indexOf(q)
    return {q,index,values,plan:{name:M.companyNames[index]}}
  }
  function companyTurn(s,model=M.companyModel){
    if(!model||!M.qSupported(s))return null
    const choice=companyChoice(M.companyState(s),model)
    return {...choice,next:M.companyCommands(s,choice.index)}
  }
  Object.assign(M,{companyForward,companyChoice,companyTurn})
})()
