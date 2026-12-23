// Whatever is seen through: light in the air, smoke, rain, clouds. One small frame for all their shaders.
import * as THREE from 'three'
import { TONE, UNIFORMS, type Look } from './look'

/** Light may be added or laid over; the blur stored in the alpha channel is never touched. */
export const OVER = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const
const HEAD = `${UNIFORMS}\n${TONE}\n vec4 nz(vec2 p) { return texture2D(uNoise, p); }\n`, SHOW = /* glsl */`
  void show(vec3 light, float cover) {
    #ifdef DIRECT
      gl_FragColor = vec4(toScreen(light) * min(1., cover + .75), cover);
    #else
      gl_FragColor = vec4(light, cover);
    #endif
  }
  // Smoke, snow and petals lie over the picture. Drawn straight to the screen they would shine if their colour were thinned out first.
  void lay(vec3 color, float a, float solid) {
    #ifdef DIRECT
      gl_FragColor = vec4(toScreen(color) * a, a * (.5 + .5 * solid));
    #else
      gl_FragColor = vec4(color * a, a * solid);
    #endif
  }`
export const loose = (look: Look, options: { vertex: string; fragment: string; extra?: Record<string, THREE.IUniform>; direct: boolean; side?: THREE.Side; defines?: Record<string, number | string> }) => new THREE.ShaderMaterial({ uniforms: { ...look, ...options.extra }, defines: { ...options.defines, ...(options.direct ? { DIRECT: 1 } : {}) }, side: options.side ?? THREE.DoubleSide, vertexShader: HEAD + options.vertex, fragmentShader: HEAD + SHOW + options.fragment, ...OVER })
/** Keeps something sharp in front of a blurred distance. Where there is no lens the alpha channel belongs to the page and stays as it is. */
export const sharp = <T extends THREE.Material>(m: T, direct: boolean): T => { if (!direct) m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; return m }
