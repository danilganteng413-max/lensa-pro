import type {
  CodecCapability,
  DetectedLens,
  HardwareProfile,
  ResolutionPreset,
  ResolutionPresetId,
  StabilizationMode,
  ToneStyle,
} from '../types/camera';

export const RESOLUTION_PRESETS: Record<ResolutionPresetId, ResolutionPreset> = {
  '720p30': {
    id: '720p30',
    label: 'HD · 30 fps',
    shortRes: 'HD',
    fpsLabel: '30',
    width: 1280,
    height: 720,
    fps: 30,
    bitrate: 6_000_000,
  },
  '1080p30': {
    id: '1080p30',
    label: 'HD · 30 fps',
    shortRes: 'HD',
    fpsLabel: '30',
    width: 1920,
    height: 1080,
    fps: 30,
    bitrate: 10_000_000,
  },
  '1080p60': {
    id: '1080p60',
    label: 'HD · 60 fps',
    shortRes: 'HD',
    fpsLabel: '60',
    width: 1920,
    height: 1080,
    fps: 60,
    bitrate: 16_000_000,
  },
  '4k30': {
    id: '4k30',
    label: '4K · 30 fps',
    shortRes: '4K',
    fpsLabel: '30',
    width: 3840,
    height: 2160,
    fps: 30,
    bitrate: 24_000_000,
  },
  '4k60': {
    id: '4k60',
    label: '4K · 60 fps',
    shortRes: '4K',
    fpsLabel: '60',
    width: 3840,
    height: 2160,
    fps: 60,
    bitrate: 36_000_000,
  },
};

export const TONE_STYLES: ToneStyle[] = [
  {
    id: 'standard',
    name: 'Standar',
    shortName: 'Standar',
    description: 'Warna natural ala iPhone dengan sorotan lembut dan kulit seimbang.',
    defaultTone: 0,
    defaultWarmth: 0,
    contrast: 1.07,
    saturation: 1.05,
    vibrance: 0.14,
    highlights: -0.06,
    shadows: 0.08,
    fade: 0.0,
    grayscale: 0.0,
    splitWarm: 0.05,
    splitCool: 0.03,
    swatchGradient: 'linear-gradient(135deg, #d7d2c8 0%, #8f969c 55%, #2f3136 100%)',
  },
  {
    id: 'rich_contrast',
    name: 'Kontras Kaya',
    shortName: 'Kaya',
    description: 'Bayangan lebih dalam dan warna tegas tanpa menghilangkan detail terang.',
    defaultTone: -18,
    defaultWarmth: 4,
    contrast: 1.19,
    saturation: 1.1,
    vibrance: 0.18,
    highlights: -0.1,
    shadows: -0.05,
    fade: 0.0,
    grayscale: 0.0,
    splitWarm: 0.06,
    splitCool: 0.05,
    swatchGradient: 'linear-gradient(135deg, #f0c9a3 0%, #5c4b42 52%, #131316 100%)',
  },
  {
    id: 'vibrant',
    name: 'Cerah',
    shortName: 'Cerah',
    description: 'Kecerahan dan vibransi hidup sambil menjaga rona kulit tetap alami.',
    defaultTone: 10,
    defaultWarmth: 6,
    contrast: 1.1,
    saturation: 1.16,
    vibrance: 0.34,
    highlights: -0.04,
    shadows: 0.14,
    fade: 0.0,
    grayscale: 0.0,
    splitWarm: 0.08,
    splitCool: 0.02,
    swatchGradient: 'linear-gradient(135deg, #ffce7a 0%, #5ca89a 52%, #24455d 100%)',
  },
  {
    id: 'warm',
    name: 'Hangat',
    shortName: 'Hangat',
    description: 'Nuansa emas lembut seperti cahaya sore hari dengan bayangan amber.',
    defaultTone: 6,
    defaultWarmth: 24,
    contrast: 1.06,
    saturation: 1.06,
    vibrance: 0.16,
    highlights: -0.03,
    shadows: 0.1,
    fade: 0.015,
    grayscale: 0.0,
    splitWarm: 0.18,
    splitCool: -0.04,
    swatchGradient: 'linear-gradient(135deg, #ffd89b 0%, #c68642 55%, #3c291d 100%)',
  },
  {
    id: 'cool',
    name: 'Sejuk',
    shortName: 'Sejuk',
    description: 'Highlight bersih kebiruan dengan nuansa modern yang tenang.',
    defaultTone: 2,
    defaultWarmth: -22,
    contrast: 1.08,
    saturation: 0.98,
    vibrance: 0.1,
    highlights: -0.07,
    shadows: 0.06,
    fade: 0.01,
    grayscale: 0.0,
    splitWarm: -0.05,
    splitCool: 0.18,
    swatchGradient: 'linear-gradient(135deg, #dce9f5 0%, #6f8fa8 55%, #1d2833 100%)',
  },
  {
    id: 'cinema',
    name: 'Sinema',
    shortName: 'Sinema',
    description: 'Kurva film halus ala Dolby Vision dengan bayangan teal dan highlight hangat.',
    defaultTone: -8,
    defaultWarmth: 8,
    contrast: 1.14,
    saturation: 0.92,
    vibrance: 0.15,
    highlights: -0.14,
    shadows: 0.12,
    fade: 0.04,
    grayscale: 0.0,
    splitWarm: 0.16,
    splitCool: 0.16,
    swatchGradient: 'linear-gradient(135deg, #f3cfa4 0%, #4d7c7e 56%, #141c21 100%)',
  },
  {
    id: 'noir',
    name: 'Monokrom',
    shortName: 'Noir',
    description: 'Hitam putih silver klasik dengan kontras dramatis dan gradasi halus.',
    defaultTone: -12,
    defaultWarmth: 0,
    contrast: 1.24,
    saturation: 0.0,
    vibrance: 0.0,
    highlights: -0.05,
    shadows: -0.02,
    fade: 0.02,
    grayscale: 1.0,
    splitWarm: 0.02,
    splitCool: 0.02,
    swatchGradient: 'linear-gradient(135deg, #f2f2f2 0%, #7d7d82 52%, #0e0e10 100%)',
  },
];

