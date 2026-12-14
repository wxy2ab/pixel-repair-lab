// The map is painted once, at two world units per pixel. Only banners, smoke
// and the tiny glints on the river need to be redrawn while playing.
;(() => {
  'use strict'
  const MV = globalThis.MV ||= {}
  // The campaign retains its layer definitions indefinitely. Keep just a
  // chapter's worth of full resolution canvases alive on touch devices.
  const scenes = new Map()
  const ink = '#302b31'
  const banners = [
    ['#143d60', '#236399', '#17b5db', '#9df8ff'],
    ['#5d1c35', '#a1293a', '#e94433', '#ffc76b'],
    ['#422865', '#6030a1', '#955ce3', '#e9bfff'],
    ['#694022', '#a26818', '#e9a11b', '#fff399'],
    ['#554237', '#987e5b', '#e3d4a4', '#fff8d5'],
  ]
  const roofs = [
    ['#172d47', '#245078', '#2f78a3', '#67b9c7', '#aeddd5'],
    ['#4b2230', '#872a32', '#be4030', '#e97442', '#ffba73'],
    ['#311f48', '#582b78', '#8341ad', '#b985ed', '#efd3ff'],
    ['#4c2b1e', '#975222', '#c58426', '#ebae32', '#f9ed97'],
  ]
  function random(seed) {
    let n = seed >>> 0
    return max => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0
      return Math.floor(n / 4294967296 * max)
    }
  }
  function surface(w, h) {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    return canvas
  }
  // A large wooded layer contains several million tiny, opaque strokes. Paint
  // those into the same ImageData as the terrain and upload the layer once.
  // Flags and the original Dawn map continue to use the canvas brush.
  function pixelBrush(image) {
    const {data,width,height}=image
    const cache=new Map()
    function rgba(color){
      let value=cache.get(color)
      if(!value){
        value=[1,3,5,7].map(i=>i<color.length?parseInt(color.slice(i,i+2),16):255)
        cache.set(color,value)
      }
      return value
    }
    function mix(i,c,t){
      data[i]+=(c[0]-data[i])*t
      data[i+1]+=(c[1]-data[i+1])*t
      data[i+2]+=(c[2]-data[i+2])*t
    }
    function rect(x,y,w,h,color){
      x=Math.round(x);y=Math.round(y)
      const end=Math.min(width,x+w),bottom=Math.min(height,y+h)
      x=Math.max(0,x)
      const c=rgba(color)
      for(let b=Math.max(0,y);b<bottom;b++){
        let i=(x+b*width)*4
        if(c[3]===255){
          for(let a=x;a<end;a++,i+=4){
            data[i]=c[0];data[i+1]=c[1];data[i+2]=c[2]
          }
        }else{
          for(let a=x;a<end;a++,i+=4)mix(i,c,c[3]/255)
        }
      }
    }
    function glow(x,y,r,color){
      const c=rgba(color)
      for(let b=Math.max(0,y-r);b<Math.min(height,y+r);b++){
        for(let a=Math.max(0,x-r);a<Math.min(width,x+r);a++){
          const d=(a-x)**2+(b-y)**2
          if(d<r*r)mix((a+b*width)*4,c,c[3]/255*(1-Math.sqrt(d)/r))
        }
      }
    }
    return {rect,glow}
  }
  function brush(ctx,image) {
    const staticInk=image&&pixelBrush(image)
    const rect = staticInk?.rect ?? function (x, y, w, h, color) {
      ctx.fillStyle = color
      ctx.fillRect(Math.round(x), Math.round(y), w, h)
    }
    function line(x, y, x2, y2, color) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x), Math.abs(y2 - y))))
      for (let i = 0; i <= n; i++) rect(x + (x2 - x) * i / n, y + (y2 - y) * i / n, 1, 1, color)
    }
    function oval(x, y, w, h, color) {
      for (let j = -h; j <= h; j++) {
        const r = Math.round(w * Math.sqrt(1 - (j / (h + 0.25)) ** 2))
        rect(x - r, y + j, 2 * r + 1, 1, color)
      }
    }
    return { rect, oval, line, glow:staticInk?.glow ?? ((...args)=>aura(ctx,...args)) }
  }

  // Continuous signed distance fields let rivers and roads join their
  // neighbours. A little value noise breaks up the banks, never the routes.
  function fields(w, h, tiles, cells, layer) {
    const field = () => new Float32Array(w * h).fill(64)
    const river = field(), road = field(), wood = field(), stone = field(), court = field()
    const shore = layer ? field() : null
    function stroke(map, a, b, radius) {
      const dx = b.x - a.x, dy = b.y - a.y
      const length2 = dx * dx + dy * dy || 1
      const pad = radius + 12
      const left = Math.max(0, Math.floor(Math.min(a.x, b.x) - pad))
      const top = Math.max(0, Math.floor(Math.min(a.y, b.y) - pad))
      const right = Math.min(w, Math.ceil(Math.max(a.x, b.x) + pad))
      const bottom = Math.min(h, Math.ceil(Math.max(a.y, b.y) + pad))
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / length2))
          const d = Math.sqrt((x - a.x - dx * t) ** 2 + (y - a.y - dy * t) ** 2) - radius
          const i = x + y * w
          map[i] = Math.min(d, map[i])
        }
      }
    }
    // Pull the road through the interior of each hex. For a run from west
    // to east this removes the sawtooth induced by the staggered rows.
    for (const cell of cells) {
      if (cell.tile !== 'r') { cell.bend = { x: cell.x, y: cell.y }; continue }
      const near = cell.near.filter(n => 'rbvck'.includes(n.tile))
      const step = Math.min(0.22, 0.52 / Math.max(near.length, 1))
      cell.bend = {
        x: cell.x + step * near.reduce((acc, t) => acc + t.x - cell.x, 0),
        y: cell.y + step * near.reduce((acc, t) => acc + t.y - cell.y, 0),
      }
    }
    for (const cell of cells) {
      const { col, row, tile } = cell
      if (shore && tile !== 'm') stroke(shore, cell, cell, 21)
      if (tile === 'f') stroke(wood, cell, cell, 16)
      if (tile === 'h' || tile === 'm') stroke(stone, cell, cell, 16)
      if ('kc'.includes(tile)) stroke(court, cell, cell, 20)
      if ('vr'.includes(tile)) stroke(road, cell.bend, cell.bend, tile === 'r' ? 5 : 13)
      if ('bw'.includes(tile)) {
        stroke(river, cell, cell, layer ? 15 : 20)
        if (!layer && (!row || row === tiles.length - 1)) stroke(river, cell, { x: cell.x, y: row ? h : 0 }, 23)
        if (!layer && (!col || col === tiles[0].length - 1)) stroke(river, cell, { x: col ? w : 0, y: cell.y }, 23)
      }
      for (const n of cell.near) {
        if (n.row < row || (n.row === row && n.col <= col)) continue
        if (shore && tile !== 'm' && n.tile !== 'm') stroke(shore, cell, n, 19)
        if ('bw'.includes(tile) && 'bw'.includes(n.tile)) stroke(river, cell, n, 18)
        if ('rbvck'.includes(tile) && 'rbvck'.includes(n.tile)) {
          const bypass = tile === 'r' && n.tile === 'r' &&
            cell.near.some(m => 'vk'.includes(m.tile) && n.near.includes(m))
          if (!bypass) stroke(road, cell.bend, n.bend, 5)
        }
        if ('ck'.includes(tile) && 'ck'.includes(n.tile)) stroke(court, cell, n, 19)
        if (tile === 'f' && n.tile === 'f') stroke(wood, cell, n, 13)
      }
    }
    return { river, road, wood, stone, court, shore }
  }
  const colors = list => list.split(' ').map(hex => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)))
  const palettes = [
    ['658f40 76a446 87ae49 96b94e a4bf53 b3c85c bccc63','9c824f b49960 c6a96a d1b274 dfc286 e9d095',
      '194e76 215f87 207798 278da7 369eb4 53bbc4 86daca bcf1db','a8cfb7 78b4ac 458a8c 41696b 786747 aa8a52 ddb773 e3cb85',
      '756d60 92856e ab9e82 c0b192 cfbc94'],
    ['262b4b 2c3155 363c64 454772 4b527a 555a87 5a658d','544177 5c5387 696397 756aa1 8475ad 9485bc',
      '991f34 b1293e d44139 ed5330 f77832 f79934 ffcb4f ffef86','feaa45 d6552d a44633 501e38 331633 3a203e 412245 583651',
      '2c304d 463859 645378 776b8d 817c9d'],
    ['459d93 4ab3a0 5ec2a1 70d0a3 8ad9a8 9cdeb1 b8e4a8','c8a464 d7b974 edd18b f5df9f fbeab2 fff5d2',
      '2669c0 2f87c8 38a2de 40bbd8 55d3e6 85e4eb b4ede5 f7fffe','fbffed b0f4e8 7ad6e2 389bad 45889a e8bc76 f3d889 fbeaa8',
      'a77859 d9b484 e1c799 ffe7af fff3cd'],
  ].map(group=>group.map(colors))
  const abyss = colors('100e21 17132c 211b39 262340 30284c 3b3568')
  const clouds = colors('4184c3 4b98d7 65afe7 83c0ef 97cef2 aadafa c7e3fc dfeefa eef8ff fffff7')
  const cliff = colors('413a62 554e7b 706394 958293 c2a195 dcc09c f5dd9d')
  const edge = colors('287c81 369891 5fb894 a1d489 e2e799')
  // Field, trail, stream, canopy, stone and a second (flower/mineral) color.
  // Keep the middle stop explicit so a twilight region can still have bright
  // grass edges, while the surrounding woods read as solid clumps in shadow.
  const regions = {
    moonwood: ['313866 5664a0 9194c8','756294 a386b6 dab4cd','102e60 1a75ab 8cf3ff',
      '151d47 235278 75e5dc','282344 52507e a497c3','37246c 835bbb ecbfff'],
    ochre: ['a55530 d48a4b f5bf76','b36b39 e7ad6e ffda99','134665 278595 ace8cc',
      '2d422f 537745 bcc45e','5c2630 a54931 ea9055','7c352c d86637 fdd468'],
    autumn: ['80622b c59a40 e6d46e','956344 d4a066 ffe0a5','174567 408da3 b7eee3',
      '512531 b63c26 ff9c3d','553b3b 8d5340 d7985d','763620 e4831d fff18a'],
    frost: ['7f9aba c1dbe1 f4ffff','808ca1 aba6a8 ebd5be','24568a 4798c3 b9f3fc',
      '1e385c 416e8c a0d6e2','43577e 758ca8 caddea','4979ac aae5fc fffffe'],
    ember: ['382536 664250 986252','8a524e ba7660 ebb67f','1e244f 345f92 8fc4da',
      '201729 4b273c b84d36','241932 503449 936054','902633 ef5226 ffd569'],
    marsh: ['254d4a 4e7b58 87aa66','7d6951 a58c6c dec08d','133950 17646e 55b6a9',
      '0d3337 287358 b2ce62','263639 686851 b09363','106765 39b4a0 b8ffdc'],
    zephyr: ['4a95a6 84c9cc cde8d6','b58350 e5bc70 fff1c5','2155a5 3391d8 9eeaff',
      '2b547c 77acc1 e0f6ee','5a6886 b6ac9b fff3dc','905224 edb541 fffacc'],
    tide: ['459659 83c067 c8da74','b99451 d9b777 fff0b9','045075 079996 7fe8c8',
      '103f42 187b59 98db5e','565551 b78a62 f2cc8a','9b3653 ef6c58 ffd39e'],
    violet: ['432f68 76569c ae89c2','765381 b681a4 ebafbd','31286b 4c5cab 9bdff4',
      '251844 62439a bd86e7','31264a 574070 a076ad','521f7d af4be1 ffc0ff'],
    dusk: ['885139 bd7547 eeae60','a25c40 dc985a ffe2a0','3d396d 765688 f9a785',
      '382038 78364a e87944','4e3345 935457 d78b60','99392e ef8c29 ffe075'],
    eclipse: ['262132 454154 747084','624339 a47748 e7b955','0d263d 215575 89b8be',
      '131329 383354 86759d','161322 554360 9a7b72','8c4c28 d08b32 ffe58a'],
  }
  function blend(a,b,t) {
    return a.map((v,i)=>Math.round(v+(b[i]-v)*t))
  }
  const hex = c => '#' + c.map(n=>n.toString(16).padStart(2,'0')).join('')
  function ramp(stops,count=7) {
    return Array.from({length:count},(_,i)=>{
      const t=i*(stops.length-1)/(count-1)
      const j=Math.min(stops.length-2,Math.floor(t))
      return blend(stops[j],stops[j+1],t-j)
    })
  }
  // Draw the local season through each homeland's vegetation, mineral and
  // water colors. Keep the light/dark steps of the original pixel ramps.
  const homelands={
    dusk:['312449 655a82 b4a5c6','624750 b77773 f4cb92','102742 276784 6edcce','19213b 38555c 80ba9f','27273d 646381 c0aba7','643454 dc7987 ffd59c'],
    grove:['215442 598c64 bbe08b','764d35 b78853 ffd6a7','0b3545 177585 5ae7c0','112d2f 226642 87cf65','364441 7a887b b8c1a7','752157 d96985 ffdf9c'],
    forge:['533032 926650 d59b60','8a3f26 c1733b f8d49e','172d46 376078 9ed3db','243339 5c5845 d0933b','342337 875047 eea965','b32e17 ff992b fff198'],
    sky:['477695 81b6b7 d3e5cb','a8805b eac48d fff5de','194482 368eda 91eeff','2a4277 5362ad e5b7fe','354478 8c9cd2 d8eaff','90559a f9b2c3 fffac6']
  }
  function region(name,z,bookId) {
    const home=homelands[bookId]
    if(!Object.hasOwn(regions,name)&&!home)return null
    const swatches=(regions[name]??home).map(colors)
    const [grass,trail,river,canopy,stone,accent]=swatches.map((r,i)=>{
      if(!home)return r
      const local=colors(home[i])
      return r.map((c,j)=>blend(c,local[j],[.28,.25,.26,.41,.34,.47][i]))
    })
    const below=z===1, above=z===2
    const shade=(list,color,t)=>list.map(c=>blend(c,color,t))
    const ink=stone[0], light=accent[2]
    const floor=below?stone.map((c,i)=>blend(c,grass[i],.3)):grass
    const land=below?shade(floor,[12,15,43],.42):above?shade(floor,[136,223,227],.24):floor
    const road=below?shade(trail,[69,65,122],.53):above?shade(trail,[255,232,163],.46):trail
    const stream=above?shade(river,[69,186,253],.36):river
    const surf=blend(stream[2],[255,255,233],.52)
    const beach=blend(road[2],land[2],.32)
    const water=below?palettes[1][2]:ramp(stream,8)
    const bank=below?palettes[1][3]:[surf,stream[2],blend(stream[1],stream[2],.48),
      blend(stream[1],ink,.35),blend(ink,road[0],.46),road[1],beach,blend(beach,land[1],.38)]
    const paving=ramp([ink,blend(stone[1],road[1],.48),beach],5)
    const leaves=above?shade(canopy,light,.22):canopy
    const rock=ramp(stone).map(hex)
    const ice=name==='frost'||name==='zephyr'?[232,252,255]:blend(stone[2],light,.68)
    const crown=ramp([stone[1],ice,blend(ice,[255,255,247],.6)]).map(hex)
    const blossom=ramp(accent).map(hex)
    const fronds=ramp(leaves).map(hex)
    return {
      name, ground:[ramp(land),ramp(road,6),water,bank,paving],
      canopy:fronds, accent:blossom, rock, crown, turf:ramp(land,5).map(hex),
      chips:ramp(below?shade(stone,[26,21,62],.41):stone).map(hex),
      tufts:[hex(blend(land[0],ink,.2))+'96',hex(blend(land[2],light,.27))+'bd'],
      blooms:[blossom[4],blossom[6],crown[6],fronds[6]],
      gems:[ramp([ink,accent[1],blend(light,[254,255,254],.42)]).map(hex),
        ramp([ink,blend(canopy[1],river[1],.5),surf]).map(hex)],
      wall:ramp(shade(stone,[7,9,27],.64)).map(hex), abyss:shade(abyss,ink,.42),
      clouds:clouds.map((c,i)=>blend(c,blend(river[1],light,i/9),.62)),
      cliff:ramp([ink,stone[1],beach]), edge:ramp([ink,land[1],beach],5),
    }
  }
  function ground(ctx, map, rand, sparkle, layer, theme, image, pen) {
    const [meadow,path,water,bank,paving] = theme?.ground ?? palettes[layer]
    const air=theme?.clouds??clouds, rimRock=theme?.cliff??cliff
    const grassEdge=theme?.edge??edge, voids=theme?.abyss??abyss
    const sky = layer===2, cave=layer===1
    const { width: w, height: h } = ctx.canvas
    const pixels = image.data
    const noiseTable = Float32Array.from({ length: 65536 }, () => rand(256) / 128 - 1)
    function noise(x, y) {
      const u = x | 0, v = y | 0
      const pos = ((v & 255) << 8) + (u & 255)
      const a = noiseTable[pos], b = noiseTable[(pos + 256) & 65535]
      return (a + (x - u) * (noiseTable[(pos + 1) & 65535] - a)) * (1 - y + v)
        + (b + (x - u) * (noiseTable[(pos + 257) & 65535] - b)) * (y - v)
    }
    const { rect, line, oval } = pen
    const flowers = []
    const tufts = []
    const stones = [], reeds = []
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i++) {
        const patch = noise(x / 39, y / 29)
        const lump = noise(x / 13, y / 8)
        const grain = noise(x / 4, y / 2)
        const jitter = rand(100) / 100 - 0.5
        const texture = lump * 0.9 + grain * 0.6 + jitter * 0.5
        const d = map.river[i] + 2 * texture + patch * 3
        const p = map.road[i] + texture + patch * 1.5
        const forest = Math.min(1, Math.max(0, (11 - map.wood[i]) / 21))
        const rock = Math.min(1, Math.max(0, (11 - map.stone[i]) / 20))
        const rim = layer ? map.shore[i] + 2*texture + patch*2 : -64
        const z = 3.1 + patch * 2.1 + texture + jitter * 0.65 - forest * 2.5
        let color
        if (sky && rim > 0) {
          // Extrude the exposed southern edge into hanging rock needles.
          const relief = noise(x/11,3) + 0.55*noise(x/3,5)
          const drop = Math.round(13+8*relief)
          const landAbove = y >= drop && map.shore[i-w*drop] + texture < 1
          if (landAbove) {
            const shadow = 4 + 2*noise(x/6,y/20) + grain - rim/5
            color = rimRock[Math.min(6,Math.max(0,Math.floor(shadow)))]
          } else {
            const density = 4 + 3*patch + lump + grain*0.32 + 2*noise(x/86,y/67)
            color = air[Math.min(9,Math.max(0,Math.floor(density)))]
          }
        } else if (sky && rim > -4) {
          color = grassEdge[Math.min(4,Math.floor(-rim*1.25))]
        } else if (cave && rim > -2) {
          const tone = 2.5 + 2.5*patch + texture - Math.min(1.8, Math.abs(rim)/24)
          color = voids[Math.min(5,Math.max(0,Math.floor(tone)))]
        } else if (d < -1) {
          const wave = noise(x / 11, y / 2)
          const depth = 4.4 + wave + texture * 0.55 - Math.min(-d, 24) / 10
          color = water[Math.max(0, Math.min(7, Math.floor(depth + (d > -4 ? 1.7 : 0))))]
          if (d < -5 && !rand(200)) sparkle.push([x, y, rand(7000)])
        } else if (d < 4.5) {
          color = bank[Math.min(7, Math.floor((d + 1) * 1.5))]
          if (!rand(60)) stones.push([x, y])
          if (!layer && d > 1 && d < 3 && p > 10 && jitter < -0.46) reeds.push([x, y])
        } else if (map.court[i] < 0) {
          const joint = y % 3 === 0 || (x + Math.floor(y / 3) * 3) % 5 === 0
          color = paving[map.court[i] > -1.5 ? 0 : joint ? 1 : 2 + rand(3)]
        } else if (p < 0.7) {
          color = path[Math.max(0, Math.min(5, Math.floor(3.7 + jitter + texture - (p > -1.4 ? 1.8 : 0))))]
          if (!rand(50)) stones.push([x, y])
        } else {
          color = meadow[Math.max(0, Math.min(6, Math.floor(z + (d < 6 || p < 2 ? 1.3 : 0))))]
          if (!cave && !rand(33)) tufts.push([x, y, z])
          if (cave && !rand(theme ? 84 : 43)) stones.push([x,y])
          if (!rand(590)) flowers.push([x, y])
          if (rock > 0.2 && !rand(80)) stones.push([x, y])
        }
        pixels[i * 4] = color[0] - forest * 28 - rock * 4
        pixels[i * 4 + 1] = color[1] - forest * 22 - rock * (layer ? 4 : 21)
        pixels[i * 4 + 2] = color[2] + forest * 8 + rock * 4
        pixels[i * 4 + 3] = 255
      }
    }
    if (!theme) ctx.putImageData(image, 0, 0)
    for (const [x, y, z] of tufts) {
      const shadow = theme?.tufts[0] ?? (sky ? '#2b837b88' : z < 2 ? '#355e3a88' : '#4e7935a0')
      const shine = theme?.tufts[1] ?? (sky ? '#fff2aaa8' : z < 2 ? '#9ac253ab' : '#d6df79cf')
      rect(x, y, rand(3) + 1, 1, shadow)
      if (!rand(3)) {
        line(x, y - 1, x - 1, y - 2, shadow)
        line(x + 1, y - 1, x + 2, y - 2, shadow)
        rect(x, y - 2, 1, 1, shine)
      } else rect(x - 1, y - 1, rand(2) + 1, 1, shine)
    }
    for (const [x, y] of flowers) {
      const flower = theme ? theme.blooms[rand(4)] : cave ? '#9379da' : ['#ffcc4d', '#fff6bf', '#fff8d6', '#ffc566', '#ef9674', '#d5c7f9'][rand(6)]
      for (let i = 0, count = 2 + rand(4); i < count; i++) {
        const a = x + rand(7) - 3, b = y + rand(4)
        rect(a, b, 2, 1, theme?.canopy[1] ?? (cave ? '#311e63' : '#527633'))
        rect(a, b - 1, 1 + rand(2), 1, flower)
      }
    }
    for (const [x, y] of stones) {
      const r = rand(3)
      rect(x, y, r + 1, 1, theme?.chips[1] ?? (cave ? '#221e37' : '#725e49'))
      rect(x, y - 1, r + 1, 1, theme?.chips[5] ?? (cave ? '#7375ae' : '#dace9d'))
      if (r === 2) rect(x + 2, y - 1, 1, 1, theme?.chips[3] ?? (cave ? '#505987' : '#968c73'))
    }
    for (const [x, y] of reeds) {
      for (let i = -2; i < 3; i++) {
        const h = 2 + rand(5), dx = Math.sign(i) * rand(3)
        line(x + i, y, x + i + dx, y - h, i < 0 ? theme?.canopy[5] ?? '#a2b83a' : theme?.canopy[2] ?? '#3e6736')
        if (h > 4) rect(x + i + dx, y - h - 1, 1, 2, theme?.accent[3] ?? '#895d26')
      }
    }
    for (const [x, y] of sparkle) {
      rect(x, y, rand(5) + 1, 1, cave ? '#ffbf4c' : '#aff9ed9c')
      if (!rand(3)) rect(x + 4, y - 2, 3, 1, cave ? '#ffca9e' : '#89ddd48c')
    }
    if (layer) return
    for (let i = 0; i < w * h / 3500; i++) {
      const x = rand(w), y = rand(h)
      if (map.river[x + y * w] <= 8 || map.road[x + y * w] <= 4) continue
      oval(x, y, 3, 1, theme?.canopy[1] ?? '#4e743f')
      oval(x - 1, y - 1, 2, 1, theme?.canopy[3] ?? '#779737')
      rect(x - 2, y - 2, 2, 1, theme?.canopy[5] ?? '#bed04e')
    }
  }
  const treeColors = [
    ['#163e36', '#19513c', '#206340', '#348144', '#5ba343', '#90be4e', '#bdd955'],
    ['#173d38', '#1f4e37', '#2d6337', '#4a8233', '#74a431', '#a4bd3d', '#cdd653'],
    ['#163d39', '#195346', '#216954', '#318555', '#53a452', '#89bf4e', '#add967'],
  ]
  function tree(pen, rand, x, y, r, pine, canopy, snow = false) {
    const { rect, oval, line } = pen
    const pal = canopy ?? treeColors[pine ? 2 : rand(3)]
    const base = y - 3
    rect(x - 1, base - 3, 3, 7, '#432e26')
    rect(x - 1, base - 1, 1, 4, '#936335')
    rect(x + 1, y, 2, 1, '#3d3926')
    if (pine) {
      const height = r * 3 + rand(4)
      for (let i = 0; i < 4; i++) {
        const w = Math.round(r * (1 - i * 0.16))
        const bottom = base - i * Math.round(height / 6)
        const top = i === 3 ? base - height : bottom - w - 3
        for (let h = bottom; h >= top; h--) {
          const width = Math.ceil(w * ((h - top) / (bottom - top)) ** 1.3)
          const left = x - width, right = x + width
          rect(left, h, 2 * width + 1, 1, pal[0])
          if (h < bottom && width) {
            rect(left + 1, h, width * 2 - 1, 1, pal[1 + rand(2)])
            rect(left + 1, h, width, 1, pal[3 + rand(2)])
            if (!rand(2)) rect(left, h, Math.min(width, 2), 1, pal[i > 1 ? 5 : 4])
            if (snow && (h < bottom-2 || !rand(3))) {
              rect(left,h,width+1,1,h < bottom-3 ? '#f1ffff' : '#acd2eb')
              if(!rand(3))rect(x,h,Math.max(1,width-1),1,'#80b0d4')
            }
          } else if (h === bottom) {
            for (let j = left; j <= right; j += 2) rect(j, h + rand(2), 1, 1, pal[0])
          }
        }
      }
      line(x, base - height + 3, x, base - height - 1, pal[5])
      return
    }
    const center = base - r
    oval(x, center + 1, r + 1, r, pal[0])
    const lobes = [
      [r * 0.55, r * 0.43], [-r * 0.47, r * 0.45], [0, r * 0.52],
      [r * 0.61, -r * 0.12], [-r * 0.65, -r * 0.11], [0.04, -r * 0.12],
      [r * 0.23, -r * 0.55], [-r * 0.26, -r * 0.62],
    ]
    lobes.forEach(([dx, dy], index) => {
      const cx = Math.round(x + dx), cy = Math.round(center + dy) + rand(2)
      const size = Math.floor(r * 0.52) + rand(2)
      const light = 1 + (index >= 3 ? 1 : 0) + (index >= 6 ? 1 : 0) + (dx < 0 ? 1 : 0)
      oval(cx, cy + 1, size, size - 1, pal[0])
      oval(cx, cy, size, size - 1, pal[light - 1])
      oval(cx - 1, cy - 1, size - 1, size - 2, pal[light])
      for (let i = 0; i < size * 2; i++) {
        const px = cx - size + rand(size * 2 - 1)
        const py = cy - size + rand(size)
        rect(px, py, 1 + rand(2), 1, pal[light + rand(3)])
      }
    })
  }

  // Sunlit fan palms and desert saguaros have deliberately different outlines
  // from the conifers, while their shadows still fill the same forest hex.
  function palm({rect,line},rand,x,y,r,pal) {
    const dx=rand(9)-4, height=2*r+1, top=y-height
    for(let i=0;i<height;i++){
      const k=x+dx*i*i/(height*height)
      rect(k-1,y-i,4,1,'#543335')
      rect(k,y-i,2,1,i%3?'#a5603a':'#e39744')
      if(i%3)rect(k-1,y-i,1,1,'#eeae58')
    }
    for(const dir of [-1,1]){
      for(let j=0;j<3;j++){
        const len=r+4-j*3
        for(let i=0;i<len;i++) {
          const t=i/(len-1)
          const a=x+dx+dir*i
          const b=top-3-j+Math.round((t-.42)**2*15)+j*3
          const n=i%3===1?2:4
          rect(a,b,1,n,pal[0])
          line(a,b,a+dir,b+n-2,pal[dir===-1?4:2])
          if(i<len-2)rect(a,b,1,1,pal[dir===-1?6:4])
        }
      }
    }
    rect(x+dx-1,top+2,3,2,'#72361f')
    rect(x+dx,top+2,2,1,'#f2a14e')
  }
  function cactus({rect,oval},rand,x,y,r,pal) {
    function arm(a,b,h,w) {
      oval(a,b-h,w,w,pal[0])
      rect(a-w,b-h,w*2+1,h,pal[0])
      rect(a-w+1,b-h-1,w*2-1,h,pal[3])
      rect(a-w+1,b-h-1,1,h-1,pal[5])
      for(let i=2;i<h-1;i+=4)rect(a,b-i,2,1,pal[1])
    }
    for(const dir of [-1,1]){
      const b=y-3-rand(r), a=x+dir*6
      rect(Math.min(x,a),b-3,7,4,pal[0])
      rect(Math.min(x,a),b-3,7,2,pal[4])
      arm(a,b,5+rand(4),2)
    }
    arm(x,y,r*2+1,3)
    if(rand(2)){
      oval(x+2,y-r*2-4,2,1,'#c12b36')
      rect(x+1,y-r*2-5,2,1,'#ff8765')
    }
  }
  function grove(pen,rand,x,y,r,pine,theme) {
    if(!theme)return tree(pen,rand,x,y,r,pine)
    const {name,canopy,accent}=theme
    const {rect,line}=pen
    if(name==='tide')return palm(pen,rand,x,y,r,canopy)
    if(name==='ochre'&&rand(3))return cactus(pen,rand,x,y,r,canopy)
    const wintry=name==='frost'
    const evergreen=wintry||name==='ember'||(pine&&!['marsh','ochre','autumn','tide'].includes(name))
    const palette=(name==='autumn'||name==='zephyr')&&!rand(3)?accent:canopy
    tree(pen,rand,x,y,r,evergreen,palette,wintry)
    if(name==='marsh'||name==='moonwood'&&!evergreen){
      for(let i=-r+1;i<r;i+=2) {
        const h=3+rand(name==='marsh'?9:6)
        const top=y-r-2-rand(3)
        line(x+i,top,x+i,top+h,canopy[1+rand(3)])
        rect(x+i,top+h,1,2,canopy[5])
        if(name==='moonwood'&&!rand(3))rect(x+i,top+h+1,1,2,'#d8ffb5')
      }
    }else if(name==='ember'||name==='eclipse'||name==='violet'){
      for(let j=0;j<4;j++)rect(x+rand(r+1)-r/2,y-r-rand(r),1,1,accent[4+rand(3)])
    }
  }

  function mountain(pen, rand, x, y, r, snow, theme) {
    const { rect } = pen
    const heights = snow ? r * 1.6 : r * 0.86
    const stone = theme?.rock ?? (snow
      ? ['#3f4652', '#525768', '#6b6c73', '#8d8181', '#b59880', '#d1b395', '#e3cca9']
      : ['#5c523a', '#766048', '#956f4d', '#b18b5b', '#cfa769', '#dabf82', '#ead28e'])
    const ice = theme?.crown ?? ['#6f8598', '#88a2b4', '#a8c1cc', '#c6dadd', '#e2eded', '#f7f5df', '#fff9e9']
    const turf = theme?.turf ?? ['#607a35', '#8e9d3b', '#aeb947', '#c3c353', '#d3d368']
    const dx = rand(5) - 2
    if (snow) {
      for (let i = Math.floor(heights); i >= 0; i--) {
        const u = i / heights
        const edge = Math.round(r * (1 - u) ** 1.1)
        const xx = x + Math.round(dx * u)
        const ridge = Math.round(1.3 * Math.sin(i * 0.5) + Math.sin(i * 0.18) - edge / 4)
        for (let j = -edge; j <= edge; j++) {
          const light = j < ridge ? 4 : j > ridge + edge * 0.32 ? 1 : 2
          const stripe = Math.sin((j + i * (j > 0 ? 0.4 : -0.5)) * 1.9)
          const facade = Math.max(0, Math.min(6, light + Math.floor(stripe + rand(3) / 1.3)))
          const palette = u > 0.64 + 0.067 * Math.sin(j * 1.6) + 0.04 * stripe ? ice : stone
          const outline = Math.abs(j) === edge && i < heights - 1
          rect(xx + j, y - i, 1, 1, outline ? palette[0] : palette[facade])
        }
      }
    } else {
      const top = Math.round(heights)
      for (let i = 0; i <= top; i++) {
        const yy = y - i
        const v = i / top
        const half = Math.ceil(r * Math.sqrt(1 - v ** 3) * 0.97)
        const xx = x + Math.round(v * dx)
        for (let j = -half; j <= half; j++) {
          const face = Math.floor(2.7 - j / r * 2 + Math.sin(j * 0.8 + 0.2 * i))
          let color = stone[Math.max(0, Math.min(6, face + rand(2) - (i % 4 === 0 ? 1 : 0)))]
          if (v >= 0.62 + Math.sin(j * 0.42) * 0.1 + 0.05 * Math.cos(j)) {
            color = turf[Math.min(4, Math.floor(v * 3 - j / r + rand(2)))]
          }
          if (j === half || j === -half) color = stone[1]
          rect(xx + j, yy, 1, 1, color)
        }
      }
    }
    for (let i = 0; i < r * 2; i++) {
      const xx = x - r + rand(r * 2), yy = y - rand(3) + rand(4)
      rect(xx, yy, 1 + rand(3), 1, stone[rand(3)])
      rect(xx, yy - 1, 1 + rand(2), 1, stone[3 + rand(3)])
    }
    for (let i = 0; i < r; i++) {
      rect(x - r + rand(r * 2), y + rand(3), 1 + rand(2), 1, theme ? turf[1] : '#778a3e')
    }
  }
  function bridge({ rect, line }, rand, cell) {
    const { x, y, row } = cell
    const road = cell.near.find(n => n.tile === 'r' && n.row === row)
    const slope = road?.y < y ? -1 : 1
    const arch = i => y + Math.round((slope * 9 + 2) * (i / 29) ** 2) - 2
    for (let i = -27; i <= 27; i++) {
      const top = arch(i) - 7
      const seam = !(i % 4)
      rect(x + i + 1, top + 9, 1, 13, '#12383799')
      rect(x + i, top - 1, 1, 19, ink)
      rect(x + i, top + 15, 1, 2, '#6a4228')
      rect(x + i, top, 1, 14, seam ? '#86532e' : ['#ab6b3d', '#c08444', '#cd9851'][rand(3)])
      if (seam) rect(x + i + 1, top, 1, 14, '#dba65d')
      rect(x + i, top + 4 + rand(6), 1, 1 + rand(4), '#e3b875')
      rect(x + i, top + 13, 1, 1, '#e9bc74')
    }
    for (const dy of [-7, 7]) {
      for (let i = -25; i <= 25; i++) {
        rect(x + i, arch(i) + dy - 4, 1, 3, '#503123')
        rect(x + i, arch(i) + dy - 4, 1, 1, '#e6ac5f')
      }
      for (let i = -25; i <= 25; i += 10) {
        const xx = x + i, yy = arch(i) + dy
        rect(xx - 2, yy - 6, 4, dy > 0 ? 12 : 7, '#4a3125')
        rect(xx - 1, yy - 6, 2, 6, '#975935')
        rect(xx - 1, yy - 6, 1, 6, '#cd9052')
        rect(xx - 2, yy - 7, 4, 2, '#f0bd77')
        line(xx - 2, yy - 2, xx + 1, yy - 2, '#685548')
      }
    }
  }
  // Join every bent or multi-hex crossing along its route. Build the entire
  // foundation first, then lay boards, so one span cannot cut the next in half.
  function causeways({rect,line,oval},cells,rand){
    const spans=[],piers=[]
    for(const p of cells){
      if(p.tile!=='b')continue
      const links=p.near.filter(q=>'rbvck'.includes(q.tile))
      if(links.length===2&&links.every(q=>q.tile==='r'&&q.row===p.row))continue
      p.joined=true
      piers.push(p)
      for(const q of links){
        if(q.tile==='b'&&q.y<p.y)continue
        const dx=q.bend.x-p.x,dy=q.bend.y-p.y
        const length=Math.hypot(dx,dy)
        const ux=dx/length,uy=dy/length
        const end=q.tile==='b'?length:Math.min(28,length*.78)
        const point=(s,t)=>[Math.round(p.x+ux*s-uy*t),Math.round(p.y+uy*s+ux*t)]
        spans.push({point,end})
      }
    }
    for(const {point,end} of spans){
      for(let d=-10;d<=10;d+=.5){
        const [x,y]=point(0,d),[a,b]=point(end,d)
        line(x,y+5,a,b+5,'#18373783')
        line(x,y+3,a,b+3,'#442c27')
        line(x,y,a,b,'#42272a')
      }
    }
    for(const p of piers){
      oval(p.x,p.y+2,10,10,'#452d29')
      oval(p.x,p.y,10,10,'#704331')
    }
    const wood=['#c88347','#b47342','#d79a57','#b66b38']
    for(const {point,end} of spans){
      let board
      for(let i=0;i<end;i+=.5){
        if(i%4===0)board=wood[rand(wood.length)]
        const [x,y]=point(i,-8),[a,b]=point(i,8)
        line(x,y,a,b,i%4<1?'#774634':i%4<2?'#f2bc72':board)
      }
      for(const d of [-8,8]){
        const [x,y]=point(0,d),[a,b]=point(end,d)
        for(let j=0;j<4;j++)line(x,y-j,a,b-j,j===3?'#e9a85e':'#603729')
        for(let i=4;i<=end;i+=10){
          const [u,v]=point(i,d)
          rect(u-2,v-7,4,9,'#402a25')
          rect(u-1,v-6,2,7,'#a76b3e')
          rect(u-1,v-6,1,6,'#d79656')
          rect(u-2,v-7,4,2,'#f4bf69')
        }
      }
    }
    for(const {x,y} of piers){
      for(let d=-6;d<=6;d++){
        const w=Math.round(Math.sqrt(49-d*d))
        rect(x-w,y+d,w*2+1,1,d%4?'#bb7d45':'#7a4c32')
        if((d-1)%4===0)rect(x-w,y+d,w*2,1,'#e8ad67')
      }
    }
  }

  function house({ rect, line }, rand, x, y, big) {
    const w = big ? 7 : 5, h = big ? 9 : 6
    const top = y - h
    const right = x + w * 2 - 3
    rect(x - w, top - 2, w * 3 - 2, h + 3, ink)
    rect(x - w + 1, top, w * 2 - 1, h - 1, '#f1d293')
    rect(x + w, top, w - 3, h, '#986442')
    rect(x - w + 1, y - 1, w * 2 - 1, 1, '#756652')
    for (let i = -w + 1; i < w; i += w - 1) rect(x + i, top - 2, 1, h + 1, '#66372a')
    rect(x - 2, y - h + 3, 5, h - 2, '#472c25')
    rect(x - 1, y - h + 4, 3, h - 3, '#8c4327')
    rect(x + 1, y - 2, 1, 1, '#edbd67')
    if (big) {
      for (const offset of [-5, 3, 8]) {
        rect(x + offset, top + 2, 3, 4, '#3a2630')
        rect(x + offset, top + 3, 2, 2, '#ffbc48')
        rect(x + offset, top + 3, 1, 1, '#fff4ad')
        rect(x + offset - 1, top + 6, 4, 1, '#9c5835')
      }
      rect(x + 6, top - 10, 4, 7, ink)
      rect(x + 6, top - 9, 3, 6, '#a78d74')
      rect(x + 5, top - 11, 5, 2, '#594133')
      rect(x + 5, top - 11, 4, 1, '#ecd5ae')
    }
    for (let j = 0; j <= w + 2; j++) {
      const yy = top - j + 1
      const eave = right + 2 - j
      rect(x - w - 2 + j, yy, w + 3 + eave - x - j, 1, '#562c25')
      if (j > 0) {
        rect(x - w - 2 + j, yy, 2, 1, '#eb7642')
        rect(x - w - 2 + j, yy, 1, 1, '#ffb764')
        rect(x + w + 1 - j, yy, w - 2, 1, j % 2 ? '#ad4331' : '#ce5532')
        rect(eave - rand(w - 2) - 1, yy, 1, 1, '#eb7842')
      }
      if (j < w) rect(x - w + 1 + j, yy, 2 * (w - j) - 1, 1, '#e5bb76')
    }
    line(x - w, top + 1, x + w, top + 1, '#834125')
    rect(x - 1, top - w + 3, 3, 3, '#553024')
    rect(x, top - w + 4, 1, 2, '#ffd965')
    rect(x, top - w - 2, w, 1, '#ffaf54')
  }

  function village(pen, rand, x, y) {
    const { rect, line, oval } = pen
    oval(x + 3, y + 6, 16, 6, '#39262766')
    house(pen, rand, x + 7, y - 1, false)
    house(pen, rand, x - 6, y + 6, true)
    for (const side of [-1, 1]) {
      const start = x + side * 7
      line(start, y + 10, start + side * 8, y + 7, '#653b25')
      line(start, y + 9, start + side * 8, y + 6, '#e5bd80')
      for (let j = 0; j < 3; j++) {
        const a = start + side * j * 4, b = y + 8 - j * 2
        rect(a, b, 2, 5, '#5f3828')
        rect(a, b, 1, 4, '#ca9a62')
        rect(a, b, 2, 1, '#f5d89b')
      }
    }
  }
  function masonry({ rect }, rand, x, y, w, h) {
    rect(x, y, w, h, '#534f51')
    for (let i = 0; i < h - 1; i++) {
      for (let j = 1; j < w - 1; j++) {
        const shade = j > w * 0.7 ? 0 : j > w * 0.5 ? 1 : 2
        const grout = i % 3 === 2 || (j + Math.floor(i / 3) * 2) % 5 === 0
        rect(x + j, y + i, 1, 1, ['#585459', '#726666', '#96877a', '#b5aa95', '#cdbda2', '#e1d4b6'][shade + (grout ? 0 : 2) + rand(2)])
      }
    }
    rect(x + 1, y, 1, h - 1, '#e6dbc4')
    rect(x + w - 2, y, 1, h - 1, '#696269')
    rect(x, y, w, 1, '#f9e9c7')
  }
  function spire(pen, rand, x, y, radius, h, pal) {
    const { rect } = pen
    masonry(pen, rand, x - radius, y - h, 2 * radius + 1, h)
    rect(x - 1, y - h + 3, 2, 4, '#343347')
    rect(x - 1, y - h + 4, 1, 2, '#ffda78')
    rect(x - radius - 1, y - h, radius * 2 + 3, 2, ink)
    const roof = radius * 2 + 2
    for (let i = 0; i <= roof; i++) {
      const w = Math.floor((radius + 2) * (1 - i / roof) ** 1.3)
      const top = y - h - i
      rect(x - w, top, w * 2 + 1, 1, pal[0])
      if (w > 0) {
        rect(x - w, top, w + 1, 1, pal[i % 3 ? 2 : 1])
        rect(x - w, top, 1, 1, pal[i % 3 ? 4 : 3])
        rect(x + 1, top, Math.max(0, w - 2), 1, pal[1])
      }
    }
    rect(x, y - h - roof - 2, 1, 4, '#ffcd64')
  }
  function castle(pen, rand, x, y, side, keep) {
    const { rect, oval } = pen
    const pal = roofs[side]
    oval(x + 1, y + (keep ? 6 : -3), 19, keep ? 7 : 4, '#473c3f6b')
    if (keep) {
      spire(pen, rand, x - 5, y - 5, 7, 18, pal)
      spire(pen, rand, x + 5, y - 3, 5, 15, pal)
    }
    const top = y - (keep ? 9 : 8)
    const depth = keep ? 16 : 6
    masonry(pen, rand, x - 14, top, 29, depth)
    for (let i = -13; i <= 13; i += 5) masonry(pen, rand, x + i, top - 3, 4, 4)
    if (keep) {
      spire(pen, rand, x - 15, y + 7, 5, 18, pal)
      spire(pen, rand, x + 15, y + 7, 5, 18, pal)
      oval(x, y + 1, 6, 6, '#534c4a')
      rect(x - 6, y + 1, 13, 7, '#534c4a')
      oval(x, y + 2, 5, 6, ink)
      rect(x - 5, y + 2, 11, 6, ink)
      for (let i = -4; i <= 4; i += 2) rect(x + i, y - 3 + Math.abs(i) / 2, 1, 4, '#8f7755')
      rect(x - 4, y - 1, 9, 1, '#b19d78')
      for (let i = 0; i < 3; i++) {
        rect(x - 5 - i, y + 8 + i * 2, 11 + i * 2, 2, '#7a7060')
        rect(x - 5 - i, y + 8 + i * 2, 11 + i * 2, 1, '#e8d9b5')
      }
    } else {
      for (const dir of [-1, 1]) {
        masonry(pen, rand, x + dir * 14 - 3, y - 11, 7, 14)
        for (const i of [-3, 1]) masonry(pen, rand, x + dir * 14 + i, y - 14, 3, 4)
        rect(x + dir * 14 - 1, y - 8, 2, 5, '#423542')
        rect(x + dir * 9 - 2, y - 8, 4, 6, pal[1])
        rect(x + dir * 9 - 2, y - 8, 2, 5, pal[3])
        rect(x + dir * 9 - 2, y - 8, 4, 1, '#f8d07a')
      }
      rect(x - 3, y - 8, 7, 7, pal[0])
      rect(x - 2, y - 7, 5, 6, pal[2])
      rect(x, y - 7, 1, 5, '#ffdf82')
      rect(x - 1, y - 6, 3, 1, '#ffdf82')
    }
  }
  const crystals = [
    ['#1e2157','#2b3599','#2969df','#3695f4','#54e3ff','#b6fcff','#ffffff'],
    ['#371a61','#5d2a9d','#9543e5','#b45cff','#d083ff','#f9c9ff','#ffefff'],
    ['#231b52','#312865','#574698','#7664bb','#a085ef','#dec7ff','#fff9ff'],
    ['#100f21','#1a162f','#26203f','#383052','#44395d','#514973','#5f5284'],
  ]
  function crystal(pen,x,y,h,r,tilt,color) {
    const { rect }=pen
    for(let i=0;i<=h;i++){
      const v=i/h
      const w=Math.ceil(r*Math.min(1,(1-v)*3,0.76+v))
      const cx=x+Math.round(tilt*v)
      const bright=v>.73
      rect(cx-w,y-i,2*w+1,1,color[0])
      if(w>0) {
        const darken=v<.18?1:0
        rect(cx-w+1,y-i,w,1,color[(bright?5:3)-darken])
        rect(cx,y-i,w,1,color[(bright?3:1)-darken])
        rect(cx-w,y-i,1,1,color[bright?6:4])
        if(w>1)rect(cx+1,y-i,w-1,1,color[(bright?4:2)-darken])
        if(w>=3 && v>.25 && v<.76) {
          const streak=(h-i*2+cx)%13
          if(streak>=0 && streak<w-1)rect(cx-w+1+streak,y-i,1,1,color[4])
          if(v>.7)rect(cx-w+1,y-i,w-1,1,color[4])
          rect(cx-1,y-i,1,1,color[2])
        }
      }
    }
  }
  function mushroom({oval,rect,line},rand,x,y,r,pal) {
    const top=y-r-1
    rect(x-2,top,4,r+2,pal[1])
    rect(x-1,top,2,r+1,pal[4])
    rect(x-1,top+2,1,r-1,pal[5])
    oval(x,top+1,r,2,pal[0])
    oval(x,top+1,r-1,1,pal[4])
    for(let i=-r+2;i<r;i+=2) line(x+i,top+1,x+i,top+2,pal[2])
    for(let j=0;j<=r*.72;j++){
      const w=Math.round(Math.sqrt(r*r-j*j*1.7))
      rect(x-w-1,top-j,2*w+3,1,pal[0])
      rect(x-w,top-j,2*w+1,1,pal[1])
      rect(x-w,top-j,w+Math.ceil(w*.65),1,pal[2])
      rect(x-w,top-j,w,1,pal[j>r*.3?4:3])
      if(j>0 && w>1)rect(x-w+rand(w*2),top-j,rand(2)+1,1,pal[5])
    }
    rect(x-r+1,top,2*r-1,1,pal[4])
  }
  const laurels=[
    ['#454764','#865366','#b96168','#df7f79','#ffae93','#ffdca2','#fff5ce'],
    ['#504960','#89613e','#b77d34','#d49931','#ffc742','#ffe37b','#fff6c9'],
  ]
  function temple({rect,line,oval},x,y,small) {
    const w=small?10:16
    const h=small?10:15
    const top=y-h
    oval(x+3,y,w+2,5,'#4c426174')
    rect(x-w,y-2,2*w+1,5,'#a46a49')
    for(let i=0;i<3;i++)rect(x-w+i,y+2-i*2,2*w+1-i*2,1,'#fff5cd')
    if(!small) {
      rect(x-w+2,top,2*w-3,h-2,'#946054')
      rect(x-4,top+1,9,h-3,'#40334c')
      rect(x-1,top+3,3,6,'#39cce0')
    }
    for(const dx of small?[-6,6]:[-12,-6,6,12]){
      const a=x+dx
      rect(a-2,top,5,h-2,'#95645d')
      rect(a-1,top,3,h-2,'#e8c096')
      line(a-1,top,a-1,y-2,'#fff6d9')
      for(const start of [top+1,y-4]){
        rect(a-3,start,7,2,'#c7873c')
        rect(a-3,start,7,1,'#fff099')
      }
    }
    rect(x-w-1,top-1,2*w+3,3,'#8d5334')
    rect(x-w-1,top-1,2*w+3,1,'#ffe781')
    for(let i=1;i<=w/2+1;i++) {
      const width=Math.max(0,w+2-2*i)
      rect(x-width-1,top-i-1,width*2+3,1,'#8c4a35')
      rect(x-width,top-i-1,width*2+1,1,'#dc8834')
      rect(x-width,top-i-1,width+1,1,'#ffc840')
      rect(x-width,top-i-1,2,1,'#fff5ae')
      for(let j=0;j<width;j+=4) rect(x+j,top-i-1,1,1,'#fbb338')
    }
    oval(x,top-4,3,3,'#875231')
    oval(x,top-4,2,2,'#ffef81')
    rect(x-1,top-5,2,3,'#48dae7')
    rect(x,top-w/2-6,1,5,'#fff8a4')
  }
  function aura(ctx,x,y,r,color) {
    const gradient=ctx.createRadialGradient(x,y,1,x,y,r)
    gradient.addColorStop(0,color)
    gradient.addColorStop(1,color.slice(0,7)+'00')
    ctx.fillStyle=gradient
    ctx.fillRect(x-r,y-r,2*r,2*r)
  }
  // Paint only at the water's edge. The central part of a water tile remains
  // clear for the depth marker and for units able to stop on the water.
  function waterside({oval,rect,line},rand,x,y,theme) {
    const {name,accent,canopy}=theme
    if(name==='marsh') {
      for(const d of [-5,0,4]) {
        const a=x+d,b=y+rand(7)-3
        oval(a,b+1,4,2,'#16494c')
        oval(a,b,4,2,'#5b974e')
        line(a-3,b-1,a,b-2,'#bdd574')
        rect(a+1,b,4,1,'#256355')
        if(!d){
          for(const j of [-2,0,2]){
            line(x,b,x+j,b-3,'#e875aa')
            rect(x+j,b-4,1,2,'#ffe6ee')
          }
          rect(x-1,b-2,3,1,'#ffe465')
        }
      }
    }else if(name==='frost'){
      for(const [dx,dy,r] of [[0,0,6],[6,4,3],[-6,-5,2]]){
        const a=x+dx,b=y+dy
        oval(a,b+2,r,2,'#336e9f')
        oval(a,b+1,r,2,'#88c7e6')
        oval(a,b,r,2,'#caecf4')
        rect(a-r+1,b-1,r+1,1,'#ffffff')
      }
    }else if(name==='tide'){
      for(const d of [-1,1,0]){
        const a=x+d*4,b=y+rand(3),h=5+rand(5)
        oval(a,b,5,2,'#215c6694')
        rect(a-1,b-h,3,h,accent[0])
        rect(a-1,b-h,2,h,accent[3])
        rect(a-1,b-h,2,1,accent[6])
        for(const j of [-1,1]){
          const k=b-2-rand(3)
          line(a,k,a+3*j,k-2,accent[0])
          line(a,k-1,a+3*j,k-3,accent[4])
          rect(a+3*j,k-5,2,3,accent[3])
          rect(a+3*j,k-6,2,2,accent[6])
        }
      }
    }else if(name==='zephyr'||name==='moonwood'){
      for(const dir of [-1,1]){
        line(x,y,x+dir*4,y-2,'#254665')
        line(x,y-1,x+dir*4,y-3,'#f5ffe8')
        rect(x+dir*5,y-3,2,1,'#fff3ce')
      }
    }else{
      for(let i=-3;i<4;i++) {
        const h=3+rand(6),a=x+i,b=y-h
        line(a,y,a+i,b,canopy[1])
        rect(a+i,b,1,2,accent[3+rand(3)])
      }
    }
  }
  // Sandstone buttes, with a hard cap and a narrow wind-eroded waist.
  function butte({rect},rand,x,y,r,rock){
    const h=r+rand(r)
    for(let i=0;i<h;i++){
      const w=Math.round(r*(.48+.28*(i>h-5)+.54*(1-i/h)**5))
      const band=i%5<2?1:0
      rect(x-w,y-i,w*2+1,1,rock[0])
      rect(x-w+1,y-i,2*w-1,1,rock[1+band])
      rect(x-w+1,y-i,w,1,rock[3+band])
      rect(x-w+1,y-i,2,1,rock[5])
      if(i>h-4)rect(x-w+1,y-i,2*w-1,1,i===h-1?'#fac575':rock[5])
    }
  }
  function caldera(pen,rand,x,y,r,theme){
    const {rect,oval,line}=pen
    const {rock,accent}=theme
    const h=Math.round(r*1.25)
    for(let i=0;i<=h;i++){
      const w=Math.round(r*(1-.62*i/h))+rand(2)
      rect(x-w,y-i,w*2+1,1,rock[0])
      rect(x-w+1,y-i,w,1,rock[3])
      rect(x-w+1,y-i,Math.ceil(w/2),1,rock[5])
      rect(x+2,y-i,Math.floor(w/2),1,rock[1])
    }
    const lip=Math.ceil(r*.46)
    oval(x,y-h,lip+1,3,rock[0])
    oval(x,y-h,lip,2,accent[2])
    oval(x-1,y-h,lip-2,1,accent[6])
    for(const dir of [-1,1]){
      let a=x+dir*2,b=y-h+1
      for(let j=0;j<4;j++){
        const c=a+(j%2?dir:-dir)+dir,d=b+rand(3)+1
        line(a,b,c,d,accent[2]);line(a-1,b,c-1,d,accent[5])
        a=c;b=d
      }
    }
    for(let n=0;n<8;n++)rect(x+rand(14)-7,y-h-3-rand(8),1,1,accent[3+rand(4)])
  }
  function ruins({rect,line,oval},x,y,theme){
    const {name,rock,accent,crown}=theme
    const dark=name==='eclipse'
    for(const d of [-1,1]){
      const bx=x+d*7
      rect(bx-3,y-13,7,13,rock[0])
      rect(bx-2,y-13,4,13,rock[4])
      rect(bx-2,y-11,1,10,dark?accent[3]:crown[6])
      rect(bx-4,y-2,9,3,rock[1])
      rect(bx-4,y-2,9,1,accent[5])
      rect(bx-4,y-14,9,3,rock[1])
      rect(bx-3,y-14,7,2,accent[4])
      if(!dark){
        for(let i=0;i<7;i++){
          const t=y-15-Math.round(Math.sqrt(64-i*i))
          rect(x+d*i,t,2,5,rock[1])
          rect(x+d*i,t,1,4,crown[6])
          rect(x+d*i,t+3,2,1,accent[3])
        }
      }
    }
    if(dark){
      const cy=y-20
      for(const [dx,dy] of [[0,10],[8,7],[10,0],[8,-7]]){
        line(x-dx,cy-dy,x+dx,cy+dy,accent[4])
      }
      oval(x,cy,8,8,rock[0])
      oval(x,cy,7,7,accent[3])
      oval(x,cy,6,6,accent[6])
      oval(x+1,cy-1,6,6,'#171528')
      rect(x-5,cy+5,2,1,'#fffac6')
    }
  }
  function watchtower({rect,line},x,y,{rock,accent}){
    for(let i=0;i<=14;i++){
      const w=i>9?7:i>4?8:9
      rect(x-w,y-i,2*w+1,1,rock[0])
      rect(x-w+1,y-i,2*w-1,1,i%3?rock[3]:rock[2])
      rect(x-w+1,y-i,w,1,i%3?rock[5]:rock[4])
    }
    for(const dx of [-5,0,5])rect(x+dx-1,y-11,2,4,rock[0])
    rect(x-7,y-22,15,8,rock[0])
    for(const dx of [-4,0,4])rect(x+dx-1,y-20,2,4,accent[6])
    for(let i=0;i<=6;i++){
      const w=10-i
      rect(x-w,y-21-i,2*w+1,1,rock[0])
      if(i)rect(x-w,y-21-i,w+1,1,accent[2])
      if(i%2)rect(x-w,y-21-i,2*w+1,1,accent[4])
    }
    line(x-11,y-23,x-8,y-21,accent[6])
    line(x+11,y-23,x+8,y-21,accent[6])
    rect(x-4,y-28,9,1,accent[6])
  }
  // The sunset wall joins neighboring towers. It never crosses a road gap.
  function ramparts(pen,cell,theme){
    const {x,y}=cell
    const {line,rect}=pen
    for(const v of cell.near){
      if(v.tile!==cell.tile||v.row!==cell.row||v.x<=x)continue
      for(let j=0;j<10;j++){
        line(x,y-j,v.x,v.y-j,theme.rock[j===9?6:j%3===0?1:j>=7?5:3])
      }
      for(let i=1;i<8;i++){
        const a=x+(v.x-x)*i/8,b=y+(v.y-y)*i/8
        rect(a-1,b-12,4,4,theme.rock[1])
        rect(a-1,b-11,3,3,theme.rock[4])
        rect(a-1,b-12,3,1,theme.accent[6])
        if(!(i%2))rect(a,b-5,1,3,theme.rock[0])
      }
    }
  }
  function pillar({rect,oval},x,y,theme,h) {
    const {rock,accent}=theme
    oval(x+2,y+1,6,2,'#0e193754')
    rect(x-3,y-h,7,h,rock[0])
    rect(x-2,y-h,3,h,rock[4])
    rect(x+1,y-h,1,h,rock[2])
    rect(x-2,y-h,1,h,accent[4])
    for(const b of [y-h+2,y-2]){
      rect(x-4,b,9,3,rock[0])
      rect(x-4,b,8,1,accent[5])
      rect(x-4,b+1,5,1,accent[2])
    }
    rect(x-2,y-h-2,2,3,rock[4])
    rect(x-2,y-h-2,2,1,accent[6])
    rect(x+1,y-h-1,2,2,rock[1])
    rect(x,y-h,1,1,accent[4])
  }
  function harp({rect,line,oval},x,y) {
    // Freestanding lyre with a pair of swept arms and five gilt strings.
    for(let d=-4;d<=4;d+=2)line(x+d,y-13,x+d,y-3,'#ffe197')
    for(const d of [-1,1]){
      for(let i=0;i<=15;i++){
        const a=x+d*Math.round(2+Math.sin(i*.15)*6)
        rect(a-2,y-i,5,1,'#865037')
        rect(a-1,y-i,3,1,'#edae38')
        rect(a-1,y-i,1,1,'#fff3bf')
      }
      oval(x+d*8,y-16,2,2,'#fff3bb')
    }
    rect(x-7,y-14,15,2,'#ac602a')
    rect(x-7,y-14,15,1,'#ffe579')
    oval(x,y-1,6,2,'#a56034')
    rect(x-4,y-2,8,1,'#ffdf64')
    rect(x-1,y-3,3,3,'#65e9ef')
  }
  function milepost({rect,line,oval},x,y,dir){
    oval(x+1,y+1,5,1,'#57202166')
    rect(x-1,y-16,3,17,'#562a28')
    rect(x-1,y-16,1,16,'#ffc771')
    rect(x-2,y-17,5,3,'#7c3028')
    rect(x-1,y-18,3,2,'#f9d36f')
    for(const d of [-1,1]){
      const t=y+(d===dir?-14:-8)
      const a=x+(d<0?-7:-3)
      rect(a,t,11,5,'#5e3327')
      rect(a,t+1,11,3,'#c76b32')
      rect(a,t,11,1,'#ffce62')
      line(x+d*8,t+2,x+d*6,t,'#ffdd99')
      rect(x-1,t+2,2,1,'#f7c756')
    }
  }
  function moon({oval,line,rect},x,y){
    const cy=y-17
    rect(x-1,cy+4,3,13,'#241f53')
    line(x-1,cy+5,x-1,y-1,'#70bfc7')
    oval(x,cy,7,7,'#392964')
    oval(x,cy,6,6,'#88dce4')
    oval(x,cy-1,6,5,'#ffffc5')
    oval(x+2,cy-2,5,5,'#392964')
    rect(x+1,cy-2,3,1,'#ffeb9b')
    rect(x+2,cy-3,1,3,'#ffeb9b')
    rect(x-4,y-2,9,3,'#35215a')
    rect(x-3,y-2,7,1,'#8493d7')
  }
  function landmarks(pen, cells, spawns, rand, flags, z, glints, rings, theme, keeps) {
    const objects = []
    const name=theme?.name
    const scatter=random(cells.length*821+z)
    if(theme)causeways(pen,cells,scatter)
    function add(x, y, w, h, draw) {
      pen.oval(x + 2, y + 1, w + 1, h, '#21342c51')
      pen.oval(x, y, w, Math.max(1, h - 1), '#27342769')
      objects.push({ y, draw })
    }
    for (const cell of cells) {
      const { x, y, tile, col, row } = cell
      if(theme) {
        const dir=scatter(2)?1:-1
        if(tile==='w'&&z!==1&&cell.near.every(p=>p.tile!=='b')){
          const edge=cell.near.filter(p=>p.tile!== 'w'&&p.tile!=='m')
          if(edge.length&&!scatter(2)){
            const bank=edge[scatter(edge.length)]
            const px=Math.round(x+(bank.x-x)*.34),py=Math.round(y+(bank.y-y)*.34)
            waterside(pen,scatter,px,py,theme)
          }
        }
        if(tile==='r'&&name==='autumn'&&!scatter(3)){
          const n=cell.near.find(p=>p.tile==='.')
          if(n){
            const px=Math.round(x+(n.x-x)*.4),py=Math.round(y+(n.y-y)*.4)
            add(px,py,4,2,()=>milepost(pen,px,py,dir))
          }
        }
        if((name==='eclipse'||name==='zephyr')&&tile==='.'&&!scatter(14)){
          const px=x+dir*14,py=y+6+scatter(6)
          pillar(pen,px,py,theme,9+scatter(8))
          if(!scatter(3))pillar(pen,px-dir*8,py+3,theme,6)
        }else if(tile==='.'&&!scatter(5)){
          const px=x+dir*14,py=y+5+scatter(6)
          if(name==='violet'||name==='frost'){
            for(const d of [1,-1,0]){
              crystal(pen,px+d*3,py,4+scatter(6),2,2*d,theme.gems[0])
            }
          }else if(name==='ember'){
            let a=px,b=py
            for(let i=0;i<5;i++){
              const c=a-3+scatter(7),d=b-3
              pen.line(a+1,b,c+1,d,theme.rock[0])
              pen.line(a,b,c,d,theme.accent[2+scatter(3)])
              a=c;b=d
            }
          }else if(name==='autumn'||name==='dusk'){
            for(let i=0;i<12;i++){
              const a=px+scatter(12)-6,b=py+scatter(7)
              pen.rect(a,b,2,1,theme.accent[scatter(5)])
              pen.rect(a+1,b-1,2,1,theme.accent[3+scatter(4)])
            }
          }else if(name==='moonwood'||name==='marsh'){
            pen.glow(px,py-4,13,theme.accent[4]+'99')
            for(let i=0;i<6;i++){
              const a=px+scatter(16)-8,b=py-scatter(10)
              pen.rect(a,b,1,1,theme.accent[6])
              if(i<2)glints.push([a,b,scatter(7000)])
            }
          }
        }
      }
      if (z===1 && tile==='m') {
        // Jagged walls fade into the dark away from the playable galleries.
        const rim=cell.near.some(n=>n.tile!=='m')
        if (rim || !rand(3)) {
          for (let i=0;i<9;i++) {
            const px=x+rand(34)-17,py=y+rand(22)-2
            add(px,py,7,4,()=>crystal(pen,px,py,8+rand(19),4+rand(5),rand(9)-4,theme?.wall??crystals[3]))
          }
        }
      } else if (z===1 && (tile==='h' || tile==='f')) {
        const crystalField=tile==='h'
        const tone=rand(2)
        pen.glow(x,y,30,theme ? theme.gems[tone][4]+'65' : crystalField ? '#459bfb60' : '#e86bff5f')
        for(const [dx,dy] of [[-10,4],[8,0],[0,0],[-5,10],[9,10]]) {
          const px=x+dx+rand(5)-2,py=y+dy+rand(5)-2
          const r=dx===0?8+rand(3):5+rand(3), pal=(theme?.gems??crystals)[dx===0 ? tone : rand(2)]
          add(px,py,r,4,()=>{
            if(crystalField)crystal(pen,px,py,r*3+rand(3)-1,r-2,dx*.5+rand(5)-2,pal)
            else mushroom(pen,rand,px,py,r,pal)
          })
          glints.push([px,py-r*(crystalField?2:1),rand(7000)])
        }
      } else if (z===2 && tile==='m') {
        if (!rand(3)) {
          const {oval,line}=pen
          const cx=x+rand(15)-7, cy=y+rand(19)-9
          oval(cx,cy+6,18,4,theme?hex(theme.clouds[4])+'aa':'#b1d5fcaa')
          for(let i=-2;i<=2;i++) {
            const r=8+rand(6)-2*Math.abs(i)
            oval(cx+i*6,cy,r,r-3,theme?hex(theme.clouds[7])+'bd':'#e3f3ffbd')
            oval(cx+i*6-1,cy-2,r-2,Math.max(0,r-4),theme?hex(theme.clouds[9])+'c3':'#ffffffb5')
          }
          line(cx-23,cy+3,cx-5,cy+3,'#f6faffbc')
          line(cx+8,cy+5,cx+22,cy+5,'#e4f5fbc2')
        }
      } else if(z===1 && tile==='w') {
        pen.glow(x,y,29,'#ff6f174b')
        for(let i=0;i<8;i++){
          const px=x+rand(17)-8, py=y+rand(17)-8
          pen.rect(px,py,rand(4)+1,1,'#fd9331')
          if(i%2===0)pen.rect(px+1,py-1,2,1,'#ffdc61')
        }
      } else if (z===2 && tile==='h') {
        add(x,y+6,13,5,()=>temple(pen,x,y+6,true))
        rings.push([x,y-20,rand(1000)])
      } else if (z===2 && tile==='f') {
        const hue=rand(2)
        for(const [dx,dy] of [[-8,-2],[7,2],[-1,10]]) {
          const tx=x+dx+rand(4)-2,ty=y+dy
          add(tx,ty,9,4,()=>tree(pen,rand,tx,ty,8+rand(3),false,
            theme ? (hue ? theme.accent : theme.canopy) : laurels[hue]))
        }
      } else if (tile === 'f') {
        const pines = !rand(4)
        for (const n of cell.near) {
          if (n.tile !== 'f' || n.x < x || (n.x === x && n.y <= y)) continue
          const tx = Math.round((x + n.x) / 2 + rand(9) - 4)
          const ty = Math.round((y + n.y) / 2 + rand(7) - 2)
          add(tx, ty, 7, 4, () => grove(pen, rand, tx, ty, 7, !rand(2),theme))
        }
        for (const [dx, dy] of [[-6, -7], [7, -6], [-12, 3], [1, 2], [12, 7], [-6, 11]]) {
          const tx = x + dx + rand(5) - 2, ty = y + dy + rand(4)
          const radius = 6 + rand(3)
          add(tx, ty, radius, 4, () => grove(pen, rand, tx, ty, radius, pines || !rand(4),theme))
        }
      } else if (tile === 'm' || tile === 'h') {
        const snow = tile === 'm'
        for (const n of cell.near) {
          if (!'hm'.includes(n.tile) || n.x < x || (n.x === x && n.y <= y)) continue
          const mx = Math.round((x + n.x) / 2)
          const my = Math.round((y + n.y) / 2) + 4
          if (snow && n.tile === 'm' || !rand(2)) {
            add(mx, my, 10, 4, () => mountain(pen, rand, mx, my, 8 + rand(5), snow && n.tile === 'm',theme))
          } else {
            add(mx, my, 6, 3, () => grove(pen, rand, mx, my, 5, true,theme))
          }
        }
        const dir = rand(2) ? 1 : -1
        for (const [dx, dy, size] of [[-9, -3, 9], [3, 3, 14], [-7, 10, 8], [9, 10, 6]]) {
          const mx = x + dir * dx + rand(4) - 2, my = y + dy + rand(5) - 3
          const radius = size + rand(5)
          add(mx, my, radius, 4, () => {
            if(snow&&name==='ochre'&&(size===14||!rand(2)))butte(pen,rand,mx,my,radius,theme.rock)
            else if(snow&&name==='ember'&&size===14&&!rand(3))caldera(pen,rand,mx,my,radius,theme)
            else mountain(pen, rand, mx, my, radius, snow,theme)
          })
        }
        if(name==='violet'||name==='ember'&&!snow&&!scatter(3)){
          const k=snow?2:1
          for(const i of [-1,1,0]){
            const px=x+7*i,py=y+3+Math.abs(i)*4
            const h=(i===0?12:6)*k+rand(4)
            add(px,py,4,2,()=>crystal(pen,px,py,h,k+2,i*5,theme.gems[0]))
          }
          glints.push([x-2,y-10*k,rand(7000)])
        }
        // Keep the low hills distinct from an impassable summit. Most
        // silhouettes belong to the ridge, with only occasional trail markers.
        if(theme&&!scatter(snow?4:9)) {
          const px=x+(snow?0:dir*10),py=y+(snow?-6:6)
          if(name==='moonwood'){
            objects.push({y:y+12,draw:()=>moon(pen,px,py)})
            glints.push([px-4,py-14,scatter(7000)])
          }else if(name==='zephyr'||name==='eclipse'){
            objects.push({y:y+11,draw:()=>ruins(pen,px,py,theme)})
          }else if(name==='dusk'&&!snow){
            objects.push({y:y+11,draw:()=>watchtower(pen,px,py,theme)})
          }
        }
      } else if (tile === 'v') {
        add(x, y + 5, 15, 5, () => village(pen, rand, x, y))
        flags.push({ x: x + 12, y: y - 3, cell:{x:col,y:row,z}, key: MV.villageKey?.({ x: col, y: row, z }) ?? col + ',' + row })
      } else if ('kc'.includes(tile)) {
        const here = { x: col, y: row, z }
        const nearest = spawns.filter(s => s.type === 'leader')
          .sort((a, b) => MV.distance(a, here) - MV.distance(b, here))[0]
        const side = nearest?.side ?? 1
        objects.push({ y: y + 6, draw: () => {
          // Draw the original capital on its own layer, at the same point in
          // the terrain RNG sequence. Upgrades can replace it without repainting
          // the realm, or changing the walls, trees and roofs around it.
          let target=pen, a=x, b=y
          if(keeps&&tile==='k'&&nearest&&!MV.distance(nearest,here)){
            const sprite=surface(48,64)
            keeps[side]=sprite
            target=brush(sprite.getContext('2d'));a=24;b=48
          }
          if(z!==2)return castle(target, rand, a, b, side, tile === 'k')
          temple(target,a,b+5,tile==='c')
          if(name==='zephyr'&&tile==='k')harp(target,a,b-18)
        }})
        if (tile === 'k') flags.push({ x: x + 15, y: y - 23, cell:here, side })
      } else if (tile === 'b'&&!cell.joined) {
        bridge(pen, rand, cell)
      }
    }
    if(name==='dusk'&&!z)for(const cell of cells){
      if(cell.tile==='c')ramparts(pen,cell,theme)
      if(cell.tile!=='m')continue
      const y=cell.y-21*(cell.col&1)+35
      objects.push({y,draw:()=>ramparts(pen,cell,theme)})
      if(cell.col%3===0||!cell.near.some(q=>q.tile==='m'&&q.x<cell.x)){
        objects.push({y:y+1,draw:()=>watchtower(pen,cell.x,cell.y,theme)})
      }
    }
    objects.sort((a, b) => a.y - b.y)
    for (const obj of objects) obj.draw()
  }
  MV.terrain = (chapter, separateKeeps = false) => {
    const cached=scenes.get(chapter)
    if(cached&&cached.theme===chapter.theme&&!!cached.keeps===separateKeeps)return cached.surface
    if(cached)scenes.delete(chapter)
    const { w, h, tiles, spawns = [], z = 0 } = chapter
    const rand = random(w * 4889 + h)
    const width = 64 + 36 * (w - 1), height = 72 + 42 * (h - 1) + 21
    const canvas = surface(width, height)
    const ctx = canvas.getContext('2d')
    const grid = tiles.map((row, y) => [...row].map((tile, x) => {
      const pos = MV.center(x, y)
      return { x: pos.x / 2, y: pos.y / 2, col: x, row: y, tile }
    }))
    const cells = grid.flat()
    for (const c of cells) {
      c.near = MV.neighbors(c.col, c.row).map(n => grid[n.y]?.[n.x]).filter(Boolean)
    }
    const flags = [], glints = [], rings = []
    const theme=region(chapter.theme,z,chapter.bookId)
    const image=ctx.createImageData(width,height)
    const pen=brush(ctx,theme?image:null)
    ground(ctx, fields(width, height, tiles, cells, z), rand, glints, z, theme, image, pen)
    const keeps=separateKeeps?[]:null
    landmarks(pen, cells, spawns, rand, flags, z, glints, rings,theme,keeps)
    if(theme)ctx.putImageData(image,0,0)
    const full = surface(2 * width, 2 * height)
    const paint = full.getContext('2d')
    paint.imageSmoothingEnabled = false
    paint.drawImage(canvas, 0, 0, full.width, full.height)
    if (scenes.size >= 3) scenes.delete(scenes.keys().next().value)
    scenes.set(chapter, { surface: full, flags, glints, rings, keeps, theme:chapter.theme })
    return full
  }
  MV.keepArt = (chapter, side) => scenes.get(chapter)?.keeps?.[side]
  MV.flags = (ctx, chapter, state, ms = 0) => {
    const scene = scenes.get(chapter)
    if (!scene) return
    ctx.save()
    ctx.scale(2, 2)
    const { rect } = brush(ctx)
    for(const [x,y,start] of scene.rings) {
      const t=(ms+start)/400
      ctx.strokeStyle='#fff6a1';ctx.lineWidth=1
      ctx.beginPath()
      ctx.ellipse(x,y+Math.sin(t)*2,9,3,0,t,t+5.5)
      ctx.stroke()
      rect(x+Math.cos(t)*9,y+Math.sin(t)*5,2,2,'#fffddd')
    }
    for (const [x, y, start] of scene.glints) {
      const tick = (ms + start) % 7000
      if (tick >= 1050) continue
      const r = Math.round(Math.sin(Math.PI * tick / 1050) * 2)
      const xx = x + tick / 400
      rect(xx - r, y, 2 * r + 1, 1, '#edffffdf')
      if (r === 2) rect(xx, y - 1, 1, 3, '#e3ffffc9')
    }
    for (const { x, y, side, key, cell } of scene.flags) {
      if(state.fog&&!MV.explored(state,cell))continue
      const owner=key ? state.villages[key] : MV.keepSide(state,cell,side)
      const pal = banners[owner && MV.defeated?.(state,owner) ? 4 : owner] || banners[4]
      const height = key ? 21 : 14
      const top = y - height
      rect(x - 1, top, 2, height, '#50382a')
      rect(x - 1, top, 1, height, '#fbdb82')
      rect(x - 2, top - 2, 4, 3, ink)
      rect(x - 1, top - 2, 2, 2, '#ffe378')
      for (let i = 0; i < 13; i++) {
        const wave = Math.sin(i * 0.5 - ms / 220 + x)
        const yy = top + 2 + Math.round(wave * i * 0.12)
        const h = 8 - Math.max(0, i - 8)
        rect(x + i, yy, 1, h, pal[0])
        rect(x + i, yy + 1, 1, h - 2, pal[wave > 0.6 ? 1 : 2])
        rect(x + i, yy + 1, 1, 1, pal[3])
        if (i >= 2 && i <= 6) rect(x + i, yy + 4, 1, 1, '#fff5b7')
        if (i === 4) rect(x + i, yy + 2, 1, 5, '#fff5b7')
      }
      if (key) {
        for (let j = 0; j < 4; j++) {
          const t = ((ms + 631 * j + x) % 2524) / 2524
          const a = Math.floor(2 + 3 * t)
          ctx.globalAlpha = 0.55 * (1 - t)
          rect(x - 11 + 8 * t + Math.sin(t * 7), y - 11 - 13 * t - a, a, a, '#fffbe3')
        }
        ctx.globalAlpha = 1
      }
    }
    ctx.restore()
  }
  // Small maps of ink and highlights. The same cached pixel art is used on
  // the board and in the inventory. A light rim keeps dark items legible.
  const pigments = {
    blue:['#1f3768','#2555af','#4294ee','#74ecff'],
    red:['#58122f','#a91e47','#f33f54','#ff9790'],
    green:['#0c464f','#16897a','#40e49c','#acffce'],
    lilac:['#361766','#6938b4','#b272f9','#f0c4ff'],
    amber:['#6e341e','#ba5a26','#f9a332','#ffed7b'],
  }
  const stamp = (color, ...rows) => ({ color, rows })
  function bottle(color) {
    return stamp(color,
      '.....#######.....','.....#AYYOG#.....','.....#GOOGG#.....','....#WWmmllD#....',
      '....#Ghhlldd#....','.....#Whlmd#.....','....#WWhllmd#....','...#Whhhhlmdd#...',
      '..#Whllhllllmd#..','.#Whllmmmmmmldd#.','.#WhWmlllmmmldd#.',
      '#WlhWllllmmmmmdd#','#Wlhlmmlmmmmmmdd#','#hllmmmmlmmmmmdd#',
      '.#hlmmmmmmmmddd#.','.#mllmmmmmmdddD#.','..#mmllllmdddD#..','...##mmddddD##...',
      '.....#######.....')
  }
  const icons = {
    potion:bottle('red'), elixir:bottle('green'),
    medal:stamp('blue',
      '.######...######.','.#hllm#...#mllh#.','.#lllm#...#mlll#.',
      '..#lllm#.#mlll#..','..#lllm#.#mlll#..','...#mmm###mmm#...','...#mmGAAAmm#....',
      '....#AYYYYA#.....','...#AYYAAAYA#....','..#AYAOYGOAYA#...','..#YAOYYYGOGY#...',
      '..#YAAYYYYYGY#...','..#AOOYYYGOGG#...','..#OGYYGYYGGO#...','...#OGOGOGGO#....',
      '....#OGGGGO#.....','.....######......'),
    purse:stamp('amber',
      '....###...###....','...#OYY###YOO#...','...#OOYYYYOOG#...','....#GOOOOOG#....',
      '....#AAAAAAAA#...','...#AYGGGGGGYA#..','...#OYYOOGGGGO#..','..#OYYOOOGGOOG#..',
      '.#OYOOOYYOOGGOG#.','.#OYOOYAAYOOGGG#.','#YYOOGAYYAGOOGGG#','#YOOOGAYYAGOOGGG#',
      '#YOOOGAYYAGOOGGG#','#YOOOOGYYGOOGGGG#','.#OOOOGGGGOOGGG#.','.#GOOOOOOOGGGGG#.',
      '..#GGGOGGGGDDG#..','...###########...'),
    boots:stamp('amber',
      '.##########......','.#AYYYYYOO#......','.#AOOOOOGG#......','..#OOOOOG#.......',
      '..#YOGOGG#.......','..#YYOOGG#.......','..#YOOGGG#.......','..#YOOGGG##......',
      '..#YGGAYAGG#.....','..#OGGAAAOGO##...','.#YOGGGGGYYOOG##.','.#OOOGGGOOOOOOGG#',
      '.#GGGGGGOOOOOOGG#','.#DDDDGGGGGGGGDD#','.#GGGGDDDDDDDDDG#','..####.#########.'),
    cloak:stamp('lilac',
      '......#####......','....##hllmm##....','...#hllmmmlmd#...','...#llmdddllm#...',
      '..#hlmdDDDDlm#...','..#lmmDDDDDllm#..','..#mmdDDDDdmmd#..','..#mlddddAYGld#..',
      '..#lmmmmlYYOmd#..','..#hlmmlmlmmmd#..','.#hlmlmllmmmlmd#.','.#hllmlmmmlmlmd#.',
      '.#llmlmmdmlmmlmd#','#llmlmmdmmlmmmdm#','#hllmlddmmmlmmdm#','#lmmmdmdmmmdmddd#',
      '.##ddmmdmddddd##.','...###ddd#####...','......###........'),
    prism:stamp('lilac',
      '.......##.......','......#Wh#......','.....#Whhl#.....','....#WWhhlm#....',
      '...#WWhhlllm#...','..#WWhhhlllmm#..','.#Whhhllllmmmd#.','#WWhhllllmmmmmd#',
      '#hWWhhllmmmmddd#','.#hWWWhlmmdddd#.','..#hhWWlmdddd#..','...#lhhlmddd#...',
      '....#lhhmdd#....','.....#lhlm#.....','......#ll#......','.......##.......'),
    bell:stamp('amber',
      '......#####......','.....#YAAOG#.....','.....#Y#.#G#.....','....#AYYYYYO#....',
      '...#AYYYYOOOG#...','..#AYYOOYOOGGG#..','..#AYOOOYYOGGG#..','..#AYOOOYYOGGG#..',
      '..#AYOOOYYOGGG#..','..#AYOOOOOOGGG#..','.#AYYYYYYYYOOOG#.','.#AYOOOOOOOOOGG#.',
      '#AYYYYYYYYYYYYOO#','#OGGGGGGGGGGGGGG#','######OYYOG######','......#OOG#......',
      '.......###.......'),
    fragment:stamp('red',
      '....#############..','...#AYYYYAYYYYAAO#.','..#AYYYYYYYYYYYOG#.',
      '..#AGGOYYGYYYYOOO#.','..#YAYGYYYYYYYOGG#.','..#YAAYGYLYYYOG##..',
      '.#YAYYYYYYYLmG#....','.#AAYYYYLYLmYO#....','.#AYYGYYLmLYYO#....',
      '.#AYYYYLLmLLYO#....','.#AYGYYmLYYLGO#....','.#AYYYYYYYYOO#.....',
      '##YAAAAYYYYOOG#....','#AYYYYYYYYYYYG#....','#YOOOOOOOOOOGO#....',
      '.#GGGGGGGGGGG#.....','..###########......'),
    treasure:stamp('blue',
      '....#############....','..##AYYOOOOOOOYYA##..','.#AYYOOGGGGGGGOOYYA#.',
      '.#YAGOOGOOOOGOOGGYO#.','#AYYOGOOOOOOOOOGGYYG#','#AYYGOOGGOOOGGOGGYYG#',
      '#OYOGGGGGGGGGGGGGOOG#','#AYYYYYYAWWWAYYYYYYO#','#GGGGGGAYhhlOYGGGGGG#',
      '#GYYGGGYhlmmGOGGGYYG#','#GYOGOGYlmmdGOGGGOYG#','#GYOGOGGAmmdGGGGGOYG#',
      '#GYOGOOGGYYGGOOGGOYG#','#GYOGGGOOGGGOOGGGOYG#','#AYYYYYYYYYYYYYYYYYG#',
      '.#GOOOOOOOOOOOOOOOG#.','..###...........###..'),
    cave:stamp('lilac',
      '.......#######.......','.....##hhhhlll##.....','....#hllmlhmlmmd#....',
      '...#lhmmhAYAlmmmd#...','..#hllmdmGYGmddllm#..','..#mmmdhlllllhdmmd#..',
      '.#hhldlhmmmmmhlmmmd#.','.#llmdhmmdddmmlhddd#.','.#mmmdhmddDddmlhdlm#.',
      '#hhlmdhmdDDDdmlhdlmd#','#llmmdhmdDDDdmlhdmmd#','#mmmmdhmdDDDdmlhdmdd#',
      '#hhlmdhmdDDDdmlhdlmd#','#llmmdhmdddddmhhdmmd#','#mmmmdlhmmmmmlhhdmdd#',
      '#ddddmllhhhhhhllmddd#','####mlllmmmmmmlmm####','...#hllllhhhhlllhd#..'),
    wind:stamp('blue',
      '.........AAA.........','.....AAAAWWAAAA......','...AAWWWAAAAWWWAA....',
      '..AAWWW......WWWAA...','.AYWWh........hWWYA..','.AYWh..........hWYA..',
      'AYWh............hWYA.','AYWh....AWWWA...hWYA.','AYWh....GGGGO...hWYA.',
      '.AYWh..AAWWWWA.hWYA..','.AYWh..GGGGGGO.hWYA..','..AYWhAAWWWWWWAhYA...',
      '...AYhGGGGGGGGOYA....','....#AAWWWWWWWWA#....','....#GGGGGGGGGGO#....',
      '..#AAAWWWWWWWWWWAA#..','..#GGGGGGGGGGGGGGO#..','.##################..'),
    rift:stamp('green',
      '............h........','...........hW........','......l...hWh..l.....',
      '........lhWh.........','.......lWhhh....l....','..l...lWhddh...h.....',
      '.....hWhdDDml.hl.....','....hWhdDDDDhWh......','...hWhdDDDddhWh......',
      '..hWhhhhhDDhWh....l..','.....lhhdDdhWh.......','...l..hdlWhhh........',
      '......hdhWh......l...','.....hdhWh...h.......','.....hWWh............',
      '....hWhd....h........','...hWh...............','..lh.................'),
  }
  const rare = ['crown','phoenix','hourglass','aurora']
  const iconOf = item => icons[rare.includes(item) ? 'treasure' : item] ?? icons.treasure
  const emblem = { crown:'amber', phoenix:'red', hourglass:'lilac', aurora:'green' }
  const tint = item => pigments[emblem[item] || iconOf(item).color]
  MV.tokenColor = item => item === 'fragment' ? '#fff093' : item === 'treasure' || rare.includes(item) ?
    '#ffb633' : tint(item)[3]
  const stamps = new Map()
  function sprite(item) {
    if (stamps.has(item)) return stamps.get(item)
    const [d,m,l,h] = tint(item)
    const color = { '#':'#17152b', W:'#fffeef', A:'#fff8ae', Y:'#ffcf60', O:'#b86b2d',
      G:'#723a24', D:'#271631', L:l, d,m,l,h }
    const rows = iconOf(item).rows
    const canvas = surface(Math.max(...rows.map(row=>row.length)), rows.length)
    const ctx = canvas.getContext('2d')
    rows.forEach((row, y) => [...row].forEach((ch,x) => {
      if (color[ch]) { ctx.fillStyle=color[ch]; ctx.fillRect(x,y,1,1) }
    }))
    stamps.set(item,canvas)
    return canvas
  }
  MV.drawLoot = (ctx,item,x,y,ms=0) => {
    const art = sprite(item)
    const r = Math.min(3,Math.floor(57/Math.max(art.width,art.height)))
    ctx.save()
    ctx.imageSmoothingEnabled=false
    ctx.translate(x,y)
    ctx.shadowBlur=7; ctx.shadowColor=MV.tokenColor(item)
    ctx.drawImage(art,-Math.floor(art.width*r/2),-Math.floor(art.height*r/2),art.width*r,art.height*r)
    ctx.shadowBlur=0
    ctx.fillStyle='#ffffd1'
    const sparkle = Math.round(2 + 2*Math.cos(ms/210))
    ctx.fillRect(13-sparkle,-17,sparkle*2+2,2)
    ctx.fillRect(13,-17-sparkle,2,sparkle*2+2)
    ctx.restore()
  }
  MV.drawToken = (ctx,p,kind,ms,occupied,hovered) => {
    const gate = ['cave','wind','rift'].includes(kind)
    const t = ms/450 + p.x+p.y
    const color = MV.tokenColor(kind)
    ctx.save()
    ctx.translate(p.x,p.y)
    ctx.fillStyle='#19152c9c'
    ctx.beginPath();ctx.ellipse(0,11,gate?28:18,gate?11:7,0,0,Math.PI*2);ctx.fill()
    if (gate || hovered) {
      ctx.lineWidth=2.5; ctx.strokeStyle=color
      ctx.setLineDash([10,5]);ctx.lineDashOffset=-ms/70
      ctx.beginPath();ctx.ellipse(0,11,gate?31:22,gate?14:10,0,0,Math.PI*2);ctx.stroke()
    }
    ctx.translate(occupied ? 28 : 0,occupied ? -29 : gate ? -6 : -5+3*Math.sin(t))
    const k = occupied ? .56 : gate ? 1.24 : kind==='treasure' ? 1.06 : .8
    ctx.scale(k,k)
    MV.drawLoot(ctx,kind,0,0,ms+p.x)
    ctx.restore()
  }
})()
