// Borrowed Dawn. Persist the opening positions, never the chapter callbacks.
;(() => {
  'use strict'
  const M=globalThis.MV
  const book=M.books.dusk
  const chapters=new Map()
  const rules=s=>chapters.get(M.mapOf(s).duskIndex)
  M.duskChapter=(spec,actions)=>{
    const {duskIndex}=spec
    if(!Number.isInteger(duskIndex)||duskIndex<1||duskIndex>12||chapters.has(duskIndex))throw Error('Invalid Duskborn chapter '+duskIndex)
    M.tideKit.drawBook('dusk',{realms:[0],gates:[],wards:[],...spec})
    chapters.set(duskIndex,actions)
    return book.chapters.at(-1)
  }

  M.duskMuster=s=>{
    s.echo={spent:0,starts:s.units.filter(u=>!u.side&&u.twilight).map(({id,x,y,z})=>({id,x,y,z}))}
  }
  M.duskAnchor=(s,u)=>u?.twilight&&!u.side&&s.echo?.starts.find(p=>p.id===u.id)
  M.duskRecall=(s,u)=>{
    if(s.campaign!=='dusk'||s.phase!=='playing'||s.side||s.echo.spent||!u||!s.units.includes(u))return null
    const p=M.duskAnchor(s,u)
    if(!p||s.units.some(v=>!M.distance(v,p))||M.wildAt?.(s,p)||!M.canStand(s,p,u))return null
    return {kind:'recall',id:u.id}
  }
  function valid(s){
    const e=s.echo
    if(!e||!Array.isArray(e.starts)||e.starts.length>=s.nextId||!Number.isInteger(e.spent)||e.spent<0)return false
    const ids=new Set(),positions=new Set()
    for(const p of e.starts){
      if(!p||!Number.isInteger(p.id)||p.id<1||p.id>=s.nextId||ids.has(p.id)||
        ![p.x,p.y,p.z].every(Number.isInteger)||!/[.hrkcfvbw]/.test(M.mapOf(s).layers[p.z]?.tiles[p.y]?.[p.x]??''))return false
      const cell=M.villageKey(p)
      if(positions.has(cell))return false
      ids.add(p.id);positions.add(cell)
      const u=s.units.find(u=>u.id===p.id)
      // Hourglasses can refresh a returned unit, never the army's Recall.
      if(u&&(u.side||!u.twilight||!M.canStand(s,p,u)))return false
    }
    return (!e.spent||ids.has(e.spent))&&rules(s).valid(s)
  }
  function init(s){
    M.duskMuster(s)
    rules(s).init(s)
  }
  // Chapter rules remain attached to the book across difficulty variants.
  const forward=(key,fallback)=>(s,...args)=>rules(s)[key]?.(s,...args)??fallback
  Object.assign(book,{init,valid,
    progress:forward('progress'),done:forward('done',false),summary:forward('summary',''),hint:forward('hint',''),
    copyHints:forward('copyHints',false),
    after:forward('after'),turn:forward('turn'),shock:forward('shock'),armor:forward('armor',0),ai:forward('ai'),
    economy:forward('economy'),front:forward('front',[]),reserved:forward('reserved',false),
    rayCells:forward('rayCells',[]),listening:forward('listening',[]),dial:forward('dial',false),
    funded:forward('funded',true),carriers:forward('carriers',[]),outro:forward('outro')
  })
})()
