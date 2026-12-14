// Original 64px settlement sprites. Shared between the field and upgrade previews.
// All coordinates are logical pixels. Each roof, arch and prop is drawn once per
// distinct tier/path, not once per tile or frame.
;(() => {
  'use strict'
  const M = globalThis.MV, cache = new Map()
  const ink = '#201d31', umber = '#402634', light = '#fff5c4'
  // Ramps run from the shadow side of a wall to its sunlit edge.
  const ramp = colors => colors.split(' ').map(s => '#' + s)
  const oak    = ramp('492d32 744033 a45c37 db914c ffd984')
  const stone  = ramp('353247 59506a 908095 c0a7a2 f6dfbc')
  const silver = ramp('29304d 445575 748aa2 b1c8cf f2f3dc')
  const ivory  = ramp('654153 90615e c99170 f0c78c fff0bd')
  const gold   = ramp('663328 a85222 eb942b ffce57 fff4ab')
  const ember  = ramp('681d35 a72d2a e85621 ff9d39 fff583')
  const wine   = ramp('451835 811f3c c33241 f06042 ffa670')
  const blue   = ramp('1e2144 233e72 3468ae 5bafdb b2f5ff')
  const jade   = ramp('11303e 135253 168981 4ad1ad cbffc0')
  const moss   = ramp('203337 295440 4f8e42 9fc44e e5f889')
  const violet = ramp('311c53 542989 914aca d58cef ffd3ff')
  const ice    = ramp('192e62 1558a1 139ac7 5ae8ff e2ffff')
  const grey   = ramp('29263d 393856 605b80 9998b7 cddce6')
  const coral  = ramp('5b2446 ab395b ea6369 ffaa7b fff1c6')

  function render(type, level, branch) {
    const img = document.createElement('canvas')
    img.width = img.height = 64
    const ctx = img.getContext('2d')
    const n = level, first = branch === 1
    const round = Math.round
    const rect = (x, y, w, h, color) => {
      if (w < 1 || h < 1) return
      ctx.fillStyle = color
      ctx.fillRect(round(x), round(y), round(w), round(h))
    }
    const dot = (x, y, color) => rect(x, y, 1, 1, color)
    const box = (x, y, w, h, color, edge = ink) => {
      rect(x - 1, y - 1, w + 2, h + 2, edge)
      rect(x, y, w, h, color)
    }
    function line(x, y, a, b, color, width = 1) {
      const len = Math.max(Math.abs(a - x), Math.abs(b - y), 1)
      for (let i = 0; i <= len; i++)
        rect(x + (a - x) * i / len, y + (b - y) * i / len, width, width, color)
    }
    function oval(x, y, w, h, color) {
      for (let i = -h; i <= h; i++) {
        const r = round(w * Math.sqrt(1 - i * i / ((h + .3) ** 2)))
        rect(x - r, y + i, 2 * r + 1, 1, color)
      }
    }
    function star(x, y, color, r = 3) {
      rect(x - r, y, 2 * r + 1, 1, color)
      rect(x, y - r, 1, 2 * r + 1, color)
      rect(x - 1, y - 1, 3, 3, color)
      rect(x, y - 1, 1, 3, '#fff')
      rect(x - 1, y, 3, 1, '#fff')
    }
    function jewel(x, y, r, p) {
      for (let i = -r - 1; i <= r + 1; i++) {
        const w = Math.ceil((r - Math.abs(i)) * .72)
        rect(x - w - 1, y + i, 2 * w + 3, 1, ink)
        rect(x - w, y + i, 2 * w + 1, 1, i < 0 ? p[2] : p[0])
        rect(x - w, y + i, w, 1, i < 0 ? p[4] : p[2])
        if (w >= 0) dot(x, y + i, p[3])
      }
    }
    function mast(x, y, h, p) {
      const t = y - h
      rect(x - 1, t, 3, h + 1, ink)
      rect(x, t, 1, h, gold[3])
      for (let i = 0; i < 10; i++) {
        const k = i < 4 ? 0 : i < 7 ? 1 : 0, len = 5 - Math.max(0, i - 6)
        rect(x + 1 + i, t + k, 1, len + 2, ink)
        rect(x + 1 + i, t + k + 1, 1, len, p[i < 4 ? 2 : 1])
        dot(x + 1 + i, t + k + 1, p[3])
      }
      rect(x + 2, t + 3, 3, 1, light)
      rect(x + 3, t + 2, 1, 3, light)
      rect(x - 1, t - 1, 2, 2, gold[3])
    }
    function ground(w, p = moss) {
      oval(32, 54, w + 1, 7, ink)
      oval(32, 54, w, 6, p[0])
      oval(32, 53, w, 5, p[1])
      oval(30, 52, w - 3, 5, p[2])
      for (let i = 0; i < 24; i++) {
        const x = 32 - w + 3 + (i * 17 % (2 * w - 8)), y = 52 + (i * 13 % 6)
        rect(x, y, 2 + i % 3, 1, p[i % 4])
      }
      for (const x of [32 - w + 2, 27 + w]) {
        rect(x, 53, 5, 2, p[2])
        rect(x + 1, 52, 3, 1, p[3])
      }
    }
    function pine(x, y, h, p = moss) {
      box(x - 1, y - 6, 3, 6, oak[1])
      for (let i = 0; i < h; i++) {
        const w = Math.floor(i / 3) - (i % 5 === 0 && i > 1 ? 1 : 0)
        rect(x - w - 1, y - h + i - 5, 2 * w + 3, 3, ink)
        rect(x - w, y - h + i - 5, 2 * w + 1, 1, p[i % 5 === 4 ? 0 : 1])
        rect(x - w, y - h + i - 5, w + 1, 1, p[i % 5 === 4 ? 1 : 2])
        if (i % 5 < 3) dot(x - w, y - h + i - 5, p[3])
      }
    }

    // Masonry with a cool right face and a warmer, chipped front edge.
    function wall(x, y, w, h, p = ivory) {
      const l = x - (w >> 1), k = l + w - Math.ceil(w * .27), t = y - h
      box(l, t, w, h, p[2])
      rect(l, t, k - l, h, p[3])
      rect(k, t, w + l - k, h, p[1])
      for (let i = 0; i < h; i += 3) {
        rect(l, t + i, k - l, 1, p[2])
        rect(k, t + i, l + w - k, 1, p[0])
        for (let a = l + (i % 6 ? 3 : 1); a < k - 1; a += 5) {
          rect(a, t + i, 1, Math.min(3, h - i), p[2])
          if (i + 1 < h) dot(a + 1, t + i + 1, p[4])
        }
      }
      rect(l, t + 1, 1, h - 2, p[4])
      rect(k - 1, t + 1, 1, h - 2, p[3])
      rect(l, t, w, 2, p[1])
      rect(k, t, w + l - k, 2, p[0])
      rect(l, y - 2, w, 2, p[0])
      rect(l, y - 2, k - l, 1, p[2])
    }
    function windowAt(x, y, p = gold) {
      rect(x - 2, y, 5, 6, ink)
      rect(x - 1, y - 1, 3, 7, ink)
      rect(x - 1, y + 1, 3, 4, p[2])
      rect(x - 1, y + 1, 1, 3, p[4])
      rect(x, y, 1, 4, p[3])
      rect(x - 2, y + 6, 5, 1, ivory[4])
    }
    function arch(x, y, r, h, p = oak) {
      const top = y - h + r
      oval(x, top, r + 2, r + 2, ink)
      rect(x - r - 2, top, r * 2 + 5, y - top, ink)
      oval(x, top, r + 1, r + 1, ivory[2])
      rect(x - r - 1, top, 2 * r + 3, y - top, ivory[2])
      rect(x - r - 1, top, 1, y - top, ivory[4])
      oval(x, top, r, r, ink)
      rect(x - r, top, r * 2 + 1, y - top, ink)
      if (p) {
        for (let i = 1 - r; i < r; i++) {
          const t = top - round(Math.sqrt((r - 1) ** 2 - i * i)) + 1
          rect(x + i, t, 1, y - t - 1, p[(i + r) % 2 ? 1 : 0])
        }
        rect(x - r + 1, y - 4, r * 2 - 1, 1, p[2])
        dot(x + 1, y - 5, gold[4])
      }
      box(x - r - 2, y, 2 * r + 5, 1, stone[3])
      rect(x - 1, top - r - 2, 3, 2, ivory[4])
    }
    function roof(x, y, w, h, p, ridge = 0) {
      for (let i = 0; i <= h; i++) {
        const r = ridge + round((w - ridge) * i / h)
        const seam = x + Math.floor(ridge * .5 + (r - ridge) * .25)
        const row = i % 4
        rect(x - r - 1, y - h + i, 2 * r + 3, 3, ink)
        rect(x - r, y - h + i, r * 2 + 1, 1, p[row === 3 ? 1 : 2])
        rect(seam, y - h + i, x + r - seam + 1, 1, p[row === 3 ? 0 : 1])
        for (let a = x - r + 3; a < seam - 1; a += 5)
          dot(a, y - h + i, p[row === 0 ? 3 : 1])
        rect(x - r, y - h + i, 2, 1, p[row === 3 ? 2 : 3])
        dot(seam, y - h + i, p[2])
      }
      rect(x - w, y, w * 2 + 1, 1, n >= 3 ? gold[2] : p[0])
      rect(x - w, y, w + 2, 1, n >= 3 ? gold[4] : p[3])
      rect(x - ridge - 1, y - h - 1, 2 * ridge + 3, 2, ink)
      rect(x - ridge, y - h, 2 * ridge + 1, 1, n >= 3 ? gold[3] : p[4])
    }
    function dome(x, y, w, h, p) {
      for (let i = 0; i <= h; i++) {
        const r = round(w * Math.sqrt(1 - (1 - i / h) ** 2))
        rect(x - r - 1, y - h + i, 2 * r + 3, 2, ink)
        for (let j = -r; j <= r; j++) {
          const k = j / (r || 1)
          dot(x + j, y - h + i, p[k < -.85 ? 2 : k < -.3 ? 3 : k < .22 ? 2 : k < .75 ? 1 : 0])
        }
        if (i < h / 2) rect(x - r + 2, y - h + i, 2, 1, p[4])
      }
      box(x - w - 1, y, 2 * w + 3, 2, gold[2])
      rect(x - w, y, w + 1, 1, light)
      rect(x - 1, y - h - 2, 3, 3, gold[3])
    }
    function merlons(x, y, r, p = silver) {
      box(x - r, y, 2 * r + 1, 4, p[1])
      rect(x - r, y, r + 2, 3, p[3])
      for (let i = x - r; i < x + r; i += 5) {
        rect(i - 1, y - 4, 5, 4, ink)
        rect(i, y - 3, 3, 5, i > x + 1 ? p[2] : p[3])
        rect(i, y - 3, 3, 1, p[4])
        rect(i + 2, y - 2, 1, 4, p[1])
      }
      rect(x - r, y + 3, 2 * r + 1, 1, p[0])
    }
    function tower(x, y, r, h, p, cap = 'spire', face = ivory) {
      wall(x, y, r * 2 - 1, h, face)
      const eave = y - h
      if (cap === 'stone') merlons(x, eave, r, face)
      else if (cap === 'dome') dome(x, eave, r, r + 1, p)
      else roof(x, eave, r, round(1.55 * r), p)
      for (let i = eave + 5; i <= y - 7; i += 9) windowAt(x - 1, i)
      if (cap !== 'stone') box(x - 1, eave - (cap === 'dome' ? r + 3 : round(1.55 * r) + 2), 2, 2, gold[3])
    }
    function hall(x, y, w, h, p, face = ivory, cap = 'roof') {
      wall(x, y, w * 2 - 4, h, face)
      if (cap === 'dome') dome(x, y - h, w, w - 2, p)
      else roof(x, y - h, w, Math.ceil(w * .68), p, Math.floor(w * .37))
      if (w >= 13) {
        windowAt(x - w + 6, y - h + 4)
        windowAt(x + w - 6, y - h + 4)
      }
      arch(x, y, 3, 9)
    }

    function wheel(x, y, r) {
      oval(x, y, r + 1, r + 1, ink)
      oval(x, y, r, r, oak[3])
      oval(x, y, r - 2, r - 2, oak[0])
      oval(x, y, r - 3, r - 3, ink)
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4
        const dx = round(Math.cos(a) * r), dy = round(Math.sin(a) * r)
        line(x, y, x + dx, y + dy, oak[2], 2)
        line(x, y, x + dx, y + dy, oak[4])
        box(x + dx - 1, y + dy - 1, 3, 2, oak[2])
        rect(x + dx - 1, y + dy - 1, 3, 1, oak[4])
      }
      box(x - 2, y - 2, 5, 5, silver[2])
      rect(x - 1, y - 1, 2, 2, light)
    }
    function logs(x, y) {
      for (const [dx, dy] of [[0,0],[6,0],[3,-5]]) {
        const l = x + dx, k = y + dy
        box(l, k - 4, 10, 5, oak[1])
        rect(l + 1, k - 4, 9, 1, oak[3])
        oval(l, k - 2, 3, 3, ink)
        oval(l, k - 2, 2, 2, oak[4])
        rect(l, k - 3, 2, 2, oak[2])
      }
    }
    function awning(x, y, w, p) {
      for (const dx of [x - w + 2, x + w - 2]) box(dx, y - 8, 1, 9, oak[3])
      for (let i = 0; i < 7; i++) {
        const a = x - w + round((6 - i) * .5), r = x + w - round((6 - i) * .5)
        rect(a - 1, y - 13 + i, r - a + 3, 2, ink)
        for (let j = a; j <= r; j++) {
          const k = Math.floor((j - a) * 5 / (r - a + 1)) % 2
          dot(j, y - 13 + i, (k ? ivory : p)[i === 0 ? 1 : i < 4 ? (k ? 4 : 3) : (k ? 3 : 2)])
        }
      }
      for (let i = 0; i < 5; i++) {
        const l = x - w + round(i * w * .4), a = x - w + round((i + 1) * w * .4)
        rect(l, y - 6, a - l, 3, ink)
        rect(l, y - 6, a - l - 1, 2, i % 2 ? ivory[2] : p[1])
      }
      box(x - w + 1, y - 2, w * 2 - 1, 3, oak[2])
      rect(x - w + 1, y - 2, w * 2 - 1, 1, gold[3])
    }
    function sail(x, y, h, p) {
      const w = Math.floor(h * .47)
      box(x, y - h, 1, h, oak[3])
      for (let i = 0; i < h - 4; i++) {
        const span = round(w * Math.sin(i * 1.75 / (h - 4)))
        rect(x - span - 2, y - h + i, span + 2, 2, ink)
        rect(x - span - 1, y - h + i, span, 1, i % 7 === 4 ? p[2] : ivory[4])
        rect(x - span, y - h + i, 2, 1, ivory[2])
        rect(x + 2, y - h + i + 1, round(span * .6), 1, p[3])
      }
      rect(x + 1, y - h, 5, 2, p[2])
      box(x - w - 3, y - 2, 2 * w + 4, 2, oak[3])
      box(x - w, y, 2 * w - 2, 2, oak[1])
      rect(x - w - 1, y + 3, w, 1, ice[4])
    }
    function flame(x, y, r, p = ember) {
      for (let i = 0; i < 3; i++) {
        const w = r - i, h = w * 2
        oval(x, y, w, Math.max(1, w - 1), p[i + 2])
        for (let j = 1; j <= h; j++) {
          const d = round((w - 1) * (1 - j / h))
          rect(x - d + round(Math.sin(j * .55)), y - j, d * 2 + 1, 1, p[i + 2])
        }
      }
    }
    function stack(x, y, h, p = ember) {
      wall(x, y, 8, h, grey)
      box(x - 5, y - h - 1, 10, 3, stone[2])
      rect(x - 4, y - h, 8, 1, p[3])
      rect(x - 3, y - h - 3, 6, 2, p[2])
      rect(x - 2, y - h - 4, 2, 3, p[3])
      dot(x + 2, y - h - 6, p[2])
    }
    function stairs(x, y, w) {
      for (let i = 0; i < 3; i++) {
        box(x - w - i * 2, y + i * 2, w * 2 + 1 + 4 * i, 2, stone[1])
        rect(x - w - 2 * i, y + 2 * i, w * 2 + 1 + 4 * i, 1, stone[4])
      }
    }
    function wing(x, y, d, p) {
      for (let i = 0; i < 3; i++) {
        line(x, y + i * 3, x + d * (11 - i * 2), y - 7 + i * 5, ink, 4)
        line(x + 1, y + i * 3 + 1, x + d * (11 - i * 2) + 1, y - 6 + i * 5, p[3], 2)
        line(x + 1, y + i * 3 + 1, x + d * (11 - i * 2) + 1, y - 6 + i * 5, p[4])
      }
    }
    function sun(x, y, r) {
      for (let i = 0; i < 8; i++) {
        const a = Math.PI * i / 4
        line(x - 1, y - 1, x - 1 + round(Math.cos(a) * (r + 3)), y - 1 + round(Math.sin(a) * (r + 3)), gold[3], 2)
      }
      oval(x, y, r + 1, r + 1, ink)
      oval(x, y, r, r, gold[2])
      oval(x - 1, y - 1, r - 2, r - 2, gold[4])
    }
    function moon(x, y, r) {
      oval(x, y, r + 1, r + 1, ink)
      oval(x, y, r, r, ice[3])
      oval(x - 1, y, r - 1, r - 1, ice[4])
      oval(x + 2, y - 2, r - 1, r - 1, violet[0])
      star(x + 3, y - 3, ice[3], 2)
    }

    // Workyards. Keep each trade's identifying tools visible at map scale.
    function mill() {
      const waterside = n > 1 && (first || n >= 3)
      ground(16 + n * 3, waterside ? ice : moss)
      pine(n === 1 ? 16 : 12, 49, 18 + n * 3)
      pine(n === 1 ? 44 : 50, 48, 10 + n * 4)
      if (n === 1) {
        hall(31, 52, 14, 17, moss, oak)
        logs(16, 56)
        return
      }
      if (first) {
        if (n === 4) {
          tower(33, 46, 9, 27, jade, 'spire', oak)
          mast(33, 14, 10, gold)
        }
        hall(28, 51, 11 + n * 2, 11 + 3 * n, moss, oak)
        if (n >= 3) wheel(16, 45, n === 4 ? 10 : 8)
        else logs(14, 56)
        wheel(46, 43, 9 + n)
        rect(39, 57, 8, 1, ice[4])
        rect(51, 55, 6, 1, ice[3])
      } else {
        if (n >= 3) tower(19, 45, 7, 17 + (n - 3) * 9, jade, 'stone', oak)
        hall(28, 51, 15, n * 4 + 8, jade, oak)
        mast(27, 34 - n * 4, 10, gold)
        if (n >= 3) sail(46, 52, n === 3 ? 19 : 30, wine)
        if (n === 4) sail(17, 53, 20, gold)
        awning(27, 51, 12, moss)
        logs(n === 4 ? 27 : 13, 57)
      }
    }
    function crane(x, y, h) {
      const t = y - h
      box(x - 1, t, 4, h, oak[1])
      rect(x, t, 1, h, oak[3])
      line(x, t + 11, x - 11, t, ink, 4)
      line(x + 1, t + 12, x - 10, t + 1, oak[3], 2)
      box(x - 19, t, 25, 3, oak[2])
      rect(x - 19, t, 25, 1, oak[4])
      rect(x - 17, t + 3, 1, 13, ink)
      box(x - 20, t + 14, 7, 5, stone[2])
      rect(x - 20, t + 14, 6, 2, stone[4])
      box(x - 2, t - 1, 5, 5, oak[1])
      rect(x, t, 2, 2, gold[4])
    }
    function quarry() {
      ground(16 + n * 3, stone)
      const p = first ? silver : stone
      if (n === 4 && first) {
        dome(33, 21, 12, 10, blue)
        for (const x of [24,32,40]) wall(x, 41, 6, 16, silver)
        jewel(33, 9, 4, gold)
      }
      for (let i = 0; i < n + 1; i++) {
        const y = 53 - i * 6
        wall(28, y, 27 + n * 5 - i * 6, 7, p)
      }
      if (n < 2 || !first) {
        if (n >= 2) crane(45, 46, 16 + 4 * n)
        if (n === 4) {
          tower(16, 40, 7, 20, wine, 'spire', grey)
          stack(29, 34, 16)
        }
        arch(27, 53, n + 3, 12 + n, null)
        box(19 - n, 40 - n, 16 + n * 2, 3, oak[2])
        rect(19 - n, 40 - n, 16 + n * 2, 1, oak[4])
        for (let i = 0; i < 4; i++) rect(21 - i, 51 + i * 2, 13 + 2 * i, 2, oak[0])
        for (const d of [-1,1]) line(27 + 3 * d, 50, 27 + 7 * d, 58, silver[3], 2)
        if (n >= 3) {
          for (const x of [36,45]) oval(x, 55, 3, 3, ink)
          box(33, 47, 16, 7, oak[2])
          rect(33, 51, 16, 2, oak[0])
          for (const x of [34,39,43]) oval(x + 1, 46, 3, 3, n === 4 ? ember[2] : silver[2])
          rect(32, 47, 18, 2, silver[3])
        }
      } else {
        crane(51, 50, n * 5 + 14)
        wall(17, 54, 16, 10, silver)
        wall(26, 57, 14, 8, silver)
        if (n >= 3) {
          wheel(40, 47, n + 4)
          wall(15, 45, 9, n === 4 ? 23 : 13, silver)
          merlons(15, n === 4 ? 20 : 30, 6)
        }
      }
    }
    function market() {
      ground(16 + 3 * n, oak)
      if (n === 1) {
        awning(32, 52, 15, wine)
        mast(23, 39, 9, gold)
        box(40, 51, 7, 5, oak[2])
        rect(40, 51, 7, 1, gold[4])
        return
      }
      if (first) {
        if (n >= 3) hall(33, 41, 15, n === 4 ? 18 : 12, gold, ivory, 'dome')
        if (n === 4) {
          for (const x of [12,52]) tower(x, 46, 6, 24, wine, 'dome')
          mast(33, 14, 10, wine)
        }
        if (n === 2) mast(30, 37, 14, wine)
        awning(20, 48, 11, wine)
        awning(44, 48, 11, jade)
        if (n >= 3) awning(31, 56, 13, wine)
        else box(27, 51, 8, 5, oak[2])
      } else {
        if (n > 2) for (const x of [14,50]) tower(x, 49, 6, 15 + 8 * (n - 3), jade, 'dome')
        hall(32, 53, 12 + n, 11 + n * 3, gold, ivory, 'dome')
        jewel(32, 29 - n * 4, n + 2, jade)
        if (n === 4) for (const x of [17,47]) awning(x, 55, 10, gold)
        else awning(32, 54, 10, jade)
      }
    }
    function forge() {
      if (n >= 5) return grandForge()
      const p = first || n === 1 ? ember : violet
      ground(16 + n * 3, grey)
      stack(42, 46, 18 + 5 * n, p)
      if (n >= 2) stack(17, 47, 10 + 6 * n, p)
      if (n >= 3) {
        if (first) stack(29, 40, n === 4 ? 31 : 26, p)
        else {
          tower(30, 45, 9, n === 4 ? 28 : 20, violet, 'dome', grey)
          star(30, n === 4 ? 7 : 15, ice[3], 5)
        }
      }
      const h = 12 + n * 2
      wall(31, 54, 19 + n * 4, h, grey)
      roof(31, 54 - h, 12 + n * 2, 10, n === 1 ? wine : p, 6)
      arch(31, 54, n + 3, n + 9, null)
      flame(31, 51, n + 2, p)
      rect(24, 54, 14, 1, p[3])
      if (first && n >= 3) {
        for (const d of [-1,1]) {
          box(31 + d * 17 - 3, 39, 7, 16, grey[2])
          flame(31 + d * 17, 39, n, p)
          if (n === 4) wing(30 + d * 12, 29, d, gold)
        }
      } else if (n >= 2) {
        for (const d of [-1,1]) {
          jewel(31 + d * 16, 46, n + 3, ice)
          if (n === 4) jewel(31 + d * 24, 49, 5, p)
        }
      }
    }

    function academy() {
      if (n >= 5) return grandAcademy()
      const p = first ? blue : n === 1 ? blue : jade
      ground(16 + n * 3)
      if (n === 1) {
        hall(30, 52, 14, 16, p)
        tower(39, 53, 6, 23, p)
        return
      }
      const cap = first ? 'spire' : 'dome'
      if (n >= 3) for (const x of [14,50]) tower(x, 48, 6, n === 3 ? 17 : 25, p, cap, silver)
      tower(32, 47, 10, 14 + n * 3, p, cap)
      if (first) {
        const top = 28 - n * 3
        line(36, top - 8, 28, top + 1, gold[3], 3)
        line(29, top, 35, top, gold[4], 3)
        line(35, top + 1, 30, top + 10, gold[4], 2)
      } else {
        oval(32, 22 - n * 2, 8, 8, gold[2])
        oval(32, 22 - n * 2, 6, 6, blue[0])
        star(32, 22 - n * 2, ice[3], 5)
      }
      hall(32, 53, n === 2 ? 14 : 17, 13, p, silver)
      stairs(32, 53, 6)
      if (n === 4) for (const x of [10,54]) tower(x, 54, 5, 13, gold, cap)
    }
    function sanctum() {
      if (n >= 5) return grandSanctum()
      const p = first ? jade : n === 1 ? violet : gold
      ground(16 + n * 3, first ? silver : moss)
      if (n === 1) {
        tower(32, 48, 8, 18, p)
        hall(32, 54, 12, 12, p)
        star(32, 17, light)
        return
      }
      if (n >= 3) for (const x of [13,51]) tower(x, 50, 7, n === 4 ? 27 : 18, p, first ? 'spire' : 'dome')
      const y = 31 - n * 4
      if (first) {
        tower(32, 44, 7, 40 - y, p)
        for (const d of [-1,1]) wing(30 + d * 4, y + 2, d, ice)
        jewel(32, y + 2, 5, ice)
      } else {
        dome(32, y + 11, 14, 10, wine)
        sun(32, y, 6)
      }
      for (const x of [20,27,37,44]) wall(x, 52, 5, 48 - y, ivory)
      roof(32, y + 13, 18, 8, p, 2)
      arch(32, 53, 4, 11, null)
      stairs(32, 53, 11)
      if (n === 4) for (const x of [10,54]) {
        wall(x, 55, 6, 8, silver)
        if (first) jewel(x, 43, 5, ice)
        else flame(x, 46, 4)
      }
    }
    function heroes() {
      const p = first ? wine : n === 1 ? blue : violet
      ground(16 + n * 3)
      if (n > 1) {
        if (n > 2) for (const x of [15,49]) tower(x, 49, 6, 16 + 7 * (n - 3), p, first ? 'stone' : 'spire', silver)
        if (n === 4) tower(32, 39, 9, 20, p, first ? 'stone' : 'dome')
        if (first) {
          mast(14, 34, 11 + 4 * (n - 2), wine)
          mast(49, 34, 11 + 4 * (n - 2), wine)
        } else {
          moon(32, 28 - n * 4, 6)
          if (n >= 3) for (const x of [16,48]) star(x, 15, ice[3])
        }
      }
      hall(32, 53, 13 + n * 2, 14 + n, p, n === 1 || first ? oak : ivory)
      if (n === 1) mast(32, 30, 12, blue)
      if (first || n === 1) {
        if (n === 4) for (const d of [-1,1]) wing(30 + d * 4, 18, d, gold)
        for (let i = 0; i <= 9; i++) {
          const r = Math.min(5, 9 - i)
          rect(31 - r, 30 + i, 2 * r + 3, 2, ink)
          rect(32 - r, 30 + i, 2 * r + 1, 1, gold[3])
          if (i && r) rect(33 - r, 30 + i, r * 2 - 1, 1, p[1])
        }
        star(32, 34, light, 2)
      } else {
        for (const x of [22,42]) jewel(x, 43, 4, ice)
        stairs(32, 54, 7)
      }
    }
    function armory() {
      if (n >= 5) return grandArmory()
      const solar = n === 1 || first, p = solar ? ember : ice
      ground(16 + n * 3, grey)
      if (n >= 3) for (const x of [13,51]) tower(x, 49, 7, 20 + (n - 3) * 10, p, solar ? 'stone' : 'spire', grey)
      if (n === 4) for (const d of [-1,1]) wing(31 + d * 7, 18, d, solar ? gold : ice)
      if (solar) {
        if (n > 1) sun(32, 33 - 5 * n, 4 + n)
        else stack(43, 46, 21)
        hall(32, 52, 13 + n, 12 + n, wine, grey)
        for (const x of [17,47]) flame(x, 46, n + 1)
        // Broad steel anvil and the glowing piece on its face.
        box(21, 40, 23, 5, silver[2])
        rect(22, 40, 20, 2, silver[4])
        box(27, 44, 10, 8, silver[1])
        rect(28, 45, 3, 6, silver[3])
        box(24, 51, 16, 4, silver[2])
        rect(24, 51, 16, 1, silver[4])
        rect(27, 38, 12, 2, ember[3])
        star(36, 38, light, 2)
      } else {
        dome(32, 36, 12 + n, 11, violet)
        moon(32, 31 - 5 * n, 6)
        box(19, 36, 26, 18, violet[0])
        for (let x = 21; x < 45; x += 3) rect(x, 37, 2, 15, ice[x % 2 ? 1 : 2])
        for (const x of [18,44]) wall(x, 54, 5, 19, silver)
        box(17, 40, 30, 1, gold[3])
        jewel(32, 45, 7, p)
        stairs(32, 54, 6)
      }
    }

    function fort() {
      const p = n === 1 ? oak : n === 2 ? silver : grey
      ground(14 + n * 4, stone)
      if (n === 1) {
        tower(31, 47, 8, 18, wine, 'spire', oak)
        for (let x = 16; x <= 48; x += 4) {
          const t = 39 + (x % 3)
          box(x, t, 3, 54 - t, oak[2])
          rect(x, t, 1, 53 - t, oak[3])
          rect(x + 1, t - 2, 1, 3, oak[4])
        }
        box(15, 46, 37, 2, oak[1])
      } else {
        tower(32, 45, 11, 21 + (n - 2) * 4, blue, 'stone', p)
        if (n === 2) mast(32, 23, 12, wine)
        else jewel(32, 12, 8, violet)
        for (const x of [14,50]) {
          tower(x, 53, 7, n === 3 ? 24 : 14, violet, n === 3 ? 'spire' : 'stone', p)
          if (n === 3) jewel(x, 35, 5, ice)
        }
        wall(32, 54, 25, 16, p)
        merlons(32, 38, 12, p)
      }
      arch(32, 54, 4, 10, oak)
    }
    function capital() {
      ground(n === 1 ? 22 : 29, branch === 'guild' ? ice : moss)
      if (n === 1) {
        pine(17, 48, 13)
        tower(39, 48, 8, 20, blue)
        hall(28, 54, 14, 14, wine)
        return
      }
      const haven = branch === 'haven', port = branch === 'guild'
      const p = haven ? jade : port ? gold : blue
      const face = haven || port ? ivory : silver
      const cap = haven ? 'dome' : port ? 'spire' : 'stone'
      if (haven && n === 2) {
        // Herb gardens: a more open courtyard before the hospital is built.
        tower(32, 42, 9, 16, p, 'dome')
        hall(32, 52, 15, 13, p)
        for (const x of [14,50]) {
          pine(x, 51, 20, jade)
          oval(x, 51, 7, 4, moss[0])
          oval(x - 1, 50, 6, 3, moss[2])
          for (let i = 0; i < 3; i++) rect(x - 5 + i * 3, 49 - i % 2, 2, 2, i === 1 ? gold[4] : wine[3])
        }
        pool(32, 56, 9, 3)
        return
      }
      if (n > 2) for (const x of [15,49]) tower(x, 43, 7, n === 4 ? 21 : 16, p, cap, face)
      if (n === 4) {
        if (haven) {
          for (const d of [-1,1]) wing(31 + d * 5, 15, d, gold)
          jewel(32, 9, 6, ice)
        }
        else mast(32, 18, 13, port ? wine : blue)
      }
      if (port) hall(32, 44, 13, 9 + n * 3, gold, face, 'dome')
      else tower(32, 46, 10, 17 + 3 * n, p, cap, face)
      if (n === 2) mast(32, 24, 15, p)
      if (port && n === 4) for (const x of [13,48]) mast(x, 17, 12, wine)
      const w = 9 + n * 3
      for (const x of [32 - w,32 + w]) tower(x, 51, 7, 12 + 2 * n, p, cap, face)
      if (haven) {
        hall(32, 52, 12, 11, p, face)
        for (const x of [20,44]) pine(x, 55, 12)
        pool(32, 55, 10, 3)
        crystalFountain(32, 55, n)
      } else if (port) {
        awning(26, 49, 14, wine)
        sail(45, 54, n * 4 + 6, wine)
        if (n === 4) sail(15, 54, 17, jade)
      } else {
        wall(32, 54, 2 * w - 6, 15, silver)
        merlons(32, 38, w - 3)
        arch(32, 54, 5, 11, blue)
        if (n !== 2) for (const x of [19,45]) mast(x, 37, 12, blue)
        if (n === 4) {
          roof(32, 30, 10, 11, blue)
          jewel(32, 32, 4, gold)
        }
      }
    }
    function trade() {
      ground(15 + n * 4, n === 1 ? moss : ice)
      if (n === 1) {
        pine(17, 50, 14)
        for (let i = 0; i < 8; i++) rect(28 - i, 50 + i, 7 + i * 2, 1, stone[i % 3 + 1])
        box(33, 24, 3, 27, oak[2])
        for (const [x,y] of [[23,27],[31,35]]) {
          box(x, y, 18, 5, oak[2])
          rect(x, y, 18, 1, oak[4])
          rect(x + 5, y + 2, 8, 1, oak[0])
        }
        return
      }
      if (n === 3) {
        tower(36, 46, 8, 25, jade)
        mast(16, 30, 13, wine)
        sail(50, 51, 25, gold)
      }
      hall(23, 48, 12, 13, wine)
      awning(22, 53, 12, gold)
      sail(n === 2 ? 44 : 37, 55, 24, blue)
    }
    function beacon() {
      ground(15 + 4 * n, grey)
      for (let i = 0; i < 3; i++) wall(32, 54 - i * 4, 31 - 7 * i, 5, silver)
      stairs(32, 52, 9)
      if (n > 1) {
        for (const x of [26,38]) wall(x, 43, 6, 10 + 8 * (n - 2), silver)
        if (n === 2) dome(32, 32, 12, 11, blue)
        else {
          merlons(32, 22, 10)
          for (const x of [14,50]) tower(x, 51, 6, 18, violet)
          flame(32, 15, 6, ice)
        }
      }
      jewel(32, n === 2 ? 19 : 36, 6, ice)
      if (n === 3) for (const x of [22,42]) star(x, 10, light)
    }
    function crown(x, y, r, p) {
      const clump = (dx, dy, w) => {
        const a = x + dx, b = y + dy
        oval(a, b, w + 1, w - 1, ink)
        oval(a, b, w, w - 2, p[0])
        oval(a - 1, b - 1, w - 1, w - 3, p[1])
        for (const [i,j] of [[2,0],[-3,1],[-1,-2]]) {
          const l = a + i, t = b + j - 2
          oval(l, t, w - 4, w - 5, p[2])
          rect(l - 2, t + 4 - w, 4, 2, p[3])
          rect(l - 3, t + 6 - w, 2, 1, p[3])
          dot(l, t + 4 - w, p[4])
          dot(l + 2, t + 2, p[3])
        }
      }
      clump(-r + 1, 2, 6 + n)
      clump(r - 1, 1, 6 + n)
      clump(-6, -5, 7 + n)
      clump(6, -5, 6 + n)
      clump(0, -r + 3, 7 + n)
      clump(2, 0, 7 + n)
    }
    function harvest() {
      ground(16 + n * 4)
      const p = n === 0 ? oak : n < 2 ? moss : first ? jade : gold
      const y = 36 - n * 4
      for (let i = y; i < 53; i++) {
        const l = round(29 - n + Math.sin(i * .32) * 2)
        rect(l - 1, i, 8 + n * 2, 1, ink)
        rect(l, i, 6 + n * 2, 1, oak[0])
        rect(l + 1, i, 2 + n, 1, oak[1])
        rect(l + 1, i, 1, 1, oak[3])
      }
      for (const d of [-1,1]) {
        line(30, y + 7, 30 + d * 12, y - 1, oak[0], 4)
        for (let i = 0; i < 3; i++) {
          const w = 9 + n * 3 + i
          line(31 + d * 2, 43 + i * 2, 31 + d * w, 51 + i * 2, oak[0], 3)
          line(32 + d * 2, 44 + i * 2, 32 + d * w, 52 + i * 2, !first && n >= 2 ? gold[3] : oak[3])
        }
      }
      crown(32, y - 1, 9 + 2 * n, p)
      if (n) {
        for (const x of [23,31,40]) star(x, y - (x % 3) * 4, gold[3], 2)
        if (n > 1 && first) {
          arch(32, 54, 4, 12, null)
          stairs(32, 54, 4)
          if (n === 3) for (const x of [13,51]) tower(x, 52, 5, 12, moss, 'spire', oak)
        } else if (n >= 2) {
          jewel(32, 42, 6, jade)
          if (n === 3) for (const x of [14,50]) jewel(x, 47, 6, ice)
        }
      }
    }
    function bastion() {
      ground(16 + 4 * n, stone)
      const p = n ? silver : stone
      if (n >= 2 && !first) for (const x of [14,50])
        tower(x, 52, 7, n === 3 ? 23 : 15, grey, 'stone', silver)
      if (n >= 2 && first) for (const x of [15,47]) {
        box(x, 25, 2, 26, oak[3])
        box(x - 4, 26, 11, 17, wine[2])
        rect(x - 4, 41, 11, 2, gold[3])
        star(x + 1, 33, gold[4])
      }
      tower(32, 53, n > 1 ? 11 : 10, 16 + n * 5, wine, 'stone', p)
      if (n) flame(32, 33 - n * 5, 5)
      if (n === 3 && first) {
        for (const x of [12,45]) mast(x, 25, 16, wine)
        for (const d of [-1,1]) wing(30 + d * 5, 40, d, gold)
      }
      if (n >= 2 && !first) {
        wall(32, 54, 38, 11, silver)
        merlons(32, 42, 19)
        if (n === 3) for (const x of [14,50]) jewel(x, 24, 6, ice)
      }
      arch(32, 54, 3, 8, oak)
    }
    function pool(x, y, r, h) {
      oval(x, y + 1, r + 1, h + 1, ink)
      oval(x, y, r, h, stone[3])
      oval(x, y - 1, r - 2, h - 1, ice[0])
      oval(x, y, r - 3, h - 2, ice[2])
      rect(x - r + 5, y, r - 6, 1, ice[4])
    }
    function crystalFountain(x, y, h) {
      for (const d of [-1,1]) for (let i = 0; i < h * 2; i++) {
        const top = y - 4 - round(h * 1.4 * Math.sin(i * 1.6 / h))
        rect(x + d * (i + 1), top, 1, 3, ice[3])
        dot(x + d * (i + 1), top, ice[4])
      }
      rect(x - 1, y - 2 * h - 6, 3, 2 * h + 6, ice[3])
      rect(x, y - 2 * h - 6, 1, 2 * h + 5, ice[4])
    }
    function spring() {
      ground(16 + 4 * n, ice)
      if (n >= 2) for (const x of [14,50]) {
        if (first) tower(x, 48, 6, n === 3 ? 23 : 13, violet, 'dome')
        else jewel(x, 37, n * 4, ice)
      }
      pool(32, 51, 15 + 3 * n, 6)
      if (n) {
        wall(32, 50, 9, 10, silver)
        pool(32, 39, 11, 4)
        crystalFountain(32, 40, 5)
        if (first) {
          if (n === 3) dome(32, 23, 15, 11, violet)
          star(32, n === 3 ? 11 : 20, gold[3], 7)
        } else if (n >= 2) jewel(32, 30 - 3 * n, n * 3, violet)
        if (n === 3) for (const x of [21,43]) star(x, 19, ice[4])
      } else crystalFountain(32, 51, 4)
    }
    // The two forge paths retain their hot and cold hearths. The dwarven
    // upgrade adds a great flywheel above the firebox or a rune-setting press.
    function grandForge() {
      const p = first ? ember : violet, glow = first ? gold : ice
      ground(29, grey)
      if (n === 5) {
        if (first) {
          stack(32, 45, 32)
          flame(32, 11, 4)
        } else {
          dome(32, 32, 14, 16, p)
          jewel(32, 13, 9, ice)
        }
      } else {
        cog(32, 18, 12, first ? gold : silver)
        if (first) flame(32, 21, 6)
        else jewel(32, 18, 7, ice)
      }
      for (const d of [-1, 1]) {
        const x = 32 + 21 * d
        if (first) {
          stack(x, 48, n === 5 ? 26 : 35)
          flame(x, n === 5 ? 20 : 11, n === 5 ? 3 : 4)
          if (n === 5) stack(32 + d * 11, 41, 23)
        } else {
          tower(x, 48, 7, n === 5 ? 19 : 31, p, 'dome', grey)
          star(x, n === 5 ? 19 : 7, ice[3], 4)
        }
        for (const [w, color] of [[5, ink], [3, glow[1]], [1, glow[4]]])
          line(x + 1 - (w >> 1), 26, 32 + d * 10, 36, color, w)
      }
      wall(32, 55, 47, 20, grey)
      roof(32, 35, 23, 9, p, 9)
      for (const x of [11, 53]) {
        wall(x, 55, 10, 22, grey)
        box(x - 5, 33, 11, 3, gold[2])
        if (first) {
          rect(x - 2, 38, 5, 13, ember[0])
          for (const y of [39, 43, 47]) rect(x - 2, y, 5, 2, ember[3])
        } else jewel(x, 44, 7, ice)
      }
      arch(32, 54, n + 3, 18, null)
      flame(32, 50, 7, p)
      box(21, 54, 23, 3, p[1])
      rect(22, 54, 21, 1, glow[4])
      if (n === 6) for (const x of [20, 44]) jewel(x, 36, 5, glow)
    }

    // Broad swept feathers frame the sun and moon above the sky armories.
    function pinions(y, p) {
      for (const d of [-1, 1]) for (let i = 0; i < 5; ++i) {
        const x = 30 + d * 8, tip = 30 + d * (26 - 2 * i)
        const h = y + i * 5
        line(x, y + 14 + 2 * i, tip, h, ink, 5)
        line(x + 1, y + 15 + 2 * i, tip + 1, h + 1, p[2], 3)
        line(x + 1, y + 15 + 2 * i, tip + 1, h + 1, p[4])
      }
    }
    function grandArmory() {
      const p = first ? wine : violet, glow = first ? gold : ice
      ground(29, n === 6 ? blue : grey)
      for (const x of [11, 53]) {
        tower(x, 52, 7, n === 5 ? 33 : 17, p, first ? 'stone' : 'dome', silver)
        if (n === 5 && first) flame(x, 14, 5)
        if (n === 6) jewel(x, 43, 6, glow)
      }
      if (n === 6) pinions(4, glow)
      wall(32, 54, 32, 24, grey)
      if (first) {
        roof(32, 34, 20, 12, p, 6)
        sun(32, n === 6 ? 14 : 19, 9)
        for (const x of [18, 46]) flame(x, 49, 5)
        // Stepped bevels catch the light on the anvil's face and foot.
        for (let j = 0; j < 17; j++) {
          const w = j < 5 ? 14 - j : j < 12 ? 6 : j - 5
          rect(31 - w, 38 + j, 2 * w + 3, 1, ink)
          rect(32 - w, 38 + j, 2 * w + 1, 1, silver[j < 3 ? 4 : 1])
          rect(32 - w, 38 + j, w, 1, silver[j < 3 ? 3 : 2])
        }
        box(22, 54, 21, 2, gold[2])
        box(25, 35, 15, 2, ember[3])
        star(37, 34, light, 4)
      } else {
        dome(32, 31, 16, 12, p)
        moon(32, n === 6 ? 13 : 16, 9)
        for (let x = 20; x <= 44; x += 3) rect(x, 34, 2, 18, ice[x % 2 ? 1 : 3])
        for (const x of [17, 47]) wall(x, 54, 6, 20, silver)
        box(17, 42, 31, 2, gold[3])
        jewel(32, 42, 10, n === 5 ? violet : ice)
        stairs(32, 54, 8)
      }
      if (n === 6) for (const x of [19, 45]) star(x, 28, light, 3)
    }

    function openBook(y, p) {
      for (const d of [-1, 1]) for (let i = 0; i < 13; i++) {
        const x = 32 + i * d, t = y - round(3 * Math.sin(i * .18))
        rect(x, t - 1, 1, 13, ink)
        rect(x, t, 1, 11, p[2])
        if (i !== 12) {
          rect(x, t, 1, 9, ivory[i < 3 ? 3 : 4])
          if (i > 2 && i < 10) for (const h of [2,5]) dot(x, t + h, oak[2])
        }
      }
      rect(32, y, 1, 11, oak[1])
      rect(35, y + 5, 2, 7, wine[2])
    }
    function grandAcademy() {
      const p = first ? blue : jade, cap = first ? 'spire' : 'dome'
      ground(29)
      const y = n === 5 ? 22 : n === 6 ? 16 : 14
      if (n === 7) {
        for (const d of [-1, 1]) for (let i = 0; i < 5; i++) {
          const x = 32 + d * (14 + i * 2), t = 5 + i * 4
          oval(x, t, 4, 3, ink)
          oval(x, t, 3, 2, moss[2])
          line(x - d * 2, t - 1, x + d * 3, t + 4, gold[3])
        }
      }
      for (const x of [12, 52]) {
        tower(x, 52, 8, n === 6 ? 31 : n === 5 ? 25 : 21, p, cap, silver)
        if (n === 6) standard(x, 25, 4, 18, p)
        if (n === 7) jewel(x, 38, 7, gold)
      }
      if (n === 5) tower(32, 47, 10, 25, p, cap, silver)
      else for (const x of [22,42]) tower(x, 44, 5, 23, gold, 'stone', ivory)
      hall(32, 53, 19, 14, p, silver)
      stairs(32, 53, 8)
      openBook(32, p)
      const r = n + 2
      oval(32, y, r + 2, r + 2, ink)
      oval(32, y, r + 1, r + 1, gold[2])
      oval(32, y, r, r, first ? blue[1] : jade[0])
      if (first) {
        line(35, y - 1 - r, 25, y, gold[3], 3)
        rect(26, y, 12, 3, light)
        line(37, y, 29, y + r + 2, gold[4], 2)
      } else {
        star(32, y, ice[3], r - 1)
        for (const x of [27, 37]) star(x, y - 4, jade[3], 1)
      }
      if (n === 7) for (const x of [10,54]) pine(x, 56, 11, moss)
    }

    function grandSanctum() {
      const p = first ? jade : wine, glow = first ? ice : gold
      ground(29, first ? ice : stone)
      if (n === 5) for (const x of [12,52]) {
        wall(x, 51, 10, 27, silver)
        dome(x, 25, 7, 10, p)
        jewel(x, 10, 4, glow)
      }
      if (n >= 6) for (const x of [11,53]) {
        tower(x, 49, 7, n === 6 ? 29 : 19, p, first ? 'spire' : 'dome', ivory)
        if (n === 7) {
          box(x - 1, 13, 3, 9, gold[2])
          if (first) jewel(x, 11, 5, ice)
          else flame(x, 11, 4)
        }
      }
      const y = n === 5 ? 17 : 14
      if (n === 7) {
        for (const d of [-1,1]) {
          line(31 + d * 8, 7, 31 + d * 18, 19, gold[3], 3)
          for (const i of [0,1,2]) jewel(32 + d * (11 + i * 4), 7 + i * 4, 3, glow)
        }
      }
      if (first) {
        wall(32, 42, 10, 17, silver)
        for (const d of [-1,1]) wing(31 + d * 7, y, d, ice)
        jewel(32, y, n + 4, ice)
      } else {
        dome(32, 34, 16, 14, wine)
        sun(32, y, n + 2)
      }
      box(14, 34, 37, 20, first ? jade[0] : wine[0])
      for (const x of [15, 23, 41, 49]) {
        wall(x, 54, 5, 21, ivory)
        box(x - 3, 36, 7, 2, gold[3])
      }
      roof(32, 34, 22, 10, p, 3)
      for (const d of [-1,1]) {
        const x = 32 + 23 * d
        wall(x, 55, 7, 10, silver)
        if (first) jewel(x, 39, 6, ice)
        else flame(x, 41, 5)
      }
      if (n === 7) {
        pool(32, 51, 11, 4)
        if (first) crystalFountain(32, 51, 4)
        else flame(32, 46, 5)
      } else if (n === 6) {
        arch(32, 54, 6, 15, null)
        oval(32, 47, 5, 7, glow[2])
        oval(32, 47, 3, 5, glow[0])
        star(32, 47, glow[4], 4)
      } else arch(32, 54, 4, 12, null)
      stairs(32, 54, n + 4)
    }

    // A standard with a forked tail, gold binding and a sun embroidered
    // across the folds. The main banner is visible even behind a garrison.
    function standard(x, y, w, h, p) {
      box(x - 1, y - 4, 3, h + 6, oak[2])
      box(x - w - 3, y - 1, 2 * w + 7, 2, gold[2])
      rect(x - w - 3, y - 1, 2 * w + 6, 1, gold[4])
      for (let i = -w; i <= w; ++i) {
        const length = h - round((w - Math.abs(i)) * .65)
        const fold = Math.abs(i - 1) % 5
        rect(x + i, y + 2, 1, length + 1, ink)
        rect(x + i, y + 2, 1, length, Math.abs(i) === w ? gold[2] : p[fold === 0 ? 3 : fold < 3 ? 2 : 1])
        dot(x + i, y + length + 1, gold[4])
      }
      if (w >= 6) sun(x, y + 9, 3)
      else star(x, y + 6, light, 2)
    }
    function dawnBastion() {
      ground(15 + 4 * n)
      const y = 24 - n * 6
      if (n === 3) for (const x of [11, 53]) standard(x, 16, 4, 17, wine)
      if (n > 1) for (const x of [12, 52]) {
        tower(x, 52, n + 4, 8 + n * 5, blue, 'stone', silver)
        if (n === 3) box(x - 3, 37, 6, 2, gold[2])
      }
      wall(32, 53, 20 + n * 4, 12 + n * 3, silver)
      merlons(32, 41 - n * 3, 10 + n * 2)
      standard(32, y, n + 5, 15 + n * 3, blue)
      jewel(32, y - 2, 2, gold)
      if (n === 3) for (const d of [-1,1]) wing(30 + d * 10, 23, d, gold)
      arch(32, 54, n + 2, n + 8)
      stairs(32, 54, n + 2)
      for (const x of [22, 42]) windowAt(x, 40, gold)
    }

    function duskCrypt() {
      ground(15 + 4 * n, grey)
      const y = 40 - n * 6
      const ghost = (x, bottom, size) => {
        oval(x, bottom - 2, size + 1, size + 1, ink)
        flame(x, bottom - 2, size, jade)
        const eye = size >= 4 ? 2 : 1
        rect(x - eye, bottom - 3, eye, eye, jade[0])
        rect(x + 1, bottom - 3, eye, eye, jade[0])
      }
      for (const d of [-1,1]) {
        const x = 32 + d * (13 + n * 3)
        const top = 47 - 8 * n
        wall(x, 54, 7, 54 - top, grey)
        roof(x, top, 4, 7, violet)
        rect(x - 1, top + 4, 2, 6, jade[2])
        if (n >= 2) ghost(x, top - 9, n)
      }
      if (n === 3) {
        for (const x of [19, 45]) tower(x, 43, 6, 24, violet, 'spire', grey)
        moon(32, 9, 6)
      }
      wall(32, 53, 20 + 3 * n, 49 - y, grey)
      roof(32, y + 5, 10 + 3 * n, 5 + 2 * n, violet, 5)
      arch(32, 54, n + 3, 13 + 3 * n, null)
      for (const x of [23 - n, 41 + n]) {
        box(x - 1, y + 8, 3, 44 - y, grey[1])
        rect(x - 1, y + 9, 1, 42 - y, grey[3])
      }
      ghost(32, 49 - n, 3 + n)
      for (const i of [-2, 0, 2]) rect(32 + i, 49 - n, 1, 2 + i * i / 2, jade[3])
      stairs(32, 54, 6 + n)
    }

    // Twisted roots frame the sanctuary. Lanterns hang beneath the lower
    // boughs so the tree remains legible on a dark forest tile.
    function groveOak() {
      ground(17 + 4 * n)
      const y = 40 - 6 * n
      for (const d of [-1,1]) {
        const x = 32 + d * (9 + 4 * n)
        for (let i = 0; i < 2; i++) {
          const a = i ? x - d * 4 : x
          line(29, 39, a - 2, i ? y : 51, ink, 6)
          line(30, 40, a - 1, i ? y : 52, oak[1], 4)
          line(30, 40, a - 1, i ? y : 52, oak[3], 2)
        }
        if (n > 1) {
          line(x, y - 1, x, 41, moss[1], 2)
          line(x, y, x, 39, gold[3])
          jewel(x, 42, n + 1, gold)
        }
      }
      for (let j = y; j < 55; j++) {
        const k = 7 + n + round(4 * ((j - y) / (55 - y)) ** 4)
        const bend = round(Math.sin(j * .28) * 2)
        rect(32 - k + bend, j, 2 * k, 1, ink)
        for (let i = 1 - k; i < k - 1; ++i)
          dot(32 + bend + i, j, oak[(i + bend + 21) % 6 < 2 ? 2 : i > 0 ? 0 : 1])
        rect(33 - k + bend, j, 2, 1, gold[2])
      }
      crown(32, y + 2, 7 + 3 * n, jade)
      if (n === 3) {
        for (const x of [14, 50]) {
          hall(x, 33, 6, 8, moss, oak)
          windowAt(x, 26)
        }
        sun(32, 10, 4)
      }
      for (const d of [-1,1]) {
        line(31 + d * 12, y - 3, 31, y + 8, oak[0], 4)
        line(31 + d * 12, y - 3, 31, y + 8, gold[3], 2)
        star(32 + d * 11, y - 6, moss[4], 2)
      }
      jewel(32, y + 3, n + 3, gold)
      arch(32, 55, n + 1, 7 + 2 * n, jade)
      stairs(32, 55, 3)
    }

    function cog(x, y, r, p) {
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6
        const l = x - 2 + round(Math.cos(a) * (r + 1))
        const t = y - 2 + round(Math.sin(a) * (r + 1))
        box(l, t, 5, 5, p[1])
        rect(l, t, 5, 2, p[3])
      }
      oval(x, y, r + 1, r + 1, ink)
      oval(x, y, r, r, p[1])
      oval(x, y - 1, r, r - 1, p[3])
      oval(x, y, r - 3, r - 3, ink)
      oval(x, y, r - 4, r - 4, p[0])
    }
    function forgeVault() {
      ground(16 + 4 * n, grey)
      const y = 44 - n * 5
      for (const d of [-1,1]) {
        const x = 32 + d * (12 + n * 3)
        wall(x, 52, 10, 7 + n * 8, grey)
        const top = 45 - n * 8
        box(x - 5, top - 2, 11, 4, oak[2])
        flame(x, top - 5, n + 1)
        box(x - 2, top + 4, 5, 45 - top, ember[1])
        rect(x - 1, top + 5, 3, 42 - top, ember[3])
        rect(x - 1, top + 6, 1, 40 - top, light)
      }
      if (n === 3) {
        stack(32, 36, 25)
        flame(32, 10, 4)
        for (const x of [21, 43]) stack(x, 36, 19)
      }
      wall(32, 54, 23 + 4 * n, 55 - y, grey)
      cog(32, y, 8 + n * 2, gold)
      flame(32, y + 2, 3 + n)
      for (let i = y + 7; i <= 57; i++) {
        const w = 2 + Math.floor((i - y - 7) / 4)
        rect(31 - w, i, 2 * w + 3, 1, ink)
        rect(32 - w, i, 2 * w + 1, 1, ember[2])
        rect(33 - w, i, 2 * w - 1, 1, ember[3])
        rect(31 + round(Math.sin(i * .5)), i, 2 + i % 3, 1, light)
      }
      for (const x of [20, 44]) box(x - 4, 51, 9, 4, grey[2])
    }

    function tideReef() {
      ground(16 + 4 * n, ice)
      const y = 42 - n * 6
      // Staghorn coral grows upwards from the tidal shelf.
      for (const d of [-1,1]) {
        const x = 31 + d * (13 + 2 * n)
        for (const [dx, dy, h] of [[0,0,9], [d * 6,7,8], [-d * 6,4,5]]) {
          const top = y + dy
          line(x - 1, 48, x + dx - 1, top, ink, 5)
          line(x + dx - 1, top, x + dx - 1, top - h, ink, 5)
          line(x, 49, x + dx, top + 1, coral[2], 3)
          line(x + dx, top, x + dx, top - h + 1, coral[2], 3)
          line(x + dx, top, x + dx, top - h + 1, coral[4])
          const end = x + dx + (dx ? -d : d) * 3
          line(x + dx, top - h + 3, end, top - h, coral[2], 3)
          rect(end, top - h - 2, 3, 4, coral[3])
          dot(end, top - h - 2, coral[4])
        }
        if (n === 3) jewel(x + 1, y - 13, 6, ice)
        if (n >= 2) tower(x + 1, 51, 6, 7 + 3 * n, jade, 'dome', ivory)
      }
      wall(32, 53, 16 + 4 * n, 9 + 2 * n, ivory)
      const r = 8 + n * 3
      for (let i = -3; i <= 3; i++) {
        const t = y - 1 + i * i
        const x = 32 + round(i * r / 3)
        line(30, 43, x - 2, t, ink, 6)
        oval(x, t, 5, 5, ink)
        oval(x, t, 4, 4, coral[3])
        line(30, 43, x - 1, t, coral[2], 4)
        line(31, 41, x - 1, t - 2, coral[4], 2)
      }
      oval(32, 35, n + 4, n + 4, violet[0])
      oval(32, 35, n + 3, n + 3, ice[3])
      oval(31, 34, n + 2, n + 2, '#fff')
      arch(32, 54, 2 + n, 9, jade)
      pool(32, 55, 10 + 3 * n, 4)
      if (n === 3) star(32, 11, light, 4)
    }

    function skySpire() {
      const y = 40 - n * 8, r = 4 + n
      ground(13 + 5 * n, ice)
      if (n > 1) for (const d of [-1,1]) {
        const x = 32 + d * (5 + n * 5)
        tower(x, 50, 5, 5 + 5 * n, blue, 'spire', silver)
        if (n === 3) wing(31 + d * 13, 14, d, ivory)
      }
      for (let i = y + 5; i < 53; i++) {
        const w = 4 + round(7 * ((i - y - 5) / (48 - y)) ** 3)
        rect(31 - w, i, 2 * w + 3, 1, ink)
        rect(32 - w, i, 2 * w + 1, 1, silver[2])
        rect(32 - w, i, w + 2, 1, silver[4])
        rect(31, i, 2, 1, blue[2])
      }
      for (let i = 0; i < n; ++i) {
        const w = 7 + i
        box(32 - w, y + 6 + i * 9, 2 * w + 1, 2, gold[2])
        rect(32 - w, y + 6 + i * 9, w + 2, 1, light)
      }
      oval(32, y, r + 2, r + 2, ink)
      oval(32, y, r + 1, r + 1, gold[3])
      oval(32, y, r - 1, r - 1, blue[0])
      star(32, y, ice[3], r - 2)
      for (let x = -2 * r; x <= 2 * r; ++x) {
        const h = y + round(Math.sin(.2 * x) * -3)
        rect(32 + x, h + 1, 1, 2, blue[2])
        dot(32 + x, h, light)
      }
      arch(32, 54, 3, 10, blue)
      for (const d of [-1,1]) for (let i = 0; i < n + 1; i++) {
        const x = 32 + d * (9 + i * 5), h = 52 + (i % 2) * 3
        oval(x, h, 6, 4, ice[0])
        oval(x, h - 1, 6, 4, ice[3])
        oval(x - 1, h - 2, 5, 3, ice[4])
      }
    }

    const paint = { mill, quarry, market, forge, academy, sanctum, hall: heroes, armory,
      capital, fort, trade, beacon, harvest, bastion, spring,
      dawnBastion, duskCrypt, groveOak, forgeVault, tideReef, skySpire }[type]
    paint()
    return img
  }

  M.buildingArt = (type, level, branch = 0) => {
    if (level <= 1) branch = 0
    const key = type + ':' + level + ':' + branch
    if (!cache.has(key)) cache.set(key, render(type, Number(level), type === 'capital' ? branch : Number(branch)))
    return cache.get(key)
  }
})()
