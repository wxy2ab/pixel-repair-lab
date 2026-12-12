// Each section falls into place from its own base. The finished building
// merges the same sections into one static mesh. Animated mounts stay separate.
function towerPiece(pieces, id, order, draw) {
  const soup = new Soup();
  draw(soup);
  if (!soup.verts) return;
  let y = Infinity;
  for (let i = 1; i < soup.P.length; i += 3) y = Math.min(y, soup.P[i]);
  for (let i = 1; i < soup.P.length; i += 3) soup.P[i] -= y;
  pieces.push({ id, order, y, soup });
}

const TOWER_ART = {
  // Each collar fits the waist of the fully built base model.
  archer:  { waist: 3.31, radius: 1.05, square: true },
  guard:   { waist: 1.67, radius: 1.17, square: true },
  bombard: { waist: 1.92, radius: 1.22 },
  spire:   { waist: 2.58, radius: .56 },
  quake:   { waist: 1.67, radius: 1.14, top: 2.52, light: [0, 2.58, 0] },
  rocket:  { waist: 1.68, radius: 1.22, top: 4.03, light: [0, 3.88, 0] },
  eagle:   { waist: 2.23, radius: .73, top: 3.91, light: [0, 3.37, .67] },
};

function towerBlueprint(t) {
  const { kind, lvl } = t, art = TOWER_ART[kind];
  let pieces, mounts;
  if (art.light) {
    pieces = [];
    const height = [.71, .81, .91, 1][Math.min(lvl, 3)];
    const width = .55 + height * .45;
    const scale = [width, height, width];
    mounts = { top: art.top * height, lightAt: art.light.map((v, i) => v * scale[i]) };
    if (kind === 'quake' && lvl >= 6) mounts.top = 2.75;
    if (kind === 'eagle' && lvl >= 3) mounts.top = lvl === 7 ? 4.44 : 4.14;
    const groups = ['base', 'column', 'crown'];
    if (lvl >= 1) groups.push('first');
    if (lvl >= 2) groups.push('second');
    if (lvl >= 3) groups.push('third');
    if (lvl >= 6) groups.push('ascend');
    if (lvl >= 7) groups.push('master');
    for (const id of groups) towerPiece(pieces, id, pieces.length, S => addSculpt(S, kind, id, { s: scale }));
  } else {
    ({ pieces, mounts } = blueprint(kind, Math.min(lvl, 2)));
    if (lvl >= 6) towerPiece(pieces, 'citadel', 8, S => evolveTowerArt(S, t, mounts));
  }
  if (lvl >= 3) towerPiece(pieces, 'order', 9, S => towerInsignia(S, t, art));
  return { pieces, mounts };
}

// The same silhouette code across all seven families. Gold is the final
// common upgrade, red lozenges / cyan wings mark the two paths, and the
// extra pair of lit bars appears when the cadence upgrade is purchased.
function towerInsignia(S, t, { waist: h, radius: r, square, light }) {
  const metal = { l: L_METAL, rough: .4 }, gold = C(0xe4a14b);
  if (square) S.box(2 * r, .135, 2 * r, 0, h, 0, gold, { ...metal });
  else S.cyl(r + .055, .135, 0, h, 0, gold, { ...metal, n: 8 });
  if (!light) {
    // Pennants hang from the new parapet. Leave the guard post doorway free.
    const z = r + (square ? 0 : .055);
    for (const x of t.kind === 'guard' ? [-.66, .66] : [0]) {
      S.box(.418, .59, .045, x, h - .28, z, COL.clothB, { l: L_CLOTH });
      S.box(.501, .092, .094, x, h, z, gold, { ...metal });
      S.add(gOct(), { p: [x, h - .28, z + .022], s: [.142, .2, .063], c: gold, emis: .44 });
    }
  }
  if (!t.branch) return;
  const power = t.branch === 'power', gem = C(power ? 0xff482b : 0x36f5f9);
  for (const side of [-1, 1]) {
    const x = side * r;
    S.box(.29, .38, .37, x, h, 0, COL.iron, { ...metal });
    if (power) {
      S.add(gOct(), { p: [x, h + .45, 0], s: [.24, .51, .27], c: gem, emis: .9 });
      S.cyl(.27, .095, x, h + .46, 0, gold, { ...metal, n: 4 });
    } else {
      for (const z of [-1, 1]) {
        S.seg([x, h, z * .07], [x + side * .34, h + .62, z * .34], .169, .018, gem, { n: 4, emis: .85 });
      }
    }
    if (t.lvl >= 5) {
      for (const y of [h - .14, h + .1]) S.box(.38, .09, .45, x, y, 0, gem, { emis: 1.2 });
    }
  }
}