export function getToneStyle(id: string): ToneStyle {
  return TONE_STYLES.find((style) => style.id === id) ?? TONE_STYLES[0];
}

export function detectGpuInfo(): { vendor: string; renderer: string; hasWebGL2: boolean } {
  const canvas = document.createElement('canvas');
  let gl: WebGL2RenderingContext | WebGLRenderingContext | null = null;
  let hasWebGL2 = false;

  try {
    gl = canvas.getContext('webgl2', { powerPreference: 'high-performance' });
    if (gl) {
      hasWebGL2 = true;
    } else {
      gl = canvas.getContext('webgl', { powerPreference: 'high-performance' });
    }
  } catch {
    gl = null;
  }

  if (!gl) {
    return {
      vendor: 'CPU Fallback',
      renderer: 'Canvas 2D Software',
      hasWebGL2: false,
    };
  }

  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  let vendor = String(gl.getParameter(gl.VENDOR) || 'GPU');
  let renderer = String(gl.getParameter(gl.RENDERER) || 'WebGL Graphics');

  if (ext) {
    const rawVendor = gl.getParameter(ext.UNMASKED_VENDOR_WEBGL);
    const rawRenderer = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    if (rawVendor) vendor = String(rawVendor);
    if (rawRenderer) renderer = String(rawRenderer);
  }

  // Clean ANGLE wrapper strings on desktop browsers so it reads naturally
  renderer = renderer.replace(/^ANGLE \((.*)\)$/, '$1').replace(/Direct3D11.*$/, '').trim();
  if (renderer.length > 56) {
    renderer = `${renderer.slice(0, 56)}…`;
  }

  return { vendor, renderer, hasWebGL2 };
}

