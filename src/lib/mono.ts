// Fine-art monochrome: one shader drives both the live preview and the captured frame,
// so what you see in the booth is exactly what gets printed.
export const ASPECT = 4 / 3;

const VERT = `#version 300 es
in vec2 p; out vec2 v;
void main(){ v = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;

const FRAG = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D tex; uniform vec2 scale, offset, res; uniform float mirror, seed;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  vec2 uv = v;
  if (mirror > .5) uv.x = 1. - uv.x;
  vec3 c = texture(tex, offset + uv * scale).rgb;
  float l = dot(c, vec3(.2126, .7152, .0722));
  l = pow(clamp(l * 1.06, 0., 1.), .92);
  l = mix(l, l * l * (3. - 2. * l), .62);           // S-curve
  vec2 d = v - .5; l *= 1. - dot(d, d) * .62;       // vignette
  l += (hash(v * res + seed) - .5) * .075 * (1. - l * .6); // silver grain, stronger in shadows
  l = mix(.05, .965, clamp(l, 0., 1.));             // ink black to paper white, never clipped
  vec3 tone = mix(vec3(.95, .97, 1.), vec3(1.04, 1., .93), l); // cool shadows, warm highlights
  o = vec4(clamp(vec3(l) * tone, 0., 1.), 1.);
}`;

type Source = HTMLVideoElement | HTMLImageElement | HTMLCanvasElement;
const dims = (s: Source) =>
  s instanceof HTMLVideoElement ? [s.videoWidth, s.videoHeight] : s instanceof HTMLImageElement ? [s.naturalWidth, s.naturalHeight] : [s.width, s.height];

export class Mono {
  private gl: WebGL2RenderingContext | null;
  private c2d: CanvasRenderingContext2D | null = null;
  private u: Record<string, WebGLUniformLocation | null> = {};

  constructor(public canvas: HTMLCanvasElement, preserve = false) {
    this.gl = canvas.getContext("webgl2", { preserveDrawingBuffer: preserve, antialias: false, alpha: false });
    if (!this.gl) {
      this.c2d = canvas.getContext("2d");
      return;
    }
    const gl = this.gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    for (const n of ["scale", "offset", "res", "mirror", "seed"]) this.u[n] = gl.getUniformLocation(prog, n);
  }

  draw(src: Source, mirror: boolean, seed = Math.random() * 100) {
    const [w, h] = dims(src);
    if (!w || !h) return;
    const { canvas } = this;
    const a = w / h;
    const scale = a > ASPECT ? [ASPECT / a, 1] : [1, a / ASPECT];
    const offset = [(1 - scale[0]) / 2, (1 - scale[1]) / 2];
    if (this.gl) {
      const gl = this.gl;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
      gl.uniform2f(this.u.scale, scale[0], scale[1]);
      gl.uniform2f(this.u.offset, offset[0], offset[1]);
      gl.uniform2f(this.u.res, canvas.width, canvas.height);
      gl.uniform1f(this.u.mirror, mirror ? 1 : 0);
      gl.uniform1f(this.u.seed, seed);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else if (this.c2d) {
      const c = this.c2d;
      c.save();
      c.filter = "grayscale(1) contrast(1.25) brightness(1.03)";
      if (mirror) c.setTransform(-1, 0, 0, 1, canvas.width, 0);
      c.drawImage(src, offset[0] * w, offset[1] * h, scale[0] * w, scale[1] * h, 0, 0, canvas.width, canvas.height);
      c.restore();
    }
  }
}

let captureMono: Mono | null = null;

/** Develop one frame at print resolution (1440×1080). */
export async function develop(src: Source, mirror: boolean): Promise<{ blob: Blob; url: string }> {
  if (!captureMono) {
    const c = document.createElement("canvas");
    c.width = 1440;
    c.height = 1080;
    captureMono = new Mono(c, true);
  }
  captureMono.draw(src, mirror);
  const blob = await new Promise<Blob>((res, rej) =>
    captureMono!.canvas.toBlob((b) => (b ? res(b) : rej(new Error("capture failed"))), "image/jpeg", 0.9),
  );
  return { blob, url: URL.createObjectURL(blob) };
}
