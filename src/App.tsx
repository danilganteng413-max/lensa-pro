import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  Grid3X3,
  Image as ImageIcon,
  Pause,
  Play,
  RefreshCcw,
  Settings,
  SlidersHorizontal,
  Sun,
  Timer,
  Zap,
  ZapOff,
} from 'lucide-react';
import { GalleryModal } from './components/GalleryModal';
import { HardwareSheet } from './components/HardwareSheet';
import { TonePalette } from './components/TonePalette';
import type {
  CameraMode,
  CameraSettings,
  FlashMode,
  FocusPoint,
  GalleryItem,
  HardwareProfile,
  ResolutionPresetId,
  StabilizationMode,
  ToneStyle,
  ToneStyleId,
} from './types/camera';
import {
  RESOLUTION_PRESETS,
  applyHardwareConstraint,
  detectGpuInfo,
  detectGyroSupport,
  detectPlatformLabel,
  enumerateCameraLenses,
  formatDuration,
  getToneStyle,
  inspectHardwareProfile,
  probeRearLensCapabilities,
  probeVideoCodecs,
  requestGyroPermission,
} from './utils/cameraHardware';
import {
  clearGalleryItems,
  deleteGalleryItem,
  loadGalleryItems,
  saveGalleryItem,
} from './utils/galleryStore';
import { GLCameraEngine, drawCalibrationFrame } from './utils/glCameraEngine';
import { playShutterSound } from './utils/shutterSound';

const CAMERA_MODES: Array<{ id: CameraMode; label: string }> = [
  { id: 'timelapse', label: 'SELANG WAKTU' },
  { id: 'video', label: 'VIDEO' },
  { id: 'cinema', label: 'SINEMA' },
  { id: 'photo', label: 'FOTO' },
  { id: 'portrait', label: 'POTRET' },
  { id: 'night', label: 'MALAM' },
];

const DEFAULT_SETTINGS: CameraSettings = {
  showGrid: true,
  showLevel: true,
  mirrorFront: true,
  timerSec: 0,
  aspectRatio: '4:3',
  shutterSound: true,
  compareRaw: false,
  nightFrames: 4,
  stabilizationStrength: 78,
  horizonLock: true,
};

