import Phaser from "phaser";

const NODE_BLOOM = "FilterDownsampleBloom";
const NODE_PREFILTER = "FilterBloomPrefilter";
const NODE_BLUR = "FilterBloomBlur";
const NODE_COMPOSITE = "FilterBloomComposite";

// Quy đổi bán kính + số bước của FilterBlurLow gốc sang độ lệch chuẩn tương đương ở half-res
// để quầng sáng Bloom giữ nguyên 100% độ rộng, độ mịn và năng lượng sáng nhưng giảm ~90% điểm ảnh FBO.
const BLUR_LOW_VARIANCE_COEFF = 2 * 0.35294117647058826 * 1.333 * 1.333;
const NINE_TAP_SIGMA_HALF = 1.982196;

interface DownsampleBloomOptions {
  threshold: number;
  blurRadius: number;
  blurSteps: number;
  blendAmount: number;
  resolutionScale?: number;
}

const PREFILTER_FRAG = [
  "#pragma phaserTemplate(shaderName)",
  "precision mediump float;",
  "uniform sampler2D uMainSampler;",
  "uniform vec2 halfTexel;",
  "uniform float threshold;",
  "uniform float invRange;",
  "varying vec2 outTexCoord;",
  "#pragma phaserTemplate(fragmentHeader)",
  "vec3 prefilterTap (vec2 uv)",
  "{",
  "    vec3 c = texture2D(uMainSampler, clamp(uv, 0.0, 1.0)).rgb;",
  "    return clamp((c - vec3(threshold)) * invRange, 0.0, 1.0);",
  "}",
  "void main ()",
  "{",
  "    vec3 acc =",
  "        prefilterTap(outTexCoord + vec2(-halfTexel.x, -halfTexel.y)) +",
  "        prefilterTap(outTexCoord + vec2( halfTexel.x, -halfTexel.y)) +",
  "        prefilterTap(outTexCoord + vec2(-halfTexel.x,  halfTexel.y)) +",
  "        prefilterTap(outTexCoord + vec2( halfTexel.x,  halfTexel.y));",
  "    gl_FragColor = vec4(acc * 0.25, 1.0);",
  "}"
].join("\n");

// 9-tap Gaussian thực qua 5 lần đọc nội suy tuyến tính phần cứng (tổng trọng số = 1.000000).
const BLUR_FRAG = [
  "#pragma phaserTemplate(shaderName)",
  "precision mediump float;",
  "uniform sampler2D uMainSampler;",
  "uniform vec2 texelStep;",
  "varying vec2 outTexCoord;",
  "#pragma phaserTemplate(fragmentHeader)",
  "void main ()",
  "{",
  "    vec2 d1 = texelStep * 1.426464;",
  "    vec2 d2 = texelStep * 3.333730;",
  "    vec3 acc = texture2D(uMainSampler, outTexCoord).rgb * 0.185416;",
  "    acc += texture2D(uMainSampler, clamp(outTexCoord + d1, 0.0, 1.0)).rgb * 0.292883;",
  "    acc += texture2D(uMainSampler, clamp(outTexCoord - d1, 0.0, 1.0)).rgb * 0.292883;",
  "    acc += texture2D(uMainSampler, clamp(outTexCoord + d2, 0.0, 1.0)).rgb * 0.114409;",
  "    acc += texture2D(uMainSampler, clamp(outTexCoord - d2, 0.0, 1.0)).rgb * 0.114409;",
  "    gl_FragColor = vec4(acc, 1.0);",
  "}"
].join("\n");

const COMPOSITE_FRAG = [
  "#pragma phaserTemplate(shaderName)",
  "precision mediump float;",
  "uniform sampler2D uMainSampler;",
  "uniform sampler2D uBloomSampler;",
  "uniform float amount;",
  "varying vec2 outTexCoord;",
  "#pragma phaserTemplate(fragmentHeader)",
  "void main ()",
  "{",
  "    vec4 base = texture2D(uMainSampler, outTexCoord);",
  "    vec3 bloom = texture2D(uBloomSampler, outTexCoord).rgb;",
  "    gl_FragColor = vec4(base.rgb + bloom * amount, base.a);",
  "}"
].join("\n");

