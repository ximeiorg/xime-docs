/**
 * Hero 水面波纹（WebGL2 + HTML-in-Canvas）
 *
 * 参照 zhixiangfeng.com 的水面实现重新移植：
 * - 波动方程跑在 RGBA16F 的 ping-pong 高度场上，固定步长 1/120s，每帧最多补 6 步；
 * - 指针移动沿路径盖下一串胶囊形"水滴"（半径 20、深度随滑动距离增加），形成尾迹；
 * - 合成 pass 折射的不是假背景，而是浏览器实时抓取的 hero 真实 DOM 纹理：
 *   标题、正文、按钮、手机样图、漂浮键帽都会随水波扭曲，并叠加高光、暗部、蓝色色散与光标透镜；
 * - 最后一次交互后水面再保持 2.6s，其中后 0.8s 淡出高光/折射，随后清空高度场并停帧。
 *
 * DOM 抓取依赖 Chromium 的 HTML-in-Canvas（canvas content="drawable" / gl.texElementSubImage2D）；
 * Firefox / Safari 等不支持时由 OVERLAY_FS 渲染同源高度场的深色水面背景，前景 DOM 原样保留。
 */

/** 一个模拟纹素对应多少 CSS 像素 */
const SIM_DIV = 4
/** 固定模拟步长（秒） */
const STEP = 1 / 120
/** 每帧最多补的模拟步数 */
const MAX_SUBSTEPS = 6
/** 最后一次交互后波纹保持多久（秒） */
const HOLD = 3.2
/** 保持期结束后高光 / 折射淡出时长（秒） */
const FADE = 0.9
/** 指针尾迹：半径（CSS px）与最大注入深度（比参考站的 .2 略深，暗色大屏上尾迹更清楚） */
const WAKE_RADIUS = 26
const WAKE_MAX_DEPTH = 0.42
/** 每滑动 1px 增加的注入深度 */
const WAKE_DEPTH_PER_PX = 0.022
/** 速度阻尼：参考站 1.7 衰减很快，暗色主题下调到 1.15 让同心波纹能扩散可见的更久 */
const VELOCITY_DAMPING = 1.15
/** 无人操作时自动落下的环境水滴间隔（毫秒），保证打开页面立刻能看到水波 */
const AMBIENT_INTERVAL = 1300
const AMBIENT_RADIUS = 30
const AMBIENT_DEPTH = 0.58
/** 点击 / 触摸落水：比环境水滴更大更深，像手指按进水面后荡开的一圈圈涟漪 */
const CLICK_RADIUS = 38
const CLICK_DEPTH = 1.15
/**
 * 画布后备存储的最高像素比。
 * 全页 DOM 快照 + 多次纹理采样的合成在 Retina(2x) 上实测交互时会掉帧；
 * 封顶 1x（与普通桌面显示器同分辨率）后，M1 上预热完成的连续滑动可稳定 60fps。
 * CSS 尺寸不变，由合成器放大到物理像素。
 */
const MAX_PIXEL_RATIO = 1.0
/** overlay 模式只画柔性水面背景，用 0.75 倍后备分辨率进一步降低填充率（CSS 尺寸不变） */
const OVERLAY_PIXEL_RATIO = 0.75

/** 主题色兜底值（与 custom.css 中 .x-hero 的 --x-water-* 对应，0~1） */
const DEFAULT_BLUE: RGB = [143 / 255, 168 / 255, 255 / 255]
const DEFAULT_SHADE: RGB = [135 / 255, 148 / 255, 198 / 255]
const DEFAULT_GROUND: RGB = [6 / 255, 7 / 255, 15 / 255]

type RGB = [number, number, number]

/** Chromium HTML-in-Canvas 实验接口（TS 标准库尚未收录） */
interface DrawableCanvas extends HTMLCanvasElement {
  content: string
  requestPaint(): void
  updateElementGeometry(element: Element, options?: { canvasTransform?: DOMMatrix }): void
}

interface DrawableGL extends WebGL2RenderingContext {
  texElementSubImage2D(
    target: number,
    level: number,
    xOffset: number,
    yOffset: number,
    element: Element
  ): void
}

interface Drop {
  fromX: number
  fromY: number
  x: number
  y: number
  radius: number
  depth: number
}

export interface HeroWaterOptions {
  /** WebGL 上下文丢失时回调：由外层把 DOM 还原成普通布局 */
  onLost?: () => void
  /** 使用整页固定的不透明水面背景（默认方案；也是没有 HTML-in-Canvas 时的兜底） */
  overlay?: boolean
  /** 监听指针 / 可见性的范围，默认 hero；整页水面传 .x-home */
  scope?: HTMLElement
  /** 是否自动落下环境水滴，默认 true；关掉后仅在指针交互时起波 */
  ambient?: boolean
  /** 环境水滴间隔（毫秒） */
  ambientIntervalMs?: number
  /** 渲染帧率上限：抓取模式默认 60，overlay 模式默认 30（水面柔和，半帧率已足够顺滑） */
  maxFps?: number
}

