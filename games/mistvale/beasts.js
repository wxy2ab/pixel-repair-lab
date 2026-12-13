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
    return { poly, shape, line, stone, spark, both, dark, shade, mid, main, light, lit, pale, rank, jewel, setting }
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

  const art = {
    briarhart: [briarhart, [2, 10, 46]],
    slagboar: [slagboar, [0, 17, 52]],
    mistlynx: [mistlynx, [0, 8, 53]],
    tidewyrm: [tidewyrm, [0, 3, 55]],
    glowmoth: [glowmoth, [13, 6, 54]],
    stormrook: [stormrook, [0, 8, 52]],
  }
  const cached = new Map()
  function draw(u, portrait) {
    const rank = u.branch || 0
    const id = u.type + '/' + rank + (portrait ? '/portrait' : '')
    if (cached.has(id)) return cached.get(id)
    const [paint, crop] = art[u.type]
    const { colors } = M.creatures[u.type]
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
      ? '<span class="portrait beast" style="background:center/cover url(' + canvas.toDataURL() + ');image-rendering:pixelated"></span>'
      : canvas
    cached.set(id, result)
    return result
  }
  M.beastSprite = u => draw(u, false)
  M.beastPortrait = u => draw(u, true)
})()
