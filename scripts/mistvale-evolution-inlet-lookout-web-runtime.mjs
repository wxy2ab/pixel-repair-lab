// This module receives only the portable predictor and a sealed parameter set.
// The observer runs inside Shoal's public-view boundary. No decisions, orders,
// game results or unmasked boards are passed to it or to the predictor.
export function recorder({gates,observe,trajectory,predict},model){
  const local=new WeakMap()
  function book(){
    return {extend:trajectory(),rows:[],last:0}
  }
  function driver(M){
    const privateBook=book()
    let log=privateBook
    return {
      // Only the offline page registers local boards. FFA drivers each have
      // their own book, with no reference in the page's report registry.
      bind(live){
        const slot=local.get(live)
        log=slot?(slot.fresh?slot.log:null):privateBook
      },
      sample(v){
        const {round,config:c}=v
        if(!log||v.phase!=='playing'||v.side!==0||!gates.includes(round)||round<=log.last||
          !c||c.stages||![2,3,4].includes(c.sides)||!['leaders','eliminate'].includes(c.victory))return
        log.last=round
        let p=null
        // A missing feature or unsupported board must never cancel a turn.
        try{
          const x=log.extend(observe(M,v))
          const value=predict(model,x)
          if(Number.isFinite(value)&&value>=0&&value<=1)p=value
        }catch{}
        log.rows.push({round,p})
      },
      // Standalone simulation driver only. Never attached to a game turn.
      scores:()=>privateBook.rows.map(t=>({...t}))
    }
  }
  function open(s){
    // Starting from a save may be halfway through a turn. Wait for its
    // first observable turn boundary, even when the save is at a gate.
    if(s.config&&!s.ffaId)local.set(s,{log:book(),fresh:false})
  }
  function carry(before,after){
    const slot=local.get(before)
    if(!slot||after.ffaId)return
    const fresh=!after.side&&(before.side!==0||after.round!==before.round)
    local.set(after,{log:slot.log,fresh})
  }
  function summary(s,T){
    if(s.ffaId||!['won','lost'].includes(s.phase))return ''
    const rows=local.get(s)?.log.rows
    if(!rows?.length)return ''
    const title=T('我方局面回顾','Position review')
    const note=T('根据各回合首令前的我方视野，估计各方后续均采用 V13.12 时我方的胜率。仅供复盘，不代表浅滩策略的实际胜率。',
      'Estimated chance of winning from your view before the first order, assuming all sides continue with V13.12. This does not measure Shoal’s win rate.')+
      (s.seat===undefined?T(' 本局没有席位编号，浅滩开局按原规则回退到 V13.12。',' Shoal falls back to V13.12 when no seat number is available.'):'')
    const cells=rows.map(({round,p})=>{
      const label=T('第 '+round+' 回合','Round '+round)
      const value=p==null?T('缺少数据','Unavailable'):(p*100).toFixed(1)+'%'
      return '<div style="display:flex;justify-content:space-between;gap:1em"><span>'+label+'</span><b>'+value+'</b></div>'
    }).join('')
    return '<details data-lookout style="margin:12px 0;text-align:left"><summary style="cursor:pointer">'+title+
      ' · V13.12</summary><p>'+note+'</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(152px,1fr));gap:6px 20px;font-variant-numeric:tabular-nums">'+cells+'</div></details>'
  }
  return {driver,ui:Object.freeze({open,carry,summary})}
}