export function detectPlatformLabel(): string {
  const ua = navigator.userAgent || '';
  if (/iPhone/i.test(ua)) return 'iPhone (iOS)';
  if (/iPad/i.test(ua)) return 'iPad (iPadOS)';
  if (/Android/i.test(ua)) return 'Android Device';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac Desktop';
  if (/Windows/i.test(ua)) return 'Windows PC';
  if (/Linux/i.test(ua)) return 'Linux Workstation';
  return 'Perangkat Browser';
}

export function probeVideoCodecs(): CodecCapability[] {
  if (typeof MediaRecorder === 'undefined') {
    return [];
  }

  const candidates: CodecCapability[] = [
    {
      mimeType: 'video/mp4;codecs=hvc1',
      label: 'HEVC / H.265 (MP4)',
      extension: 'mp4',
      isHardwarePreferred: true,
    },
    {
      mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      label: 'H.264 Hardware (MP4)',
      extension: 'mp4',
      isHardwarePreferred: true,
    },
    {
      mimeType: 'video/mp4;codecs=avc1',
      label: 'H.264 (MP4)',
      extension: 'mp4',
      isHardwarePreferred: true,
    },
    {
      mimeType: 'video/mp4',
      label: 'MP4 Default',
      extension: 'mp4',
      isHardwarePreferred: true,
    },
    {
      mimeType: 'video/webm;codecs=vp9,opus',
      label: 'VP9 Hardware (WebM)',
      extension: 'webm',
      isHardwarePreferred: true,
    },
    {
      mimeType: 'video/webm;codecs=vp9',
      label: 'VP9 (WebM)',
      extension: 'webm',
      isHardwarePreferred: true,
    },
    {
      mimeType: 'video/webm;codecs=vp8,opus',
      label: 'VP8 (WebM)',
      extension: 'webm',
      isHardwarePreferred: false,
    },
    {
      mimeType: 'video/webm',
      label: 'WebM Default',
      extension: 'webm',
      isHardwarePreferred: false,
    },
  ];

  return candidates.filter((candidate) => {
    try {
      return MediaRecorder.isTypeSupported(candidate.mimeType);
    } catch {
      return false;
    }
  });
}

function classifyLens(label: string, index: number): Omit<DetectedLens, 'deviceId'> {
  const lower = label.toLowerCase();
  const camera2Match = lower.match(/camera2?\s*(\d+)/i);
  const cameraIndex = camera2Match ? Number(camera2Match[1]) : undefined;

  if (
    lower.includes('front') ||
    lower.includes('user') ||
    lower.includes('selfie') ||
    lower.includes('facetime') ||
    lower.includes('truedepth')
  ) {
    return {
      label: label || `Kamera Depan ${index + 1}`,
      facing: 'user',
      role: 'front',
      suggestedZoomLabel: '1×',
      isCandidateUltrawide: false,
      cameraIndex,
    };
  }

  // Explicit Ultra-Wide labels across Android (0.6x/0.5x Xiaomi, Oppo, Vivo, Realme, Samsung) and iOS
  if (
    lower.includes('ultra') ||
    lower.includes('0.6') ||
    lower.includes('0,6') ||
    lower.includes('0.5') ||
    lower.includes('0,5') ||
    lower.includes('super wide') ||
    lower.includes('superwide') ||
    lower.includes('wide-angle') ||
    lower.includes('wide angle') ||
    lower.includes('fisheye') ||
    (lower.includes('dual wide') && !lower.includes('triple'))
  ) {
    const is06 = lower.includes('0.6') || lower.includes('0,6');
    return {
      label: label || (is06 ? 'Ultra Wide (0.6×)' : 'Ultra Wide'),
      facing: 'environment',
      role: 'ultrawide',
      suggestedZoomLabel: is06 ? '0.6×' : '0.6×',
      isCandidateUltrawide: true,
      cameraIndex,
    };
  }

  if (lower.includes('tele') || lower.includes('periscope')) {
    return {
      label: label || 'Telephoto',
      facing: 'environment',
      role: 'telephoto',
      suggestedZoomLabel: '3×',
      isCandidateUltrawide: false,
      cameraIndex,
    };
  }

  // Virtual multi-lens iOS camera ("Back Triple Camera" / "Back Dual Wide Camera")
  if (lower.includes('triple camera') || lower.includes('dual wide camera')) {
    return {
      label: label || 'Kamera Utama (Multi-Lensa)',
      facing: 'environment',
      role: 'wide',
      suggestedZoomLabel: '1×',
      isCandidateUltrawide: true,
      cameraIndex,
    };
  }

  if (lower.includes('back') || lower.includes('rear') || lower.includes('environment')) {
    // On Android Chrome, camera2 0 is almost always main 1x, while camera2 2/3/4 are aux (often 0.5x ultrawide)
    const isSecondaryRear =
      typeof cameraIndex === 'number' && cameraIndex >= 2;
    return {
      label: label || `Kamera Belakang ${index + 1}`,
      facing: 'environment',
      role: 'wide',
      suggestedZoomLabel: isSecondaryRear ? '0.6×?' : '1×',
      isCandidateUltrawide: isSecondaryRear,
      cameraIndex,
    };
  }

  return {
    label: label || `Kamera ${index + 1}`,
    facing: 'unknown',
    role: 'external',
    suggestedZoomLabel: '1×',
    isCandidateUltrawide: false,
    cameraIndex,
  };
}