function loadSavedSettings(): CameraSettings {
  try {
    const raw = localStorage.getItem('lensa_pro_settings_v1');
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<CameraSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  // Core camera & stream refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const calibrationCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GLCameraEngine | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const rafRef = useRef<number>(0);
  const timerIntervalRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);
  const pausedTotalRef = useRef<number>(0);
  const pauseStartedRef = useRef<number>(0);
  const timelapseTickRef = useRef<number | null>(null);
  const timelapseCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Live sensor / gyro state stored in ref to prevent 60fps React re-renders
  const gyroRef = useRef({
    hasData: false,
    shiftX: 0,
    shiftY: 0,
    rollRad: 0,
    horizonDeg: 0,
    baseBeta: null as number | null,
    baseGamma: null as number | null,
  });

  // UI state
  const [cameraState, setCameraState] = useState<'idle' | 'loading' | 'live' | 'calibration' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [hardware, setHardware] = useState<HardwareProfile | null>(null);
  const [selectedLensId, setSelectedLensId] = useState<string>('');
  const [savedUltrawideId, setSavedUltrawideId] = useState<string | null>(() => {
    try {
      return localStorage.getItem('lensa_pro_ultrawide_id');
    } catch {
      return null;
    }
  });
  const [ultrawideRatio, setUltrawideRatio] = useState<0.5 | 0.6>(() => {
    try {
      const saved = localStorage.getItem('lensa_pro_ultrawide_ratio');
      return saved === '0.5' ? 0.5 : 0.6;
    } catch {
      return 0.6;
    }
  });
  const [isProbingLenses, setIsProbingLenses] = useState<boolean>(false);
  const [probedNotes, setProbedNotes] = useState<Record<string, string>>({});
  const [probedPreviews, setProbedPreviews] = useState<Record<string, string>>({});
  const [preferredFacing, setPreferredFacing] = useState<'environment' | 'user'>('environment');
  const [presetId, setPresetId] = useState<ResolutionPresetId>('1080p30');
  const [mode, setMode] = useState<CameraMode>('photo');
  const [flashMode, setFlashMode] = useState<FlashMode>('off');
  const [stabilization, setStabilization] = useState<StabilizationMode>('standard');
  const [zoom, setZoom] = useState<number>(1);
  const [exposureEV, setExposureEV] = useState<number>(0);
  const [styleId, setStyleId] = useState<ToneStyleId>('standard');
  const [toneAdjust, setToneAdjust] = useState<number>(0);
  const [warmthAdjust, setWarmthAdjust] = useState<number>(0);
  const [settings, setSettings] = useState<CameraSettings>(loadSavedSettings);

  // Overlays & controls
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [toneTrayOpen, setToneTrayOpen] = useState<boolean>(false);
  const [hardwareSheetOpen, setHardwareSheetOpen] = useState<boolean>(false);
  const [galleryOpen, setGalleryOpen] = useState<boolean>(false);
  const [selectedGalleryId, setSelectedGalleryId] = useState<string | null>(null);
  const [focusPoint, setFocusPoint] = useState<FocusPoint | null>(null);
  const [showEvSlider, setShowEvSlider] = useState<boolean>(false);
  const [shutterFlash, setShutterFlash] = useState<'none' | 'capture' | 'retina'>('none');
  const [countdown, setCountdown] = useState<number>(0);
  const [horizonDeg, setHorizonDeg] = useState<number>(0);
  const [activeStabSource, setActiveStabSource] = useState<string>('optical');
  const [toast, setToast] = useState<string | null>(null);

  // Recording state
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [recordingSec, setRecordingSec] = useState<number>(0);

  // Gallery state (IndexedDB)
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [latestThumbUrl, setLatestThumbUrl] = useState<string | null>(null);

  // Live render parameters ref so animation loop stays lock-free
  const activeStyle = useMemo(() => getToneStyle(styleId), [styleId]);
  const renderConfigRef = useRef({
    style: activeStyle,
    toneAdjust,
    warmthAdjust,
    exposureEV,
    zoom,
    mirror: false,
    mode,
    stabilization,
    stabilizationStrength: settings.stabilizationStrength,
    horizonLock: settings.horizonLock,
    compareRaw: settings.compareRaw,
    focusX: 0.5,
    focusY: 0.5,
    nativeStabilizationActive: false,
    isUltrawide: false,
  });

  useEffect(() => {
    const isFront =
      cameraState === 'live' &&
      (hardware?.activeFacing === 'user' || preferredFacing === 'user');
    const useHardwareZoom = Boolean(hardware?.supportsHardwareZoom);
    const isUltrawide = zoom <= 0.72;
    renderConfigRef.current = {
      style: activeStyle,
      toneAdjust,
      warmthAdjust,
      exposureEV,
      zoom: useHardwareZoom ? 1 : zoom,
      mirror: isFront && settings.mirrorFront,
      mode,
      stabilization,
      stabilizationStrength: settings.stabilizationStrength,
      horizonLock: settings.horizonLock,
      compareRaw: settings.compareRaw,
      focusX: focusPoint?.x ?? 0.5,
      focusY: focusPoint?.y ?? 0.5,
      nativeStabilizationActive: Boolean(hardware?.supportsNativeStabilization),
      isUltrawide,
    };
  }, [
    activeStyle,
    toneAdjust,
    warmthAdjust,
    exposureEV,
    zoom,
    mode,
    stabilization,
    settings.stabilizationStrength,
    settings.horizonLock,
    settings.compareRaw,
    settings.mirrorFront,
    focusPoint,
    cameraState,
    hardware,
    preferredFacing,
  ]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2400);
  }, []);

  // Save settings to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('lensa_pro_settings_v1', JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  // Load initial gallery from IndexedDB
  useEffect(() => {
    loadGalleryItems().then((items) => setGallery(items));
  }, []);

  // Maintain latest thumbnail object URL
  useEffect(() => {
    const first = gallery[0];
    if (!first) {
      setLatestThumbUrl(null);
      return;
    }
    const url = URL.createObjectURL(first.thumbnailBlob ?? first.blob);
    setLatestThumbUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [gallery]);

  // Perform initial static hardware probe before camera opens
  useEffect(() => {
    const gpu = detectGpuInfo();
    const codecs = probeVideoCodecs();
    const gyro = detectGyroSupport();
    const best = codecs[0] ?? {
      mimeType: 'video/webm',
      label: 'WebM Standar',
      extension: 'webm',
      isHardwarePreferred: false,
    };
    setHardware({
      platformLabel: detectPlatformLabel(),
      gpuVendor: gpu.vendor,
      gpuRenderer: gpu.renderer,
      hasWebGL2: gpu.hasWebGL2,
      lenses: [],
      activeLensLabel: 'Belum aktif',
      activeFacing: 'unknown',
      actualWidth: 0,
      actualHeight: 0,
      actualFps: 0,
      maxWidth: 1920,
      maxHeight: 1080,
      maxFps: 60,
      supportedPresets: ['720p30', '1080p30'],
      supportsTorch: false,
      supportsHardwareZoom: false,
      supportsHardwareUltrawideZoom: false,
      zoomMin: 1,
      zoomMax: 1,
      zoomStep: 0.1,
      ultrawideZoomValue: 0.6,
      ultrawideLensId: null,
      mainLensId: null,
      rearLensesCount: 0,
      supportsFocusMode: [],
      supportsExposureCompensation: false,
      exposureMin: -2,
      exposureMax: 2,
      supportsNativeStabilization: false,
      supportsWhiteBalanceMode: [],
      supportsIso: false,
      isoRange: null,
      hasGyroscope: gyro.hasGyroscope,
      gyroPermissionState: gyro.permissionState,
      bestCodec: best,
      allCodecs: codecs,
      recommendedStabilization: 'standard',
      stabilizationSummary: gyro.hasGyroscope
        ? 'Gyroscope + Optical Flow GPU'
        : gpu.hasWebGL2
          ? 'Optical Flow GPU (Real-time)'
          : 'Stabilisasi Perangkat',
      hardwareNotes: [],
    });
  }, []);

  // Listen to device orientation for Horizon Lock & Action Mode stabilization
  useEffect(() => {
    const onOrientation = (e: DeviceOrientationEvent) => {
      const beta = typeof e.beta === 'number' ? e.beta : 0;
      const gamma = typeof e.gamma === 'number' ? e.gamma : 0;

      // Determine portrait/landscape roll angle relative to vertical/flat
      let horizon = 0;
      const screenAngle = window.screen?.orientation?.angle ?? 0;
      if (Math.abs(screenAngle) === 90) {
        horizon = beta;
      } else {
        horizon = Math.max(-45, Math.min(45, gamma));
      }

      if (gyroRef.current.baseBeta === null || gyroRef.current.baseGamma === null) {
        gyroRef.current.baseBeta = beta;
        gyroRef.current.baseGamma = gamma;
      }

      // High-pass smoothing around moving baseline to cancel hand tremor only
      gyroRef.current.baseBeta += (beta - gyroRef.current.baseBeta) * 0.06;
      gyroRef.current.baseGamma += (gamma - gyroRef.current.baseGamma) * 0.06;

      const deltaBeta = beta - gyroRef.current.baseBeta;
      const deltaGamma = gamma - gyroRef.current.baseGamma;

      gyroRef.current.hasData = true;
      gyroRef.current.shiftX = Math.max(-1, Math.min(1, -deltaGamma / 8));
      gyroRef.current.shiftY = Math.max(-1, Math.min(1, -deltaBeta / 8));
      gyroRef.current.rollRad = (-horizon * Math.PI) / 180;
      gyroRef.current.horizonDeg = horizon;
    };

    window.addEventListener('deviceorientation', onOrientation, true);
    return () => window.removeEventListener('deviceorientation', onOrientation, true);
  }, []);

  // Gently sync telemetry for horizon level line (~12Hz, zero jank)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (engineRef.current) {
        const deg = engineRef.current.telemetry.horizonDeg;
        setHorizonDeg(Math.round(deg * 10) / 10);
        setActiveStabSource(engineRef.current.telemetry.source);
      }
    }, 85);
    return () => window.clearInterval(id);
  }, []);

  const stopStreams = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(
    async (opts?: {
      deviceId?: string;
      facing?: 'environment' | 'user';
      preset?: ResolutionPresetId;
      stab?: StabilizationMode;
    }) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraState('error');
        setErrorMessage(
          'Browser ini tidak mendukung akses kamera perangkat secara langsung. Gunakan Chrome/Safari HTTPS.'
        );
        return;
      }

      setCameraState('loading');
      setErrorMessage('');
      stopStreams();

      const targetFacing = opts?.facing ?? preferredFacing;
      const targetDeviceId = opts?.deviceId;
      const targetPreset = RESOLUTION_PRESETS[opts?.preset ?? presetId];
      const targetStab = opts?.stab ?? stabilization;

      const supported = navigator.mediaDevices.getSupportedConstraints
        ? (navigator.mediaDevices.getSupportedConstraints() as Record<string, boolean>)
        : {};

      const videoConstraints: MediaTrackConstraints & Record<string, unknown> = {
        width: { ideal: targetPreset.width },
        height: { ideal: targetPreset.height },
        frameRate: { ideal: targetPreset.fps, max: 60 },
      };

      if (targetDeviceId) {
        videoConstraints.deviceId = { exact: targetDeviceId };
      } else {
        videoConstraints.facingMode = { ideal: targetFacing };
      }

      // Request hardware stabilization if driver supports it
      if (targetStab !== 'off') {
        if (supported.imageStabilization) {
          videoConstraints.imageStabilization = true;
        }
        if (supported.videoStabilization) {
          videoConstraints.videoStabilization = true;
        }
      }

      try {
        let stream: MediaStream;
        if (targetDeviceId) {
          // Keep deviceId EXACT so Android/iOS never silently fall back to camera2 0 (1x main).
          // Omit aggressive fps/EIS from initial open because 0.6x sensors often reject 60fps.
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: {
                deviceId: { exact: targetDeviceId },
                width: { ideal: Math.min(targetPreset.width, 1920) },
                height: { ideal: Math.min(targetPreset.height, 1080) },
              },
              audio: false,
            });
          } catch {
            stream = await navigator.mediaDevices.getUserMedia({
              video: { deviceId: { exact: targetDeviceId } },
              audio: false,
            });
          }
        } else {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: videoConstraints,
              audio: false,
            });
          } catch {
            stream = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: { ideal: targetFacing } },
              audio: false,
            });
          }
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
        }

        const track = stream.getVideoTracks()[0] ?? null;
        if (track) {
          // Optimize camera driver for silky iPhone-style video:
          // native EIS/OIS + continuous focus/exposure/WB + zero browser double-resizing
          const optConstraints: Record<string, unknown> = {
            focusMode: 'continuous',
            exposureMode: 'continuous',
            whiteBalanceMode: 'continuous',
          };
          if (supported.resizeMode) {
            optConstraints.resizeMode = 'none';
          }
          if (targetStab !== 'off') {
            optConstraints.imageStabilization = true;
            optConstraints.videoStabilization = true;
          }
          await applyHardwareConstraint(track, optConstraints);
        }

        const lenses = await enumerateCameraLenses();
        const profile = inspectHardwareProfile(track, lenses, undefined, savedUltrawideId);
        setHardware(profile);
        if (profile.supportsHardwareUltrawideZoom) {
          const detectedRatio: 0.5 | 0.6 = profile.zoomMin <= 0.55 ? 0.5 : 0.6;
          setUltrawideRatio(detectedRatio);
        }

        if (track) {
          const settingsNow = track.getSettings();
          if (settingsNow.deviceId) {
            setSelectedLensId(settingsNow.deviceId);
          }
          if (settingsNow.facingMode === 'user' || settingsNow.facingMode === 'environment') {
            setPreferredFacing(settingsNow.facingMode);
          }
        }

        // Automatically clear bogus pinned ultrawide if device only exposes 1x main lens
        if (
          savedUltrawideId &&
          profile.mainLensId === savedUltrawideId &&
          !profile.supportsHardwareUltrawideZoom &&
          profile.rearLensesCount <= 1
        ) {
          setSavedUltrawideId(null);
          try {
            localStorage.removeItem('lensa_pro_ultrawide_id');
          } catch {
            // ignore
          }
        }

        // Adjust preset if current one isn't supported
        if (
          !opts?.preset &&
          profile.supportedPresets.length > 0 &&
          !profile.supportedPresets.includes(presetId)
        ) {
          const bestAvailable =
            profile.supportedPresets.includes('1080p60')
              ? '1080p60'
              : profile.supportedPresets[profile.supportedPresets.length - 1];
          setPresetId(bestAvailable);
        }

        engineRef.current?.resetStabilizer();
        setCameraState('live');
        return track;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setCameraState('error');
        if (/notallowed|permission|denied/i.test(message)) {
          setErrorMessage(
            'Izin kamera ditolak. Aktifkan izin kamera pada pengaturan browser lalu coba lagi.'
          );
        } else if (/notfound|device|no video/i.test(message)) {
          setErrorMessage(
            'Tidak ditemukan kamera aktif di perangkat ini. Anda bisa membuka mode Kalibrasi Sensor untuk mencoba tone & stabilisasi.'
          );
        } else {
          setErrorMessage(`Gagal membuka kamera: ${message}`);
        }
        return null;
      }
    },
    [preferredFacing, presetId, stabilization, stopStreams, showToast, savedUltrawideId]
  );

  const startCalibrationPreview = useCallback(() => {
    stopStreams();
    if (!calibrationCanvasRef.current) {
      const c = document.createElement('canvas');
      c.width = 1280;
      c.height = 960;
      calibrationCanvasRef.current = c;
    }
    engineRef.current?.resetStabilizer();
    setCameraState('calibration');
    showToast('Mode kalibrasi sensor aktif');
  }, [stopStreams, showToast]);

  // Attempt auto-start of real device camera on mount
  useEffect(() => {
    startCamera();
    return () => {
      stopStreams();
      window.cancelAnimationFrame(rafRef.current);
      engineRef.current?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Initialize WebGL2 camera engine & run 60fps render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!engineRef.current) {
      engineRef.current = new GLCameraEngine(canvas);
    }

    const loop = (nowMs: number) => {
      const engine = engineRef.current;
      const targetCanvas = canvasRef.current;
      if (engine && targetCanvas) {
        let sourceEl: HTMLVideoElement | HTMLCanvasElement | null = null;
        let srcW = 0;
        let srcH = 0;

        if (cameraState === 'live' && videoRef.current && videoRef.current.readyState >= 2) {
          sourceEl = videoRef.current;
          srcW = videoRef.current.videoWidth;
          srcH = videoRef.current.videoHeight;
        } else if (cameraState === 'calibration') {
          if (!calibrationCanvasRef.current) {
            const c = document.createElement('canvas');
            c.width = 1280;
            c.height = 960;
            calibrationCanvasRef.current = c;
          }
          const c = calibrationCanvasRef.current;
          const ctx = c.getContext('2d');
          if (ctx) {
            drawCalibrationFrame(ctx, c.width, c.height, nowMs * 0.001);
          }
          sourceEl = c;
          srcW = c.width;
          srcH = c.height;
        }

        if (sourceEl && srcW > 0 && srcH > 0) {
          // Match internal canvas resolution cleanly to aspect ratio & hardware caps
          const isVideoMode = mode === 'video' || mode === 'cinema' || mode === 'timelapse';
          let targetW = Math.min(srcW, 1920);
          let targetH = Math.min(srcH, 1080);

          if (isVideoMode) {
            targetW = srcW;
            targetH = srcH;
          } else {
            const desiredRatio =
              settings.aspectRatio === '16:9'
                ? 16 / 9
                : settings.aspectRatio === '1:1'
                  ? 1
                  : 4 / 3;
            const maxDim = Math.min(Math.max(srcW, srcH), 2160);
            if (desiredRatio >= 1) {
              targetW = maxDim;
              targetH = Math.round(maxDim / desiredRatio);
            } else {
              targetH = maxDim;
              targetW = Math.round(maxDim * desiredRatio);
            }
          }

          if (targetCanvas.width !== targetW || targetCanvas.height !== targetH) {
            targetCanvas.width = targetW;
            targetCanvas.height = targetH;
          }

          const cfg = renderConfigRef.current;
          engine.render(sourceEl, srcW, srcH, {
            style: cfg.style,
            toneAdjust: cfg.toneAdjust,
            warmthAdjust: cfg.warmthAdjust,
            exposureEV: cfg.exposureEV,
            digitalZoom: cfg.zoom,
            mirror: cfg.mirror,
            mode: cfg.mode,
            stabilization: cfg.stabilization,
            stabilizationStrength: cfg.stabilizationStrength,
            horizonLock: cfg.horizonLock,
            compareRaw: cfg.compareRaw,
            focusX: cfg.focusX,
            focusY: cfg.focusY,
            hasGyroData: gyroRef.current.hasData,
            gyroShiftX: gyroRef.current.shiftX,
            gyroShiftY: gyroRef.current.shiftY,
            gyroRollRad: gyroRef.current.rollRad,
            horizonDeg: gyroRef.current.horizonDeg,
            nativeStabilizationActive: cfg.nativeStabilizationActive,
            isUltrawide: cfg.isUltrawide,
          });
        }
      }
      rafRef.current = window.requestAnimationFrame(loop);
    };

    rafRef.current = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafRef.current);
  }, [cameraState, mode, settings.aspectRatio]);

  // Apply real hardware zoom or physical 0.6x/0.5x Ultra-Wide / 1x Main / 3x Telephoto switching
  // Always VERIFIES actual driver zoom/deviceId — never pretends 1x changed to 0.6x!
  const handleZoomChange = useCallback(
    async (nextZoom: number) => {
      const track = streamRef.current?.getVideoTracks()[0] ?? null;

      // Ultra-Wide path (0.6x or 0.5x)
      if (nextZoom <= 0.72) {
        const uw = ultrawideRatio;

        // Strategy A: Active rear camera reports hardware zoomMin <= 0.72
        if (track && hardware?.supportsHardwareUltrawideZoom) {
          const target = Math.max(hardware.zoomMin, Math.min(hardware.zoomMax, uw));
          await applyHardwareConstraint(track, { zoom: target });
          // Verify driver actually applied the zoom change
          const appliedZoom = Number(
            (track.getSettings() as Record<string, unknown>).zoom ?? 1
          );
          if (appliedZoom < 0.9) {
            setZoom(uw);
            showToast(`${appliedZoom.toFixed(1)}× Ultra-Wide aktif`);
            return;
          }
        }

        // Strategy B: Distinct physical Ultra-Wide rear lens detected or user-pinned
        const ultraCandidate = savedUltrawideId ?? hardware?.ultrawideLensId ?? null;
        if (
          ultraCandidate &&
          ultraCandidate !== hardware?.mainLensId &&
          cameraState === 'live'
        ) {
          const openedTrack = await startCamera({
            deviceId: ultraCandidate,
            facing: 'environment',
          });
          const openedId = openedTrack?.getSettings()?.deviceId ?? '';
          if (openedTrack && openedId && openedId !== hardware?.mainLensId) {
            setZoom(uw);
            showToast(`Lensa fisik ${uw.toFixed(1)}× aktif`);
            return;
          }
        }

        // Strategy C: Multiple rear cameras exist -> probe with visual snapshots so user sees real FOV!
        if (cameraState === 'live' && hardware && hardware.rearLensesCount >= 2) {
          showToast(`Memindai ${hardware.rearLensesCount} lensa belakang…`);
          setIsProbingLenses(true);
          try {
            stopStreams();
            const probed = await probeRearLensCapabilities(hardware.lenses, true);
            const notesMap: Record<string, string> = {};
            const previewMap: Record<string, string> = {};
            probed.forEach((p) => {
              notesMap[p.deviceId] = p.note;
              if (p.previewDataUrl) previewMap[p.deviceId] = p.previewDataUrl;
            });
            setProbedNotes(notesMap);
            setProbedPreviews(previewMap);

            // Only auto-pick if genuinely distinct from main 1x OR supports real zoomMin < 0.72
            const validUltra = probed.find(
              (p) => p.zoomMin <= 0.72 || (hardware.mainLensId && p.deviceId !== hardware.mainLensId)
            );
            if (validUltra) {
              setSavedUltrawideId(validUltra.deviceId);
              try {
                localStorage.setItem('lensa_pro_ultrawide_id', validUltra.deviceId);
              } catch {
                // ignore storage quota
              }
              await startCamera({ deviceId: validUltra.deviceId, facing: 'environment' });
              if (validUltra.zoomMin <= 0.72) {
                const t = streamRef.current?.getVideoTracks()[0] ?? null;
                if (t) await applyHardwareConstraint(t, { zoom: Math.max(validUltra.zoomMin, uw) });
              }
              setZoom(uw);
              showToast(`Mencoba ${validUltra.label} — cek Pengaturan bila belum lebar`);
              return;
            }
          } finally {
            setIsProbingLenses(false);
          }
        }

        // Honest hardware limit report — never fake 0.6x when browser only exposes 1x!
        setZoom(1);
        showToast('Browser ini hanya membuka lensa 1× (buka Diagnostik)');
        setHardwareSheetOpen(true);
        return;
      }

      // Switching back from physical Ultra-Wide lens to 1x / 2x / 3x
      const currentIsPhysicalUltra = Boolean(
        (savedUltrawideId && selectedLensId === savedUltrawideId && savedUltrawideId !== hardware?.mainLensId) ||
          (hardware?.ultrawideLensId &&
            hardware.ultrawideLensId !== hardware.mainLensId &&
            selectedLensId === hardware.ultrawideLensId)
      );

      if (nextZoom >= 2.8 && hardware && hardware.lenses.length > 1 && cameraState === 'live') {
        const tele = hardware.lenses.find((l) => l.role === 'telephoto');
        if (tele && tele.deviceId !== selectedLensId) {
          await startCamera({ deviceId: tele.deviceId, facing: 'environment' });
          setZoom(3);
          showToast('Lensa 3× Telephoto aktif');
          return;
        }
      }

      if (currentIsPhysicalUltra && hardware?.mainLensId && cameraState === 'live') {
        await startCamera({ deviceId: hardware.mainLensId, facing: 'environment' });
        const mainTrack = streamRef.current?.getVideoTracks()[0] ?? null;
        if (mainTrack && hardware.supportsHardwareZoom) {
          const clamped = Math.max(hardware.zoomMin, Math.min(hardware.zoomMax, nextZoom));
          await applyHardwareConstraint(mainTrack, { zoom: clamped });
        }
        setZoom(nextZoom);
        return;
      }

      setZoom(nextZoom);
      if (track && hardware?.supportsHardwareZoom) {
        const clamped = Math.max(hardware.zoomMin, Math.min(hardware.zoomMax, nextZoom));
        await applyHardwareConstraint(track, { zoom: clamped });
      }
    },
    [
      hardware,
      cameraState,
      selectedLensId,
      savedUltrawideId,
      ultrawideRatio,
      startCamera,
      stopStreams,
      showToast,
    ]
  );

  const handleChangeUltrawideRatio = useCallback(
    (ratio: 0.5 | 0.6) => {
      setUltrawideRatio(ratio);
      try {
        localStorage.setItem('lensa_pro_ultrawide_ratio', String(ratio));
      } catch {
        // ignore storage quota
      }
      if (zoom <= 0.72) {
        setZoom(ratio);
      }
      showToast(`Rasio Ultra-Wide diatur ke ${ratio.toFixed(1)}×`);
    },
    [zoom, showToast]
  );

  const handlePinUltrawideLens = useCallback(
    async (deviceId: string) => {
      setSavedUltrawideId(deviceId);
      try {
        localStorage.setItem('lensa_pro_ultrawide_id', deviceId);
      } catch {
        // ignore storage quota
      }
      setHardware((prev) => (prev ? { ...prev, ultrawideLensId: deviceId } : prev));
      if (cameraState === 'live') {
        await startCamera({ deviceId, facing: 'environment' });
        setZoom(ultrawideRatio);
      }
      showToast(`Lensa ${ultrawideRatio.toFixed(1)}× disimpan & diaktifkan`);
    },
    [cameraState, startCamera, showToast, ultrawideRatio]
  );

  const handleAutoDetectUltrawide = useCallback(async () => {
    const existingLenses =
      hardware?.lenses && hardware.lenses.length > 0
        ? hardware.lenses
        : await enumerateCameraLenses();
    if (existingLenses.length === 0) {
      showToast('Tidak ada lensa tambahan terdeteksi');
      return;
    }

    setIsProbingLenses(true);
    try {
      stopStreams();
      // Capture real preview thumbnail for each rear camera so user can visually compare FOV!
      const results = await probeRearLensCapabilities(existingLenses, true);
      const notesMap: Record<string, string> = {};
      const previewMap: Record<string, string> = {};
      results.forEach((r) => {
        notesMap[r.deviceId] = r.note;
        if (r.previewDataUrl) previewMap[r.deviceId] = r.previewDataUrl;
      });
      setProbedNotes(notesMap);
      setProbedPreviews(previewMap);

      const mainId = hardware?.mainLensId ?? null;
      const validUltra = results.find(
        (r) => r.zoomMin <= 0.72 || (mainId && r.deviceId !== mainId)
      );

      if (validUltra) {
        const matchedRatio: 0.5 | 0.6 =
          validUltra.zoomMin <= 0.55 ? 0.5 : ultrawideRatio;
        if (validUltra.zoomMin <= 0.55) {
          setUltrawideRatio(0.5);
        } else if (validUltra.zoomMin <= 0.72 && validUltra.zoomMin > 0.55) {
          setUltrawideRatio(0.6);
        }
        setSavedUltrawideId(validUltra.deviceId);
        try {
          localStorage.setItem('lensa_pro_ultrawide_id', validUltra.deviceId);
        } catch {
          // ignore
        }
        await startCamera({ deviceId: validUltra.deviceId, facing: 'environment' });
        if (validUltra.zoomMin <= 0.72) {
          const t = streamRef.current?.getVideoTracks()[0] ?? null;
          if (t) await applyHardwareConstraint(t, { zoom: Math.max(validUltra.zoomMin, matchedRatio) });
        }
        setZoom(matchedRatio);
        showToast(`Ditemukan ${results.length} lensa — cek pratinjau di daftar`);
      } else {
        await startCamera();
        setZoom(1);
        showToast(`Browser hanya membuka ${results.length} lensa (1× saja)`);
      }
    } finally {
      setIsProbingLenses(false);
    }
  }, [hardware, stopStreams, startCamera, showToast, ultrawideRatio]);

  // Apply torch / flash hardware LED
  const cycleFlash = useCallback(async () => {
    const order: FlashMode[] = ['off', 'on', 'auto'];
    const next = order[(order.indexOf(flashMode) + 1) % order.length];
    setFlashMode(next);
    const track = streamRef.current?.getVideoTracks()[0] ?? null;
    if (track && hardware?.supportsTorch) {
      await applyHardwareConstraint(track, { torch: next === 'on' });
    }
  }, [flashMode, hardware]);

  // Apply exposure EV to hardware sensor if supported
  const handleExposureChange = useCallback(
    async (ev: number) => {
      setExposureEV(ev);
      const track = streamRef.current?.getVideoTracks()[0] ?? null;
      if (track && hardware?.supportsExposureCompensation) {
        const clamped = Math.max(hardware.exposureMin, Math.min(hardware.exposureMax, ev));
        await applyHardwareConstraint(track, { exposureCompensation: clamped });
      }
    },
    [hardware]
  );

  const handleToggleStabilization = useCallback(async () => {
    const next: StabilizationMode =
      stabilization === 'standard' ? 'action' : stabilization === 'action' ? 'off' : 'standard';
    setStabilization(next);
    const track = streamRef.current?.getVideoTracks()[0] ?? null;
    if (track && hardware?.supportsNativeStabilization) {
      await applyHardwareConstraint(track, {
        imageStabilization: next !== 'off',
        videoStabilization: next !== 'off',
      });
    }
    engineRef.current?.resetStabilizer();
    showToast(
      next === 'action'
        ? 'Mode Aksi aktif (Stabilisasi penuh)'
        : next === 'standard'
          ? 'Stabilisasi Standar aktif'
          : 'Stabilisasi dimatikan'
    );
  }, [stabilization, hardware, showToast]);

  const handleFlipCamera = useCallback(async () => {
    const nextFacing: 'environment' | 'user' =
      preferredFacing === 'environment' ? 'user' : 'environment';
    setPreferredFacing(nextFacing);
    setZoom(1);
    if (hardware && hardware.lenses.length > 1) {
      const candidate = hardware.lenses.find((l) => l.facing === nextFacing);
      if (candidate) {
        await startCamera({ deviceId: candidate.deviceId, facing: nextFacing });
        return;
      }
    }
    await startCamera({ facing: nextFacing });
  }, [preferredFacing, hardware, startCamera]);

  const handleSelectStyle = useCallback((style: ToneStyle) => {
    setStyleId(style.id);
    setToneAdjust(style.defaultTone);
    setWarmthAdjust(style.defaultWarmth);
  }, []);

  const handleResetTone = useCallback(() => {
    setToneAdjust(activeStyle.defaultTone);
    setWarmthAdjust(activeStyle.defaultWarmth);
  }, [activeStyle]);

  const handleEnableGyro = useCallback(async () => {
    const result = await requestGyroPermission();
    setHardware((prev) => (prev ? { ...prev, gyroPermissionState: result } : prev));
    if (result === 'granted') {
      showToast('Sensor giroskop aktif untuk Horizon Lock');
    } else {
      showToast('Giroskop tidak diizinkan — memakai Optical Flow GPU');
    }
  }, [showToast]);

  const handleRescanHardware = useCallback(async () => {
    const track = streamRef.current?.getVideoTracks()[0] ?? null;
    const lenses = await enumerateCameraLenses();
    const profile = inspectHardwareProfile(track, lenses, undefined, savedUltrawideId);
    setHardware(profile);
    showToast('Profil hardware diperbarui');
  }, [showToast, savedUltrawideId]);

  // Tap-to-Focus & EV slider reticle
  const handleViewfinderClick = useCallback(
    async (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width));
      const y = Math.max(0.08, Math.min(0.92, (e.clientY - rect.top) / rect.height));
      setFocusPoint({ x, y, key: Date.now() });
      setShowEvSlider(true);

      const track = streamRef.current?.getVideoTracks()[0] ?? null;
      if (track && hardware?.supportsFocusMode.includes('single-shot')) {
        await applyHardwareConstraint(track, {
          focusMode: 'single-shot',
          pointsOfInterest: [{ x, y }],
        });
        window.setTimeout(() => {
          applyHardwareConstraint(track, { focusMode: 'continuous' });
        }, 1200);
      }
    },
    [hardware]
  );

  // Auto-hide focus reticle after inactivity
  useEffect(() => {
    if (!focusPoint) return;
    const id = window.setTimeout(() => {
      setShowEvSlider(false);
    }, 3600);
    return () => window.clearTimeout(id);
  }, [focusPoint]);

  // Helper to capture JPEG blob from rendered WebGL canvas
  const capturePhotoNow = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || canvas.width === 0 || canvas.height === 0) return;

    const isFront = preferredFacing === 'user' && cameraState === 'live';
    const useRetinaFlash = flashMode === 'on' && (isFront || !hardware?.supportsTorch);

    if (useRetinaFlash) {
      setShutterFlash('retina');
      await new Promise((r) => window.setTimeout(r, 110));
    } else {
      setShutterFlash('capture');
    }

    if (settings.shutterSound) {
      playShutterSound('photo');
    }

    // In Night mode, briefly blend multiple frames for lower noise
    let outputCanvas: HTMLCanvasElement = canvas;
    if (mode === 'night') {
      const stack = document.createElement('canvas');
      stack.width = canvas.width;
      stack.height = canvas.height;
      const sctx = stack.getContext('2d');
      if (sctx) {
        const frames = Math.max(2, Math.min(4, settings.nightFrames));
        for (let i = 0; i < frames; i++) {
          sctx.globalAlpha = 1 / (i + 1);
          sctx.drawImage(canvas, 0, 0);
          if (i < frames - 1) {
            await new Promise((r) => window.setTimeout(r, 45));
          }
        }
        sctx.globalAlpha = 1;
        outputCanvas = stack;
      }
    }

    const blob = await new Promise<Blob | null>((resolve) =>
      outputCanvas.toBlob(resolve, 'image/jpeg', 0.94)
    );

    window.setTimeout(() => setShutterFlash('none'), 200);
    if (!blob) return;

    const item: GalleryItem = {
      id: `photo_${Date.now()}`,
      kind: 'photo',
      blob,
      mimeType: 'image/jpeg',
      extension: 'jpg',
      createdAt: Date.now(),
      width: outputCanvas.width,
      height: outputCanvas.height,
      mode,
      toneStyleId: activeStyle.id,
      toneStyleName: activeStyle.name,
      stabilization,
      lensLabel: hardware?.activeLensLabel ?? 'Kamera',
      sizeBytes: blob.size,
    };

    try {
      await saveGalleryItem(item);
      setGallery((prev) => [item, ...prev]);
      showToast(mode === 'night' ? 'Foto malam tersimpan' : 'Foto tersimpan ke Galeri');
    } catch {
      setGallery((prev) => [item, ...prev]);
    }
  }, [
    preferredFacing,
    cameraState,
    flashMode,
    hardware,
    settings.shutterSound,
    settings.nightFrames,
    mode,
    activeStyle,
    stabilization,
    showToast,
  ]);

  // Start hardware-accelerated video recording with optimal EIS/OIS pacing
  const startRecording = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || isRecording) return;

    // Ensure hardware stabilization + continuous AF/AE stay locked right before recording
    const activeTrack = streamRef.current?.getVideoTracks()[0] ?? null;
    if (activeTrack && stabilization !== 'off') {
      await applyHardwareConstraint(activeTrack, {
        imageStabilization: true,
        videoStabilization: true,
        focusMode: 'continuous',
        exposureMode: 'continuous',
        whiteBalanceMode: 'continuous',
      });
    }
    engineRef.current?.prepareForRecording();

    const preset = RESOLUTION_PRESETS[presetId];
    const isTimelapse = mode === 'timelapse';
    let captureStream: MediaStream;

    if (isTimelapse) {
      // Timelapse captures 1 frame every 500ms into a secondary stream
      const tlCanvas = document.createElement('canvas');
      tlCanvas.width = canvas.width;
      tlCanvas.height = canvas.height;
      timelapseCanvasRef.current = tlCanvas;
      const ctx = tlCanvas.getContext('2d');
      ctx?.drawImage(canvas, 0, 0);
      captureStream = tlCanvas.captureStream(10);
      timelapseTickRef.current = window.setInterval(() => {
        if (canvasRef.current && timelapseCanvasRef.current) {
          const tctx = timelapseCanvasRef.current.getContext('2d');
          tctx?.drawImage(
            canvasRef.current,
            0,
            0,
            timelapseCanvasRef.current.width,
            timelapseCanvasRef.current.height
          );
        }
      }, 500);
    } else {
      const targetFps = Math.min(preset.fps, hardware?.actualFps || 30);
      captureStream = canvas.captureStream(Math.max(24, targetFps));
    }

    // Attach real microphone audio when recording regular video/cinema
    if (!isTimelapse && cameraState === 'live' && navigator.mediaDevices?.getUserMedia) {
      try {
        const audio = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        audioStreamRef.current = audio;
        audio.getAudioTracks().forEach((track) => captureStream.addTrack(track));
      } catch {
        showToast('Merekam tanpa suara mikrofon');
      }
    }

    const codec = hardware?.bestCodec;
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(captureStream, {
        mimeType: codec?.mimeType,
        videoBitsPerSecond: preset.bitrate,
      });
    } catch {
      recorder = new MediaRecorder(captureStream);
    }

    recordedChunksRef.current = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        recordedChunksRef.current.push(ev.data);
      }
    };

    recorder.onstop = async () => {
      if (timelapseTickRef.current) {
        window.clearInterval(timelapseTickRef.current);
        timelapseTickRef.current = null;
      }
      if (audioStreamRef.current) {
        audioStreamRef.current.getTracks().forEach((t) => t.stop());
        audioStreamRef.current = null;
      }

      const elapsedSec = Math.max(
        1,
        Math.round((Date.now() - recordStartRef.current - pausedTotalRef.current) / 1000)
      );
      const mimeType = recorder.mimeType || codec?.mimeType || 'video/webm';
      const extension = mimeType.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(recordedChunksRef.current, { type: mimeType });

      // Generate quick poster thumbnail
      let thumbBlob: Blob | undefined;
      try {
        thumbBlob = await new Promise<Blob | undefined>((resolve) =>
          canvas.toBlob((b) => resolve(b ?? undefined), 'image/jpeg', 0.72)
        );
      } catch {
        thumbBlob = undefined;
      }

      const item: GalleryItem = {
        id: `video_${Date.now()}`,
        kind: 'video',
        blob,
        thumbnailBlob: thumbBlob,
        mimeType,
        extension,
        createdAt: Date.now(),
        width: canvas.width,
        height: canvas.height,
        durationSec: elapsedSec,
        mode,
        toneStyleId: activeStyle.id,
        toneStyleName: activeStyle.name,
        stabilization,
        codecLabel: codec?.label ?? extension.toUpperCase(),
        lensLabel: hardware?.activeLensLabel ?? 'Kamera',
        sizeBytes: blob.size,
      };

      try {
        await saveGalleryItem(item);
        setGallery((prev) => [item, ...prev]);
        showToast('Video tersimpan ke Galeri');
      } catch {
        setGallery((prev) => [item, ...prev]);
      }

      setIsRecording(false);
      setIsPaused(false);
      setRecordingSec(0);
    };

    recorderRef.current = recorder;
    recorder.start(250);
    recordStartRef.current = Date.now();
    pausedTotalRef.current = 0;
    setIsRecording(true);
    setIsPaused(false);
    setRecordingSec(0);

    if (settings.shutterSound) {
      playShutterSound('recordStart');
    }

    if (timerIntervalRef.current) window.clearInterval(timerIntervalRef.current);
    timerIntervalRef.current = window.setInterval(() => {
      if (recorderRef.current?.state === 'recording') {
        setRecordingSec(
          Math.floor((Date.now() - recordStartRef.current - pausedTotalRef.current) / 1000)
        );
      }
    }, 250);
  }, [
    isRecording,
    presetId,
    mode,
    hardware,
    cameraState,
    settings.shutterSound,
    activeStyle,
    stabilization,
    showToast,
  ]);

  const stopRecording = useCallback(() => {
    if (timerIntervalRef.current) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
      if (settings.shutterSound) {
        playShutterSound('recordStop');
      }
    }
  }, [settings.shutterSound]);

  const togglePauseRecording = useCallback(() => {
    const rec = recorderRef.current;
    if (!rec) return;
    if (rec.state === 'recording') {
      rec.pause();
      pauseStartedRef.current = Date.now();
      setIsPaused(true);
    } else if (rec.state === 'paused') {
      pausedTotalRef.current += Date.now() - pauseStartedRef.current;
      rec.resume();
      setIsPaused(false);
    }
  }, []);

  // Main shutter press handler with optional countdown timer
  const handleShutterPress = useCallback(() => {
    if (cameraState !== 'live' && cameraState !== 'calibration') return;

    const isVideoMode = mode === 'video' || mode === 'cinema' || mode === 'timelapse';
    if (isVideoMode) {
      if (isRecording) {
        stopRecording();
      } else {
        startRecording();
      }
      return;
    }

    if (settings.timerSec > 0 && countdown === 0) {
      let remaining = settings.timerSec;
      setCountdown(remaining);
      if (settings.shutterSound) playShutterSound('tick');
      const id = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          window.clearInterval(id);
          setCountdown(0);
          capturePhotoNow();
        } else {
          setCountdown(remaining);
          if (settings.shutterSound) playShutterSound('tick');
        }
      }, 1000);
      return;
    }

    capturePhotoNow();
  }, [
    cameraState,
    mode,
    isRecording,
    stopRecording,
    startRecording,
    settings.timerSec,
    settings.shutterSound,
    countdown,
    capturePhotoNow,
  ]);

  // Desktop keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (galleryOpen || hardwareSheetOpen) {
        if (e.key === 'Escape') {
          setGalleryOpen(false);
          setHardwareSheetOpen(false);
        }
        return;
      }
      if (e.code === 'Space' && document.activeElement?.tagName !== 'BUTTON') {
        e.preventDefault();
        handleShutterPress();
      } else if (e.key.toLowerCase() === 'g') {
        setSettings((s) => ({ ...s, showGrid: !s.showGrid }));
      } else if (e.key.toLowerCase() === 'c') {
        setSettings((s) => ({ ...s, compareRaw: !s.compareRaw }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [galleryOpen, hardwareSheetOpen, handleShutterPress]);

  const handleDeleteGalleryItem = useCallback(async (id: string) => {
    await deleteGalleryItem(id).catch(() => {});
    setGallery((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleSelectPreset = useCallback(
    async (next: ResolutionPresetId) => {
      setPresetId(next);
      if (cameraState === 'live') {
        await startCamera({ preset: next, deviceId: selectedLensId || undefined });
      }
    },
    [cameraState, selectedLensId, startCamera]
  );

  const cyclePreset = useCallback(() => {
    const list = hardware?.supportedPresets ?? ['720p30', '1080p30'];
    const idx = list.indexOf(presetId);
    const next = list[(idx + 1) % list.length];
    handleSelectPreset(next);
  }, [hardware, presetId, handleSelectPreset]);

  const isVideoMode = mode === 'video' || mode === 'cinema' || mode === 'timelapse';
  const activePreset = RESOLUTION_PRESETS[presetId];
  const isLevel = Math.abs(horizonDeg) <= 1.2;

  const viewfinderAspectClass =
    isVideoMode
      ? 'aspect-[9/16] sm:aspect-[16/9]'
      : settings.aspectRatio === '16:9'
        ? 'aspect-[16/9]'
        : settings.aspectRatio === '1:1'
          ? 'aspect-square'
          : 'aspect-[4/3] sm:aspect-[4/3]';

  const zoomOptions = useMemo(() => {
    return [ultrawideRatio, 1, 2, 3];
  }, [ultrawideRatio]);

  return (
    <div className="h-dvh w-screen bg-black text-[#F5F5F7] flex flex-col lg:flex-row overflow-hidden select-none">
      {/* Hidden source video element fed into WebGL2 hardware shader canvas */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className="fixed -left-[9999px] -top-[9999px] w-px h-px opacity-0 pointer-events-none"
      />

      {/* MAIN VIEWPORT COLUMN */}
      <div className="flex-1 min-w-0 flex flex-col relative bg-black">
        {/* TOP CAMERA BAR (iPhone clean optical bar) */}
        <header className="relative z-20 flex items-center justify-between px-4 py-2.5 pt-safe min-h-[52px]">
          {/* Left: Flash + Stabilization */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={cycleFlash}
              className={`min-w-[40px] h-10 px-2 rounded-full flex items-center justify-center gap-1 text-xs font-medium transition-colors ${
                flashMode === 'on'
                  ? 'bg-[#FFD60A] text-black'
                  : flashMode === 'auto'
                    ? 'bg-white/14 text-[#FFD60A]'
                    : 'text-white/85 hover:bg-white/10'
              }`}
              aria-label={`Flash ${flashMode}`}
            >
              {flashMode === 'off' ? <ZapOff className="w-[18px] h-[18px]" /> : <Zap className="w-[18px] h-[18px]" />}
              {flashMode === 'auto' && <span className="text-[10px] font-semibold">A</span>}
            </button>

            <button
              type="button"
              onClick={handleToggleStabilization}
              className={`h-10 px-2.5 rounded-full flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                stabilization === 'action'
                  ? 'bg-[#FFD60A] text-black'
                  : stabilization === 'standard'
                    ? 'bg-white/12 text-white'
                    : 'text-white/55 hover:bg-white/10'
              }`}
              title="Ubah mode stabilisasi video"
            >
              <Activity className="w-4 h-4" />
              <span className="hidden sm:inline">
                {stabilization === 'action'
                  ? 'Aksi'
                  : stabilization === 'standard'
                    ? 'Stabil'
                    : 'Mati'}
              </span>
            </button>
          </div>

          {/* Center: Recording Timer OR Drawer Chevron */}
          <div className="flex items-center justify-center">
            {isRecording ? (
              <div className="px-3 py-1 rounded-full bg-[#FF3B30] text-white font-mono-num text-xs font-semibold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-white" />
                <span>{formatDuration(recordingSec)}</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setDrawerOpen((v) => !v)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/18 flex items-center justify-center text-white/85 transition-colors"
                aria-label="Kontrol cepat"
              >
                {drawerOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            )}
          </div>

          {/* Right: Resolution/FPS + Hardware Sheet */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={cyclePreset}
              className="h-9 px-2.5 rounded-full bg-white/10 hover:bg-white/18 font-mono-num text-[11px] font-semibold text-white flex items-center gap-1 whitespace-nowrap transition-colors"
              title="Ganti resolusi & frame rate"
            >
              <span>{activePreset.shortRes}</span>
              <span className="text-white/45">·</span>
              <span>{activePreset.fpsLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => setHardwareSheetOpen(true)}
              className="w-10 h-10 rounded-full flex items-center justify-center text-white/85 hover:bg-white/10 transition-colors"
              aria-label="Diagnostik Hardware dan Pengaturan"
            >
              <Settings className="w-[18px] h-[18px]" />
            </button>
          </div>
        </header>

        {/* Collapsible quick drawer (iPhone top chevron bar) */}
        {drawerOpen && !isRecording && (
          <div className="relative z-20 flex items-center justify-center gap-3 px-4 py-2 bg-black/70 border-b border-white/10">
            <button
              type="button"
              onClick={() => setSettings((s) => ({ ...s, showGrid: !s.showGrid }))}
              className={`h-9 px-3 rounded-lg flex items-center gap-1.5 text-xs font-medium transition-colors ${
                settings.showGrid ? 'bg-[#FFD60A]/18 text-[#FFD60A]' : 'bg-white/8 text-white/75'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span>Kisi</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setSettings((s) => ({
                  ...s,
                  timerSec: s.timerSec === 0 ? 3 : s.timerSec === 3 ? 10 : 0,
                }))
              }
              className={`h-9 px-3 rounded-lg flex items-center gap-1.5 text-xs font-medium transition-colors ${
                settings.timerSec > 0 ? 'bg-[#FFD60A]/18 text-[#FFD60A]' : 'bg-white/8 text-white/75'
              }`}
            >
              <Timer className="w-3.5 h-3.5" />
              <span>{settings.timerSec === 0 ? 'Timer' : `${settings.timerSec}d`}</span>
            </button>
            <button
              type="button"
              onClick={() => setSettings((s) => ({ ...s, compareRaw: !s.compareRaw }))}
              className={`h-9 px-3 rounded-lg flex items-center gap-1.5 text-xs font-medium transition-colors ${
                settings.compareRaw ? 'bg-[#FFD60A]/18 text-[#FFD60A]' : 'bg-white/8 text-white/75'
              }`}
            >
              <span>Bandingkan</span>
            </button>
            <button
              type="button"
              onClick={() => setToneTrayOpen((v) => !v)}
              className={`lg:hidden h-9 px-3 rounded-lg flex items-center gap-1.5 text-xs font-medium transition-colors ${
                toneTrayOpen ? 'bg-[#FFD60A]/18 text-[#FFD60A]' : 'bg-white/8 text-white/75'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Tone</span>
            </button>
          </div>
        )}

        {/* VIEWFINDER STAGE */}
        <div className="flex-1 min-h-0 flex items-center justify-center relative px-0 sm:px-4 py-1 overflow-hidden">
          <div
            onClick={handleViewfinderClick}
            className={`relative w-full max-w-full max-h-full ${viewfinderAspectClass} overflow-hidden sm:rounded-2xl bg-[#09090b] cursor-crosshair flex items-center justify-center`}
          >
            {/* WebGL2 Live Graded & Stabilized Canvas */}
            <canvas
              ref={canvasRef}
              className="w-full h-full object-cover block"
            />

            {/* Shutter / Retina Flash Overlay */}
            {shutterFlash !== 'none' && (
              <div
                className={`absolute inset-0 pointer-events-none z-30 ${
                  shutterFlash === 'retina'
                    ? 'bg-[#fff7e8] opacity-95'
                    : 'bg-black animate-shutter-flash'
                }`}
              />
            )}

            {/* 3x3 Rule-of-Thirds Grid */}
            {settings.showGrid && (cameraState === 'live' || cameraState === 'calibration') && (
              <div className="absolute inset-0 pointer-events-none z-10">
                <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/22" />
                <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/22" />
                <div className="absolute top-1/3 left-0 right-0 h-px bg-white/22" />
                <div className="absolute top-2/3 left-0 right-0 h-px bg-white/22" />
              </div>
            )}

            {/* iPhone Horizon Level Line */}
            {settings.showLevel && (cameraState === 'live' || cameraState === 'calibration') && (
              <div
                className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
                aria-hidden="true"
              >
                <div
                  className="flex items-center gap-3 transition-transform duration-75"
                  style={{ transform: `rotate(${horizonDeg}deg)` }}
                >
                  <span
                    className={`w-9 h-[1.5px] transition-colors ${
                      isLevel ? 'bg-[#FFD60A]' : 'bg-white/45'
                    }`}
                  />
                  <span
                    className={`w-1.5 h-1.5 rounded-full transition-colors ${
                      isLevel ? 'bg-[#FFD60A]' : 'bg-white/35'
                    }`}
                  />
                  <span
                    className={`w-9 h-[1.5px] transition-colors ${
                      isLevel ? 'bg-[#FFD60A]' : 'bg-white/45'
                    }`}
                  />
                </div>
              </div>
            )}

            {/* Compare Raw Labels */}
            {settings.compareRaw && (cameraState === 'live' || cameraState === 'calibration') && (
              <div className="absolute top-3 left-0 right-0 flex justify-between px-4 pointer-events-none z-20 text-[11px] font-medium">
                <span className="px-2 py-0.5 rounded bg-black/55 text-white/90">Sensor Asli</span>
                <span className="px-2 py-0.5 rounded bg-black/55 text-[#FFD60A]">
                  {activeStyle.name}
                </span>
              </div>
            )}

            {/* Calibration Notice (only shown when no physical webcam is attached) */}
            {cameraState === 'calibration' && (
              <div className="absolute top-3 left-3 z-20 px-2.5 py-1 rounded-md bg-black/65 border border-white/15 text-[11px] text-white/85 flex items-center gap-2">
                <span>Kalibrasi Sensor (Tanpa Kamera)</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    startCamera();
                  }}
                  className="text-[#FFD60A] font-semibold hover:underline"
                >
                  Coba Kamera
                </button>
              </div>
            )}

            {/* Tap-to-Focus Reticle + Vertical Sun Exposure Slider */}
            {focusPoint && (cameraState === 'live' || cameraState === 'calibration') && (
              <div
                key={focusPoint.key}
                className="absolute z-20 pointer-events-auto animate-focus-lock"
                style={{ left: `${focusPoint.x * 100}%`, top: `${focusPoint.y * 100}%` }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="relative w-16 h-16 border-[1.5px] border-[#FFD60A] rounded-sm">
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-1.5 bg-[#FFD60A]" />
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-px h-1.5 bg-[#FFD60A]" />
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 h-px w-1.5 bg-[#FFD60A]" />
                  <span className="absolute right-0 top-1/2 -translate-y-1/2 h-px w-1.5 bg-[#FFD60A]" />

                  {showEvSlider && (
                    <div
                      className={`absolute top-1/2 -translate-y-1/2 flex flex-col items-center gap-1.5 ${
                        focusPoint.x > 0.72 ? '-left-9' : '-right-9'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5 text-[#FFD60A]" />
                      <input
                        type="range"
                        min={-2}
                        max={2}
                        step={0.1}
                        value={exposureEV}
                        onChange={(e) => handleExposureChange(Number(e.target.value))}
                        className="w-20 -rotate-90 origin-center accent-[#FFD60A] my-8 cursor-pointer"
                        aria-label="Kompensasi pencahayaan EV"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Timer Countdown Overlay */}
            {countdown > 0 && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/35 pointer-events-none">
                <span className="font-mono-num text-7xl font-bold text-[#FFD60A] drop-shadow-lg">
                  {countdown}
                </span>
              </div>
            )}

            {/* Floating Toast */}
            {toast && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full bg-black/75 border border-white/12 text-xs font-medium text-white whitespace-nowrap pointer-events-none">
                {toast}
              </div>
            )}

            {/* Zoom Selector Pill Strip inside bottom of viewfinder */}
            {(cameraState === 'live' || cameraState === 'calibration') && (
              <div
                className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 px-1.5 py-1 rounded-full bg-black/50 backdrop-blur-md"
                onClick={(e) => e.stopPropagation()}
              >
                {zoomOptions.map((z) => {
                  const active = Math.abs(zoom - z) < 0.08;
                  return (
                    <button
                      key={z}
                      type="button"
                      onClick={() => handleZoomChange(z)}
                      className={`min-w-[34px] h-8 px-2 rounded-full font-mono-num text-[11px] font-semibold transition-all ${
                        active
                          ? 'bg-black/70 text-[#FFD60A] scale-105'
                          : 'text-white/80 hover:text-white'
                      }`}
                    >
                      {active ? `${z}×` : z < 1 ? `.${Math.round(z * 10)}` : `${z}`}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Permission / Loading / Error State */}
            {(cameraState === 'loading' || cameraState === 'error' || cameraState === 'idle') && (
              <div
                className="absolute inset-0 z-30 bg-[#0b0b0d] flex flex-col items-center justify-center p-6 text-center gap-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="w-14 h-14 rounded-2xl bg-white/8 flex items-center justify-center">
                  <Camera className="w-7 h-7 text-[#FFD60A]" />
                </div>
                <div className="max-w-sm space-y-1.5">
                  <h1 className="text-lg font-semibold tracking-tight">Lensa Pro</h1>
                  <p className="text-sm text-white/60 leading-relaxed">
                    {cameraState === 'loading'
                      ? 'Membaca hardware kamera perangkat dan menyiapkan shader warna…'
                      : errorMessage ||
                        'Izinkan akses kamera untuk mengaktifkan tone warna iPhone dan stabilisasi hardware.'}
                  </p>
                </div>
                {cameraState !== 'loading' && (
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => startCamera()}
                      className="px-5 py-2.5 rounded-full bg-[#FFD60A] text-black text-sm font-semibold hover:bg-[#ffe14a] transition-colors"
                    >
                      Aktifkan Kamera
                    </button>
                    <button
                      type="button"
                      onClick={startCalibrationPreview}
                      className="px-4 py-2.5 rounded-full bg-white/10 text-white text-sm font-medium hover:bg-white/16 transition-colors"
                    >
                      Kalibrasi Sensor
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Mobile Tone Tray (collapsible) */}
        {toneTrayOpen && (
          <div className="lg:hidden px-4 py-3 bg-[#111113] border-t border-white/10">
            <TonePalette
              compact
              activeStyleId={styleId}
              onSelectStyle={handleSelectStyle}
              toneAdjust={toneAdjust}
              warmthAdjust={warmthAdjust}
              onToneChange={setToneAdjust}
              onWarmthChange={setWarmthAdjust}
              onResetAdjustments={handleResetTone}
              compareRaw={settings.compareRaw}
              onToggleCompareRaw={() => setSettings((s) => ({ ...s, compareRaw: !s.compareRaw }))}
            />
          </div>
        )}

        {/* BOTTOM CAMERA DECK (Mode Carousel + Shutter Bar) */}
        <footer className="relative z-20 bg-black pb-safe pt-2">
          {/* Mode Carousel */}
          <div className="flex items-center justify-center gap-4 sm:gap-5 px-4 pb-3 overflow-x-auto no-scrollbar">
            {CAMERA_MODES.map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={isRecording}
                  onClick={() => setMode(m.id)}
                  className={`text-[11px] font-semibold tracking-wider whitespace-nowrap shrink-0 transition-colors ${
                    active ? 'text-[#FFD60A]' : 'text-white/55 hover:text-white/85'
                  } ${isRecording ? 'opacity-40 cursor-not-allowed' : ''}`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Primary Shutter Row */}
          <div className="flex items-center justify-between max-w-md mx-auto px-7 pb-1">
            {/* Left: Gallery Thumbnail or Pause Recording */}
            {isRecording ? (
              <button
                type="button"
                onClick={togglePauseRecording}
                className="w-12 h-12 rounded-full bg-white/14 hover:bg-white/22 flex items-center justify-center text-white transition-colors"
                aria-label={isPaused ? 'Lanjutkan rekaman' : 'Jeda rekaman'}
              >
                {isPaused ? <Play className="w-5 h-5 fill-white" /> : <Pause className="w-5 h-5" />}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSelectedGalleryId(gallery[0]?.id ?? null);
                  setGalleryOpen(true);
                }}
                className="w-12 h-12 rounded-xl overflow-hidden bg-white/10 border border-white/15 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
                aria-label="Buka galeri"
              >
                {latestThumbUrl ? (
                  <img
                    src={latestThumbUrl}
                    alt="Tangkapan terakhir"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImageIcon className="w-5 h-5 text-white/55" />
                )}
              </button>
            )}

            {/* Center: Iconic iPhone Shutter / Record Button */}
            <button
              type="button"
              onClick={handleShutterPress}
              disabled={cameraState !== 'live' && cameraState !== 'calibration'}
              className="w-[74px] h-[74px] rounded-full border-[4px] border-white flex items-center justify-center active:scale-95 transition-transform disabled:opacity-40"
              aria-label={
                isVideoMode
                  ? isRecording
                    ? 'Hentikan rekaman video'
                    : 'Mulai rekam video'
                  : 'Ambil foto'
              }
            >
              {isVideoMode ? (
                <span
                  className={`transition-all duration-150 ${
                    isRecording
                      ? 'w-7 h-7 rounded-md bg-[#FF3B30]'
                      : 'w-[58px] h-[58px] rounded-full bg-[#FF3B30]'
                  }`}
                />
              ) : (
                <span className="w-[58px] h-[58px] rounded-full bg-white" />
              )}
            </button>

            {/* Right: Snapshot while recording OR Flip Camera */}
            {isRecording ? (
              <button
                type="button"
                onClick={capturePhotoNow}
                className="w-12 h-12 rounded-full bg-white flex items-center justify-center text-black active:scale-90 transition-transform"
                aria-label="Ambil foto saat merekam"
                title="Ambil foto saat merekam"
              >
                <Camera className="w-5 h-5" />
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setToneTrayOpen((v) => !v)}
                  className={`lg:hidden w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                    toneTrayOpen ? 'bg-[#FFD60A] text-black' : 'bg-white/12 text-white'
                  }`}
                  aria-label="Pilih tone warna"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleFlipCamera}
                  className="w-12 h-12 rounded-full bg-white/12 hover:bg-white/20 flex items-center justify-center text-white active:rotate-180 transition-all duration-300"
                  aria-label="Putar kamera depan/belakang"
                >
                  <RefreshCcw className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        </footer>
      </div>

      {/* DESKTOP STUDIO SIDEBAR (Hidden on mobile, crisp workstation on lg+) */}
      <aside className="hidden lg:flex w-[340px] shrink-0 flex-col border-l border-white/10 bg-[#0d0d0f] overflow-hidden">
        {/* Sidebar Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold tracking-tight text-white">Lensa Pro</div>
            <div className="text-[11px] text-white/50">
              {hardware?.platformLabel ?? 'Memindai perangkat…'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setHardwareSheetOpen(true)}
            className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 text-[11px] font-medium text-white/85 transition-colors"
          >
            Diagnostik
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Tone Styles Section */}
          <section>
            <h2 className="text-xs font-semibold text-white/55 mb-3">Tone Warna (Photographic Styles)</h2>
            <TonePalette
              activeStyleId={styleId}
              onSelectStyle={handleSelectStyle}
              toneAdjust={toneAdjust}
              warmthAdjust={warmthAdjust}
              onToneChange={setToneAdjust}
              onWarmthChange={setWarmthAdjust}
              onResetAdjustments={handleResetTone}
              compareRaw={settings.compareRaw}
              onToggleCompareRaw={() => setSettings((s) => ({ ...s, compareRaw: !s.compareRaw }))}
            />
          </section>

          <hr className="border-white/8" />

          {/* Exposure EV */}
          <section className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white/55">Kompensasi EV</span>
              <span className="font-mono-num text-[#FFD60A]">
                {exposureEV > 0 ? `+${exposureEV.toFixed(1)}` : exposureEV.toFixed(1)} EV
              </span>
            </div>
            <input
              type="range"
              min={-2}
              max={2}
              step={0.1}
              value={exposureEV}
              onChange={(e) => handleExposureChange(Number(e.target.value))}
              className="camera-slider w-full"
            />
          </section>

          <hr className="border-white/8" />

          {/* Stabilization & Matched Hardware Profile */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-white/55">Stabilisasi Video</h2>
              <span className="font-mono-num text-[11px] text-white/50">
                {activeStabSource === 'hybrid'
                  ? 'EIS + Gyro + GPU'
                  : activeStabSource === 'gyro'
                    ? 'Gyro + GPU'
                    : activeStabSource === 'native'
                      ? 'EIS Native'
                      : activeStabSource === 'optical'
                        ? 'Optical GPU'
                        : 'Nonaktif'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 bg-white/[0.04] p-1 rounded-xl">
              {(
                [
                  { id: 'off', label: 'Mati' },
                  { id: 'standard', label: 'OIS+EIS' },
                  { id: 'action', label: 'Aksi' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStabilization(item.id)}
                  className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                    stabilization === item.id
                      ? 'bg-[#FFD60A] text-black'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {stabilization !== 'off' && (
              <div className="space-y-2.5 pt-1">
                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-white/60">Redaman Halus</span>
                    <span className="font-mono-num text-[#FFD60A]">
                      {settings.stabilizationStrength}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    step={5}
                    value={settings.stabilizationStrength}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        stabilizationStrength: Number(e.target.value),
                      }))
                    }
                    className="camera-slider w-full"
                  />
                </label>

                <button
                  type="button"
                  onClick={() =>
                    setSettings((s) => ({ ...s, horizonLock: !s.horizonLock }))
                  }
                  className="w-full flex items-center justify-between py-1 text-left"
                >
                  <span className="text-[11px] text-white/75">Kunci Horizon (Anti-Miring)</span>
                  <span
                    className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                      settings.horizonLock ? 'bg-[#FFD60A] justify-end' : 'bg-white/20 justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                  </span>
                </button>
              </div>
            )}

            <div className="divide-y divide-white/6 text-[11px] pt-1">
              <div className="py-1.5 flex items-center justify-between gap-2">
                <span className="text-white/50">GPU</span>
                <span className="font-mono-num text-white/85 truncate max-w-[190px]">
                  {hardware?.gpuRenderer ?? '—'}
                </span>
              </div>
              <div className="py-1.5 flex items-center justify-between gap-2">
                <span className="text-white/50">Codec Rekam</span>
                <span className="font-mono-num text-[#FFD60A] truncate">
                  {hardware?.bestCodec.label ?? '—'}
                </span>
              </div>
              <div className="py-1.5 flex items-center justify-between gap-2">
                <span className="text-white/50">Sensor Aktif</span>
                <span className="font-mono-num text-white/85">
                  {hardware && hardware.actualWidth > 0
                    ? `${hardware.actualWidth}×${hardware.actualHeight} · ${hardware.actualFps}fps`
                    : '—'}
                </span>
              </div>
            </div>

            {hardware?.hasGyroscope && hardware.gyroPermissionState === 'prompt' && (
              <button
                type="button"
                onClick={handleEnableGyro}
                className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/16 text-xs font-medium text-white flex items-center justify-center gap-1.5 transition-colors"
              >
                <Compass className="w-3.5 h-3.5 text-[#FFD60A]" />
                <span>Izinkan Giroskop</span>
              </button>
            )}
          </section>

          <hr className="border-white/8" />

          {/* Quick Recent Gallery Strip */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-white/55">
                Tangkapan Terbaru ({gallery.length})
              </h2>
              {gallery.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await clearGalleryItems().catch(() => {});
                    setGallery([]);
                  }}
                  className="text-[11px] text-white/45 hover:text-[#FF453A] transition-colors"
                >
                  Bersihkan
                </button>
              )}
            </div>

            {gallery.length === 0 ? (
              <div className="py-5 text-center rounded-xl bg-white/[0.03] border border-white/6 text-[11px] text-white/45">
                Foto & video tersimpan otomatis di perangkat
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-1.5">
                {gallery.slice(0, 8).map((item) => (
                  <RecentThumb
                    key={item.id}
                    item={item}
                    onClick={() => {
                      setSelectedGalleryId(item.id);
                      setGalleryOpen(true);
                    }}
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Footer Hints */}
        <div className="px-5 py-3 border-t border-white/10 flex items-center justify-between text-[11px] text-white/40">
          <span>Spasi: Potret / Rekam</span>
          <span>G: Kisi · C: Banding</span>
        </div>
      </aside>

      {/* Hardware Diagnostics & Settings Modal */}
      <HardwareSheet
        open={hardwareSheetOpen}
        onClose={() => setHardwareSheetOpen(false)}
        hardware={hardware}
        selectedLensId={selectedLensId}
        onSelectLens={async (deviceId) => {
          setSelectedLensId(deviceId);
          setZoom(
            deviceId === savedUltrawideId || deviceId === hardware?.ultrawideLensId
              ? ultrawideRatio
              : 1
          );
          await startCamera({ deviceId });
        }}
        ultrawideRatio={ultrawideRatio}
        onChangeUltrawideRatio={handleChangeUltrawideRatio}
        savedUltrawideId={savedUltrawideId}
        onPinUltrawideLens={handlePinUltrawideLens}
        onAutoDetectUltrawide={handleAutoDetectUltrawide}
        isProbingLenses={isProbingLenses}
        probedNotes={probedNotes}
        probedPreviews={probedPreviews}
        presetId={presetId}
        onSelectPreset={handleSelectPreset}
        stabilization={stabilization}
        onSelectStabilization={async (modeNext) => {
          setStabilization(modeNext);
          engineRef.current?.resetStabilizer();
          const track = streamRef.current?.getVideoTracks()[0] ?? null;
          if (track && hardware?.supportsNativeStabilization) {
            await applyHardwareConstraint(track, {
              imageStabilization: modeNext !== 'off',
              videoStabilization: modeNext !== 'off',
            });
          }
        }}
        settings={settings}
        onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
        onEnableGyro={handleEnableGyro}
        onRescanHardware={handleRescanHardware}
      />

      {/* Local Gallery Lightbox Modal */}
      <GalleryModal
        open={galleryOpen}
        items={gallery}
        initialId={selectedGalleryId}
        onClose={() => setGalleryOpen(false)}
        onDelete={handleDeleteGalleryItem}
      />
    </div>
  );
}

function RecentThumb({ item, onClick }: { item: GalleryItem; onClick: () => void }) {
  const url = useMemo(() => URL.createObjectURL(item.thumbnailBlob ?? item.blob), [item]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  return (
    <button
      type="button"
      onClick={onClick}
      className="relative aspect-square rounded-lg overflow-hidden bg-white/5 hover:opacity-90 transition-opacity border border-white/8"
    >
      <img src={url} alt={item.toneStyleName} className="w-full h-full object-cover" />
      {item.kind === 'video' && (
        <span className="absolute bottom-0.5 right-0.5 px-1 py-0.5 rounded bg-black/75 text-[9px] font-mono-num text-white leading-none">
          {formatDuration(item.durationSec ?? 0)}
        </span>
      )}
    </button>
  );
}