function evolveTowerArt(S, t, mounts) {
  const final = t.lvl === 7, gold = C(0xf8bc52), gem = C(t.branch === 'power' ? 0xff482b : 0x36f5f9);
  const metal = { l: L_METAL, rough: .4 }, stone = { l: L_MASON };
  if (t.kind === 'archer') {
    // Keep the rear brazier and flag free. The new watch has four stations.
    mounts.archers = [[-.51, 3.45, .48], [.49, 3.45, .48], [-.14, 3.45, -.13], [.48, 3.45, -.38]];
    for (const side of [-1, 1]) {
      const x = side * .95;
      S.cyl(.174, .77, x, 3.83, .949, COL.iron, { ...metal, n: 6 });
      S.cyl(.21, .13, x, 4.203, .949, gold, { ...metal, n: 6, rt: 1.24 });
      S.add(gOct(), { p: [x, 4.395, .949], s: [.159, .346, .159], c: COL.ember, emis: 1.56 });
      if (final) {
        S.box(.16, .45, 1.81, x, 3.692, 0, COL.slate, { ...stone });
        S.box(.204, .091, 1.86, x, 3.929, 0, gold, { ...metal });
        for (const z of [-.66, -.1, .46]) S.box(.217, .19, .299, x, 4.064, z, COL.stoneL, { ...stone });
      }
    }
    if (final) S.box(1.83, .09, .15, 0, 3.965, .96, gold, { ...metal });
  } else if (t.kind === 'bombard') {
    for (const side of [-1, 1]) {
      const x = side * .773, h = final ? 3.23 : 2.749;
      S.cyl(.248, h - 1.69, x, (h + 1.69) / 2, -.939, COL.iron, { ...metal, n: 6 });
      S.cyl(.284, .145, x, h, -.939, gold, { ...metal, n: 6 });
      S.cyl(.208, .096, x, h + .086, -.939, COL.crystal, { n: 6, emis: 1.14 });
      if (final) for (const y of [2.47, 2.74, 3.01]) S.cyl(.269, .091, x, y, -.939, COL.crystal, { n: 6, emis: .89 });
    }
  } else if (t.kind === 'spire') {
    mounts.shards = final ? 8 : 6;
    mounts.crystalS = final ? .406 : .355;
    mounts.top = final ? 5.84 : 5.58;
    // One ascending arc for the first evolution, a complete halo at mastery.
    for (let i = 0; i < (final ? 16 : 9); i++) {
      const a = i * TAU / 16;
      S.box(.355, .094, .134, 1.169 * Math.cos(a), 4.524 + 1.169 * Math.sin(a), -.19,
        i % 2 ? gem : gold, { ...metal, r: [0, 0, a + HPI], emis: i % 2 ? 1 : 0 });
    }
  } else if (t.kind === 'guard') {
    S.box(.797, 2.7, .797, -.75, 1.51, -.55, COL.stone, { ...stone });
    S.box(.94, .16, .94, -.75, 2.9, -.55, COL.stoneL, { ...stone });
    S.box(.131, .441, .09, -.75, 2.466, -.15, COL.black);
    for (const side of [-1, 1]) {
      const x = side * .75;
      S.box(.951, .11, .953, x, 2.969, -.55, gold, { ...metal });
      if (side < 0 || final) {
        S.cone(.712, final ? 1.016 : .689, x, final ? 3.529 : 3.367, -.55, COL.slate, { n: 4, r: [0, PI / 4, 0], l: L_SLATE });
        S.cyl(.097, .229, x, final ? 4.031 : 3.712, -.55, gem, { n: 5, emis: .94 });
      }
    }
    mounts.top = final ? 4.16 : 3.85;
  }
}
