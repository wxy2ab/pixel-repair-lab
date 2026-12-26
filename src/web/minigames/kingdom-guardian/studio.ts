// The camera that takes the small pictures for buttons and panels. It works beside the page, because whoever fetches a picture
// has to wait for the graphics card, and on a machine without one that takes seconds in the middle of a battle.

/** Dots along each side of a picture. */
export const CELL = 160
/** Whoever has his picture taken: corners, which way they look, their colour, what they are made of and where they are on the model, how they hang together, and how camera and light are set. */
export interface Sitter { corners: Float32Array<ArrayBuffer>[]; index: Uint32Array<ArrayBuffer>; set: Record<string, readonly number[]> }
/** The picture row by row from the top, four bytes a dot. */
export type Dots = Uint8ClampedArray<ArrayBuffer>
export type Shaders = readonly [vertex: string, fragment: string]

export class Studio {
  private readonly gl: WebGL2RenderingContext; private readonly program: WebGLProgram; private readonly buffers: WebGLBuffer[]
  constructor(canvas: HTMLCanvasElement | OffscreenCanvas, shaders: Shaders) {
    canvas.width = canvas.height = CELL * 2
    const gl = (canvas as HTMLCanvasElement).getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true })
    if (!gl) throw Error('No studio')
    const program = gl.createProgram()
    for (const [k, source] of shaders.entries()) { const shader = gl.createShader(k ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)!; gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader) }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('No studio: ' + gl.getProgramInfoLog(program))
    gl.useProgram(program); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.viewport(0, 0, CELL * 2, CELL * 2)
    this.gl = gl; this.program = program; this.buffers = Array.from({ length: 6 }, () => gl.createBuffer())
    this.buffers.slice(0, 5).forEach((buffer, k) => { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 0, 0) })
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers[5])
  }
  shoot({ corners, index, set }: Sitter): Dots {
    const { gl, program } = this, n = CELL * 2, raw = new Uint8Array(n * n * 4), dots = new Uint8ClampedArray(CELL * CELL * 4)
    corners.forEach((list, k) => { gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[k]); gl.bufferData(gl.ARRAY_BUFFER, list, gl.STREAM_DRAW) })
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STREAM_DRAW)
    for (const [name, v] of Object.entries(set)) gl[`uniform${v.length}fv` as 'uniform3fv'](gl.getUniformLocation(program, name), v as number[])
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_INT, 0)
    gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, raw)
    // Four dots make one. The card counts its rows from the bottom and has worked the cover into the colours already.
    for (let y = 0, to = 0; y < CELL; y++) for (let x = 0; x < CELL; x++, to += 4) {
      const k = ((n - 1 - y * 2) * n + x * 2) * 4, l = k - n * 4, cover = raw[k + 3] + raw[k + 7] + raw[l + 3] + raw[l + 7]
      if (!cover) continue
      for (let c = 0; c < 3; c++) dots[to + c] = (raw[k + c] + raw[k + 4 + c] + raw[l + c] + raw[l + 4 + c]) / cover * 255
      dots[to + 3] = cover / 4
    }
    return dots
  }
}