class DownsampleBloomController extends Phaser.Filters.Controller {
  threshold: number;
  blurRadius: number;
  blurSteps: number;
  blendAmount: number;
  resolutionScale: number;

  constructor(camera: Phaser.Cameras.Scene2D.Camera, opts: DownsampleBloomOptions) {
    super(camera, NODE_BLOOM);
    this.threshold = opts.threshold;
    this.blurRadius = opts.blurRadius;
    this.blurSteps = opts.blurSteps;
    this.blendAmount = opts.blendAmount;
    this.resolutionScale = opts.resolutionScale ?? 0.5;
  }
}

class PrefilterProxy extends Phaser.Filters.Controller {
  halfTexelX = 0;
  halfTexelY = 0;
  threshold = 0.61;
  invRange = 1 / 0.39;

  constructor(camera: Phaser.Cameras.Scene2D.Camera) {
    super(camera, NODE_PREFILTER);
  }
}

class BlurProxy extends Phaser.Filters.Controller {
  stepX = 0;
  stepY = 0;

  constructor(camera: Phaser.Cameras.Scene2D.Camera) {
    super(camera, NODE_BLUR);
  }
}

class CompositeProxy extends Phaser.Filters.Controller {
  bloomTexture: Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper | null = null;
  amount = 0.62;

  constructor(camera: Phaser.Cameras.Scene2D.Camera) {
    super(camera, NODE_COMPOSITE);
  }
}

class FilterBloomPrefilter extends Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader {
  constructor(manager: Phaser.Renderer.WebGL.RenderNodes.RenderNodeManager) {
    super(NODE_PREFILTER, manager, undefined, PREFILTER_FRAG);
  }

  override setupUniforms(controller: Phaser.Filters.Controller): void {
    const c = controller as PrefilterProxy;
    const pm = this.programManager;
    pm.setUniform("halfTexel", [c.halfTexelX, c.halfTexelY]);
    pm.setUniform("threshold", c.threshold);
    pm.setUniform("invRange", c.invRange);
  }
}

class FilterBloomBlur extends Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader {
  constructor(manager: Phaser.Renderer.WebGL.RenderNodes.RenderNodeManager) {
    super(NODE_BLUR, manager, undefined, BLUR_FRAG);
  }

  override setupUniforms(controller: Phaser.Filters.Controller): void {
    const c = controller as BlurProxy;
    this.programManager.setUniform("texelStep", [c.stepX, c.stepY]);
  }
}

class FilterBloomComposite extends Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader {
  constructor(manager: Phaser.Renderer.WebGL.RenderNodes.RenderNodeManager) {
    super(NODE_COMPOSITE, manager, undefined, COMPOSITE_FRAG);
  }

  override setupTextures(
    controller: Phaser.Filters.Controller,
    textures: Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper[]
  ): void {
    const c = controller as CompositeProxy;
    if (c.bloomTexture) {
      textures[1] = c.bloomTexture;
    }
  }

  override setupUniforms(controller: Phaser.Filters.Controller): void {
    const c = controller as CompositeProxy;
    const pm = this.programManager;
    pm.setUniform("uBloomSampler", 1);
    pm.setUniform("amount", c.amount);
  }
}

class FilterDownsampleBloom extends Phaser.Renderer.WebGL.RenderNodes.BaseFilter {
  private readonly zeroPad = new Phaser.Geom.Rectangle(0, 0, 0, 0);
  private prefilterProxy: PrefilterProxy | null = null;
  private blurProxy: BlurProxy | null = null;
  private compositeProxy: CompositeProxy | null = null;

  constructor(manager: Phaser.Renderer.WebGL.RenderNodes.RenderNodeManager) {
    super(NODE_BLOOM, manager);
  }