export async function enumerateCameraLenses(): Promise<DetectedLens[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  const devices = await navigator.mediaDevices.enumerateDevices();
  const videoInputs = devices.filter((d) => d.kind === 'videoinput');
  const raw = videoInputs.map((device, index) => ({
    deviceId: device.deviceId,
    ...classifyLens(device.label, index),
  }));

  // Smart fallback: if there are >= 2 rear cameras and NONE was explicitly named "ultra",
  // mark non-primary rear lenses (prefer camera2 index 2, or 2nd rear lens) as candidate ultrawide.
  const rear = raw.filter((l) => l.facing === 'environment');
  const hasExplicitUltra = rear.some((l) => l.role === 'ultrawide');
  if (rear.length >= 2 && !hasExplicitUltra) {
    const primaryRear =
      rear.find((l) => l.cameraIndex === 0) ??
      rear.find((l) => l.label.toLowerCase().includes('back camera')) ??
      rear[0];

    rear.forEach((lens) => {
      if (lens.deviceId !== primaryRear.deviceId && lens.role !== 'telephoto') {
        lens.isCandidateUltrawide = true;
      }
    });
  }

  return raw;
}

export function resolveUltrawideAndMainLenses(
  lenses: DetectedLens[],
  savedUltrawideId?: string | null
): { ultrawideLensId: string | null; mainLensId: string | null; rearLensesCount: number } {
  const rear = lenses.filter((l) => l.facing === 'environment');
  if (rear.length === 0) {
    return { ultrawideLensId: null, mainLensId: null, rearLensesCount: 0 };
  }

  // Pick main 1x rear camera (camera2 0, or explicit wide camera not labeled ultra)
  const main =
    rear.find((l) => l.cameraIndex === 0) ??
    rear.find((l) => l.role === 'wide' && !l.label.toLowerCase().includes('ultra')) ??
    rear.find((l) => l.role !== 'ultrawide' && l.role !== 'telephoto') ??
    rear[0];

  // Respect user-pinned 0.5x lens if it still exists
  if (savedUltrawideId && rear.some((l) => l.deviceId === savedUltrawideId)) {
    return {
      ultrawideLensId: savedUltrawideId,
      mainLensId: main.deviceId,
      rearLensesCount: rear.length,
    };
  }

  // Priority 1: explicit "ultra" / "0.5" rear camera
  const explicitUltra = rear.find((l) => l.role === 'ultrawide');
  if (explicitUltra) {
    return {
      ultrawideLensId: explicitUltra.deviceId,
      mainLensId: main.deviceId,
      rearLensesCount: rear.length,
    };
  }

  // Priority 2: Android Chrome camera2 2 (most common physical 0.5x ID on Samsung/Xiaomi/Pixel/Oppo/Vivo)
  const cam2 = rear.find((l) => l.cameraIndex === 2 && l.deviceId !== main.deviceId);
  if (cam2) {
    return {
      ultrawideLensId: cam2.deviceId,
      mainLensId: main.deviceId,
      rearLensesCount: rear.length,
    };
  }

  // Priority 3: Any other secondary rear camera candidate
  const secondary = rear.find(
    (l) => l.deviceId !== main.deviceId && l.role !== 'telephoto' && l.isCandidateUltrawide
  );
  if (secondary) {
    return {
      ultrawideLensId: secondary.deviceId,
      mainLensId: main.deviceId,
      rearLensesCount: rear.length,
    };
  }

  // Priority 4: If multiple rear cameras exist, pick the second one as candidate
  const fallbackSecond = rear.find((l) => l.deviceId !== main.deviceId);
  return {
    ultrawideLensId: fallbackSecond ? fallbackSecond.deviceId : null,
    mainLensId: main.deviceId,
    rearLensesCount: rear.length,
  };
}