export interface HeroWater {
  dispose(): void
}

/* ------------------------------------------------------------------ */
/* Feature detection                                                   */
/* ------------------------------------------------------------------ */

/** 浏览器是否支持把真实 DOM 当作 WebGL 纹理（会顺手给 canvas 设上 content="drawable"） */
export function supportsDrawableSurface(canvas: HTMLCanvasElement): canvas is DrawableCanvas {
  const probe = canvas as Partial<DrawableCanvas>
  try {
    canvas.setAttribute('content', 'drawable')
    return (
      probe.content === 'drawable' &&
      typeof probe.requestPaint === 'function' &&
      typeof probe.updateElementGeometry === 'function' &&
      typeof WebGL2RenderingContext !== 'undefined' &&
      'texElementSubImage2D' in WebGL2RenderingContext.prototype
    )
  } catch {
    return false
  }
}

/* ------------------------------------------------------------------ */
/* Shaders                                                             */
/* ------------------------------------------------------------------ */

/** 全屏三角形：3 个顶点覆盖裁剪空间 */
const QUAD_VS = `#version 300 es
void main() {
  gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0);
}`

/**
 * 模拟 pass：波动方程 + 水滴注入。
 * 与参考站逐行一致：五点拉普拉斯、速度阻尼 exp(-dt·1.7)、高度衰减 0.998，
 * uPath 为起止点（模拟纹素坐标，y 向下），水滴沿整段路径投影成胶囊形。
 */
const SIM_FS = `#version 300 es
precision highp float;
uniform sampler2D uWater;
uniform vec4 uPath;
uniform vec2 uDrop;
uniform float uDamp;
out vec4 outWater;

float heightAt(ivec2 p) {
  return texelFetch(uWater, clamp(p, ivec2(0), textureSize(uWater, 0) - 1), 0).r;
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec2 water = texelFetch(uWater, p, 0).rg;
  float mean = 0.25 * (heightAt(p + ivec2(1, 0)) + heightAt(p - ivec2(1, 0))
                     + heightAt(p + ivec2(0, 1)) + heightAt(p - ivec2(0, 1)));
  float velocity = (water.g + (mean - water.r) * 1.5) * uDamp;
  float height = (water.r + velocity) * 0.998;

  vec2 along = uPath.zw - uPath.xy;
  vec2 away = gl_FragCoord.xy - uPath.xy;
  away -= along * clamp(dot(away, along) / max(dot(along, along), 1e-4), 0.0, 1.0);
  height -= uDrop.y * exp(-dot(away, away) / (uDrop.x * uDrop.x));
  outWater = vec4(height, velocity, 0.0, 1.0);
}`

/**
 * 合成 pass：实时 DOM 纹理折射 + 光标透镜 + 水面光照。
 * 输入 uPage 是预乘 alpha 的页面快照；输出同样是预乘 alpha，透明处交给页面底层背景。
 */
