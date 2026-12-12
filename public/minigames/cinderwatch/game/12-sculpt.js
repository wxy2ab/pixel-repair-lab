// Sculta's GLB exporter has already made these coordinates Y-up. Bake each
// group into its existing scene mesh / animated batch, without advancing RNG.
function addSculpt(S, model, joint = 'root', { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
  const pieces = SCULPTS[model]?.[joint];
  if (!pieces) throw new Error('Unknown Sculta group ' + model + '/' + joint);
  const scale = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s);
  const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(...r));
  const transform = new THREE.Matrix4().compose(new THREE.Vector3(...p), rotation, scale);
  const flip = transform.determinant() < 0;
  const v = new THREE.Vector3();
  for (const { color, metal, rough, glow, xyz, faces } of pieces) {
    const points = [], tint = C(color), layer = metal ? L_METAL : L_PLAIN;
    for (let i = 0; i < xyz.length; i += 3) points.push(v.fromArray(xyz, i).applyMatrix4(transform).toArray());
    const opts = { emis: glow };
    for (let i = 0; i < faces.length; i += 3) {
      const a = points[faces[i]], b = points[faces[i + 1]], c = points[faces[i + 2]];
      S.tri(a, flip ? c : b, flip ? b : c, tint, layer, rough, opts);
    }
  }
}
