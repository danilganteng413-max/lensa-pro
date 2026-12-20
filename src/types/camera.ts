export type CameraMode = 'timelapse' | 'video' | 'cinema' | 'photo' | 'portrait' | 'night';

export type FlashMode = 'off' | 'on' | 'auto';

export type StabilizationMode = 'off' | 'standard' | 'action';

export type AspectRatioOption = '4:3' | '16:9' | '1:1';

export type ResolutionPresetId = '720p30' | '1080p30' | '1080p60' | '4k30' | '4k60';

export type ToneStyleId =
  | 'standard'
  | 'rich_contrast'
  | 'vibrant'
  | 'warm'
  | 'cool'
  | 'cinema'
  | 'noir';

export interface ToneStyle {
  id: ToneStyleId;
  name: string;
  shortName: string;
  description: string;
  defaultTone: number; // -50 to 50
  defaultWarmth: number; // -50 to 50
  contrast: number;
  saturation: number;
  vibrance: number;
  highlights: number;
  shadows: number;
  fade: number;
  grayscale: number;
  splitWarm: number;
  splitCool: number;
  swatchGradient: string;
}

export interface ResolutionPreset {
  id: ResolutionPresetId;
  label: string;
  shortRes: string;
  fpsLabel: string;
  width: number;
  height: number;
  fps: number;
  bitrate: number;
}

export interface DetectedLens {
  deviceId: string;
  label: string;
  facing: 'environment' | 'user' | 'unknown';
  role: 'ultrawide' | 'wide' | 'telephoto' | 'front' | 'external';
  suggestedZoomLabel: string;
  isCandidateUltrawide?: boolean;
  cameraIndex?: number;
}

export interface CodecCapability {
  mimeType: string;
  label: string;
  extension: string;
  isHardwarePreferred: boolean;
}

export interface HardwareProfile {
  platformLabel: string;
  gpuVendor: string;
  gpuRenderer: string;
  hasWebGL2: boolean;
  lenses: DetectedLens[];
  activeLensLabel: string;
  activeFacing: 'environment' | 'user' | 'unknown';
  actualWidth: number;
  actualHeight: number;
  actualFps: number;
  maxWidth: number;
  maxHeight: number;
  maxFps: number;
  supportedPresets: ResolutionPresetId[];
  supportsTorch: boolean;
  supportsHardwareZoom: boolean;
  supportsHardwareUltrawideZoom: boolean;
  zoomMin: number;
  zoomMax: number;
  zoomStep: number;
  ultrawideZoomValue: number;
  ultrawideLensId: string | null;
  mainLensId: string | null;
  rearLensesCount: number;
  supportsFocusMode: string[];
  supportsExposureCompensation: boolean;
  exposureMin: number;
  exposureMax: number;
  supportsNativeStabilization: boolean;
  supportsWhiteBalanceMode: string[];
  supportsIso: boolean;
  isoRange: [number, number] | null;
  hasGyroscope: boolean;
  gyroPermissionState: 'granted' | 'denied' | 'prompt' | 'unsupported';
  bestCodec: CodecCapability;
  allCodecs: CodecCapability[];
  recommendedStabilization: StabilizationMode;
  stabilizationSummary: string;
  hardwareNotes: string[];
}

export interface FocusPoint {
  x: number; // normalized 0..1 relative to viewfinder
  y: number; // normalized 0..1 relative to viewfinder
  key: number;
}

export interface GalleryItem {
  id: string;
  kind: 'photo' | 'video';
  blob: Blob;
  thumbnailBlob?: Blob;
  mimeType: string;
  extension: string;
  createdAt: number;
  width: number;
  height: number;
  durationSec?: number;
  mode: CameraMode;
  toneStyleId: ToneStyleId;
  toneStyleName: string;
  stabilization: StabilizationMode;
  codecLabel?: string;
  lensLabel: string;
  sizeBytes: number;
}

export interface CameraSettings {
  showGrid: boolean;
  showLevel: boolean;
  mirrorFront: boolean;
  timerSec: 0 | 3 | 10;
  aspectRatio: AspectRatioOption;
  shutterSound: boolean;
  compareRaw: boolean;
  nightFrames: number;
  stabilizationStrength: number; // 0..100
  horizonLock: boolean;
}

export interface StabilizationTelemetry {
  shiftX: number; // px offset applied
  shiftY: number;
  angleDeg: number; // counter-rotation in degrees
  horizonDeg: number; // device roll angle relative to flat
  isLevel: boolean;
  source: 'native' | 'gyro' | 'optical' | 'hybrid' | 'none';
}
