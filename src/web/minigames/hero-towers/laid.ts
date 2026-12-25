import * as THREE from 'three'

/** For whatever is painted flat on the ground: rings, spell circles, pools of light. The road is pulled towards the camera in
 * depth so that it covers the grass it lies on, and it covers every mark that is not pulled further still. */
export const LAID = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -90 } as const
/** A flat mark in one colour. */
export const laid = (color: THREE.ColorRepresentation, opacity: number, more: THREE.MeshBasicMaterialParameters = {}) =>
  new THREE.MeshBasicMaterial({ color, opacity, ...LAID, ...more })
