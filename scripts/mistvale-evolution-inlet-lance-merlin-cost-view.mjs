// Public, pre-command features only. p must be the actual legal menu entry,
// not just the x,y of an order. Village and fort stops consume remaining MP.
export const fields=[
  'mp','cost','steps','terrainCost','detour','knownPath','remaining','spent','canMove','lastPoint',
  'capture','fort','fortDamage','fatal','pickup','elixir','tailwind','craftElixir','craftTailwind',
  'refill','reserveMoves','hourglass','skyhorn','healing'
]
export function extras(M,v,u,p){
  const known=q=>!v.fog||M.explored(v,q)
  if(u.side!==0||u.z||p.z||!known(p)||!p.path?.length||
     !Number.isInteger(p.cost)||p.cost<=0||p.cost>u.mp)throw Error('Expected a legal visible surface move')
  const map=M.mapOf(v),tiles=map.layers?.[0]?.tiles??map.tiles
  const capture=tiles[p.y][p.x]==='v'&&v.villages[M.villageKey(p)]!==u.side
  const fort=M.defensePreview?.(v,u,p),fatal=!!fort?.failed
  const remaining=capture||fort?0:u.mp-p.cost
  // Check only this visible endpoint. In particular never inspect a hidden
  // tile on a route returned by the engine's friendly legal overlay.
  const item=!fatal&&map.loot&&M.lootAt?.(v,p)?.item
  const held=key=>(v.bag?.[key]??0)+Number(item===key)
  const craft=type=>!!M.economy?.quote?.(v,{kind:'economy',op:'craft',type})
  const elixir=held('elixir'),tailwind=held('tailwind')
  const craftElixir=craft('elixir'),craftTailwind=craft('tailwind')
  const max=M.stats(u).mp,steps=p.path.length
  const refill=!fatal&&!u.acted&&remaining<max&&!!(elixir||tailwind||craftElixir||craftTailwind)
  const x=[
    u.mp/6,p.cost/6,steps/6,(p.cost-steps)/4,(steps-M.distance(u,p))/4,+p.path.every(known),
    remaining/6,+!remaining,+(remaining>0),+(remaining===1),
    +capture,+!!fort,(fort?.damage??0)/Math.max(1,u.hp),+fatal,+!!item,
    Math.min(3,elixir),Math.min(3,tailwind),+craftElixir,+craftTailwind,
    +refill,refill?(max-remaining)/6:0,+!!held('hourglass'),+!!held('skyhorn'),
    +!!(held('potion')||held('aurora')||held('daybreak'))
  ]
  if(x.length!==fields.length||!x.every(Number.isFinite))throw Error('Invalid public move costs')
  return x.map(t=>Math.round(1000*t)/1000)
}