const COMPOSITE_FS = `#version 300 es
precision highp float;

uniform sampler2D uPage;
uniform sampler2D uWater;
uniform vec2 uSize;
uniform float uScale;
uniform float uMoving;
uniform vec3 uCursor;
uniform vec3 uBlue;
uniform vec3 uShade;
uniform vec3 uGround;

out vec4 outColor;

void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  uv.y = 1.0 - uv.y;

  // ---- 光标透镜：以指针为圆心，半径 130 CSS px 内把页面内容轻微放大 ----
  vec2 away = uv * uSize / uScale - uCursor.xy;
  float reach = dot(away, away);
  float lens = max(1.0 - reach / 16900.0, 0.0);
  vec2 look = uv - away * lens * lens * 0.11 * uCursor.z * uScale / uSize;
  float lamp = exp(-reach / 16000.0) * uCursor.z;

  // ---- 水面斜率：中心差分读取高度场，只在波纹活跃时参与折射 ----
  vec2 slope = vec2(0.0);
  if (uMoving > 0.0) {
    vec2 cell = 1.0 / vec2(textureSize(uWater, 0));
    slope = uMoving * vec2(
      texture(uWater, uv + vec2(cell.x, 0.0)).r - texture(uWater, uv - vec2(cell.x, 0.0)).r,
      texture(uWater, uv + vec2(0.0, cell.y)).r - texture(uWater, uv - vec2(0.0, cell.y)).r
    );
  }
  float steep = length(slope);
  // 非线性压缩：波峰越陡折射越收敛，最大位移约 70 CSS px；水面纹理在 1/4 分辨率下依然柔顺
  vec2 bend = slope / (1.0 + steep * 1.8) * 96.0 * uScale / uSize;

  // ---- 折射真实 DOM ----
  vec4 page = texture(uPage, look + bend);
  vec3 ink = page.rgb / max(page.a, 0.001);

  // 指针像一盏冷色灯：附近的高对比度墨迹被染上水色
  float contrast = smoothstep(0.08, 0.4, distance(ink, uGround));
  page.rgb = mix(page.rgb, uBlue * page.a, lamp * contrast * 0.9);

  // 指针把页面"抬"起来的投影：两重采样形成柔和的长影，透明区域透出蓝色辉光 + 细颗粒抖动
  vec2 throwBy = away / (sqrt(reach) + 1.0) * min(sqrt(reach) * 0.008, 4.0) * uScale / uSize;
  float shadow = texture(uPage, look + bend - throwBy).a * 0.5
               + texture(uPage, look + bend - throwBy * 0.6).a * 0.5;
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  float glow = shadow * 0.2 + exp(-reach / 76000.0) * 0.11;
  page += (vec4(uBlue, 1.0) * glow + grain * step(0.002, glow) / 255.0) * uCursor.z * (1.0 - page.a);

  if (uMoving > 0.0) {
    // 色散：位移更大的一侧边缘泛蓝，像光穿过水波后的色边
    float fringe = max(texture(uPage, look + bend * 1.5).a - page.a, 0.0) * smoothstep(0.01, 0.12, steep);
    page += vec4(uBlue, 1.0) * fringe * 0.8;

    // 光照：迎光面提亮成水光（glint），背光面压暗
    vec2 light = mix(vec2(-0.6, -0.8), away / (sqrt(reach) + 40.0), uCursor.z);
    float lit = dot(slope, light);
    float shade = smoothstep(0.0, 0.28, -lit) * 0.34;
    float glint = smoothstep(0.012, 0.22, lit) * 0.95;
    // 波峰整体再提一点冷白水光，让同心圆在深色背景上可辨
    float crest = smoothstep(0.04, 0.26, steep) * 0.16;
    glint = clamp(glint + crest * (0.45 + 0.55 * clamp(lit * 4.5, 0.0, 1.0)), 0.0, 1.0);
    page = page * (1.0 - shade) + vec4(uShade, 1.0) * shade;
    page = page * (1.0 - glint) + vec4(glint);
  }

  outColor = page;
}`

/**
 * 兜底合成 pass（Firefox / Safari / 旧 Chromium 没有 HTML-in-Canvas 时使用）：
 * 波动方程、指针尾迹、环境水滴完全相同，但不再抓取 DOM 纹理，而是直接渲染
 * 深色水面背景（氛围光晕 + 点阵 + 高度场折射位移 + 冷白波峰高光 + 指针辉光），前景 DOM 原样保留。
 */
const OVERLAY_FS = `#version 300 es
precision highp float;

uniform sampler2D uWater;
uniform vec2 uSize;
uniform float uScale;
uniform float uTime;
uniform float uMoving;
uniform vec3 uCursor;
uniform vec3 uBlue;
uniform vec3 uShade;
uniform vec3 uGround;

out vec4 outColor;

float blobAt(vec2 p, vec2 c, float r) {
  float d = clamp(length(p - c) / r, 0.0, 1.0);
  float f = 1.0 - smoothstep(0.0, 1.0, d);
  return f * f;
}

/** 深夜色水底：复刻 .x-home 的径向氛围、三团漂移光晕与点阵，作为不透明水面背景 */
vec3 scene(vec2 p, float t, vec2 res) {
  vec3 col = vec3(0.024, 0.027, 0.059);
  col += vec3(0.561, 0.451, 0.886) * 0.10
       * blobAt(p, vec2(res.x * 0.85, -res.y * 0.08), max(res.x * 0.75, 640.0));
  vec2 c1 = vec2(res.x * 0.23 + 45.0 * sin(t * 0.185), 90.0 + 30.0 * sin(t * 0.15));
  col += vec3(0.561, 0.451, 0.886) * 0.24 * blobAt(p, c1, 430.0);
  vec2 c2 = vec2(res.x * 0.94 + 55.0 * sin(t * 0.15), res.y * 0.06 + 260.0 - 35.0 * sin(t * 0.127));
  col += vec3(0.435, 0.839, 1.0) * 0.13 * blobAt(p, c2, 380.0);
  vec2 c3 = vec2(res.x * 0.42 + 60.0 * sin(t * 0.12 + 1.7), res.y + 30.0 - 30.0 * sin(t * 0.16));
  col += vec3(0.659, 0.561, 0.941) * 0.15 * blobAt(p, c3, 360.0);

  vec2 g = mod(p, 23.0) - 11.5;
  float dots = 1.0 - smoothstep(1.3, 2.1, length(g));
  float em = 1.0 - smoothstep(0.12, 0.72,
    length((p - vec2(res.x * 0.62, res.y * 0.08)) / vec2(res.x * 0.78, res.y * 0.62)));
  col += vec3(dots * em * 0.24);
  return col;
}

void main() {
  vec2 res = uSize / uScale;
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uScale;
  vec2 uv = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uSize;

  vec2 away = px - uCursor.xy;
  float reach = dot(away, away);
  float lamp = exp(-reach / 72000.0) * uCursor.z;

  vec2 slope = vec2(0.0);
  if (uMoving > 0.0) {
    vec2 cell = 1.0 / vec2(textureSize(uWater, 0));
    slope = uMoving * vec2(
      texture(uWater, uv + vec2(cell.x, 0.0)).r - texture(uWater, uv - vec2(cell.x, 0.0)).r,
      texture(uWater, uv + vec2(0.0, cell.y)).r - texture(uWater, uv - vec2(0.0, cell.y)).r
    );
  }
  float steep = length(slope);

  // 水面平缓时只是把水下光晕/点阵轻微弯折；波峰经过时背景纹理被推开又回弹
  vec2 bendPx = slope / (1.0 + steep * 2.0) * 76.0;
  vec3 col = scene(px + bendPx, uTime, res);

  if (uMoving > 0.0) {
    vec2 lightDir = mix(vec2(-0.6, -0.8), away / (sqrt(reach) + 40.0), uCursor.z);
    float lit = dot(slope, lightDir);
    float shade = smoothstep(0.0, 0.28, -lit) * 0.36;
    float glint = smoothstep(0.012, 0.22, lit) * 0.72;
    float crest = smoothstep(0.035, 0.24, steep) * 0.16;
    glint = clamp(glint + crest * (0.45 + 0.55 * clamp(lit * 4.5, 0.0, 1.0)), 0.0, 0.85);
    col = mix(col, vec3(0.012, 0.016, 0.042), shade);
    col += mix(uBlue, vec3(0.92, 0.96, 1.0), 0.55) * glint;
    col += uBlue * smoothstep(0.02, 0.22, steep) * 0.045;
  }

  // 指针附近的水色灯与柔光
  col += uBlue * lamp * (0.085 + 0.05 * smoothstep(0.01, 0.18, steep));
  outColor = vec4(col, 1.0);
}`