export interface ProbedRearLensResult {
  deviceId: string;
  label: string;
  maxWidth: number;
  maxHeight: number;
  zoomMin: number;
  zoomMax: number;
  supportsFocus: boolean;
  supportsTorch: boolean;
  scoreUltrawide: number;
  note: string;
  previewDataUrl?: string;
}

function captureTempFrame(video: HTMLVideoElement): string | undefined {
  if (video.videoWidth === 0 || video.videoHeight === 0) return undefined;
  try {
    const c = document.createElement('canvas');
    c.width = 240;
    c.height = Math.round((240 * video.videoHeight) / video.videoWidth);
    const ctx = c.getContext('2d');
    if (!ctx) return undefined;
    ctx.drawImage(video, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.72);
  } catch {
    return undefined;
  }
}

/**
 * Opens each rear camera with minimal non-conflicting constraints so Android/iOS
 * drivers never silently fall back to camera2 0, captures a quick live snapshot
 * so the user can visually compare the actual field of view, and reads real capabilities.
 */
export async function probeRearLensCapabilities(
  lenses: DetectedLens[],
  capturePreview = false
): Promise<ProbedRearLensResult[]> {
  const rear = lenses.filter((l) => l.facing !== 'user');
  const targets = rear.length > 0 ? rear : lenses;
  const results: ProbedRearLensResult[] = [];

  for (const lens of targets) {
    let tempStream: MediaStream | null = null;
    try {
      tempStream = await navigator.mediaDevices.getUserMedia({
        video: {
          deviceId: { exact: lens.deviceId },
        },
        audio: false,
      });
      const track = tempStream.getVideoTracks()[0];
      const cap = (track?.getCapabilities ? track.getCapabilities() : {}) as Record<
        string,
        unknown
      >;
      const wCap = cap.width as { max?: number } | undefined;
      const hCap = cap.height as { max?: number } | undefined;
      const zCap = cap.zoom as { min?: number; max?: number } | undefined;
      const focusModes = Array.isArray(cap.focusMode) ? (cap.focusMode as string[]) : [];

      const maxWidth = typeof wCap?.max === 'number' ? wCap.max : 1280;
      const maxHeight = typeof hCap?.max === 'number' ? hCap.max : 720;
      const zoomMin = typeof zCap?.min === 'number' ? zCap.min : 1;
      const zoomMax = typeof zCap?.max === 'number' ? zCap.max : 1;
      const supportsFocus = focusModes.includes('continuous') || focusModes.includes('single-shot');
      const supportsTorch = Boolean(cap.torch);

      let previewDataUrl: string | undefined;
      if (capturePreview) {
        const tempVideo = document.createElement('video');
        tempVideo.muted = true;
        tempVideo.playsInline = true;
        tempVideo.srcObject = tempStream;
        await tempVideo.play().catch(() => {});
        await new Promise((r) => window.setTimeout(r, 260));
        previewDataUrl = captureTempFrame(tempVideo);
        tempVideo.srcObject = null;
      }

      let score = 0;
      const lower = lens.label.toLowerCase();
      const notes: string[] = [];

      if (
        lower.includes('ultra') ||
        lower.includes('0.6') ||
        lower.includes('0,6') ||
        lower.includes('0.5') ||
        lower.includes('0,5')
      ) {
        score += 120;
        notes.push('Label Ultra-Wide');
      }
      if (zoomMin <= 0.72) {
        score += 100;
        notes.push(`Zoom min ${zoomMin.toFixed(1)}×`);
      } else {
        notes.push(`Zoom min ${zoomMin.toFixed(1)}×`);
      }
      if (lens.cameraIndex === 2) {
        score += 35;
      } else if (lens.cameraIndex === 3) {
        score += 30;
      }
      if (maxWidth >= 1920) {
        score += 18;
      }
      if (!supportsFocus && maxWidth >= 1920) {
        score += 15;
        notes.push('Fixed Focus');
      }
      if (supportsTorch && zoomMin >= 1 && !lower.includes('ultra')) {
        score -= 10;
      }
      if (lens.role === 'telephoto') {
        score -= 50;
      }
      if (lens.cameraIndex === 0 && zoomMin >= 1) {
        score -= 40;
        notes.push('Lensa Utama 1×');
      }

      notes.push(`${maxWidth}×${maxHeight}`);

      results.push({
        deviceId: lens.deviceId,
        label: lens.label,
        maxWidth,
        maxHeight,
        zoomMin,
        zoomMax,
        supportsFocus,
        supportsTorch,
        scoreUltrawide: score,
        note: notes.join(' · '),
        previewDataUrl,
      });
    } catch {
      // Skip inaccessible lens cleanly
    } finally {
      if (tempStream) {
        tempStream.getTracks().forEach((t) => t.stop());
      }
    }
  }

  results.sort((a, b) => b.scoreUltrawide - a.scoreUltrawide);
  return results;
}