  override run(
    controller: Phaser.Filters.Controller,
    inputDrawingContext: Phaser.Renderer.WebGL.DrawingContext,
    outputDrawingContext?: Phaser.Renderer.WebGL.DrawingContext
  ): Phaser.Renderer.WebGL.DrawingContext {
    this.onRunBegin(outputDrawingContext ?? inputDrawingContext);

    const ctrl = controller as DownsampleBloomController;
    const cam = ctrl.camera;
    this.prefilterProxy ??= new PrefilterProxy(cam);
    this.blurProxy ??= new BlurProxy(cam);
    this.compositeProxy ??= new CompositeProxy(cam);

    const renderer = this.manager.renderer;
    const pool = renderer.drawingContextPool;
    const prefilterNode = this.manager.getNode(NODE_PREFILTER) as FilterBloomPrefilter;
    const blurNode = this.manager.getNode(NODE_BLUR) as FilterBloomBlur;
    const compositeNode = this.manager.getNode(NODE_COMPOSITE) as FilterBloomComposite;

    const fullW = Math.max(1, inputDrawingContext.width);
    const fullH = Math.max(1, inputDrawingContext.height);
    const scale = Phaser.Math.Clamp(ctrl.resolutionScale, 0.25, 1);
    const bloomW = Math.max(1, Math.round(fullW * scale));
    const bloomH = Math.max(1, Math.round(fullH * scale));

    // Giữ inputDrawingContext không bị trả sớm về pool sau Pass 1 để còn ghép với ảnh Bloom ở Pass 4.
    inputDrawingContext.lock(this);

    const pre = this.prefilterProxy;
    pre.camera = cam;
    pre.halfTexelX = 0.5 / fullW;
    pre.halfTexelY = 0.5 / fullH;
    pre.threshold = ctrl.threshold;
    pre.invRange = 1 / Math.max(0.0001, 1 - ctrl.threshold);

    const halfA = pool.get(bloomW, bloomH);
    prefilterNode.run(pre, inputDrawingContext, halfA, this.zeroPad);

    const targetVarFull =
      Math.max(1, ctrl.blurSteps) * BLUR_LOW_VARIANCE_COEFF * ctrl.blurRadius * ctrl.blurRadius;
    const targetSigmaFull = Math.sqrt(Math.max(0.25, targetVarFull - 0.25));
    const spreadTexels = (targetSigmaFull * scale) / NINE_TAP_SIGMA_HALF;

    const blur = this.blurProxy;
    blur.camera = cam;
    blur.stepX = spreadTexels / bloomW;
    blur.stepY = 0;
    const halfB = pool.get(bloomW, bloomH);
    blurNode.run(blur, halfA, halfB, this.zeroPad);

    blur.stepX = 0;
    blur.stepY = spreadTexels / bloomH;
    const halfC = pool.get(bloomW, bloomH);
    blurNode.run(blur, halfB, halfC, this.zeroPad);

    inputDrawingContext.unlock(this);

    const comp = this.compositeProxy;
    comp.camera = cam;
    comp.bloomTexture = halfC.texture;
    comp.amount = ctrl.blendAmount;
    const result = compositeNode.run(comp, inputDrawingContext, outputDrawingContext, this.zeroPad);

    comp.bloomTexture = null;
    halfC.release();

    this.onRunEnd(result);
    return result;
  }
}

export function addDownsampleBloomFilter(
  scene: Phaser.Scene,
  options: DownsampleBloomOptions
): Phaser.Filters.Controller | null {
  const renderer = scene.game.renderer;
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return null;

  const nodes = renderer.renderNodes;
  if (!nodes.hasNode(NODE_PREFILTER)) {
    nodes.addNode(NODE_PREFILTER, new FilterBloomPrefilter(nodes));
  }
  if (!nodes.hasNode(NODE_BLUR)) {
    nodes.addNode(NODE_BLUR, new FilterBloomBlur(nodes));
  }
  if (!nodes.hasNode(NODE_COMPOSITE)) {
    nodes.addNode(NODE_COMPOSITE, new FilterBloomComposite(nodes));
  }
  if (!nodes.hasNode(NODE_BLOOM)) {
    nodes.addNode(NODE_BLOOM, new FilterDownsampleBloom(nodes));
  }

  const controller = new DownsampleBloomController(scene.cameras.main, options);
  scene.cameras.main.filters.internal.add(controller);
  return controller;
}