/* ------------------------------------------------------------------ */
/* WebGL helpers                                                       */
/* ------------------------------------------------------------------ */

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type)
  if (!s) throw new Error('shader alloc failed')
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) ?? 'shader compile failed')
  }
  return s
}

interface Program {
  program: WebGLProgram
  u(name: string): WebGLUniformLocation | null
}

function makeProgram(gl: WebGL2RenderingContext, fs: string): Program {
  const p = gl.createProgram()
  if (!p) throw new Error('program alloc failed')
  const vs = compile(gl, gl.VERTEX_SHADER, QUAD_VS)
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fs)
  gl.attachShader(p, vs)
  gl.attachShader(p, fragment)
  gl.linkProgram(p)
  gl.deleteShader(vs)
  gl.deleteShader(fragment)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) ?? 'program link failed')
  }
  const cache = new Map<string, WebGLUniformLocation | null>()
  return {
    program: p,
    u(name: string) {
      if (!cache.has(name)) cache.set(name, gl.getUniformLocation(p, name))
      return cache.get(name)!
    }
  }
}

interface Target {
  texture: WebGLTexture
  fbo: WebGLFramebuffer
  w: number
  h: number
}

/** 从 CSS 变量读取 0~255 的 RGB 三元组，如 `143 168 255` */
function readColor(style: CSSStyleDeclaration, name: string, fallback: RGB): RGB {
  const nums = style.getPropertyValue(name).match(/[\d.]+/g)?.map(Number)
  if (!nums || nums.length < 3) return fallback
  return [nums[0] / 255, nums[1] / 255, nums[2] / 255]
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

export function createHeroWater(
  hero: HTMLElement,
  canvas: HTMLCanvasElement,
  target: HTMLElement | null,
  options: HeroWaterOptions = {}
): HeroWater | null {
  const drawable = canvas as DrawableCanvas
  /** capture：真实 DOM 抓取折射；overlay：跨浏览器的透明水面光兜底 */
  const captureTarget = options.overlay ? null : target
  const capture = captureTarget !== null
  /** 指针事件与可见性观察的作用域：整页模式下是整个首页 */
  const scope = options.scope ?? hero
  const maxFps = options.maxFps ?? (options.overlay ? 30 : 60)
  const frameInterval = maxFps > 0 ? 1000 / maxFps : 0
  const maxPixelRatio = capture ? MAX_PIXEL_RATIO : OVERLAY_PIXEL_RATIO
  const ambientIntervalMs = options.ambientIntervalMs ?? AMBIENT_INTERVAL
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    // 整页抓取时画布高度等于整页高度，只重绘当前视口所在的条带；保留缓冲让已绘制的区域滚动时继续有效
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance'
  }) as DrawableGL | null
  if (!gl) return null
  // 半浮点渲染目标需要扩展；拿不到就退回普通 DOM
  if (!gl.getExtension('EXT_color_buffer_float')) return null

  let sim: Program
  let comp: Program
  try {
    sim = makeProgram(gl, SIM_FS)
    comp = makeProgram(gl, capture ? COMPOSITE_FS : OVERLAY_FS)
  } catch (err) {
    console.error('[hero-water] shader init failed:', err)
    return null
  }
  if (gl.getError() !== gl.NO_ERROR) return null

  gl.disable(gl.DEPTH_TEST)
  gl.disable(gl.BLEND)
  gl.disable(gl.CULL_FACE)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)

  const colors = {
    blue: readColor(getComputedStyle(hero), '--x-water-blue', DEFAULT_BLUE),
    shade: readColor(getComputedStyle(hero), '--x-water-shade', DEFAULT_SHADE),
    ground: readColor(getComputedStyle(hero), '--x-water-ground', DEFAULT_GROUND)
  }

  let pageTex: WebGLTexture | null = null
  let targets: (Target | null)[] = [null, null]
  let cur = 0
  let simW = 0
  let simH = 0
  let pageReady = false
  let cssW = 0
  let cssH = 0
  let scale = 1
  let heroHeight = 0

  let raf = 0
  let disposed = false
  let visible = true
  let lastFrame = -1
  let lastRender = 0
  let time = 0
  let acc = 0
  let lastInput = -1e9
  let wet = false
  let ambientTimer: ReturnType<typeof setTimeout> | null = null
  const queue: Drop[] = []

  /** 指针（canvas 局部 CSS 坐标） */
  const pointer = { x: 0, y: 0, strength: 0 }
  /** 最近一次指针位置；null 表示已离开 hero */
  let lastPointer: { x: number; y: number } | null = null

  function deleteTarget(t: Target | null): void {
    if (!t) return
    gl!.deleteTexture(t.texture)
    gl!.deleteFramebuffer(t.fbo)
  }

  function makeSimTarget(w: number, h: number): Target {
    const texture = gl!.createTexture()
    gl!.bindTexture(gl!.TEXTURE_2D, texture)
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA16F, w, h, 0, gl!.RGBA, gl!.HALF_FLOAT, null)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE)
    const fbo = gl!.createFramebuffer()
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, fbo)
    gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, texture, 0)
    const ok = gl!.checkFramebufferStatus(gl!.FRAMEBUFFER) === gl!.FRAMEBUFFER_COMPLETE
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
    if (!ok) throw new Error('float framebuffer incomplete')
    return { texture, fbo, w, h }
  }

  /** 清空水面：两个高度场归零、丢弃排队水滴、退出湿润态 */
  function resetSim(): void {
    wet = false
    queue.length = 0
    acc = 0
    gl!.clearColor(0, 0, 0, 0)
    for (const t of targets) {
      if (!t) continue
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, t.fbo)
      gl!.clear(gl!.COLOR_BUFFER_BIT)
    }
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
  }

  /** hero 高度由可绘制子树撑开；画布绝对定位后需要把高度同步回 .x-hero */
  function syncHeroHeight(): void {
    if (!captureTarget) return
    const raw = captureTarget.getBoundingClientRect().height
    if (raw <= 0) return
    // DOM 快照按整数设备像素栅格化：把 hero 高度向上对齐到设备像素网格，
    // 避免 838.156px 这类小数高度导致页面纹理比快照少一行（glCopySubTexture 越界）。
    const dpr = window.devicePixelRatio || 1
    const h = Math.ceil(raw * dpr - 0.001) / dpr
    if (Math.abs(h - heroHeight) > 0.001) {
      heroHeight = h
      hero.style.height = `${h}px`
    }
  }

  function resize(backingW: number, backingH: number): void {
    if (disposed) return
    const w = Math.max(2, Math.floor(backingW))
    const h = Math.max(2, Math.floor(backingH))
    if (capture) syncHeroHeight()
    if (
      w === canvas.width &&
      h === canvas.height &&
      (!capture || pageTex) &&
      targets[0] &&
      targets[1]
    ) {
      if (capture) drawable.requestPaint()
      return
    }
    const rect = canvas.getBoundingClientRect()
    cssW = rect.width || canvas.clientWidth || 1
    cssH = rect.height || canvas.clientHeight || 1
    canvas.width = w
    canvas.height = h
    scale = w / cssW
    simW = Math.max(2, Math.ceil(cssW / SIM_DIV))
    simH = Math.max(2, Math.ceil(cssH / SIM_DIV))

    if (capture) {
      // 页面纹理：与画布同尺寸的 RGBA8，paint 时整张由浏览器写入
      if (pageTex) gl!.deleteTexture(pageTex)
      pageTex = gl!.createTexture()
      gl!.bindTexture(gl!.TEXTURE_2D, pageTex)
      // texElementSubImage2D 不能直接作为 texImage2D 的数据源，这里先分配可变存储
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA8, w, h, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE)
    }

    for (const t of targets) deleteTarget(t)
    try {
      targets = [makeSimTarget(simW, simH), makeSimTarget(simW, simH)]
    } catch (err) {
      console.error('[hero-water] simulation target unavailable:', err)
      targets = [null, null]
      return
    }
    cur = 0
    // 抓取模式要等浏览器 paint 事件把 DOM 上传进 uPage；兜底模式只用高度场，立即可画
    pageReady = !capture
    resetSim()
    if (capture) drawable.requestPaint()
  }

  /** 推进一个固定步长；d 为空表示纯波动衰减 */
  function step(d: Drop | undefined): void {
    const src = targets[cur]
    const dst = targets[1 - cur]
    if (!src || !dst) return
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, dst.fbo)
    gl!.viewport(0, 0, dst.w, dst.h)
    gl!.useProgram(sim.program)
    gl!.activeTexture(gl!.TEXTURE0)
    gl!.bindTexture(gl!.TEXTURE_2D, src.texture)
    gl!.uniform1i(sim.u('uWater'), 0)
    gl!.uniform1f(sim.u('uDamp'), Math.exp(-STEP * VELOCITY_DAMPING))
    if (d) {
      // 与参考站一致：CSS 坐标 / 4 直接作为模拟纹素坐标（合成 pass 已按 y 翻转采样抵消）
      gl!.uniform4f(sim.u('uPath'), d.fromX / SIM_DIV, d.fromY / SIM_DIV, d.x / SIM_DIV, d.y / SIM_DIV)
      gl!.uniform2f(sim.u('uDrop'), d.radius / SIM_DIV, d.depth)
    } else {
      gl!.uniform4f(sim.u('uPath'), 0, 0, 0, 0)
      gl!.uniform2f(sim.u('uDrop'), 1, 0)
    }
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
    cur = 1 - cur
  }

  /** 合成到默认帧缓冲（canvas 透明底，预乘 alpha 输出） */
  function draw(now: number): void {
    const water = targets[cur]
    if (!pageReady || !water) return
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
    // 只光栅化当前视口覆盖到的那段画布：1440×3679 的整页纹理如果每帧全量合成，
    // 64% 的像素都在屏幕外，M1 上也会把帧率拖到 10fps；条带重绘后只处理约 1/4 像素。
    const box = canvas.getBoundingClientRect()
    const bandTop = Math.max(0, -box.top)
    const bandBottom = Math.min(cssH, bandTop + window.innerHeight)
    if (bandBottom <= bandTop + 1) return
    const sy = canvas.height / cssH
    const y0 = Math.max(0, Math.floor((cssH - bandBottom) * sy))
    const y1 = Math.min(canvas.height, Math.ceil((cssH - bandTop) * sy))
    gl!.viewport(0, y0, canvas.width, Math.max(1, y1 - y0))
    gl!.useProgram(comp.program)
    if (capture) {
      if (!pageTex) return
      gl!.activeTexture(gl!.TEXTURE0)
      gl!.bindTexture(gl!.TEXTURE_2D, pageTex)
      gl!.uniform1i(comp.u('uPage'), 0)
      gl!.activeTexture(gl!.TEXTURE1)
      gl!.bindTexture(gl!.TEXTURE_2D, water.texture)
      gl!.uniform1i(comp.u('uWater'), 1)
    } else {
      gl!.activeTexture(gl!.TEXTURE0)
      gl!.bindTexture(gl!.TEXTURE_2D, water.texture)
      gl!.uniform1i(comp.u('uWater'), 0)
    }

    const moving = wet ? Math.min(1, Math.max(0.001, (HOLD - (now - lastInput) / 1000) / FADE)) : 0
    gl!.uniform2f(comp.u('uSize'), canvas.width, canvas.height)
    gl!.uniform1f(comp.u('uScale'), scale)
    gl!.uniform1f(comp.u('uMoving'), moving)
    gl!.uniform1f(comp.u('uTime'), now / 1000)
    gl!.uniform3f(comp.u('uCursor'), pointer.x, pointer.y, pointer.strength)
    gl!.uniform3fv(comp.u('uBlue'), colors.blue)
    gl!.uniform3fv(comp.u('uShade'), colors.shade)
    gl!.uniform3fv(comp.u('uGround'), colors.ground)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
  }

  /** 指针位置与强度指数趋近（和参考站相同的 16 / 6 时间常数） */
  function easePointer(dt: number): void {
    if (lastPointer) {
      const k = pointer.strength < 0.01 ? 1 : 1 - Math.exp(-16 * dt)
      pointer.x += (lastPointer.x - pointer.x) * k
      pointer.y += (lastPointer.y - pointer.y) * k
    }
    const targetStrength = lastPointer ? 1 : 0
    pointer.strength += (targetStrength - pointer.strength) * (1 - Math.exp(-6 * dt))
    if (!targetStrength && pointer.strength < 0.01) pointer.strength = 0
  }

  function shouldAnimate(): boolean {
    if (wet) return true
    // 指针离开后让透镜余晖散尽；留在 hero 内且强度已到位时不需要再空转 rAF
    return lastPointer ? pointer.strength < 0.999 : pointer.strength > 0.01
  }

  function ensureLoop(): void {
    if (raf || disposed || !visible || document.hidden || !pageReady) return
    if (!shouldAnimate()) return
    lastFrame = -1
    raf = requestAnimationFrame(frame)
  }

  function stopLoop(): void {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    lastFrame = -1
    lastRender = 0
  }

  function frame(now: number): void {
    raf = 0
    if (disposed || !visible || document.hidden) return

    // 限帧：低帧率整帧跳过，下个 rAF 再工作；跳过期间不推进 lastFrame，dt 会自然累积
    if (frameInterval > 0 && lastRender > 0 && now - lastRender < frameInterval - 1) {
      raf = requestAnimationFrame(frame)
      return
    }
    lastRender = now

    let dt = 0
    if (lastFrame >= 0) dt = Math.min((now - lastFrame) / 1000, 0.05)
    lastFrame = now
    time = now

    // 最后一次交互超过保持期：清空水面，回到静止页面
    if (wet && now - lastInput > HOLD * 1000) {
      resetSim()
    }

    easePointer(dt)

    if (wet) {
      acc = Math.min(acc + dt, STEP * MAX_SUBSTEPS)
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, targets[1 - cur]?.fbo ?? null)
      gl!.viewport(0, 0, simW, simH)
      gl!.useProgram(sim.program)
      while (acc >= STEP) {
        acc -= STEP
        step(queue.shift())
      }
    }

    draw(now)

    if (shouldAnimate()) {
      raf = requestAnimationFrame(frame)
    } else {
      lastFrame = -1
    }
  }

  /** 记一次"湿润"交互：更新最后交互时间并启动动画循环 */
  function wake(drop?: Drop): void {
    if (disposed) return
    if (drop && queue.length < MAX_SUBSTEPS) queue.push(drop)
    lastInput = performance.now()
    wet = true
    if (!raf) {
      lastFrame = -1
      acc = 0
    }
    ensureLoop()
  }

  /** 环境水滴：无人操作时也周期性落水，让 hero 一打开就是活的 */
  function ambientTick(): void {
    ambientTimer = null
    if (disposed || options.ambient === false) return
    if (visible && !document.hidden && cssW > 0 && cssH > 0) {
      const x = cssW * (0.12 + Math.random() * 0.76)
      // 只在当前视口覆盖的那段水面落水：滚到首页任何位置都能马上看到新涟漪
      const rect = canvas.getBoundingClientRect()
      const viewTop = Math.max(0, -rect.top)
      const viewH = Math.min(window.innerHeight, Math.max(120, cssH - viewTop))
      const y = Math.min(cssH - 8, viewTop + viewH * (0.14 + Math.random() * 0.72))
      wake({
        fromX: x,
        fromY: y,
        x,
        y,
        radius: AMBIENT_RADIUS * (0.8 + Math.random() * 0.5),
        depth: AMBIENT_DEPTH * (0.7 + Math.random() * 0.5)
      })
    }
    if (options.ambient === false) return
    ambientTimer = setTimeout(ambientTick, ambientIntervalMs * (0.72 + Math.random() * 0.56))
  }

  /** 客户端坐标 → canvas 局部 CSS 坐标 */
  function localPoint(e: PointerEvent): { x: number; y: number } {
    const r = canvas.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === 'touch') return
    const pt = localPoint(e)
    if (pt.x < 0 || pt.y < 0 || pt.x > cssW || pt.y > cssH) return
    const prev = lastPointer ?? pt
    lastPointer = pt
    const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y)
    if (dist >= 1) {
      wake({
        fromX: prev.x,
        fromY: prev.y,
        x: pt.x,
        y: pt.y,
        radius: WAKE_RADIUS,
        depth: Math.min(WAKE_MAX_DEPTH, dist * WAKE_DEPTH_PER_PX)
      })
    } else {
      ensureLoop()
    }
  }

  /** 点击 / 触摸：在按下位置注入一滴更大的水滴，立即荡开同心波纹（不依赖鼠标滑动） */
  function onPointerDown(e: PointerEvent): void {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return
    const pt = localPoint(e)
    if (pt.x < 0 || pt.y < 0 || pt.x > cssW || pt.y > cssH) return
    if (e.pointerType !== 'touch') lastPointer = pt
    wake({ fromX: pt.x, fromY: pt.y, x: pt.x, y: pt.y, radius: CLICK_RADIUS, depth: CLICK_DEPTH })
  }

  function onPointerLeave(): void {
    lastPointer = null
    if (wet) {
      lastInput = performance.now()
      ensureLoop()
    } else {
      ensureLoop()
    }
  }

  /** 浏览器把最新的 DOM 画面画好后触发：重新上传页面纹理并立即合成一帧 */
  function onPaint(): void {
    if (disposed || !pageTex || !captureTarget) return
    try {
      gl!.bindTexture(gl!.TEXTURE_2D, pageTex)
      gl!.texElementSubImage2D(gl!.TEXTURE_2D, 0, 0, 0, captureTarget)
    } catch (err) {
      console.error('[hero-water] page upload failed:', err)
      return
    }
    pageReady = true
    // rAF 循环正在跑时由下一帧统一合成，避免同一帧重复绘制两次全屏 shader
    if (!raf) draw(performance.now())
    try {
      drawable.updateElementGeometry(captureTarget, { canvasTransform: new DOMMatrix() })
    } catch {
      /* 几何同步失败不影响画面 */
    }
    ensureLoop()
  }

  function onContextLost(event: Event): void {
    event.preventDefault()
    stopLoop()
    disposed = true
    options.onLost?.()
  }

  const ro = new ResizeObserver((entries) => {
    if (disposed) return
    const entry = entries[entries.length - 1]
    const box = entry?.devicePixelContentBoxSize?.[0]
    const r = canvas.getBoundingClientRect()
    const dpr = window.devicePixelRatio || 1
    // 高分屏按封顶后的像素比分配后备存储；CSS 尺寸保持不变，合成器负责缩放呈现
    const ratio = Math.min(dpr, maxPixelRatio)
    const wantW = Math.ceil(r.width * ratio - 0.001)
    const wantH = Math.ceil(r.height * ratio - 0.001)
    resize(Math.max(wantW, Math.round((box?.inlineSize ?? 0) * (ratio / dpr))), Math.max(wantH, Math.round((box?.blockSize ?? 0) * (ratio / dpr))))
    ensureLoop()
  })
  // 子树排版高度变化（字体、竖屏切换等）同步回 hero 高度
  const heightRo = new ResizeObserver(() => {
    if (disposed || !capture) return
    syncHeroHeight()
  })

  const io = new IntersectionObserver(
    (entries) => {
      visible = entries[0]?.isIntersecting ?? true
      if (visible) ensureLoop()
      else stopLoop()
    },
    { threshold: 0 }
  )

  const onVisibility = (): void => {
    if (document.hidden) stopLoop()
    else ensureLoop()
  }

  if (capture) drawable.addEventListener('paint', onPaint)
  canvas.addEventListener('webglcontextlost', onContextLost)
  scope.addEventListener('pointermove', onPointerMove, { passive: true })
  scope.addEventListener('pointerdown', onPointerDown, { passive: true })
  scope.addEventListener('pointerleave', onPointerLeave, { passive: true })
  scope.addEventListener('pointercancel', onPointerLeave, { passive: true })
  window.addEventListener('blur', onPointerLeave)
  document.addEventListener('visibilitychange', onVisibility)

  try {
    ro.observe(canvas, { box: 'device-pixel-content-box' })
  } catch {
    ro.observe(canvas)
  }
  if (captureTarget) heightRo.observe(captureTarget)
  io.observe(scope)

  // 先按当前尺寸建好纹理并请求第一帧；精确的设备像素尺寸随后由 ResizeObserver 校正
  if (capture) syncHeroHeight()
  {
    const r = canvas.getBoundingClientRect()
    const ratio = Math.min(window.devicePixelRatio || 1, maxPixelRatio)
    resize(Math.ceil((r.width || 1) * ratio), Math.ceil((r.height || 1) * ratio))
  }
  // 约半秒后第一滴环境水落下，此后按节拍自动落水（可配置间隔或关闭）
  if (options.ambient !== false) ambientTimer = setTimeout(ambientTick, 520)

  return {
    dispose() {
      if (!disposed) {
        disposed = true
        stopLoop()
        if (ambientTimer) clearTimeout(ambientTimer)
        ambientTimer = null
        try {
          gl!.getExtension('WEBGL_lose_context')?.loseContext()
        } catch {
          /* noop */
        }
      }
      ro.disconnect()
      heightRo.disconnect()
      io.disconnect()
      drawable.removeEventListener('paint', onPaint)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      scope.removeEventListener('pointermove', onPointerMove)
      scope.removeEventListener('pointerdown', onPointerDown)
      scope.removeEventListener('pointerleave', onPointerLeave)
      scope.removeEventListener('pointercancel', onPointerLeave)
      window.removeEventListener('blur', onPointerLeave)
      document.removeEventListener('visibilitychange', onVisibility)
      for (const t of targets) deleteTarget(t)
      targets = [null, null]
      if (pageTex) {
        gl!.deleteTexture(pageTex)
        pageTex = null
      }
      gl!.deleteProgram(sim.program)
      gl!.deleteProgram(comp.program)
    }
  }
}