export function detectGyroSupport(): {
  hasGyroscope: boolean;
  permissionState: 'granted' | 'denied' | 'prompt' | 'unsupported';
} {
  const hasOrientation = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
  if (!hasOrientation) {
    return { hasGyroscope: false, permissionState: 'unsupported' };
  }

  const orientationEvent = DeviceOrientationEvent as unknown as {
    requestPermission?: () => Promise<'granted' | 'denied'>;
  };

  if (typeof orientationEvent.requestPermission === 'function') {
    return { hasGyroscope: true, permissionState: 'prompt' };
  }

  return { hasGyroscope: true, permissionState: 'granted' };
}

export async function requestGyroPermission(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
    return 'unsupported';
  }
  const orientationEvent = DeviceOrientationEvent as unknown as {
    requestPermission?: () => Promise<'granted' | 'denied'>;
  };
  if (typeof orientationEvent.requestPermission === 'function') {
    try {
      const result = await orientationEvent.requestPermission();
      return result === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }
  return 'granted';
}

export function inspectHardwareProfile(
  track: MediaStreamTrack | null,
  lenses: DetectedLens[],
  gyroState?: 'granted' | 'denied' | 'prompt' | 'unsupported',
  savedUltrawideId?: string | null
): HardwareProfile {
  const gpu = detectGpuInfo();
  const codecs = probeVideoCodecs();
  const bestCodec: CodecCapability = codecs[0] ?? {
    mimeType: 'video/webm',
    label: 'WebM Standar',
    extension: 'webm',
    isHardwarePreferred: false,
  };

  const gyro = detectGyroSupport();
  const finalGyroState = gyroState ?? gyro.permissionState;

  const settings = track?.getSettings ? (track.getSettings() as Record<string, unknown>) : {};
  const capabilities = track?.getCapabilities
    ? (track.getCapabilities() as Record<string, unknown>)
    : {};
  const supportedConstraints = navigator.mediaDevices?.getSupportedConstraints
    ? (navigator.mediaDevices.getSupportedConstraints() as Record<string, boolean>)
    : {};

  const actualWidth = typeof settings.width === 'number' ? settings.width : 0;
  const actualHeight = typeof settings.height === 'number' ? settings.height : 0;
  const actualFps = typeof settings.frameRate === 'number' ? Math.round(settings.frameRate) : 30;

  const widthCap = capabilities.width as { max?: number } | undefined;
  const heightCap = capabilities.height as { max?: number } | undefined;
  const fpsCap = capabilities.frameRate as { max?: number } | undefined;

  const maxWidth = typeof widthCap?.max === 'number' ? widthCap.max : Math.max(actualWidth, 1280);
  const maxHeight = typeof heightCap?.max === 'number' ? heightCap.max : Math.max(actualHeight, 720);
  const maxFps = typeof fpsCap?.max === 'number' ? Math.round(fpsCap.max) : Math.max(actualFps, 30);

  const supportedPresets: ResolutionPresetId[] = [];
  if (maxWidth >= 1280) supportedPresets.push('720p30');
  if (maxWidth >= 1920) supportedPresets.push('1080p30');
  if (maxWidth >= 1920 && maxFps >= 50) supportedPresets.push('1080p60');
  if (maxWidth >= 3000) supportedPresets.push('4k30');
  if (maxWidth >= 3000 && maxFps >= 50) supportedPresets.push('4k60');
  if (supportedPresets.length === 0) supportedPresets.push('720p30');

  const zoomCap = capabilities.zoom as { min?: number; max?: number; step?: number } | undefined;
  const zoomMin = typeof zoomCap?.min === 'number' ? zoomCap.min : 1;
  const zoomMax = typeof zoomCap?.max === 'number' ? zoomCap.max : 1;
  const zoomStep = typeof zoomCap?.step === 'number' ? zoomCap.step : 0.1;
  const supportsHardwareZoom = Boolean(zoomCap && (zoomMax > 1 || zoomMin < 1));
  const supportsHardwareUltrawideZoom = Boolean(zoomCap && zoomMin <= 0.72);
  const ultrawideZoomValue = supportsHardwareUltrawideZoom
    ? Number(zoomMin.toFixed(1))
    : 0.6;

  const { ultrawideLensId, mainLensId, rearLensesCount } = resolveUltrawideAndMainLenses(
    lenses,
    savedUltrawideId
  );

  const focusModeCap = Array.isArray(capabilities.focusMode)
    ? (capabilities.focusMode as string[])
    : [];

  const expCap = capabilities.exposureCompensation as { min?: number; max?: number } | undefined;
  const supportsExposureCompensation = Boolean(expCap && typeof expCap.max === 'number');

  const isoCap = capabilities.iso as { min?: number; max?: number } | undefined;
  const supportsIso = Boolean(isoCap && typeof isoCap.max === 'number');

  const wbCap = Array.isArray(capabilities.whiteBalanceMode)
    ? (capabilities.whiteBalanceMode as string[])
    : [];

  const supportsNativeStabilization = Boolean(
    supportedConstraints.imageStabilization ||
      supportedConstraints.videoStabilization ||
      'imageStabilization' in capabilities ||
      'videoStabilization' in capabilities
  );

  const facingRaw = settings.facingMode;
  const activeFacing: 'environment' | 'user' | 'unknown' =
    facingRaw === 'user' ? 'user' : facingRaw === 'environment' ? 'environment' : 'unknown';

  const activeLensLabel = track?.label || lenses[0]?.label || 'Belum terhubung';

  const recommendedStabilization: StabilizationMode =
    supportsNativeStabilization || gyro.hasGyroscope ? 'standard' : 'standard';

  const hardwareNotes: string[] = [];
  if (supportsHardwareUltrawideZoom) {
    hardwareNotes.push(
      `Driver kamera mendukung zoom ${ultrawideZoomValue.toFixed(1)}× langsung (${zoomMin.toFixed(1)}× – ${zoomMax.toFixed(1)}×).`
    );
  } else if (ultrawideLensId) {
    hardwareNotes.push(
      `Lensa fisik ${ultrawideZoomValue.toFixed(1)}× Ultra-Wide terdeteksi untuk peralihan langsung.`
    );
  }
  if (supportsNativeStabilization) {
    hardwareNotes.push('Driver kamera mendukung stabilisasi sensor native (EIS/OIS).');
  }
  if (gyro.hasGyroscope) {
    hardwareNotes.push('Sensor giroskop terdeteksi untuk kompensasi horizon real-time.');
  }
  if (gpu.hasWebGL2) {
    hardwareNotes.push(`Rendering tone & stabilisasi aktif di GPU (${gpu.renderer}).`);
  }
  if (bestCodec.isHardwarePreferred) {
    hardwareNotes.push(`Encoding video menggunakan codec ${bestCodec.label}.`);
  }

  let stabilizationSummary = 'GPU Optical Flow';
  if (supportsNativeStabilization && gyro.hasGyroscope) {
    stabilizationSummary = 'OIS/EIS Native + Gyro + GPU';
  } else if (supportsNativeStabilization) {
    stabilizationSummary = 'OIS/EIS Native + GPU';
  } else if (gyro.hasGyroscope && finalGyroState === 'granted') {
    stabilizationSummary = 'Gyroscope + Optical Flow GPU';
  } else if (gpu.hasWebGL2) {
    stabilizationSummary = 'Optical Flow GPU (Real-time)';
  }

  return {
    platformLabel: detectPlatformLabel(),
    gpuVendor: gpu.vendor,
    gpuRenderer: gpu.renderer,
    hasWebGL2: gpu.hasWebGL2,
    lenses,
    activeLensLabel,
    activeFacing,
    actualWidth,
    actualHeight,
    actualFps,
    maxWidth,
    maxHeight,
    maxFps,
    supportedPresets,
    supportsTorch: Boolean(capabilities.torch),
    supportsHardwareZoom,
    supportsHardwareUltrawideZoom,
    zoomMin,
    zoomMax,
    zoomStep,
    ultrawideZoomValue,
    ultrawideLensId,
    mainLensId,
    rearLensesCount,
    supportsFocusMode: focusModeCap,
    supportsExposureCompensation,
    exposureMin: typeof expCap?.min === 'number' ? expCap.min : -2,
    exposureMax: typeof expCap?.max === 'number' ? expCap.max : 2,
    supportsNativeStabilization,
    supportsWhiteBalanceMode: wbCap,
    supportsIso,
    isoRange: supportsIso ? [Number(isoCap?.min ?? 100), Number(isoCap?.max ?? 3200)] : null,
    hasGyroscope: gyro.hasGyroscope,
    gyroPermissionState: finalGyroState,
    bestCodec,
    allCodecs: codecs,
    recommendedStabilization,
    stabilizationSummary,
    hardwareNotes,
  };
}

export async function applyHardwareConstraint(
  track: MediaStreamTrack | null,
  constraints: Record<string, unknown>
): Promise<boolean> {
  if (!track || typeof track.applyConstraints !== 'function') return false;
  try {
    await track.applyConstraints({
      advanced: [constraints],
    } as MediaTrackConstraints);
    return true;
  } catch {
    return false;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
