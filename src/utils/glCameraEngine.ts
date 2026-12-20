import type {
  CameraMode,
  StabilizationMode,
  StabilizationTelemetry,
  ToneStyle,
} from '../types/camera';

export interface RenderParams {
  style: ToneStyle;
  toneAdjust: number; // -50..50
  warmthAdjust: number; // -50..50
  exposureEV: number; // -2..2
  digitalZoom: number; // 1..4
  mirror: boolean;
  mode: CameraMode;
  stabilization: StabilizationMode;
  stabilizationStrength: number; // 0..100 user tuning
  horizonLock: boolean;
  compareRaw: boolean;
  focusX: number; // 0..1
  focusY: number; // 0..1
  hasGyroData: boolean;
  gyroShiftX: number; // normalized -1..1
  gyroShiftY: number; // normalized -1..1
  gyroRollRad: number; // counter-rotation radians
  horizonDeg: number; // actual device tilt degrees
  nativeStabilizationActive: boolean;
  isUltrawide?: boolean;
}

const VERTEX_SHADER = `#version 300 es
in vec2 a_position;
in vec2 a_texCoord;
out vec2 v_texCoord;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_texCoord = a_texCoord;
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 v_texCoord;
out vec4 outColor;

uniform sampler2D u_image;
uniform vec2 u_resolution;
uniform vec2 u_videoSize;
uniform vec2 u_stabilizeOffset; // normalized uv shift
uniform float u_stabilizeAngle; // radians
uniform float u_cropScale;      // >= 1.0 overscan crop + digital zoom
uniform float u_mirror;

// Color grade uniforms
uniform float u_exposure;
uniform float u_contrast;
uniform float u_saturation;
uniform float u_vibrance;
uniform float u_highlights;
uniform float u_shadows;
uniform float u_warmth;
uniform float u_fade;
uniform float u_grayscale;
uniform float u_splitWarm;
uniform float u_splitCool;
uniform float u_compareRaw;
uniform float u_portraitStrength;
uniform float u_nightBoost;
uniform vec2 u_focusPoint;

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

// Soft filmic shoulder roll-off inspired by Apple Photonic Engine tone mapping
vec3 applyHighlightRollOff(vec3 c, float amount) {
  vec3 rolled = c / (1.0 + max(c - 0.55, 0.0) * 0.55);
  return mix(c, rolled, clamp(-amount * 2.2, 0.0, 1.0));
}

vec3 applyWhiteBalance(vec3 c, float warmth) {
  // Subtle Kelvin shift keeping skin natural
  float r = warmth * 0.14;
  float g = warmth * 0.015;
  float b = -warmth * 0.13;
  return clamp(c + vec3(r, g, b) * (0.28 + 0.72 * (1.0 - abs(luma(c) - 0.5) * 1.4)), 0.0, 1.0);
}

vec3 applyToneCurve(vec3 c, float contrast, float highlights, float shadows, float fade) {
  // Exposure-preserving shadow/highlight recovery
  float lum = luma(c);
  float shadowMask = pow(clamp(1.0 - lum, 0.0, 1.0), 2.1);
  float highlightMask = pow(clamp(lum, 0.0, 1.0), 2.0);
  c += shadowMask * shadows * 0.34;
  c += highlightMask * highlights * 0.28;

  // S-curve contrast centered near middle gray (0.46 for natural skin)
  c = (c - 0.46) * contrast + 0.46;
  c = clamp(c, 0.0, 1.0);

  // Subtle highlight compression
  if (highlights < 0.0) {
    c = applyHighlightRollOff(c, highlights);
  }

  // Filmic black lift
  c = c * (1.0 - fade) + fade * 0.07;
  return clamp(c, 0.0, 1.0);
}

vec3 applyVibrance(vec3 c, float sat, float vib) {
  float lum = luma(c);
  float mx = max(c.r, max(c.g, c.b));
  float mn = min(c.r, min(c.g, c.b));
  float chroma = mx - mn;
  float vibFactor = 1.0 + vib * (1.0 - clamp(chroma * 1.45, 0.0, 1.0));
  vec3 outC = mix(vec3(lum), c, sat * vibFactor);
  return clamp(outC, 0.0, 1.0);
}

vec3 applySplitTone(vec3 c, float warmH, float coolS) {
  float lum = luma(c);
  vec3 shadowTint = vec3(0.0, 0.02, 0.05) * coolS;
  vec3 highTint = vec3(0.05, 0.025, -0.025) * warmH;
  c += shadowTint * smoothstep(0.55, 0.0, lum);
  c += highTint * smoothstep(0.35, 1.0, lum);
  return clamp(c, 0.0, 1.0);
}

vec2 coverUv(vec2 uv) {
  // Fit video to canvas using object-cover semantics
  float canvasAspect = u_resolution.x / max(u_resolution.y, 1.0);
  float videoAspect = u_videoSize.x / max(u_videoSize.y, 1.0);
  vec2 centered = uv - 0.5;

  if (canvasAspect > videoAspect) {
    centered.y *= videoAspect / canvasAspect;
  } else {
    centered.x *= canvasAspect / videoAspect;
  }

  // Apply crop scale (zoom + dynamic stabilization overscan margin)
  centered /= max(u_cropScale, 1.0);

  // Counter-rotate for horizon stabilization
  float cs = cos(u_stabilizeAngle);
  float sn = sin(u_stabilizeAngle);
  vec2 rotated = vec2(
    centered.x * cs - centered.y * sn,
    centered.x * sn + centered.y * cs
  );

  vec2 shifted = rotated + u_stabilizeOffset + 0.5;
  if (u_mirror > 0.5) {
    shifted.x = 1.0 - shifted.x;
  }
  return clamp(shifted, 0.001, 0.999);
}

vec3 samplePortrait(vec2 uv, vec2 rawUv) {
  vec3 base = texture(u_image, uv).rgb;
  if (u_portraitStrength <= 0.01) return base;

  // Aspect-corrected radial depth falloff from tap focus point
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 diff = (rawUv - u_focusPoint) * vec2(aspect, 1.0);
  float dist = length(diff);
  float blurMask = smoothstep(0.2, 0.58, dist) * u_portraitStrength;
  if (blurMask <= 0.02) return base;

  vec2 texel = (vec2(1.0) / u_resolution) * (5.5 * blurMask);
  vec3 acc = base * 0.2;
  acc += texture(u_image, clamp(uv + vec2(texel.x, 0.0), 0.001, 0.999)).rgb * 0.1;
  acc += texture(u_image, clamp(uv - vec2(texel.x, 0.0), 0.001, 0.999)).rgb * 0.1;
  acc += texture(u_image, clamp(uv + vec2(0.0, texel.y), 0.001, 0.999)).rgb * 0.1;
  acc += texture(u_image, clamp(uv - vec2(0.0, texel.y), 0.001, 0.999)).rgb * 0.1;
  acc += texture(u_image, clamp(uv + texel * 0.72, 0.001, 0.999)).rgb * 0.1;
  acc += texture(u_image, clamp(uv - texel * 0.72, 0.001, 0.999)).rgb * 0.1;
  acc += texture(u_image, clamp(uv + vec2(texel.x, -texel.y) * 0.72, 0.001, 0.999)).rgb * 0.1;
  acc += texture(u_image, clamp(uv + vec2(-texel.x, texel.y) * 0.72, 0.001, 0.999)).rgb * 0.1;
  return acc;
}

void main() {
  vec2 rawUv = v_texCoord;
  vec2 uv = coverUv(rawUv);

  // Sample video frame (with optional Portrait bokeh)
  vec3 color = samplePortrait(uv, rawUv);

  // Compare Raw split mode (left half raw, right half iPhone tone)
  if (u_compareRaw > 0.5 && rawUv.x < 0.5) {
    if (abs(rawUv.x - 0.5) < (1.2 / max(u_resolution.x, 1.0))) {
      outColor = vec4(1.0, 0.84, 0.04, 1.0);
      return;
    }
    outColor = vec4(color, 1.0);
    return;
  }

  // Night mode adaptive low-light gain + shadow lift
  if (u_nightBoost > 0.01) {
    float lum = luma(color);
    float gain = 1.0 + u_nightBoost * (0.95 - lum * 0.55);
    color = clamp(color * gain, 0.0, 1.0);
    color = pow(color, vec3(1.0 - u_nightBoost * 0.14));
  }

  // Exposure EV compensation
  color = clamp(color * pow(2.0, u_exposure), 0.0, 1.0);

  // White balance / warmth shift
  color = applyWhiteBalance(color, u_warmth);

  // Filmic tone curve + Apple-style highlight compression
  color = applyToneCurve(color, u_contrast, u_highlights, u_shadows, u_fade);

  // Luminance-preserving vibrance & saturation
  color = applyVibrance(color, u_saturation, u_vibrance);

  // Subtle highlight/shadow split-toning
  color = applySplitTone(color, u_splitWarm, u_splitCool);

  // Monochrome blend
  if (u_grayscale > 0.01) {
    float gray = dot(color, vec3(0.299, 0.587, 0.114));
    gray = clamp((gray - 0.48) * 1.12 + 0.48, 0.0, 1.0);
    color = mix(color, vec3(gray), u_grayscale);
  }

  // Very gentle optical edge vignette
  vec2 vigUv = rawUv - 0.5;
  float vig = 1.0 - dot(vigUv, vigUv) * 0.24;
  color *= clamp(vig, 0.88, 1.0);

  // Split divider line when comparing raw
  if (u_compareRaw > 0.5 && abs(rawUv.x - 0.5) < (1.2 / max(u_resolution.x, 1.0))) {
    color = vec3(1.0, 0.84, 0.04);
  }

  outColor = vec4(color, 1.0);
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

interface OpticalEstimate {
  dx: number; // normalized sub-pixel shift (-1..1)
  dy: number;
  dRollRad: number; // frame-to-frame micro-roll estimate from left/right zones
  confidence: number; // 0..1
}

/**
 * Parabolic sub-pixel interpolation around discrete minimum error.
 */
function parabolicOffset(errNeg: number, errZero: number, errPos: number): number {
  const denom = 2 * (errNeg - 2 * errZero + errPos);
  if (Math.abs(denom) < 1e-5) return 0;
  const shift = (errNeg - errPos) / denom;
  return Math.max(-0.5, Math.min(0.5, shift));
}

/**
 * Soft-limits stabilization translation via tanh so walking shots glide smoothly
 * instead of slamming harshly against crop boundaries.
 */
function softLimit(val: number, maxAbs: number): number {
  if (maxAbs <= 0.0001) return 0;
  return Math.tanh(val / maxAbs) * maxAbs;
}

/**
 * Real-time GPU camera engine handling iPhone-style color grading, Portrait bokeh,
 * and cinema-grade sub-pixel hybrid OIS + EIS + Gyroscope stabilization.
 */
export class GLCameraEngine {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private program: WebGLProgram | null = null;
  private texture: WebGLTexture | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};

  // Sub-pixel optical flow buffer (64x36 grid ≈ 0.3ms/frame)
  private motionCanvas: HTMLCanvasElement;
  private motionCtx: CanvasRenderingContext2D | null;
  private prevLuma: Float32Array | null = null;
  private readonly gridW = 64;
  private readonly gridH = 36;

  // Frame-rate independent adaptive spring stabilization state
  private lastRenderTimeMs = 0;
  private smoothX = 0;
  private smoothY = 0;
  private smoothAngle = 0;
  private opticalAccumX = 0;
  private opticalAccumY = 0;
  private opticalAccumRoll = 0;
  private velX = 0;
  private velY = 0;
  private panBiasX = 0;
  private panBiasY = 0;

  public telemetry: StabilizationTelemetry = {
    shiftX: 0,
    shiftY: 0,
    angleDeg: 0,
    horizonDeg: 0,
    isLevel: true,
    source: 'none',
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.motionCanvas = document.createElement('canvas');
    this.motionCanvas.width = this.gridW;
    this.motionCanvas.height = this.gridH;
    this.motionCtx = this.motionCanvas.getContext('2d', { willReadFrequently: true });

    this.initWebGL();
  }

  private initWebGL(): void {
    try {
      const gl = this.canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      if (!gl) {
        this.ctx2d = this.canvas.getContext('2d');
        return;
      }

      const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      if (!vs || !fs) {
        this.ctx2d = this.canvas.getContext('2d');
        return;
      }

      const program = gl.createProgram();
      if (!program) {
        this.ctx2d = this.canvas.getContext('2d');
        return;
      }
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        this.ctx2d = this.canvas.getContext('2d');
        return;
      }

      gl.useProgram(program);

      const vertices = new Float32Array([
        -1, -1, 0, 1,
        1, -1, 1, 1,
        -1, 1, 0, 0,
        1, 1, 1, 0,
      ]);

      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

      const posLoc = gl.getAttribLocation(program, 'a_position');
      const texLoc = gl.getAttribLocation(program, 'a_texCoord');
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0);
      gl.enableVertexAttribArray(texLoc);
      gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 16, 8);

      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      const uniformNames = [
        'u_image',
        'u_resolution',
        'u_videoSize',
        'u_stabilizeOffset',
        'u_stabilizeAngle',
        'u_cropScale',
        'u_mirror',
        'u_exposure',
        'u_contrast',
        'u_saturation',
        'u_vibrance',
        'u_highlights',
        'u_shadows',
        'u_warmth',
        'u_fade',
        'u_grayscale',
        'u_splitWarm',
        'u_splitCool',
        'u_compareRaw',
        'u_portraitStrength',
        'u_nightBoost',
        'u_focusPoint',
      ];
      uniformNames.forEach((name) => {
        this.uniforms[name] = gl.getUniformLocation(program, name);
      });

      this.gl = gl;
      this.program = program;
      this.texture = texture;
    } catch {
      this.ctx2d = this.canvas.getContext('2d');
    }
  }

  public isWebGLActive(): boolean {
    return Boolean(this.gl && this.program);
  }

  /**
   * Computes sub-pixel global camera translation and subtle rotational delta using
   * dual-zone block matching with confidence gating (rejects flat walls & foreground motion).
   */
  private estimateOpticalMotion(source: CanvasImageSource, maxSearch: number): OpticalEstimate {
    const empty: OpticalEstimate = { dx: 0, dy: 0, dRollRad: 0, confidence: 0 };
    if (!this.motionCtx) return empty;
    const w = this.gridW;
    const h = this.gridH;
    try {
      this.motionCtx.drawImage(source, 0, 0, w, h);
    } catch {
      return empty;
    }

    const pixels = this.motionCtx.getImageData(0, 0, w, h).data;
    const curr = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const idx = i * 4;
      curr[i] = pixels[idx] * 0.299 + pixels[idx + 1] * 0.587 + pixels[idx + 2] * 0.114;
    }

    if (!this.prevLuma) {
      this.prevLuma = curr;
      return empty;
    }

    const padX = maxSearch + 4;
    const padY = maxSearch + 3;
    const prev = this.prevLuma;

    const evalRegion = (x0: number, x1: number): { bestDx: number; bestDy: number; subX: number; subY: number; bestErr: number; zeroErr: number } => {
      const errMap = new Map<string, number>();
      let bestDx = 0;
      let bestDy = 0;
      let bestErr = Infinity;
      let zeroErr = 0;

      for (let dy = -maxSearch; dy <= maxSearch; dy++) {
        for (let dx = -maxSearch; dx <= maxSearch; dx++) {
          let err = 0;
          let count = 0;
          for (let y = padY; y < h - padY; y += 2) {
            const rowP = y * w;
            const rowC = (y + dy) * w;
            for (let x = x0; x < x1; x += 2) {
              err += Math.abs(prev[rowP + x] - curr[rowC + x + dx]);
              count++;
            }
          }
          const avg = err / Math.max(count, 1);
          errMap.set(`${dx},${dy}`, avg);
          if (dx === 0 && dy === 0) zeroErr = avg;
          if (avg < bestErr) {
            bestErr = avg;
            bestDx = dx;
            bestDy = dy;
          }
        }
      }

      const eLeft = errMap.get(`${bestDx - 1},${bestDy}`) ?? bestErr;
      const eRight = errMap.get(`${bestDx + 1},${bestDy}`) ?? bestErr;
      const eUp = errMap.get(`${bestDx},${bestDy - 1}`) ?? bestErr;
      const eDown = errMap.get(`${bestDx},${bestDy + 1}`) ?? bestErr;

      const subX = parabolicOffset(eLeft, bestErr, eRight);
      const subY = parabolicOffset(eUp, bestErr, eDown);

      return { bestDx, bestDy, subX, subY, bestErr, zeroErr };
    };

    const midX = Math.floor(w / 2);
    const left = evalRegion(padX, midX - 2);
    const right = evalRegion(midX + 2, w - padX);

    this.prevLuma = curr;

    const dxL = left.bestDx + left.subX;
    const dyL = left.bestDy + left.subY;
    const dxR = right.bestDx + right.subX;
    const dyR = right.bestDy + right.subY;

    // Confidence based on improvement over zero shift & left/right agreement
    const avgZero = (left.zeroErr + right.zeroErr) * 0.5;
    const avgBest = (left.bestErr + right.bestErr) * 0.5;
    const improvement = Math.max(0, avgZero - avgBest);
    const agreement = Math.max(0, 1 - Math.abs(dxL - dxR) / 2.2);

    // Reject noisy dark scenes or sudden scene cuts
    if (avgBest > 32) {
      return empty;
    }

    const dx = (dxL + dxR) * 0.5;
    const dy = (dyL + dyR) * 0.5;

    // Subtle deadband suppresses sensor shot-noise shimmer when camera is resting on a tripod
    const cleanDx = Math.abs(dx) < 0.08 ? 0 : dx;
    const cleanDy = Math.abs(dy) < 0.08 ? 0 : dy;

    // Micro roll estimate from vertical delta difference between left & right zones
    const baselineX = w * 0.42;
    const dRollRad = Math.max(-0.025, Math.min(0.025, Math.atan2(dyR - dyL, baselineX)));

    const confidence = Math.max(0, Math.min(1, (improvement / 1.8 + 0.35) * (0.45 + 0.55 * agreement)));

    return {
      dx: cleanDx / w,
      dy: cleanDy / h,
      dRollRad: agreement > 0.45 ? dRollRad : 0,
      confidence,
    };
  }

  public resetStabilizer(): void {
    this.prevLuma = null;
    this.smoothX = 0;
    this.smoothY = 0;
    this.smoothAngle = 0;
    this.opticalAccumX = 0;
    this.opticalAccumY = 0;
    this.opticalAccumRoll = 0;
    this.velX = 0;
    this.velY = 0;
    this.panBiasX = 0;
    this.panBiasY = 0;
    this.lastRenderTimeMs = 0;
  }

  /**
   * Softly re-centers stabilizer momentum when starting a recording so the first
   * video frame never jumps abruptly.
   */
  public prepareForRecording(): void {
    this.panBiasX = 0;
    this.panBiasY = 0;
    this.velX = 0;
    this.velY = 0;
    this.opticalAccumX *= 0.25;
    this.opticalAccumY *= 0.25;
    this.opticalAccumRoll *= 0.25;
  }

  public render(
    source: HTMLVideoElement | HTMLCanvasElement,
    sourceWidth: number,
    sourceHeight: number,
    params: RenderParams
  ): void {
    if (sourceWidth <= 0 || sourceHeight <= 0) return;

    const nowMs = performance.now();
    const dt =
      this.lastRenderTimeMs > 0
        ? Math.max(0.008, Math.min(0.05, (nowMs - this.lastRenderTimeMs) / 1000))
        : 1 / 60;
    this.lastRenderTimeMs = nowMs;

    const strength = Math.max(0, Math.min(1, params.stabilizationStrength / 100));
    const isAction = params.stabilization === 'action';
    const isStandard = params.stabilization === 'standard';

    // Leaner overscan on 0.6x Ultra-Wide in Standard mode to preserve wide perspective
    const baseMargin = isAction
      ? 0.068 + strength * 0.02
      : isStandard
        ? params.isUltrawide
          ? 0.028 + strength * 0.012
          : 0.036 + strength * 0.016
        : 0.0;

    // Extra margin when horizon lock counter-rotates the frame
    const rotExtra =
      params.stabilization !== 'off' && params.horizonLock
        ? isAction
          ? 0.045
          : 0.018
        : 0.0;

    const baseCrop =
      params.stabilization === 'off' ? 1.0 : 1.0 + baseMargin * 2.0 + rotExtra;

    let targetX = 0;
    let targetY = 0;
    let targetAngle = 0;
    let sourceTag: StabilizationTelemetry['source'] = 'none';

    if (params.stabilization !== 'off') {
      const searchRadius = isAction ? 5 : 4;
      const est = this.estimateOpticalMotion(source, searchRadius);

      // Adaptive velocity-aware high-pass: lets deliberate smooth pans glide through
      // while locking down rapid footsteps & handheld tremor
      const followRate = isAction
        ? 0.07 + (1 - strength) * 0.09
        : 0.14 + (1 - strength) * 0.14;
      const decay = Math.exp(-dt * followRate * 60 * 0.16);

      // Track sustained pan bias so steady pans don't drift into the overscan edge
      this.panBiasX += (est.dx - this.panBiasX) * (1 - Math.exp(-dt * 4.2));
      this.panBiasY += (est.dy - this.panBiasY) * (1 - Math.exp(-dt * 4.2));

      const highPassDx = est.dx - this.panBiasX * (isAction ? 0.35 : 0.58);
      const highPassDy = est.dy - this.panBiasY * (isAction ? 0.35 : 0.58);

      const gain = (isAction ? 0.92 : 0.72) * (0.55 + strength * 0.65) * Math.max(0.25, est.confidence);
      this.opticalAccumX = softLimit(this.opticalAccumX * decay - highPassDx * gain, baseMargin * 0.92);
      this.opticalAccumY = softLimit(this.opticalAccumY * decay - highPassDy * gain, baseMargin * 0.92);

      // Smooth micro-roll stabilization even on devices without hardware gyro
      this.opticalAccumRoll = Math.max(
        -0.08,
        Math.min(0.08, this.opticalAccumRoll * Math.exp(-dt * 2.8) - est.dRollRad * (0.5 + strength * 0.5))
      );

      if (params.hasGyroData) {
        const gyroWeight = (isAction ? 0.88 : 0.55) * (0.5 + strength * 0.65);
        targetX = softLimit(
          params.gyroShiftX * baseMargin * gyroWeight + this.opticalAccumX * 0.52,
          baseMargin
        );
        targetY = softLimit(
          params.gyroShiftY * baseMargin * gyroWeight + this.opticalAccumY * 0.52,
          baseMargin
        );

        if (params.horizonLock) {
          const maxRollRad = isAction ? 0.16 : 0.065;
          targetAngle = Math.max(
            -maxRollRad,
            Math.min(maxRollRad, params.gyroRollRad * (isAction ? 0.95 : 0.58) + this.opticalAccumRoll * 0.35)
          );
        }
        sourceTag = params.nativeStabilizationActive ? 'hybrid' : 'gyro';
      } else {
        targetX = this.opticalAccumX;
        targetY = this.opticalAccumY;
        if (params.horizonLock) {
          const maxRollRad = isAction ? 0.09 : 0.04;
          targetAngle = Math.max(-maxRollRad, Math.min(maxRollRad, this.opticalAccumRoll));
        }
        sourceTag = params.nativeStabilizationActive ? 'native' : 'optical';
      }
    }

    // Critically-damped spring filter (dt-independent across 24/30/60/120Hz)
    const omega = isAction ? 18 + strength * 10 : 14 + strength * 8;
    const damp = 1.0 - Math.exp(-omega * dt);
    const ax = (targetX - this.smoothX) * omega * omega;
    const ay = (targetY - this.smoothY) * omega * omega;

    this.velX = (this.velX + ax * dt) * Math.exp(-2 * omega * dt * 0.92);
    this.velY = (this.velY + ay * dt) * Math.exp(-2 * omega * dt * 0.92);

    this.smoothX += this.velX * dt + (targetX - this.smoothX) * damp * 0.55;
    this.smoothY += this.velY * dt + (targetY - this.smoothY) * damp * 0.55;
    this.smoothAngle += (targetAngle - this.smoothAngle) * Math.min(1, damp * 0.72);

    const clampedX = softLimit(this.smoothX, baseMargin);
    const clampedY = softLimit(this.smoothY, baseMargin);

    this.telemetry = {
      shiftX: clampedX * this.canvas.width,
      shiftY: clampedY * this.canvas.height,
      angleDeg: (this.smoothAngle * 180) / Math.PI,
      horizonDeg: params.horizonDeg,
      isLevel: Math.abs(params.horizonDeg) <= 1.2,
      source: sourceTag,
    };

    if (this.gl && this.program && this.texture) {
      const gl = this.gl;
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.useProgram(this.program);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

      const toneNorm = params.toneAdjust / 50;
      const warmthNorm = params.warmthAdjust / 50;

      const finalContrast = params.style.contrast - toneNorm * 0.12;
      const finalShadows = params.style.shadows + toneNorm * 0.18;
      const finalWarmth = warmthNorm * 0.55 + (params.style.defaultWarmth / 50) * 0.35;
      const portraitStrength = params.mode === 'portrait' ? 1.0 : 0.0;
      const nightBoost = params.mode === 'night' ? 0.62 : 0.0;
      const cinemaFade = params.mode === 'cinema' ? Math.max(params.style.fade, 0.045) : params.style.fade;

      gl.uniform1i(this.uniforms.u_image, 0);
      gl.uniform2f(this.uniforms.u_resolution, this.canvas.width, this.canvas.height);
      gl.uniform2f(this.uniforms.u_videoSize, sourceWidth, sourceHeight);
      gl.uniform2f(this.uniforms.u_stabilizeOffset, clampedX, clampedY);
      gl.uniform1f(this.uniforms.u_stabilizeAngle, this.smoothAngle);
      gl.uniform1f(this.uniforms.u_cropScale, baseCrop * Math.max(1, params.digitalZoom));
      gl.uniform1f(this.uniforms.u_mirror, params.mirror ? 1.0 : 0.0);

      gl.uniform1f(this.uniforms.u_exposure, params.exposureEV * 0.72);
      gl.uniform1f(this.uniforms.u_contrast, finalContrast);
      gl.uniform1f(this.uniforms.u_saturation, params.style.saturation);
      gl.uniform1f(this.uniforms.u_vibrance, params.style.vibrance);
      gl.uniform1f(this.uniforms.u_highlights, params.style.highlights);
      gl.uniform1f(this.uniforms.u_shadows, finalShadows);
      gl.uniform1f(this.uniforms.u_warmth, finalWarmth);
      gl.uniform1f(this.uniforms.u_fade, cinemaFade);
      gl.uniform1f(this.uniforms.u_grayscale, params.style.grayscale);
      gl.uniform1f(this.uniforms.u_splitWarm, params.style.splitWarm);
      gl.uniform1f(this.uniforms.u_splitCool, params.style.splitCool);
      gl.uniform1f(this.uniforms.u_compareRaw, params.compareRaw ? 1.0 : 0.0);
      gl.uniform1f(this.uniforms.u_portraitStrength, portraitStrength);
      gl.uniform1f(this.uniforms.u_nightBoost, nightBoost);
      gl.uniform2f(this.uniforms.u_focusPoint, params.focusX, params.focusY);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return;
    }

    // Fallback 2D renderer
    if (this.ctx2d) {
      const ctx = this.ctx2d;
      const cw = this.canvas.width;
      const ch = this.canvas.height;
      ctx.save();
      ctx.clearRect(0, 0, cw, ch);
      ctx.translate(cw / 2, ch / 2);
      if (params.mirror) ctx.scale(-1, 1);
      ctx.rotate(this.smoothAngle);
      const scale = baseCrop * Math.max(1, params.digitalZoom);
      const videoAspect = sourceWidth / sourceHeight;
      const canvasAspect = cw / ch;
      let dw = cw * scale;
      let dh = ch * scale;
      if (canvasAspect > videoAspect) {
        dh = dw / videoAspect;
      } else {
        dw = dh * videoAspect;
      }
      ctx.drawImage(source, -dw / 2 + clampedX * cw, -dh / 2 + clampedY * ch, dw, dh);
      ctx.restore();
    }
  }

  public dispose(): void {
    if (this.gl) {
      if (this.texture) this.gl.deleteTexture(this.texture);
      if (this.program) this.gl.deleteProgram(this.program);
      this.gl = null;
      this.program = null;
      this.texture = null;
    }
  }
}

/**
 * Generates a subtle optical calibration studio frame when a device has no physical webcam.
 */
export function drawCalibrationFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number
): void {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#14171d');
  bg.addColorStop(0.5, '#1e222b');
  bg.addColorStop(1, '#0e1014');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const driftX = Math.sin(timeSec * 3.1) * 14 + Math.cos(timeSec * 5.7) * 6;
  const driftY = Math.cos(timeSec * 2.6) * 10 + Math.sin(timeSec * 4.9) * 5;

  ctx.save();
  ctx.translate(width / 2 + driftX, height / 2 + driftY);

  const key = ctx.createRadialGradient(-width * 0.14, -height * 0.12, 10, -width * 0.14, -height * 0.12, width * 0.34);
  key.addColorStop(0, 'rgba(255, 224, 184, 0.92)');
  key.addColorStop(0.42, 'rgba(218, 152, 108, 0.52)');
  key.addColorStop(1, 'rgba(218, 152, 108, 0)');
  ctx.fillStyle = key;
  ctx.beginPath();
  ctx.arc(-width * 0.14, -height * 0.12, width * 0.34, 0, Math.PI * 2);
  ctx.fill();

  const rim = ctx.createRadialGradient(width * 0.18, height * 0.12, 10, width * 0.18, height * 0.12, width * 0.36);
  rim.addColorStop(0, 'rgba(130, 198, 224, 0.72)');
  rim.addColorStop(0.48, 'rgba(42, 92, 128, 0.38)');
  rim.addColorStop(1, 'rgba(42, 92, 128, 0)');
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(width * 0.18, height * 0.12, width * 0.36, 0, Math.PI * 2);
  ctx.fill();

  const cardW = Math.min(width * 0.44, 420);
  const cardH = cardW * 0.56;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-cardW / 2, -cardH / 2, cardW, cardH);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.beginPath();
  ctx.arc(0, 0, Math.min(cardW, cardH) * 0.24, 0, Math.PI * 2);
  ctx.stroke();

  const swatches = [
    '#e0b494',
    '#b87e5d',
    '#7a9e9f',
    '#c85a53',
    '#e8b95c',
    '#4c6d92',
  ];
  const swW = (cardW - 40) / swatches.length;
  swatches.forEach((hex, idx) => {
    ctx.fillStyle = hex;
    ctx.fillRect(-cardW / 2 + 20 + idx * swW + 3, cardH / 2 - 30, swW - 6, 14);
  });

  for (let i = 0; i < 8; i++) {
    const v = Math.round((i / 7) * 245);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    const rw = (cardW - 40) / 8;
    ctx.fillRect(-cardW / 2 + 20 + i * rw + 2, -cardH / 2 + 16, rw - 4, 10);
  }

  ctx.restore();
}
