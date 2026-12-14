// Hand-drawn on an 80-unit grid. Rasterize the same shapes again for the
// close-up portraits, so even the eye and antler details get a full pixel.
;(() => {
  'use strict'
  const M = globalThis.MV ??= {}
  const ink = '#101329', bone = '#ffe9bb', white = '#fffbe0'
  const mix = (a, b, t) => '#' + [1, 3, 5].map(i => {
    const start = parseInt(a.slice(i, i + 2), 16), end = parseInt(b.slice(i, i + 2), 16)
    return Math.round(start + t * (end - start)).toString(16).padStart(2, '0')
  }).join('')

  function brush(c, [left, top, size], colors, rank) {
    const scale = c.canvas.width / size
    const [shade, main, lit] = colors
    const dark = mix(ink, shade, .54), mid = mix(shade, main, .54)
    const light = mix(main, lit, .56), pale = mix(lit, white, .65)
    const jewel = rank === 2 ? '#57f9f3' : rank ? '#ffe269' : lit
    const setting = rank === 2 ? '#3756b2' : rank ? '#bf6325' : mid
    let reverse = false
    function transform(xy) {
      return xy.map((v, i) => Math.round(scale * (i % 2 ? v - top : (reverse ? 80 - v : v) - left)))
    }
    // Filled scanlines and integer strokes give hard steps without a blur
    // pass or font dependencies. Clipping is handled by the canvas.
    function poly(color, ...xy) {
      const p = transform(xy), rows = p.filter((_, i) => i % 2)
      const last = Math.min(c.canvas.height, Math.max(...rows))
      c.fillStyle = color
      for (let y = Math.max(0, Math.min(...rows)); y < last; y++) {
        const spans = []
        for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
          const a = p[i + 1], b = p[j + 1]
          if ((a <= y) === (b <= y)) continue
          spans.push(Math.round(p[i] + (p[j] - p[i]) * (y + .5 - a) / (b - a)))
        }
        spans.sort((a, b) => a - b)
        for (let i = 0; i < spans.length; i += 2) c.fillRect(spans[i], y, spans[i + 1] - spans[i], 1)
      }
    }
    function line(color, width, ...xy) {
      const p = transform(xy), w = Math.max(1, Math.round(width * scale)), offset = w >> 1
      c.fillStyle = color
      for (let i = 2; i < p.length; i += 2) {
        const x = p[i - 2], y = p[i - 1], dx = p[i] - x, dy = p[i + 1] - y
        const n = Math.max(1, Math.abs(dx), Math.abs(dy))
        for (let j = 0; j <= n; j++) {
          c.fillRect(Math.round(x + dx * j / n) - offset, Math.round(y + dy * j / n) - offset, w, w)
        }
      }
    }
    function shape(color, ...xy) {
      poly(color, ...xy)
      line(ink, 1, ...xy, xy[0], xy[1])
    }
    function stone(x, y, radius) {
      const r = radius
      shape(setting, x - r, y, x, y - r - 1, x + r, y, x, y + r + 1)
      poly(jewel, x - r + 1, y, x, y - r, x + r, y, x, y + r - 1)
      line(white, 1, x - 1, y, x, y - r + 1)
    }
    function spark(x, y, r = 2) {
      line(jewel, 1, x - r, y, x + r, y)
      line(jewel, 1, x, y - r, x, y + r)
      line(white, 2, x, y, x + 1, y)
    }
    function both(fn) {
      fn()
      reverse = true
      fn()
      reverse = false
    }
    // Small faceted ovals for lenses, curling horns and spots. Keep contours
    // on the same raster grid as the rest of the figure, including in crops.
    function oval(color, x, y, w, h = w, edge = false) {
      const path = []
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8
        path.push(x + Math.cos(a) * w, y + Math.sin(a) * h)
      }
      if (edge) shape(color, ...path)
      else poly(color, ...path)
    }
    // Split a leaning crystal into the long sunward facet and two short
    // bevels. The shoulders stay centered around its base.
    function shard(x, y, w, h, lean = 0, glow = lit, face = main) {
      const tip = x + lean, t = y - h, a = x + lean * .62, b = y - h * .62
      shape(shade, x,y,a-w,b,tip,t,a+w,b)
      poly(face, x,y,a-w,b,a,b+2)
      poly(glow, a-w,b,tip,t,a,b+2)
      poly(light, a,b+2,tip,t,a+w,b)
      line(pale,1,tip,t+1,a-w+1,b,x,y-3)
      line(glow,1,a,b+2,x,y-2)
    }
    return { poly, shape, line, stone, spark, both, oval, shard, dark, shade, mid, main, light, lit, pale, rank, jewel, setting }
  }

  function briarhart(b) {
    const { poly: p, shape: s, line: l, stone, spark, dark, shade, mid, main, light, lit, pale, rank, jewel, setting } = b
    // Split hooves, a bent foreleg and a raised flag of a tail.
    s(dark, 36,47,43,50,41,60,43,69,46,72,37,72,38,68,35,59)
    s(dark, 54,48,61,51,55,61,52,70,46,71,50,66,49,59)
    l(mid,2,38,54,39,60,41,68)
    l(mid,2,54,55,52,59,51,66)
    l(light,1,39,66,40,68)
    l(light,1,50,66,51,64)
    s(main, 63,39,70,32,76,31,71,41,65,44)
    p(pale, 66,39,72,34,74,32,71,39)
    s(mid, 22,32,31,28,41,37,57,35,65,37,69,45,67,52,70,59,67,70,67,73,59,73,64,68,64,61,57,55,42,56,33,54,26,50)
    p(shade, 31,34,44,43,57,42,53,47,60,54,45,55,35,52,30,46)
    p(main, 34,36,45,39,58,36,65,38,68,44,64,53,67,59,60,54,56,46,40,46)
    p(light, 38,38,54,37,61,36,65,40,58,39,56,43,49,41,40,43)
    l(lit, 1, 44,38,59,36,64,38)
    l(light, 2, 66,58,66,66,64,69)
    p(ink, 64,68,67,69,66,73,60,73)
    for (const [x, y] of [[44,43],[49,45],[54,41],[59,44],[62,41]]) l(pale, 2, x,y,x+1,y)
    s(main, 30,47,37,51,33,57,22,56,19,63,15,66,14,62,17,53,26,51)
    p(light, 19,54,28,52,31,49,33,53,28,55,20,55,17,62)
    p(ink, 15,60,20,61,17,66,13,66)
    // Curving antlers, with additional tines on the mature forms.
    const antler = (...xy) => { l(ink, 5, ...xy); l(rank ? setting : shade, 3, ...xy); l(jewel, 1, ...xy) }
    antler(20,26,16,19,10,17,6,12,6,9)
    antler(15,18,13,13,14,8)
    antler(28,25,31,18,40,15,46,9,46,5)
    antler(32,17,30,12,31,6)
    antler(38,15,38,9)
    if (rank) {
      antler(33,17,27,14,23,8)
      antler(42,13,50,13,56,7)
      antler(13,12,9,6)
      spark(56,6)
    }
    for (const [x,y,d] of [[8,15,-1],[14,9,1],[30,10,-1],[42,11,1],[46,6,1]]) {
      p(rank ? jewel : light, x,y,x+2*d,y-5,x+6*d,y-5,x+4*d,y-1)
      l(main,1,x,y,x+4*d,y-3)
    }
    s(shade, 18,30,11,25,9,20,17,22,24,26)
    s(main, 22,29,33,28,38,32,38,35,44,37,40,39,45,42,40,43,41,47,34,50,31,56,28,51,25,53,26,46,22,47,23,42,20,37)
    p(pale, 24,32,33,34,36,40,33,39,34,46,30,43,30,51,25,45,26,41,23,41)
    p(lit, 26,38,30,43,28,39,31,40,29,35)
    s(main, 26,27,35,22,44,22,39,28,31,31)
    p(lit, 31,27,38,24,41,24,36,27,32,29)
    s(mid, 13,29,17,24,24,22,31,25,32,32,28,37,21,38,14,43,8,42,6,38,12,34)
    p(main, 14,29,17,25,24,23,30,26,27,31,29,34,23,37,17,33,12,36)
    p(light, 8,38,14,34,15,28,19,24,23,24,19,28,16,36,12,40)
    p(pale, 8,40,16,37,21,37,14,42,10,42)
    p(ink, 6,37,12,37,12,40,9,42,6,40)
    p(ink, 17,30,26,28,24,33,21,35,18,33)
    l(jewel,2,20,32,23,31)
    l(ink,1,22,31,22,32)
    l(white,1,20,31,21,31)
    l(pale,1,25,33,29,32)
    l(pale,1,18,29,24,27)
    if (rank) {
      l(setting,4,25,42,33,45,39,39)
      l(jewel,1,25,40,33,43,39,38)
      stone(32,46,4)
      stone(17,25,2)
      if (rank === 2) spark(56,31,3)
    }
  }

  function slagboar(b) {
    const { poly: p, shape: s, line: l, stone, spark, dark, shade, mid, main, light, lit, rank, jewel } = b
    const iron = '#594452', steel = '#8e6870', fire = rank === 2 ? '#ff6034' : lit
    s(dark, 28,47,42,51,39,68,27,68,32,62)
    s(dark, 49,50,62,51,58,67,47,67,52,60)
    l(ink,5,67,39,74,34,74,28,71,26)
    l(main,2,66,39,73,33,73,28)
    // A crimson mane rises from between the overlapping plates.
    s(mid, 17,37,21,23,28,26,31,16,37,20,45,11,45,21,54,15,54,24,63,21,59,36)
    p(fire, 24,31,32,19,31,26,41,16,38,26,48,20,46,29)
    if (rank === 2) {
      s(main, 23,26,29,11,31,18,45,4,43,14,50,9,48,18,64,9,57,23,34,27)
      p(lit, 31,23,42,11,39,19,45,17,41,23)
      spark(26,10)
      spark(59,7)
    }
    s(shade, 17,44,31,29,51,21,65,26,72,37,72,49,66,57,70,63,68,71,55,71,61,64,55,57,40,60,30,57,27,65,26,72,12,72,16,66,18,58)
    p(mid, 58,47,70,42,68,51,63,57,67,64,60,65,62,62,56,56,50,55)
    p(iron, 19,54,33,54,26,61,25,67,17,67)
    l(light,2,19,60,18,65,16,67)
    l(main,2,61,64,66,63,66,60)
    p(ink, 15,67,27,67,27,73,12,73)
    p(ink, 59,66,68,66,69,72,55,72)
    for (const x of [17,59]) l(steel,1,x,69,x-2,71)
    // Cooled black slag splits around hot seams at the shoulder.
    for (const [x,y] of [[60,26],[50,21],[39,23]]) {
      s(iron, x-11,y+7,x-3,y,x+6,y+2,x+11,y+11,x+7,y+18,x-1,y+24,x-11,y+18)
      p(dark, x-9,y+12,x+6,y+8,x+9,y+12,x+5,y+18,x-1,y+22)
      p(steel, x-9,y+7,x-3,y+1,x+5,y+3,x+1,y+5)
      l(main,3,x+5,y+5,x+7,y+11,x+3,y+13,x+4,y+16,x-1,y+21)
      l(fire,1,x+6,y+7,x+7,y+11,x+2,y+13,x+4,y+16)
      if (rank === 1) s(bone, x,y+2,x+6,y-8,x+6,y+4)
    }
    s(steel, 14,51,7,47,4,37,10,43,15,43,20,51)
    p(bone, 11,48,6,40,10,44,16,46)
    s(main, 9,43,14,31,23,27,36,30,42,39,43,47,39,49,41,54,35,54,31,61,21,62,9,57)
    p(mid, 19,56,23,45,33,40,40,45,36,48,38,51,33,51,30,59,21,61)
    p(light, 11,43,13,35,20,30,32,31,27,35,18,36,16,42)
    s(iron, 25,34,41,25,36,39,30,42)
    p(light, 28,35,38,29,33,37)
    p(ink, 12,36,20,39,29,35,24,43,17,44)
    l(lit,2,18,41,23,40)
    l(dark,1,22,40,22,41)
    l(white,1,20,41,21,41)
    l(lit,1,19,37,26,34)
    s(mid, 5,44,14,42,21,48,20,56,13,60,6,58,3,51)
    p(light, 5,45,14,43,19,47,11,47,5,50)
    l(dark,3,8,49,8,54)
    l(dark,3,15,49,15,53)
    s('#bc9176', 16,57,24,49,30,47,34,38,34,49,29,55,22,59)
    p(white, 18,56,24,50,31,48,33,42,32,48,28,53,22,56)
    if (rank) {
      stone(44,46,5)
      l(jewel,2,43,52,50,54,58,50)
      if (rank === 1) {
        s(iron,10,35,17,25,30,25,35,29,22,34,17,38)
        l(jewel,2,11,34,18,28,29,28)
        stone(19,32,3)
      }
    }
  }

  function mistlynx(b) {
    const { poly: p, shape: s, line: l, stone, spark, dark, shade, mid, main, light, lit, pale, rank, jewel, setting } = b
    const eye = rank === 2 ? jewel : '#ffcc65'
    // Bobbed tail, high haunch and short, broad paws.
    s(mid, 57,40,63,29,72,25,70,29,76,29,74,35,64,45)
    p(lit, 63,37,66,29,71,27,69,32,74,31,71,34)
    s(dark, 36,44,61,50,56,62,36,65,39,61,46,57)
    s(mid, 22,35,42,31,57,32,66,39,69,52,64,60,65,68,56,70,49,69,51,65,56,62,51,55,32,56,27,54)
    p(main, 32,36,45,32,56,33,64,39,66,47,60,43,54,44,43,51,34,47)
    p(light, 44,34,52,33,59,36,61,39,52,37,42,43)
    p(dark, 48,45,59,40,65,43,56,44,49,54,53,59)
    p(shade, 52,34,56,34,54,42,48,47,51,40)
    p(main, 54,52,59,46,65,46,66,53,61,61,62,66,57,64,56,57)
    p(dark, 57,49,67,47,67,50,62,50)
    p(dark, 58,54,66,53,65,56)
    s(shade, 20,42,34,48,30,61,22,63,15,70,6,69,7,64,18,59)
    p(lit, 7,68,10,63,18,62,14,68)
    s(mid, 24,45,43,42,46,57,42,65,43,71,36,74,25,73,24,68,31,63,32,57)
    p(main, 31,51,41,49,44,56,38,66,31,65,34,59)
    p(dark, 36,54,44,52,44,55)
    p(dark, 35,58,42,57,41,60)
    p(lit, 25,70,29,66,37,65,42,69,37,72,26,72)
    p(light, 51,68,54,65,61,65,64,68,59,69)
    for (const x of [29,34,39]) l(shade,1,x,70,x-1,72)
    // Tufted ears and cheek ruffs frame the short muzzle.
    s(main, 9,31,7,15,11,19,10,8,21,24,32,22,43,14,48,6,47,20,44,28,47,36,42,36,49,43,42,43,44,50,34,47,30,53,18,50,12,45,6,46,9,39,4,38)
    p(dark, 9,27,8,15,12,21,11,10,20,25)
    p('#ca85a8', 11,26,11,21,16,25)
    p(dark, 33,26,43,17,47,9,46,21,41,32)
    p('#d58baa', 37,26,43,20,42,26,40,29)
    p(light, 10,32,15,25,24,23,34,25,30,29,23,30,17,36,12,33)
    p(ink, 17,25,22,23,23,29)
    p(shade, 26,24,31,25,26,31)
    p(shade, 35,31,43,28,45,34,39,32,34,35)
    p(pale, 8,33,14,37,11,42,6,44,10,37,6,37)
    p(lit, 29,39,43,35,39,39,47,42,39,42,42,48,34,45,30,51,24,45)
    p(mid, 32,39,42,36,36,41)
    p(ink, 10,30,20,35,18,39,13,38)
    p(ink, 24,35,36,30,33,37,26,39)
    l(eye,2,14,35,17,36)
    l(eye,2,27,36,32,34)
    l(ink,1,16,35,16,36)
    l(ink,1,30,34,30,36)
    l(white,1,14,34,14,35)
    l(white,1,27,35,28,35)
    p(lit, 16,39,22,35,27,39,32,41,27,46,20,47,14,43)
    p(ink, 17,40,24,40,21,43)
    l(shade,1,16,44,20,43,24,44,26,43)
    l(lit,1,29,42,39,41)
    l(lit,1,28,43,36,45)
    l(pale,1,8,9,6,6)
    if (rank) {
      l(setting,5,19,51,27,55,39,48)
      l(jewel,2,19,50,27,54,39,47)
      stone(27,55,4)
      if (rank === 2) {
        l(jewel,2,47,13,54,6,60,5)
        l(jewel,2,22,25,24,29,29,25)
        spark(58,25,3)
        spark(69,19)
      } else {
        s(setting, 15,23,22,18,32,22,26,25,22,31)
        stone(22,23,3)
        l(jewel,2,51,34,49,39,45,42)
      }
    }
  }

  function tidewyrm(b) {
    const { poly: p, shape: s, line: l, stone, spark, dark, shade, mid, main, light, lit, pale, rank, jewel, setting } = b
    const sail = rank === 1 ? '#ffac50' : rank ? '#85acff' : light
    // Forked tail reappears behind the front coil.
    s(mid, 24,65,31,51,45,49,60,53,66,49,66,43,57,39,55,31,58,25,66,32,69,27,76,24,72,37,70,43,74,48,72,57,66,62,55,66,45,61,36,59)
    p(sail, 68,44,63,37,58,35,57,28,65,33,68,38,69,31,75,26,71,38)
    l(pale,1,68,43,65,36,58,31)
    l(light,2,40,51,58,56,66,53,69,47)
    p(shade, 47,55,57,58,67,55,62,60,54,62)
    s(shade, 11,64,16,56,25,53,36,56,44,61,50,59,49,53,40,50,34,42,33,29,44,26,55,32,54,38,61,39,57,43,64,45,59,48,64,56,62,65,53,71,41,73,27,70,17,73)
    p(main, 40,38,48,29,51,36,49,39,57,44,55,48,60,55,58,63,52,66,45,68,31,64,17,65,20,58,30,56,44,63,51,59,50,52,42,48)
    p(light, 13,63,21,56,30,55,46,62,33,61,26,59,17,64)
    p(lit, 33,31,42,37,42,43,47,47,53,52,54,58,49,60,50,55,44,51,35,47,31,36)
    p(mid, 14,64,31,62,44,68,57,65,51,70,42,71,28,67,17,71)
    for (const [x,y] of [[19,61],[28,59],[34,62],[42,65],[54,61],[55,55],[51,45]]) {
      l(light,2,x-2,y-1,x,y,x+2,y-1)
      l(lit,1,x-1,y-1,x,y-1)
    }
    l(mid,1,35,43,41,41)
    l(mid,1,40,48,44,45)
    l(mid,1,46,51,48,48)
    // Long swept horns, webbed gills and hanging whiskers.
    s(dark, 16,24,22,13,34,6,29,17,24,25)
    p(sail, 19,22,25,13,32,9,26,19)
    s(shade, 26,20,37,13,52,6,48,16,42,21,34,24)
    p(sail, 31,20,42,13,50,9,46,16,38,19)
    s(main, 32,23,47,18,56,17,51,24,59,24,53,31,53,34,46,34,49,40,37,36)
    p(sail, 37,25,53,19,47,26,55,25,49,30,42,30,47,36,39,33)
    l(lit,1,35,28,50,22)
    l(shade,1,37,29,53,27)
    l(shade,1,39,31,45,34)
    s(mid, 5,32,15,29,19,22,27,18,36,20,42,26,39,33,35,36,31,40,19,47,10,44,8,40)
    p(main, 7,32,18,29,21,22,28,19,36,21,39,26,36,31,30,34,18,36,13,40,7,39)
    p(light, 6,33,16,30,20,25,27,22,24,29,18,33,10,36)
    p(ink, 8,40,16,40,22,36,31,34,23,42,15,44,11,44)
    p(pale, 12,44,18,42,25,39,31,36,26,42,19,46)
    p(white, 16,39,20,37,17,43)
    l(dark,2,9,35,12,34)
    p(ink, 21,27,27,28,37,23,32,31,26,32)
    l('#fff36d',2,26,30,31,28)
    l(ink,1,29,28,29,30)
    l(white,1,26,29,27,29)
    l(lit,2,21,25,26,26,35,22)
    l(dark,3,11,37,7,44,7,50,11,53)
    l(pale,1,11,36,6,44,7,50,11,53)
    l(shade,3,23,36,29,36,25,44,25,47,29,50)
    l(lit,1,22,36,29,35,25,43,25,47,29,50)
    if (rank) {
      stone(34,19,4)
      if (rank === 1) {
        s(setting, 40,40,49,32,57,38,53,46,45,48)
        stone(48,40,5)
      } else {
        l(jewel,2,15,48,19,55,31,57)
        spark(56,12,3)
        spark(63,19)
      }
    }
  }

  function glowmoth(b) {
    const { poly: p, shape: s, line: l, stone, spark, both, dark, shade, mid, main, light, lit, pale, rank, jewel, setting } = b
    const dust = rank === 2 ? '#5ce4ec' : rank ? '#ffd05f' : '#faacf0'
    both(() => {
      // Lower tails cross behind the broad upper wings.
      s(shade, 35,36,16,40,9,48,10,56,17,62,21,61,21,66,14,74,24,71,30,60,34,61,39,47)
      p(main, 33,40,16,44,12,51,19,59,25,56,22,68,29,58,35,52)
      p(dust, 33,42,21,47,23,52,30,49,27,55,33,52)
      l(light,2,16,56,19,57,23,54)
      s(dark, 37,36,26,20,12,12,4,12,3,24,8,36,15,43,31,46,36,44)
      p(mid, 36,38,25,22,10,15,6,16,7,27,13,36,24,42,33,43)
      p(main, 35,38,20,21,8,17,11,27,19,35,34,43)
      p(dust, 35,38,24,26,11,20,17,29,28,35)
      p(light, 32,36,23,35,28,32)
      l(lit,2,6,14,13,15,22,20)
      l(shade,1,32,42,21,34,19,28)
      s(shade, 10,26,15,22,22,25,24,31,18,35,12,32)
      p(lit, 12,27,15,23,21,26,22,31,18,34,14,31)
      p(dark, 15,28,18,25,21,29,19,32,16,31)
      l(white,2,16,26,17,26)
      for (const [x,y] of [[8,24],[10,31],[15,38],[20,40],[25,42],[15,49],[24,49]]) l(lit,2,x,y,x+1,y)
      l(ink,3,38,30,32,17,24,12)
      l(lit,1,38,30,32,17,24,12)
      if (rank) {
        stone(24,12,3)
        stone(19,51,4)
        spark(10,64)
        if (rank === 2) l(dust,2,6,40,6,47,3,54)
      } else l(light,3,23,12,26,12)
    })
    s(dark, 34,39,46,39,45,54,40,64,35,54)
    for (const [y, w] of [[49,5],[54,4],[58,2]]) l(rank ? dust : main,2,41-w,y,40,y+2,39+w,y)
    s(light, 28,37,36,32,48,33,52,38,48,40,50,45,45,44,40,49,34,44,30,45,32,40)
    p(pale, 30,37,46,35,50,38,46,39,48,43,43,42,39,47,35,42,31,43,34,39)
    s(mid, 30,30,33,24,40,22,47,24,50,30,48,36,40,40,32,36)
    p(main, 32,29,35,24,40,23,46,25,49,30,40,36)
    both(() => {
      p(ink, 31,28,37,30,38,36,34,36,31,33)
      l(jewel,3,34,31,35,34)
      l(dark,1,35,31,35,33)
      l(white,1,33,30,34,30)
    })
    stone(40,26,rank ? 3 : 2)
    if (rank === 1) {
      l(setting,4,34,21,32,15,36,10,43,10)
      l(jewel,2,34,21,32,15,36,10,43,10)
      spark(44,19,3)
    } else if (rank === 2) {
      stone(40,16,4)
      spark(40,6)
    }
  }

  function stormrook(b) {
    const { poly: p, shape: s, line: l, stone, spark, dark, shade, mid, main, lit, rank, jewel, setting } = b
    const azure = rank === 2 ? jewel : '#8ec6f5'
    // Back wing, forked tail and talons.
    s(mid, 19,35,6,13,17,19,16,10,28,25,28,17,42,36,37,43)
    l(main,3,20,31,11,18,25,30,21,20,29,28)
    s(shade, 42,47,75,51,62,56,74,61,54,60,62,67,45,62,35,56)
    p(main, 51,54,69,52,59,55,67,59)
    l(ink,4,31,54,25,63,20,62,17,67)
    l(lit,2,31,54,25,63,20,62,17,65)
    l(ink,4,42,56,34,67,30,66,26,71)
    l(lit,2,42,56,34,67,30,66,26,69)
    l(lit,2,34,67,37,69,36,72)
    l(ink,2,17,65,16,68)
    l(ink,2,26,69,25,72)
    l(ink,2,36,71,35,73)
    s(shade, 18,30,24,24,33,23,41,28,44,37,55,49,50,55,40,58,30,53,27,56,22,49,19,51,19,43,16,39)
    p(mid, 21,35,35,35,31,44,35,51,27,48,27,52,20,43)
    p(main, 20,36,31,37,28,41,30,45,24,42,23,46,19,42)
    // Fan of individually edged flight feathers. Light travels down the
    // leading edge and branches into a lightning bolt inside the wing.
    s(dark, 32,39,46,23,58,19,75,4,72,18,65,25,76,20,72,29,62,35,73,33,64,43,67,44,53,50,57,52,42,53,36,48)
    for (const [x,y,dx,dy] of [[53,25,20,-17],[52,32,17,-14],[52,37,21,-14],[51,42,18,-6],[48,45,15,-2]]) {
      p(main, x,y-2,x+dx,y+dy,x+dx-5,y+dy+6,x-4,y+5)
      l(rank ? jewel : azure,1,x,y-1,x+dx,y+dy)
      l(shade,2,x-2,y+4,x+dx-5,y+dy+6)
    }
    p(mid, 35,38,46,25,57,21,52,33,57,31,51,42,42,47,38,45)
    p(main, 38,37,45,27,54,24,50,29,52,29,41,42)
    p(jewel, 39,34,48,25,46,32,56,26,43,43,46,35,38,41)
    l(white,1,43,33,49,30)
    // Hooked beak, bright brow and swept crest.
    s(dark, 13,32,18,23,26,19,33,19,42,15,38,23,45,22,38,30,38,35,26,37,19,35)
    p(main, 16,28,20,23,28,20,33,21,40,18,34,24,26,24,21,28)
    l(azure,1,17,26,22,22,29,21)
    p(mid, 23,33,37,25,41,24,36,31,29,35)
    s('#be772b', 4,39,8,33,16,29,21,34,17,39,10,39,8,43)
    p(lit, 5,38,10,33,16,30,20,34,12,35,7,40)
    l(white,1,8,35,14,32)
    l(dark,1,7,38,18,35)
    p(ink, 17,27,24,29,34,24,27,32,21,34)
    l(lit,3,21,31,26,29)
    l(ink,1,24,29,24,31)
    l(white,1,22,30,23,30)
    p(jewel, 31,34,24,36,29,36,24,42,35,35,30,36)
    if (rank) {
      s(setting, 21,22,25,14,31,17,41,6,38,15,48,11,36,21,28,20)
      p(jewel, 24,20,25,16,31,19,39,10,35,18,43,14,36,20)
      stone(38,45,4)
      spark(55,14,3)
      if (rank === 2) {
        l(azure,2,59,62,71,67,66,69,75,74)
        spark(74,73)
      }
    }
  }

  function mossbuck(b) {
    const { poly: p, shape: s, line: l, oval, stone, spark, dark, shade, mid, main, light, lit, rank } = b
    const wool = '#d8c08e', brown = '#765044'
    const horn = rank === 1 ? '#97b8d5' : rank ? '#ffb32d' : wool
    const edge = rank === 1 ? '#495573' : rank ? '#af5326' : brown
    // Short sturdy legs beneath a fleece of leafy curls.
    for (const [x,y] of [[33,67],[55,67],[62,73],[24,73]]) {
      const far = y < 70
      s(far ? dark : shade, x-4,48,x+6,47,x+4,57,x+6,y-6,x+3,y,x-6,y,x-5,y-4,x,y-8,x-5,57)
      p(far ? mid : main, x-4,53,x+2,57,x+3,y-7,x,y-6)
      p(ink,x-5,y-4,x+5,y-4,x+3,y,x-6,y)
      l(lit,1,x-4,y-1,x-2,y-3)
    }
    s(light,62,37,68,28,75,27,75,34,71,40)
    s(mid,17,43,23,29,35,23,43,25,49,21,57,23,60,28,65,28,72,37,70,48,66,51,64,57,55,60,50,57,41,58,37,55,34,61,26,62,17,55)
    p(main,23,40,42,26,48,27,52,23,58,27,61,32,66,31,71,39,66,38,68,43,58,47,57,52,48,49,42,54,36,49,31,58,23,52)
    for (const [x,y] of [[42,33],[51,28],[60,35],[53,43],[39,44],[27,52]]) {
      p(light,x-6,y,x-1,y-5,x+5,y-4,x+1,y,x-5,y+2)
      l(shade,1,x-5,y+3,x+3,y+1,x+5,y-2)
      l(lit,1,x-2,y-3,x+2,y-3)
    }
    if (rank === 1) for (const x of [55,43]) {
      s(edge,x-5,25,x+4,21,x+13,29,x+11,44,x+4,50,x-5,45)
      p(horn,x-3,27,x+4,23,x+11,30,x+5,37,x+3,46)
      l(white,1,x-2,26,x+4,24,x+9,29)
      stone(x+5,40,3)
    }
    if (rank === 2) {
      for (const y of [17,26]) l('#ffe18c',2,43,y+7,54,y,68,y-3)
      spark(68,14,3)
    }
    // The spiral turns from an oversized brow into the near cheek.
    s(edge,10,29,5,24,6,16,14,10,25,15,22,22,15,17,11,20)
    l(horn,3,7,21,9,16,14,13,19,15)
    s(brown,6,38,11,27,19,23,31,32,25,43,23,49,16,55,6,52,3,46)
    p(wool,6,39,11,29,16,26,13,38,18,47,10,51,5,48)
    s(lit,17,51,24,42,37,41,32,54,27,52,24,60,20,56,16,61)
    p(white,18,53,25,45,31,45,25,49,21,55)
    s(shade,8,30,9,21,15,22,19,16,28,18,32,26,26,34,23,31,17,35,13,30)
    p(light,9,26,13,23,15,24,20,18,26,20,22,26,16,31,14,27)
    p(ink,5,44,12,45,10,49,4,48)
    l(ink,1,9,48,11,51,18,49)
    p(ink,10,32,17,35,23,32,21,39,15,40)
    l('#ffb639',2,14,36,19,36)
    l(white,1,15,35,16,35)
    l(ink,1,17,36,17,38)
    const up = rank ? 4 : 0
    oval(edge,34,27,14+up,15+up,true)
    oval(horn,34,25,13+up,12+up)
    oval(dark,34,28,8+up,8+up)
    l(edge,5,23-up,30,28,38+up,37,38+up,44+up,32,43+up,24,37,19,30,21,29,28,34,31,37,27)
    l(horn,3,25-up,32,29,37+up,37,37+up,43+up,31,42+up,24,37,20,31,22,30,27,34,30)
    l(white,2,23-up,21,28,16-up,36,14-up,42,17-up)
    for (const x of [27,34,41]) l(edge,1,x,14-up+Math.abs(x-34)*.45,x+(34-x)*.24,19-up)
    if (rank === 1) {
      s(edge,8,29,14,21,26,21,23,31,17,34)
      stone(17,27,4)
    }
    if (rank === 2) {
      s(edge,22,22,14,17,5,6,9,18,18,27)
      p(horn,20,22,7,10,10,18,17,25)
      spark(33,12,3)
    }
  }

  function shadefox(b) {
    const { poly: p, shape: s, line: l, stone, spark, dark, shade, mid, main, light, lit, pale, rank, jewel } = b
    // A sweeping brush with a white tip, or a fan of spectral tails.
    if (rank === 2) {
      s(mid,53,52,38,28,35,17,26,7,44,13,57,26,59,42)
      p(lit,44,25,29,9,43,15,53,26,45,21,47,28)
      s(mid,56,50,69,38,77,25,76,46,72,55,59,60)
      p(jewel,68,49,71,39,76,30,75,46,70,54,71,48)
    }
    s(mid,49,49,57,37,49,28,48,21,53,24,46,14,45,5,52,12,64,15,71,23,69,22,73,34,69,45,59,53)
    p(main,52,47,61,37,58,28,68,26,71,34,67,43,58,50)
    p(lit,47,10,53,14,64,16,69,24,66,23,71,32,62,27,64,32,55,27,51,24,56,25,50,18)
    p(pale,47,8,53,13,63,16,67,22,59,19,61,24,53,18)
    l(light,2,64,35,62,42,56,46)
    s(shade,34,48,59,49,70,61,69,68,57,65,51,59,33,60)
    s(dark,24,51,34,54,27,64,12,69,6,68,8,64,19,61)
    l(light,1,8,66,16,64,22,61)
    s(mid,23,39,39,44,53,38,62,43,64,54,59,60,65,67,63,72,50,72,51,68,55,66,46,58,30,61,27,55)
    p(main,32,44,39,46,52,39,60,44,63,52,57,54,51,52,42,56,33,54)
    p(light,35,46,44,45,53,40,59,43,49,44,41,49)
    p(dark,48,57,57,53,60,55,57,59,64,68,62,71,51,71,57,67)
    s(main,24,48,38,52,39,61,32,65,29,73,17,73,17,69,24,66,28,59)
    p(dark,28,60,35,62,31,66,28,72,18,72,19,69,25,67)
    l(lit,1,19,70,24,69,29,64)
    s(lit,15,42,29,39,43,39,39,44,48,44,40,50,44,54,35,55,34,61,29,57,25,63,20,53,14,56)
    p(pale,16,44,30,44,34,47,41,46,34,52,28,51,26,59,20,49)
    p(light,23,44,37,42,33,47,39,47,32,51)
    s(mid,8,38,9,30,7,14,18,25,25,26,34,16,42,11,39,27,34,34,40,34,34,39,37,41,26,46,16,46,8,50,3,45)
    p(main,9,39,11,29,18,26,25,28,28,23,40,13,36,27,30,34,36,35,30,39,19,42)
    p('#f185b9',10,28,9,19,15,26)
    p('#f185b9',26,29,37,17,34,28,29,31,31,27)
    p(light,10,34,16,28,24,29,17,32,13,38,7,43)
    p(pale,5,45,13,43,17,38,22,41,33,38,24,44,15,45,9,49)
    p(ink,2,44,9,43,7,48,4,48)
    p(ink,13,34,18,35,29,31,23,38,17,39)
    l('#ff9c35',2,17,37,22,35)
    l(white,1,17,36,19,36)
    l(ink,1,20,35,20,37)
    l(shade,1,9,47,17,44)
    if (rank === 1) {
      s('#9d314c',18,49,27,52,39,44,54,34,60,34,54,38,66,39,55,43,44,44,30,54,21,54)
      l('#f55749',2,24,52,33,49,43,42,56,36)
      stone(29,51,3)
      s(dark,11,34,16,29,28,30,38,25,30,33,19,35)
      l('#ff875a',1,13,33,17,31,27,32,34,29)
      s('#864057',31,51,36,42,46,34,53,23,51,35,44,43)
      p('#c0bddf',34,48,43,40,50,31,50,35,43,43)
      l(white,1,43,42,49,35)
      for (const x of [17,22,27]) s(bone,x+2,70,x-4,76,x+3,73)
    } else if (rank === 2) {
      stone(18,29,3)
      l(jewel,2,21,50,28,55,37,50)
      spark(47,12,3)
      spark(68,19)
    }
  }

  function shellback(b) {
    const { poly: p, shape: s, line: l, oval, stone, spark, dark, shade, mid, main, light, lit, pale, rank, jewel } = b
    const rim = rank === 1 ? '#a3bed4' : bone
    const shell = rank === 1 ? '#456285' : mid
    const edge = rank === 1 ? '#637ea2' : main
    // A broad domed carapace above four outstretched paddles.
    s(dark,16,52,26,53,21,63,13,68,4,67,10,61)
    p(mid,16,55,22,56,18,62,11,66,7,66)
    l(main,1,12,62,16,59,17,57)
    s(shade,55,48,68,50,77,61,65,61,59,58)
    s(mid,13,46,37,40,65,39,69,51,61,58,44,62,29,61,16,54)
    p('#c0956a',20,52,65,51,57,59,36,62,25,58)
    l(bone,2,26,56,42,59,57,56)
    s(mid,53,55,64,52,69,55,68,59,73,64,75,70,65,69,56,64)
    p(light,59,55,66,55,65,60,71,67,60,62)
    l(lit,1,59,60,65,65,72,68)
    s(shell,18,42,23,28,32,20,45,17,57,19,67,27,72,39,75,48,63,54,40,56,22,51)
    for (const [x,y,w,h] of [[36,26,10,7],[55,25,9,6],[65,36,6,8],[29,37,9,9],[49,37,12,11]]) {
      s(edge,x-w,y-5,x,y-h,x+w-2,y-5,x+w,y+3,x+1,y+h,x-w+1,y+5)
      p(shell,x-w+3,y,x+2,y-4,x+w-2,y-4,x+w-1,y+3,x+1,y+h-2,x-w+3,y+4)
      l(lit,1,x-w+2,y-4,x,y-h+1,x+w-3,y-4)
      if (w > 8) l(rank ? jewel : light,2,x-4,y+1,x,y+4,x+4,y,x+1,y-2,x-1,y)
    }
    if (rank === 1) {
      for (const [x,y] of [[25,27],[41,19],[58,22]]) {
        s(edge,x-4,y+2,x+1,y-11,x+7,y+4)
        p(rim,x-3,y+2,x+1,y-8,x+1,y+3)
      }
      stone(49,36,6)
    } else if (rank === 2) {
      // Twin siphons fed by the chambers in the shell.
      for (const [x,y] of [[25,9],[42,14]]) {
        s(shade,x,y+9,x+3,y,x+12,y+2,x+20,y+8,x+18,y+15,x+11,y+16,x+8,y+10)
        l(light,3,x+4,y+3,x+12,y+4,x+17,y+8)
        oval(lit,x+2,y+5,5,7,true)
        oval(dark,x+1,y+5,3,5)
        l(jewel,2,x,y+4,x+1,y+7)
      }
      for (const x of [6,13,18]) oval(jewel,x,6+(x%5)*3,2,2,true)
      spark(17,8)
    }
    s('#a57457',24,42,42,48,61,47,72,42,76,45,72,51,62,55,41,56,24,51)
    l(rim,3,28,47,42,51,62,50,73,46)
    for (const x of [41,52,63]) l(dark,1,x,49,x+2,54)
    s(main,27,52,35,49,43,55,42,65,39,73,32,71,25,65,23,59)
    p(light,26,58,31,53,36,54,40,61,39,70,34,64,33,67,27,62)
    l(lit,2,27,60,30,64,36,69)
    for (const [x,y] of [[32,56],[37,60],[31,61],[38,66]]) oval(mid,x,y,2)
    s(mid,5,41,13,34,21,33,29,35,33,45,30,52,21,56,10,54,5,49)
    p(main,6,42,14,35,23,34,30,38,30,45,24,49,13,45,6,48)
    p(light,6,43,14,35,21,35,26,38,17,38,13,43)
    p(pale,6,49,14,50,23,48,20,54,13,54,9,52)
    s(rim,5,44,14,44,11,48,6,51,3,48)
    l(dark,1,6,46,7,46)
    oval(ink,19,43,5,4)
    oval('#ffba3e',19,43,3,3)
    oval(ink,18,43,2,2)
    l(white,1,17,41,18,41)
    l(lit,2,23,46,29,42)
    if (rank === 1) {
      s(shell,8,38,14,30,25,28,32,34,30,40,23,37,15,39)
      l(rim,2,10,37,14,33,25,31,29,34)
      stone(18,34,3)
    } else if (rank === 2) l(jewel,2,16,35,23,35,29,38)
  }

  function emberlizard(b) {
    const { poly: p, shape: s, line: l, oval, stone, spark, dark, shade, mid, main, light, lit, pale, rank } = b
    const flame = (x,y,w,h) => {
      s(main,x,y,x-w,y-5,x-w,y-h*.65,x-3,y-h*.45,x,y-h,x+3,y-h*.55,x+w,y-h*.75,x+w,y-6)
      p(light,x,y-2,x-w+2,y-6,x-2,y-7,x,y-h+5,x+2,y-6,x+w-2,y-9,x+3,y-3)
      p(lit,x-3,y-5,x,y-h*.43,x+2,y-3,x,y-1)
    }
    // The tail curls forward, with a glowing ember held above the sail.
    s(shade,45,40,64,42,70,36,70,26,64,21,69,18,76,25,77,37,74,47,64,54,45,55)
    p(main,48,43,65,43,71,37,72,27,68,22,74,26,75,37,70,45,62,49,48,48)
    l(light,2,57,43,68,42,72,36,71,27)
    flame(65,24,6,19)
    s(dark,32,45,54,43,63,50,62,61,54,62,52,55,40,57,29,61,18,62,25,56)
    s(mid,20,34,23,22,28,26,34,13,35,24,46,15,44,27,55,21,54,33,64,30,58,44,40,38)
    p(light,23,32,33,18,32,32,44,19,40,32,53,25,49,37,60,32,57,42)
    l(lit,2,26,32,32,24,31,32,41,26,40,34,49,31)
    s(mid,14,45,23,31,38,29,53,36,61,44,62,51,50,56,39,53,28,56,18,53)
    p(main,20,42,25,32,36,30,50,36,57,42,46,47,39,44,35,50,22,50)
    p(light,27,36,33,31,42,34,49,40,42,38,35,40)
    p(lit,13,48,32,47,47,50,37,54,25,55,15,52)
    for (const [x,y] of [[37,40],[43,43],[49,40],[53,44]]) oval(dark,x,y,2,2)
    // Two bent near legs and spread digits.
    for (const [x,y,d] of [[28,46,-1],[56,47,1]]) {
      s(shade,x-7,y+2,x-2,y-3,x+5,y-2,x+8,y+5,x+3,y+15,x+7*d,y+17,x+8*d,y+20,x+1,y+21,x-4,y+19,x-3,y+14,x-1,y+9)
      p(main,x-5,y+2,x-1,y-2,x+4,y-1,x+7,y+5,x+1,y+13,x+1,y+7)
      l(light,2,x-2,y,x+3,y,x+5,y+4)
      for (const i of [-1,0,1]) {
        const a=x+4*d+i*4
        l(ink,4,x,y+18,a,y+19,a-2,y+22)
        l(main,2,x,y+17,a,y+19,a-2,y+21)
        if (rank===2) s(lit,a,y+19,a-6,y+26,a+2,y+22)
      }
    }
    s(main,4,40,12,35,16,29,25,25,37,26,32,32,36,34,29,38,23,46,14,50,6,49,3,46)
    p(light,5,41,16,34,19,29,29,27,23,31,14,40)
    p(mid,17,40,30,35,25,41,19,44,9,46,6,43)
    l(ink,2,5,44,12,45,22,41)
    p(pale,7,46,14,46,25,41,20,46,14,48,7,48)
    l(dark,2,7,41,9,40)
    p(ink,13,34,18,35,30,30,24,37,17,39)
    l(lit,2,17,36,23,35)
    l(ink,1,20,35,20,37)
    l(white,1,17,35,18,35)
    if (rank === 1) {
      flame(25,28,8,22)
      oval(mid,10,28,7,7,true)
      oval(light,9,28,6)
      oval(lit,8,27,4)
      spark(8,26,3)
    } else if (rank === 2) {
      s(dark,14,33,19,24,28,21,38,16,32,28,23,31)
      l(lit,2,15,32,25,27,35,20)
      stone(28,25,3)
      l('#ffb145',2,33,48,39,45,47,49)
    }
  }

  function lanternbee(b) {
    const { poly: p, shape: s, line: l, oval, stone, spark, dark, shade, main, light, lit, pale, rank, jewel } = b
    const blue='#318ebf', mist='#7df4f9', rose='#fd85c4', violet='#8b54c1'
    // Glassy forewings and a shorter, pink hind pair. The little pollen
    // baskets swing clear of the amber and indigo bands of the abdomen.
    s(blue,33,37,20,26,15,14,19,8,26,9,33,15,38,28,39,38)
    p(mist,33,34,19,20,17,14,20,9,25,10,32,17,35,28)
    l(white,2,20,11,25,12,32,19)
    s(violet,35,37,29,27,29,17,36,14,44,20,46,31,41,40)
    p(rose,32,20,36,15,42,20,44,29,36,23)
    const sting=rank===2
    if (sting) {
      s(ink,60,48,69,49,77,70,58,59)
      p(jewel,61,52,68,51,75,66,67,58)
    } else s(dark,61,46,70,48,75,57,63,55)
    s(dark,36,46,42,34,57,32,67,37,71,45,69,53,61,58,50,57,39,52)
    p(main,39,46,47,35,60,35,67,39,70,47,67,53,60,56,51,55,44,52)
    p(lit,48,45,55,36,63,37,68,41,68,48,64,51,57,52)
    p(sting ? '#73f99c' : pale,58,41,65,40,68,45,65,50,58,48)
    p(shade,45,52,44,44,49,36,53,34,57,35,51,45,52,54)
    p(shade,58,56,56,50,58,41,63,37,67,39,63,43,61,50,63,56)
    for (const [x,y] of [[22,46],[32,50],[43,49]]) {
      l(ink,4,x,y,x-3,y+11,x+3,y+15)
      l(main,2,x,y,x-3,y+10,x+3,y+14)
      oval(dark,x+4,y+15,3,2,true)
    }
    s(main,23,39,23,32,30,33,34,28,36,31,44,27,43,33,49,35,46,42,49,48,43,48,42,54,37,51,34,55,30,50,24,51)
    p(lit,29,39,31,35,38,31,36,39,42,41,36,44,41,49,35,47,33,52,30,47)
    s(blue,38,35,42,18,51,8,62,5,67,9,66,19,56,30,43,37)
    p(mist,40,34,45,17,52,10,62,7,66,10,63,18,53,28)
    p(pale,45,24,52,11,61,8,65,11,61,17,53,20)
    l(blue,1,41,34,54,19,63,15)
    l(blue,1,51,22,59,23)
    l(white,2,49,14,54,10,61,8)
    s(violet,42,35,56,23,69,20,75,23,73,30,62,34,47,37)
    p(rose,45,35,57,25,69,22,74,24,71,29,59,32)
    l(pale,1,54,29,67,23,71,24)
    l(violet,1,49,34,67,28)
    for(const x of [14,25]){
      l(ink,3,x,32,x-2,24,x-8,20)
      l(light,1,x,32,x-2,24,x-8,20)
      oval(rose,x-8,20,2,3,true)
    }
    oval(shade,20,40,15,13,true)
    oval(main,19,38,13,11)
    p(lit,8,37,11,31,18,28,25,30,16,34,15,42,11,46,9,43)
    oval(ink,10,39,4,7)
    oval(ink,23,39,7,9)
    oval(blue,22,39,5,7)
    oval(mist,22,41,4,5)
    oval(ink,21,38,3,5)
    l(white,2,8,37,10,36)
    l(white,3,19,36,21,35)
    l(pale,2,23,41,24,41)
    l(ink,1,11,47,15,48,18,46)
    l(rose,2,23,47,27,46)
    if(rank===1){
      for(const [x,y] of [[22,60],[42,64]]){
        s('#af4e36',x-7,y,x-3,y-7,x+4,y-6,x+7,y,x+3,y+6,x-4,y+5)
        oval(main,x,y-1,5,5)
        l(lit,2,x-3,y-3,x+2,y-5,x+5,y-1)
        l(white,2,x-3,y-1,x-2,y-2)
      }
      for(const [dx,dy] of [[-4,0],[0,-4],[3,-2],[4,2],[-1,4]]) oval('#fff9dd',26+dx,25+dy,4,3,true)
      oval(main,26,25,3,3,true)
      spark(11,57,3)
    }else if(sting){
      s(dark,7,31,10,24,25,21,37,17,32,26,39,25,31,34,23,30,14,34)
      l(jewel,2,10,30,19,26,29,25)
      stone(19,27,4)
      l(jewel,1,64,51,72,57)
    }
  }

  function galeowl(b) {
    const { poly: p, shape: s, line: l, oval, stone, spark, both, dark, shade, mid, main, light, lit, pale, rank, jewel, setting } = b
    const gold = '#ffb02b', wing = rank === 2
    s(shade,27,45,54,45,53,72,45,69,40,75,36,70,28,73)
    l(main,2,35,56,32,70)
    l(main,2,43,55,43,68)
    both(()=>{
      if(wing) {
        s(mid,30,38,15,25,7,12,3,24,8,37,4,34,7,47,16,54,10,54,17,62,30,63)
        p(light,24,55,17,48,12,33,7,18,18,30,26,41)
        l(jewel,2,7,26,13,38,23,44)
        l(lit,2,9,40,16,49,25,52)
        l(main,2,16,56,23,60)
      }
      s(shade,34,34,21,32,12,41,8,60,13,57,11,67,21,62,26,55)
      p(main,26,36,17,39,12,47,10,57,21,46)
      l(light,2,14,60,21,51,23,45)
      for(const x of [25,30,35]) {
        l(ink,5,x,62,x-2,68,x,71)
        l(gold,3,x,62,x-2,67,x-1,69)
        l(bone,1,x-1,66,x-1,69)
      }
    })
    s(main,21,34,59,34,63,48,58,61,53,60,47,66,41,64,38,68,32,63,24,62,18,51)
    p(lit,24,41,56,40,51,53,53,56,46,60,46,57,39,64,32,57,26,54,29,51)
    for(const [x,y] of [[28,45],[40,47],[52,45],[34,52],[46,52],[40,57]])
      p(main,x-4,y,x,y+2,x+4,y,x,y+5)
    // The pale heart-shaped facial disk surrounds two amber irises.
    s(mid,14,8,29,13,34,12,40,15,50,11,55,12,66,7,62,20,66,29,61,38,52,40,48,46,40,44,34,48,28,42,20,41,14,34,17,22)
    both(()=>{
      p(main,16,11,27,15,33,14,40,18,40,36,28,39,18,32,20,22)
      p(lit,20,25,26,19,35,21,40,28,40,40,33,44,31,40,23,39,18,33)
      p(pale,22,27,31,24,38,27,38,36,32,40,25,37,20,33)
      oval(ink,29,29,9,9)
      oval(wing?jewel:gold,29,29,7,7)
      oval(wing?lit:'#ffdf54',29,31,6,4)
      oval(ink,30,28,4,6)
      l(white,3,27,26,29,26)
      l(white,1,32,32,33,31)
      s(shade,40,27,28,22,18,22,12,13,24,17,32,16,38,21)
      p(lit,38,25,26,20,20,21,15,16,25,18,31,17)
      l(lit,2,31,13,36,17)
      if(wing) {
        l(jewel,3,23,16,14,12,11,6)
        spark(9,7)
      }
    })
    s('#af5426',35,34,40,29,45,34,40,42)
    p(gold,36,34,40,31,43,34,40,38)
    l(white,1,38,34,40,32)
    if(rank===1){
      // A brass sight with a blue lens over the far eye.
      s(setting,54,23,59,12,73,4,67,15,68,19,60,25)
      p('#ed7a40',56,22,61,13,71,6,65,14,66,18)
      l(jewel,1,56,23,69,9)
      oval(setting,50,29,11,11,true)
      oval(jewel,50,29,10)
      oval(dark,50,29,8)
      oval('#247597',50,29,6)
      oval(ink,50,29,3)
      l(jewel,1,43,29,57,29)
      l(jewel,1,50,22,50,36)
      l(white,2,45,27,49,24)
      l(setting,3,60,30,62,39,56,47)
      stone(55,47,3)
    } else if(wing){
      l(setting,5,27,43,40,50,53,43)
      l(jewel,2,27,42,40,49,53,42)
      stone(40,50,5)
    }
  }

  function prismguard(b) {
    const { poly: p, shape: s, line: l, stone, spark, shard, both, dark, shade, mid, main, light, lit, rank, jewel } = b
    const slate='#403c68', edge='#9293c7', silver='#c9c8e8'
    // Crystal growths spring from the gaps between massive granite blocks.
    both(()=>{
      s(dark,24,47,37,50,35,60,32,65,35,69,34,73,14,73,15,67,19,64,17,56)
      p(slate,20,56,25,52,35,54,29,63,23,65)
      l(lit,2,20,62,24,65,31,63)
      s(slate,14,67,23,64,31,65,35,71,34,74,12,74)
      p(edge,14,68,22,65,30,66,28,68)
      p(shade,27,69,32,67,34,73,29,73)
      l(ink,2,20,70,20,73)
      shard(18,38,7,22,-11)
      shard(26,33,8,rank===2 ? 28 : 24,-8)
    })
    s(dark,21,32,31,25,50,25,60,32,55,53,49,59,31,59,25,52)
    for (const y of [48,54]) l(main,2,26,y-3,40,y+3,54,y-3)
    s(slate,18,34,31,28,40,34,49,28,62,34,56,44,40,53,24,44)
    p(edge,21,34,31,30,40,36,49,30,57,33,40,43)
    p(mid,40,42,58,32,56,41,40,50)
    l(silver,1,24,34,30,32,37,36)
    both(()=>{
      // Hexagonal shoulders, and square, split stone fingers.
      s(slate,5,31,14,25,24,27,29,37,22,45,10,44,4,39)
      p(edge,6,31,15,26,24,29,18,33,15,40,7,38)
      p(dark,7,40,17,42,26,36,22,44,11,43)
      l(silver,2,8,31,15,28,21,29)
      l(lit,1,12,34,16,37,22,35)
      s(dark,8,45,20,43,24,55,17,65,6,63,3,58)
      p(mid,8,46,18,44,22,52,7,55)
      l(lit,2,9,47,16,46)
      for (const [x,y] of [[4,54],[9,55],[14,54],[19,52]]) {
        s(slate,x,y,x+4,y-1,x+4,y+8,x,y+10)
        p(edge,x+1,y+1,x+4,y,x+3,y+5,x+1,y+6)
      }
    })
    // The gap under the brow is the only source of light inside the helm.
    s(slate,28,19,33,13,45,12,52,18,51,29,45,35,36,35,29,30)
    p(edge,29,19,35,14,45,14,50,18,40,21)
    p(ink,29,21,40,24,51,20,49,28,40,32,31,28)
    l(lit,3,32,25,40,27,48,24)
    l(white,1,35,25,39,26)
    l(main,2,37,32,40,34,44,32)
    if (rank === 1) {
      s('#955235',28,20,27,9,34,14,40,5,46,14,53,9,51,20,40,24)
      p(jewel,29,17,29,12,34,16,40,7,46,16,51,12,50,18,40,21)
      stone(40,16,4)
      // Joined shield wall with its ridge at the center of the chest.
      s('#995339',7,42,22,37,40,42,58,37,73,42,69,57,57,63,40,68,23,63,11,57)
      both(()=>{
        s(mid,10,44,23,40,40,45,40,64,23,60,13,55)
        p(main,11,44,23,41,23,59,14,54)
        l(jewel,2,10,44,23,40,39,45)
        l(lit,2,15,50,23,54,33,53)
        l(silver,1,17,46,23,45,32,47)
        stone(23,54,3)
      })
      stone(40,51,9)
    } else if (rank === 2) {
      shard(40,20,7,17)
      for (const [x,y,w,h,d] of [[15,59,6,22,-9],[65,55,7,24,10],[55,23,4,14,8]]) shard(x,y,w,h,d)
      spark(8,31,3)
      spark(71,24,3)
      spark(25,12)
    }
    if(rank!==1) shard(40,52,8,19)
  }

  function shardling(b) {
    const { poly: p, shape: s, line: l, oval, stone, spark, both, shard, dark, mid, main, light, lit, pale, rank, jewel } = b
    const rose = '#f998ec', violet = '#8d53ea'
    // A weightless cluster, each shard reflecting light into its neighbor.
    both(()=>{
      if (rank===2) {
        s('#314397',36,69,21,60,7,43,5,18,19,21,32,14,39,20,23,28,11,26,14,40,26,56,39,65)
        l(jewel,2,38,67,23,56,11,42,8,22,17,25,31,18)
        stone(11,29,4)
      } else {
        shard(12,rank?36:39,4,14,-5,rose,violet)
        shard(21,64,4,10,2)
      }
      shard(35,41,7,26,-16,rose,violet)
      shard(29,48,7,17,-14)
      shard(34,50,5,20,-10,rose,violet)
      shard(31,57,4,13,-10)
      spark(15,13,2)
      spark(25,42,3)
    })
    shard(40,45,13,40,0,rank===1?jewel:lit)
    s(mid,24,30,40,23,56,30,54,44,46,54,40,63,33,56,26,45)
    p(lit,25,31,40,24,55,31,49,36,40,31,31,36)
    p(light,26,35,34,44,39,60,28,46)
    p(main,42,59,46,44,54,34,53,45)
    s(dark,27,34,35,31,40,34,45,31,53,34,50,43,40,49,30,43)
    both(()=>{
      oval(lit,34,39,2,4)
      l(white,2,33,37,34,37)
      l(light,1,32,44,34,45)
      l(pale,1,27,31,35,27)
    })
    p(white,38,43,42,43,40,45)
    stone(40,51,3)
    shard(40,75,4,11)
    if(rank===1){
      // Two outboard mirrors in gold frames.
      both(()=>{
        s('#a04d47',19,20,25,9,35,17,31,29,22,28)
        p(jewel,20,20,25,11,34,18,30,27,23,27)
        p(violet,22,20,26,14,32,18,29,25,24,25)
        l(white,2,24,21,29,17)
        l('#fff8be',2,14,36,9,44,6,56)
        spark(7,55,3)
      })
      stone(40,26,5)
    } else if(rank===2){
      both(()=>l(jewel,2,23,44,31,53,39,57))
      s(mid,27,28,23,19,34,23,40,15,46,23,57,19,53,28,40,34)
      l(jewel,2,26,22,31,27,40,30,49,27,54,22)
      stone(40,24,5)
      spark(40,24,3)
    } else spark(40,20,3)
  }

  function capwarden(b) {
    const { poly: p, shape: s, line: l, oval, stone, spark, shade, mid, main, light, pale, rank, jewel } = b
    const bark='#714438', ochre='#b37344', leaf='#49884b', bud='#bbde69'
    // Stout root boots, a leaf mantle, and a crook carved from a branch.
    s(bark,23,50,56,50,54,64,60,67,60,72,47,74,41,65,37,66,33,74,19,74,17,70,24,65)
    l(ochre,3,21,70,27,69,30,64)
    l(ochre,3,54,69,50,66,49,63)
    l(ink,6,10,70,13,46,10,33,14,23)
    l(ochre,4,10,70,13,46,10,33,14,23)
    l(bone,1,10,67,12,47,10,38)
    s(leaf,13,37,4,34,3,25,9,27)
    l(bud,1,6,29,11,34)
    s(ochre,27,33,49,33,58,49,56,61,47,66,31,66,22,62,19,53)
    p(bone,31,47,44,46,49,61,45,65,29,64)
    l(bark,3,24,58,38,61,54,58)
    l('#dfaa56',1,26,57,37,60,51,58)
    s(leaf,26,39,53,40,62,46,66,56,59,52,60,62,51,57,45,62,38,51,27,58,28,52,19,57,21,51,15,49)
    p(bud,18,47,25,43,56,45,61,51,50,48,57,58,46,52,45,58,39,50,32,53,34,48,22,52)
    oval(ochre,14,52,6,6,true)
    oval(bone,13,50,5,4)
    l(bark,1,8,52,14,52,17,50)
    oval(ochre,57,56,6,6,true)
    oval(bone,56,54,5,4)
    // A ring of gills follows the brim and converges on the stem.
    oval(shade,39,34,33,10,true)
    oval(ochre,39,35,31,8)
    for(let i=-4;i<=4;i++) l(bone,1,38+i*4,31,39+i*7,39-Math.abs(i))
    s(ochre,22,29,55,29,54,39,52,46,43,50,33,50,25,47,22,40)
    p(bone,23,34,49,33,53,39,50,44,42,48,30,47,23,43)
    p('#fff4d2',24,37,40,36,47,39,45,45,36,48,27,45)
    for(const x of [30,44]){
      oval(ink,x,40,2.5,4)
      l(white,1,x-1,38,x,38)
      oval('#f18b71',x+(x===30?-4:4),44,2.5,1.5)
    }
    l(bark,1,34,44,37,45,40,43)
    stone(38,53,4)
    s(mid,6,33,13,27,19,16,28,10,38,7,49,9,58,15,64,24,73,31,72,35,60,37,47,35,33,36,18,35,8,37)
    p(main,9,33,16,26,21,16,31,10,42,9,53,13,60,20,66,29,70,32,51,30,29,33)
    p(light,15,29,23,16,31,11,42,10,50,13,34,15,25,22,24,27)
    for(const [x,y,w,h] of [[22,25,5,4],[33,15,6,4],[51,18,5,4],[40,27,7,5],[61,29,4,3]]){
      oval('#ffc392',x,y,w,h)
      oval(pale,x-1,y-1,w-1,h-1)
    }
    if(rank===1) {
      s('#65536a',6,34,12,30,30,31,42,29,61,32,72,30,75,36,59,38,40,35,24,37,6,38)
      l('#c5c4be',2,9,34,18,33,28,34,41,31,59,34,72,33)
      for(const x of [13,26,53,67]) oval(jewel,x,35,1.5)
      stone(40,31,4)
      oval(bark,57,57,14,14,true)
      oval('#cf863f',57,57,12)
      oval(bark,57,57,10)
      for(const x of [52,57,62]) l(ochre,3,x,50,x,64)
      stone(57,57,6)
    } else if(rank===2) {
      s(leaf,44,23,44,8,49,4,54,15,65,6,68,11,62,19,72,16,67,23,52,25)
      l(bud,2,50,20,49,10)
      l(bud,2,55,20,64,11)
      for(const [dx,dy] of [[-5,0],[-1,-6],[5,-3],[4,4],[-3,5]]) oval(white,51+dx,21+dy,4,4,true)
      oval('#ffc837',51,21,4,4,true)
      s(leaf,56,59,56,54,64,54,64,59,69,64,66,71,55,71,52,65)
      l(jewel,3,55,64,59,68,66,65)
      l(bark,3,56,54,64,54)
      spark(65,48,3)
      spark(14,23,3)
    }
  }

  function sporeling(b) {
    const { poly: p, shape: s, line: l, oval, spark, both, dark, shade, mid, main, light, lit, pale, rank } = b
    const haze = rank === 1 ? '#bc67f0' : rank ? '#ffc954' : light
    const glow = rank === 1 ? '#ffa8ea' : rank ? '#ffffa6' : lit
    // Curled hyphae trail behind a buoyant cap.
    both(()=>{
      l(ink,5,32,50,31,60,23,66,16,64,14,58)
      l(main,3,32,50,31,60,23,66,16,64,14,58)
      l(lit,1,29,60,23,64,17,64)
      l(ink,4,37,53,37,64,33,69)
      l(light,2,37,53,37,64,33,69)
      oval(haze,33,70,3,4,true)
      for (const [x,y,w] of [[9,21,3],[19,10,2],[7,46,2],[18,55,5]]) {
        oval(haze,x,y,w,w,true)
        oval(glow,x-1,y-1,w*.65)
        l(white,1,x-1,y-1,x,y-2)
      }
      if(rank===1) for (const [x,y,r] of [[9,56,5],[12,49,6],[18,47,4]]){
        oval(haze,x,y,r,r,true)
        oval(glow,x-1,y-2,r*.5)
      }
      if(rank===2) {
        s('#ba6743',17,29,7,15,23,18,21,6,35,13,35,23)
        p(haze,18,27,10,17,25,21,23,10,33,16,33,24)
      }
    })
    s(mid,17,37,24,29,56,29,63,37,61,46,53,49,51,56,44,55,40,61,34,56,27,57,27,51,21,52,21,46,16,44)
    p(light,21,37,58,37,60,44,51,47,49,53,43,51,40,58,35,53,30,54,28,49,22,49)
    p(lit,29,42,48,42,50,47,45,49,39,54,32,50)
    // Its face is visible through a dark, translucent bell.
    oval(dark,40,36,26,12,true)
    oval(shade,40,36,23,10)
    oval(dark,40,38,16,10)
    both(()=>{
      oval(glow,33,40,3,5)
      l(white,2,32,37,33,37)
      l(haze,2,24,42,27,43)
    })
    l(pale,1,38,44,40,45,42,44)
    s(mid,11,35,16,26,22,23,24,16,32,10,43,8,54,13,59,22,66,26,70,35,67,39,59,35,54,38,48,35,40,37,32,34,25,38,20,35,13,39)
    p(main,13,34,18,27,24,24,26,16,34,11,44,10,52,14,58,24,64,27,68,35,60,32,54,35,47,32,41,34,34,31,24,34,19,32)
    p(haze,19,28,25,23,26,17,35,11,43,10,50,13,53,19,47,24,39,22,36,27,30,26)
    p(glow,25,24,28,17,36,12,43,11,38,15,32,18,31,23)
    l(white,2,30,18,35,14,39,13)
    l(glow,2,14,35,21,31,27,34,33,30,40,33,48,30,54,34,61,31,66,35)
    for(const [x,y,r] of [[26,28,2],[34,23,3],[46,17,2],[52,25,4],[59,28,1]]) {
      oval(mid,x,y,r)
      oval(glow,x,y-1,r*.7)
    }
    if(rank===1) {
      both(()=>l(haze,2,24,36,30,34,37,38))
      s(haze,38,22,41,11,45,20,44,26,40,28,37,26)
      l(white,1,39,22,41,17)
    }else if(rank===2) {
      l(white,4,39,18,39,28)
      l(white,4,34,23,44,23)
      both(()=>spark(11,38,3))
    }
  }

  function duneserpent(b) {
    const { poly: p, shape: s, line: l, oval, stone, spark, dark, shade, mid, main, light, lit, pale, rank, jewel } = b
    const turquoise='#187589', mint='#75f2c3', venom=rank===2
    // An S-curve through the foreground coil, then up to a narrow throat.
    s(mid,20,69,11,65,10,58,18,53,45,53,57,57,64,54,65,45,71,39,77,38,73,44,74,55,68,63,55,67)
    l(light,3,16,57,29,56,51,61,62,60,68,55,68,46,73,41)
    s(mid,29,30,49,26,50,38,46,48,60,54,66,62,62,70,50,74,31,72,21,75,9,73,5,68,8,61,20,58,40,61,45,59,32,51,29,43)
    p(main,44,34,48,34,43,48,57,54,63,62,58,67,48,69,26,66,13,69,8,67,10,62,22,60,39,63,47,61,48,57,40,50)
    p(light,10,64,23,60,43,64,53,61,48,66,37,67,19,64,9,68)
    p(lit,29,32,40,35,37,45,43,50,52,55,53,60,46,62,45,57,33,50,28,42)
    for(const [x,y] of [[31,41],[32,46],[37,51],[43,55]]) l(mid,1,x,y,x+6,y-3)
    for(const [x,y] of [[17,62],[28,63],[39,65],[52,62],[58,57],[67,54]]) {
      p(shade,x-4,y-1,x,y+2,x+5,y-1,x,y+5)
      l(lit,1,x-2,y,x,y+1,x+3,y-1)
    }
    // Flared desert hood with two false eyes. Warm scales along the outer rim.
    s(shade,26,45,15,39,8,27,8,18,13,10,22,7,35,9,46,5,56,7,64,16,64,28,57,39,45,48,36,43)
    p(main,21,42,13,32,9,23,11,15,18,10,25,10,26,28,28,43)
    p(main,39,40,43,10,51,7,59,12,63,18,61,29,55,38,46,45)
    l(lit,2,12,18,15,13,22,10,28,12)
    l(lit,2,40,11,49,8,56,10,60,15)
    for(const [x,y,w] of [[16,23,6],[52,24,10]]) {
      oval(ink,x,y,w,12)
      oval(venom?mint:lit,x,y-1,w-1,10)
      oval(turquoise,x,y,w-2,8)
      oval(dark,x-1,y,w*.55,6)
      l(venom?jewel:light,2,x-2,y-4,x-1,y+2,x+2,y-2)
      l(white,1,x-2,y-4,x,y-5)
    }
    s(main,15,22,21,15,35,13,45,18,49,26,43,34,35,38,25,37,18,31,12,29)
    p(light,15,26,22,16,34,14,41,18,28,19,21,27)
    p(shade,34,35,43,25,47,24,45,30,38,35)
    p(ink,15,29,26,31,41,28,34,39,26,42,19,38)
    p('#b22851',19,32,27,36,35,33,30,38,24,39)
    l('#fa4761',2,26,36,21,43,12,45,7,42)
    l('#fa4761',1,14,45,9,50)
    s(bone,18,30,23,30,21,rank===1?45:37)
    s(pale,30,30,37,29,30,rank===1?45:37)
    p(lit,15,27,24,25,34,28,30,30,17,29)
    l(dark,2,20,26,21,26)
    l(dark,2,25,26,26,26)
    p(ink,16,18,23,22,21,26,17,24)
    p(ink,26,22,43,18,37,25,31,26)
    l(venom?jewel:'#ff5b32',2,30,23,37,21)
    l(venom?jewel:'#ff5b32',2,18,22,20,23)
    l(ink,1,34,21,34,24)
    l(white,1,31,22,32,22)
    if(rank===1){
      for(const [x,y,d] of [[10,18,-1],[60,14,1],[63,23,1],[60,34,1]]) s(bone,x,y-2,x+d*9,y-9,x+d*2,y+3)
      s(shade,17,18,15,8,22,13,29,4,35,13,44,7,41,18,30,20)
      l(lit,2,18,15,24,16,29,9,34,16,40,14)
      stone(29,15,4)
    }else if(venom){
      l(mint,2,46,39,54,36,61,27)
      stone(28,16,4)
      for(const [x,y,r] of [[8,37,3],[14,40,2],[13,53,4]]) {
        oval(turquoise,x,y,r,r,true)
        oval(mint,x-1,y-1,r*.7)
      }
      spark(9,37,2)
    }
  }

  function sunscarab(b) {
    const { poly: p, shape: s, line: l, oval, stone, spark, both, shade, mid, main, lit, rank } = b
    const gold='#d18a2e', bronze='#87442a', jade='#24c8b4', azure='#52f8ec'
    const disk = (y,r) => {
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6, x=40+(r+1)*Math.cos(a), t=y+(r+1)*Math.sin(a)
        l(lit,2,x,t,x+3*Math.cos(a),t+3*Math.sin(a))
      }
      oval(bronze,40,y,r,r,true)
      oval(gold,40,y,r-1)
      oval(lit,39,y-1,r-2)
      l(white,2,41-r,y,43-r,y-r*.5,40,y-r+2)
    }
    // The sun is carried between the two forward legs. An evolved beetle
    // unfurls its gilded wings or raises the armored brow of a rhinoceros beetle.
    if(rank!==2)disk(rank?17:16,rank?10:7)
    both(()=>{
      if(rank===1){
        for(const [x,y] of [[7,56],[4,44],[4,32],[9,22]]){
          s(bronze,29,39,x,y,x+4,y+11,27,54)
          p(gold,28,41,x+2,y+3,x+6,y+10,26,51)
          l(lit,2,x+3,y+4,25,43)
        }
      }
      for(const [x,y,u,v,t,h] of [[29,34,17,20,26,11],[22,43,12,40,5,30],[24,54,12,57,7,68]]){
        l(ink,6,x,y,u,v,t,h)
        l(main,4,x,y,u,v,t,h)
        l(jade,1,x,y-1,u,v-1,t,h)
        l(gold,3,t,h,t+(t>u?3:-2),h-2)
        l(lit,1,t,h-1,t+(t>u?3:-2),h-3)
        oval(bronze,u,v,4,4,true)
        oval(lit,u-1,v-1,2)
      }
    })
    oval(shade,40,48,23,25,true)
    both(()=>{
      s(gold,39,37,27,32,19,40,16,53,21,64,33,72,39,72)
      s(main,38,42,27,37,21,42,19,53,24,63,36,70,38,67)
      p(shade,38,44,32,51,28,49,26,57,33,64,36,68,37,58)
      p(jade,20,54,23,42,28,39,32,44,26,46,23,56,30,63,25,60)
      l(azure,1,22,49,24,44,28,42)
      l(lit,2,25,51,29,54,35,49)
      l(gold,2,28,59,34,57)
      l(lit,1,28,67,36,71)
    })
    s(mid,21,39,27,27,32,23,40,26,48,23,53,27,59,39,40,51)
    p(gold,22,38,29,31,40,38,51,31,58,38,40,49)
    p(shade,25,37,30,34,40,41,50,34,55,37,40,47)
    l(jade,2,29,36,40,44,51,36)
    oval(ink,40,31,13,10,true)
    p(main,30,28,34,24,46,24,51,29,46,30,40,39,36,32)
    both(()=>{
      p(lit,29,28,37,32,35,36,31,34)
      l(white,1,31,30,35,32)
      l(gold,2,31,26,25,21,26,16)
    })
    if(rank===2){
      s(main,35,29,33,15,27,5,39,10,43,10,53,5,47,15,45,29,40,34)
      p(jade,38,29,35,14,30,8,40,13,48,9,44,16)
      l(lit,2,33,9,37,15,40,27)
      both(()=>{
        s(bronze,21,37,25,23,30,33,37,39,38,45,25,42)
        p(lit,22,37,25,27,27,35,36,41,28,40)
        stone(25,50,4)
      })
      disk(52,7)
    }else {
      stone(40,41,rank?6:4)
      if(rank)both(()=>spark(14,13,3))
    }
  }

  const art = {
    briarhart: [briarhart, [2, 10, 46]],
    slagboar: [slagboar, [0, 17, 52]],
    mistlynx: [mistlynx, [0, 8, 53]],
    tidewyrm: [tidewyrm, [0, 3, 55]],
    glowmoth: [glowmoth, [13, 6, 54]],
    stormrook: [stormrook, [0, 8, 52]],
    mossbuck: [mossbuck, [1, 8, 49]],
    shadefox: [shadefox, [0, 12, 49]],
    shellback: [shellback, [0, 9, 56]],
    emberlizard: [emberlizard, [0, 10, 49]],
    lanternbee: [lanternbee, [0, 15, 52]],
    galeowl: [galeowl, [12, 5, 56]],
    prismguard: [prismguard, [12, 1, 57]],
    shardling: [shardling, [13, 8, 54]],
    capwarden: [capwarden, [10, 8, 57]],
    sporeling: [sporeling, [11, 9, 55]],
    duneserpent: [duneserpent, [5, 3, 57]],
    sunscarab: [sunscarab, [10, 1, 60]],
  }
  // Cache the field frame and the tighter portrait crop separately. Ranks
  // and type IDs are stable across factions, so both armies can share them.
  const cached = new Map()
  function draw(u, portrait, [paint, crop], colors, style) {
    const rank = u.branch || 0
    const id = u.type + '/' + rank + (portrait ? '/portrait' : '')
    if (cached.has(id)) return cached.get(id)
    const canvas = document.createElement('canvas')
    const size = portrait ? 96 : 80
    canvas.width = canvas.height = size
    const c = canvas.getContext('2d')
    if (portrait) {
      // A backlit clearing, with flecks of dust catching the light behind
      // the head. Fix every highlight to the grid so redraws stay stable.
      const sky = c.createRadialGradient(19, 23, 2, 23, 30, 84)
      sky.addColorStop(0, mix(colors[2], white, .45))
      sky.addColorStop(.42, colors[1])
      sky.addColorStop(.83, colors[0])
      sky.addColorStop(1, ink)
      c.fillStyle = sky
      c.fillRect(0, 0, size, size)
      for (let i = 0; i < 36; i++) {
        const x = (73 * i) % size, y = (17 * i * i + 23 * i) % size
        c.fillStyle = i % 3 ? '#ffffff56' : '#0717313a'
        c.fillRect(x, y, i % 4 + 1, i % 4 + 1)
      }
    }
    paint(brush(c, portrait ? crop : [0,0,80], colors, rank))
    if (portrait) {
      const edge = c.createRadialGradient(45,45,30,45,45,68)
      edge.addColorStop(0, '#12112400')
      edge.addColorStop(1, '#121124a0')
      c.fillStyle = edge
      c.fillRect(0, 0, size, size)
    }
    const result = portrait
      ? '<span class="portrait '+style+'" style="background:center/cover url(' + canvas.toDataURL() + ');image-rendering:pixelated"></span>'
      : canvas
    cached.set(id, result)
    return result
  }
  M.drawPixelTroop = draw
  M.beastSprite = u => draw(u, false, art[u.type], M.creatures[u.type].colors, 'beast')
  M.beastPortrait = u => draw(u, true, art[u.type], M.creatures[u.type].colors, 'beast')
})()
