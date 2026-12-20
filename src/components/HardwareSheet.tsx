import {
  Camera,
  Check,
  Compass,
  Cpu,
  Grid3X3,
  Layers,
  ScanSearch,
  ShieldCheck,
  SlidersHorizontal,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AspectRatioOption,
  CameraSettings,
  HardwareProfile,
  ResolutionPresetId,
  StabilizationMode,
} from '../types/camera';
import { RESOLUTION_PRESETS } from '../utils/cameraHardware';

interface HardwareSheetProps {
  open: boolean;
  onClose: () => void;
  hardware: HardwareProfile | null;
  selectedLensId: string;
  onSelectLens: (deviceId: string) => void;
  ultrawideRatio: 0.5 | 0.6;
  onChangeUltrawideRatio: (ratio: 0.5 | 0.6) => void;
  savedUltrawideId: string | null;
  onPinUltrawideLens: (deviceId: string) => void;
  onAutoDetectUltrawide: () => void;
  isProbingLenses: boolean;
  probedNotes: Record<string, string>;
  probedPreviews: Record<string, string>;
  presetId: ResolutionPresetId;
  onSelectPreset: (preset: ResolutionPresetId) => void;
  stabilization: StabilizationMode;
  onSelectStabilization: (mode: StabilizationMode) => void;
  settings: CameraSettings;
  onUpdateSettings: (patch: Partial<CameraSettings>) => void;
  onEnableGyro: () => void;
  onRescanHardware: () => void;
}

export function HardwareSheet({
  open,
  onClose,
  hardware,
  selectedLensId,
  onSelectLens,
  ultrawideRatio,
  onChangeUltrawideRatio,
  savedUltrawideId,
  onPinUltrawideLens,
  onAutoDetectUltrawide,
  isProbingLenses,
  probedNotes,
  probedPreviews,
  presetId,
  onSelectPreset,
  stabilization,
  onSelectStabilization,
  settings,
  onUpdateSettings,
  onEnableGyro,
  onRescanHardware,
}: HardwareSheetProps) {
  if (!open) return null;

  const aspectOptions: AspectRatioOption[] = ['4:3', '16:9', '1:1'];
  const timerOptions: Array<0 | 3 | 10> = [0, 3, 10];
  const stabOptions: Array<{ id: StabilizationMode; label: string; desc: string }> = [
    { id: 'off', label: 'Mati', desc: 'Sensor murni tanpa crop' },
    { id: 'standard', label: 'OIS + EIS', desc: 'Halus alami, crop tipis (6–8%)' },
    { id: 'action', label: 'Mode Aksi', desc: 'Anti-goyang jalan & lari (crop 18%)' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Diagnostik Hardware dan Pengaturan Kamera"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-xl max-h-[88vh] flex flex-col bg-[#111113] text-[#F5F5F7] rounded-t-3xl md:rounded-2xl border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="md:hidden w-10 h-1 rounded-full bg-white/25 mx-auto mt-2.5" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Hardware & Pengaturan</h2>
            <p className="text-xs text-white/55 mt-0.5">
              {hardware?.platformLabel || 'Memindai perangkat…'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRescanHardware}
              className="px-3 py-1.5 text-xs font-medium text-white/80 hover:text-white bg-white/8 hover:bg-white/14 rounded-lg transition-colors whitespace-nowrap"
            >
              Pindai Ulang
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 flex items-center justify-center rounded-full bg-white/8 hover:bg-white/16 text-white/80 hover:text-white transition-colors"
              aria-label="Tutup panel pengaturan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Hardware Diagnostics */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-white/60">
              <Cpu className="w-3.5 h-3.5" />
              <span>Profil Hardware Terdeteksi</span>
            </div>

            <div className="divide-y divide-white/8 border-y border-white/8 text-sm">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="text-white/60">Renderer GPU</span>
                <span className="font-mono-num text-xs text-right text-[#F5F5F7] truncate max-w-[62%]">
                  {hardware ? `${hardware.hasWebGL2 ? 'WebGL2 · ' : ''}${hardware.gpuRenderer}` : '—'}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="text-white/60">Resolusi Sensor Aktif</span>
                <span className="font-mono-num text-xs text-[#F5F5F7]">
                  {hardware && hardware.actualWidth > 0
                    ? `${hardware.actualWidth} × ${hardware.actualHeight} · ${hardware.actualFps} fps`
                    : 'Menunggu kamera'}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="text-white/60">Maksimum Hardware</span>
                <span className="font-mono-num text-xs text-[#F5F5F7]">
                  {hardware ? `${hardware.maxWidth} × ${hardware.maxHeight} · ${hardware.maxFps} fps` : '—'}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="text-white/60">Encoder Video Terbaik</span>
                <span className="font-mono-num text-xs text-[#FFD60A]">
                  {hardware?.bestCodec.label || '—'}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="text-white/60">Jalur Stabilisasi</span>
                <span className="text-xs font-medium text-[#F5F5F7] text-right">
                  {hardware?.stabilizationSummary || '—'}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="text-white/60">Driver EIS/OIS Native</span>
                <span className="text-xs font-medium text-[#F5F5F7]">
                  {hardware?.supportsNativeStabilization ? 'Didukung Hardware' : 'Otomatis GPU'}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="text-white/60">Zoom Optik / Hardware</span>
                <span className="font-mono-num text-xs text-[#F5F5F7]">
                  {hardware?.supportsHardwareZoom
                    ? `${hardware.zoomMin.toFixed(1)}× – ${hardware.zoomMax.toFixed(1)}×`
                    : 'Crop Digital GPU'}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="text-white/60">Dukungan {ultrawideRatio.toFixed(1)}× Ultra-Wide</span>
                <span className="text-xs font-medium text-[#FFD60A] text-right">
                  {hardware?.supportsHardwareUltrawideZoom
                    ? `Zoom Hardware (${hardware.zoomMin.toFixed(1)}×)`
                    : hardware?.ultrawideLensId
                      ? savedUltrawideId === hardware.ultrawideLensId
                        ? `Tersimpan (${ultrawideRatio.toFixed(1)}× Fisik)`
                        : 'Lensa Fisik Terdeteksi'
                      : hardware && hardware.rearLensesCount >= 2
                        ? 'Multi-Lensa (Pilih di Bawah)'
                        : 'Cek via Pindai Lensa'}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="text-white/60">Flash LED / Torch</span>
                <span className="text-xs font-medium text-[#F5F5F7]">
                  {hardware?.supportsTorch ? 'LED Hardware Tersedia' : 'Layar Fill-Flash'}
                </span>
              </div>
            </div>

            {hardware?.hasGyroscope && hardware.gyroPermissionState === 'prompt' && (
              <button
                type="button"
                onClick={onEnableGyro}
                className="w-full py-2.5 px-4 flex items-center justify-center gap-2 rounded-xl bg-[#FFD60A] text-black text-xs font-semibold hover:bg-[#ffe043] transition-colors"
              >
                <Compass className="w-4 h-4" />
                <span>Aktifkan Sensor Giroskop (Horizon Lock)</span>
              </button>
            )}
          </section>

          {/* Stabilization mode */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-white/60">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Stabilisasi Video</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {stabOptions.map((opt) => {
                const active = stabilization === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSelectStabilization(opt.id)}
                    className={`p-3 rounded-xl text-left border transition-colors ${
                      active
                        ? 'bg-[#FFD60A]/14 border-[#FFD60A] text-white'
                        : 'bg-white/[0.04] border-white/10 text-white/75 hover:bg-white/[0.08]'
                    }`}
                  >
                    <div className={`text-xs font-semibold ${active ? 'text-[#FFD60A]' : 'text-white'}`}>
                      {opt.label}
                    </div>
                    <div className="text-[11px] text-white/55 mt-1 leading-snug">{opt.desc}</div>
                  </button>
                );
              })}
            </div>

            {stabilization !== 'off' && (
              <div className="pt-1 space-y-3">
                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-white/75">Kekuatan Redaman (Damping)</span>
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
                      onUpdateSettings({ stabilizationStrength: Number(e.target.value) })
                    }
                    className="camera-slider w-full"
                  />
                </label>

                <ToggleRow
                  label="Kunci Horizon (Anti-Miring Roll)"
                  checked={settings.horizonLock}
                  onChange={(v) => onUpdateSettings({ horizonLock: v })}
                />
              </div>
            )}
          </section>

          {/* Lenses */}
          {hardware && hardware.lenses.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-white/60">
                  <Camera className="w-3.5 h-3.5" />
                  <span>Pilih Lensa Perangkat ({hardware.lenses.length})</span>
                </div>
                <button
                  type="button"
                  disabled={isProbingLenses}
                  onClick={onAutoDetectUltrawide}
                  className="px-2.5 py-1 rounded-lg bg-[#FFD60A]/15 hover:bg-[#FFD60A]/25 text-[#FFD60A] text-[11px] font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <ScanSearch className="w-3.5 h-3.5" />
                  <span>{isProbingLenses ? 'Memindai…' : `Cari Lensa ${ultrawideRatio.toFixed(1)}×`}</span>
                </button>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-white/8">
                <span className="text-xs text-white/75">Rasio Lensa Ultra-Wide</span>
                <div className="flex items-center gap-1 bg-white/8 p-0.5 rounded-lg">
                  {([0.6, 0.5] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => onChangeUltrawideRatio(ratio)}
                      className={`px-2.5 py-1 text-xs font-mono-num rounded-md transition-colors ${
                        ultrawideRatio === ratio
                          ? 'bg-[#FFD60A] text-black font-semibold'
                          : 'text-white/70 hover:text-white'
                      }`}
                    >
                      {ratio.toFixed(1)}×
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                {hardware.lenses.map((lens) => {
                  const active = lens.deviceId === selectedLensId;
                  const isUltra =
                    savedUltrawideId === lens.deviceId ||
                    (!savedUltrawideId && hardware.ultrawideLensId === lens.deviceId);
                  const probeInfo = probedNotes[lens.deviceId];
                  const previewUrl = probedPreviews[lens.deviceId];
                  return (
                    <div
                      key={lens.deviceId}
                      className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-2.5 border transition-colors ${
                        active
                          ? 'bg-white/12 border-[#FFD60A]/80 text-white'
                          : 'bg-white/[0.03] border-white/8 text-white/75 hover:bg-white/[0.07]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectLens(lens.deviceId)}
                        className="flex-1 min-w-0 flex items-center gap-2.5 text-left pr-1"
                      >
                        {previewUrl && (
                          <img
                            src={previewUrl}
                            alt={lens.label}
                            className="w-12 h-9 rounded-md object-cover shrink-0 border border-white/15 bg-black"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-medium truncate">{lens.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-[#FFD60A] shrink-0" />}
                          </div>
                          <div className="text-[11px] text-white/50 truncate mt-0.5">
                            {lens.facing === 'environment'
                              ? 'Belakang'
                              : lens.facing === 'user'
                                ? 'Depan'
                                : 'Eksternal'}
                            {isUltra ? ` · ${ultrawideRatio.toFixed(1)}× Ultra-Wide` : ''}
                            {probeInfo ? ` · ${probeInfo}` : ''}
                          </div>
                        </div>
                      </button>
                      {lens.facing !== 'user' && (
                        <button
                          type="button"
                          onClick={() => onPinUltrawideLens(lens.deviceId)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            isUltra
                              ? 'bg-[#FFD60A] text-black'
                              : 'bg-white/8 hover:bg-white/16 text-white/80'
                          }`}
                          title={`Jadikan lensa ini sebagai tombol ${ultrawideRatio.toFixed(1)}× Ultra-Wide`}
                        >
                          {isUltra ? `${ultrawideRatio.toFixed(1)}× Aktif` : `Set ${ultrawideRatio.toFixed(1)}×`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {hardware.rearLensesCount <= 1 && !hardware.supportsHardwareUltrawideZoom && (
                <div className="p-3 rounded-xl bg-[#FF9F0A]/12 border border-[#FF9F0A]/35 text-[11px] text-[#FFD9A0] leading-relaxed space-y-1">
                  <div className="font-semibold text-[#FFD60A]">
                    Browser hanya membuka 1 lensa belakang (zoom min {hardware.zoomMin.toFixed(1)}×)
                  </div>
                  <p>
                    Itulah sebabnya tombol {ultrawideRatio.toFixed(1)}× terlihat sama dengan 1× — sistem/browser
                    saat ini membatasi akses ke sensor fisik {ultrawideRatio.toFixed(1)}× hanya untuk aplikasi kamera bawaan HP.
                    Coba buka lewat Google Chrome terbaru, Samsung Internet (HP Samsung), atau Firefox.
                  </p>
                </div>
              )}

              <p className="text-[11px] text-white/45 leading-relaxed">
                Pada beberapa HP Android, nama lensa {ultrawideRatio.toFixed(1)}× muncul generik seperti{' '}
                <span className="font-mono-num text-white/65">camera2 2</span> atau{' '}
                <span className="font-mono-num text-white/65">camera2 3</span>. Tekan{' '}
                <span className="text-white/70">Cari Lensa {ultrawideRatio.toFixed(1)}×</span> untuk
                memotret pratinjau tiap lensa belakang, lalu pilih yang sudutnya paling lebar dan tekan{' '}
                <span className="text-white/70">Set {ultrawideRatio.toFixed(1)}×</span>.
              </p>
            </section>
          )}

          {/* Resolution Presets */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-white/60">
              <Layers className="w-3.5 h-3.5" />
              <span>Resolusi & Frame Rate</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(hardware?.supportedPresets ?? ['720p30', '1080p30']).map((id) => {
                const preset = RESOLUTION_PRESETS[id];
                const active = id === presetId;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectPreset(id)}
                    className={`py-2.5 px-3 rounded-xl font-mono-num text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[#FFD60A] border-[#FFD60A] text-black'
                        : 'bg-white/[0.04] border-white/10 text-white/80 hover:bg-white/[0.09]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Composition & Camera Behavior */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-white/60">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Komposisi & Preferensi</span>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-white/8">
              <span className="text-sm text-white/85 flex items-center gap-2">
                <Grid3X3 className="w-4 h-4 text-white/55" />
                Rasio Aspek Foto
              </span>
              <div className="flex items-center gap-1 bg-white/8 p-0.5 rounded-lg">
                {aspectOptions.map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => onUpdateSettings({ aspectRatio: ratio })}
                    className={`px-2.5 py-1 text-xs font-mono-num rounded-md transition-colors ${
                      settings.aspectRatio === ratio
                        ? 'bg-white text-black font-semibold'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-white/8">
              <span className="text-sm text-white/85">Timer Rana</span>
              <div className="flex items-center gap-1 bg-white/8 p-0.5 rounded-lg">
                {timerOptions.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => onUpdateSettings({ timerSec: sec })}
                    className={`px-2.5 py-1 text-xs font-mono-num rounded-md transition-colors ${
                      settings.timerSec === sec
                        ? 'bg-white text-black font-semibold'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {sec === 0 ? 'Mati' : `${sec}d`}
                  </button>
                ))}
              </div>
            </div>

            <ToggleRow
              label="Kisi Komposisi 3×3"
              checked={settings.showGrid}
              onChange={(v) => onUpdateSettings({ showGrid: v })}
            />
            <ToggleRow
              label="Indikator Level Horizon"
              checked={settings.showLevel}
              onChange={(v) => onUpdateSettings({ showLevel: v })}
            />
            <ToggleRow
              label="Cermin Kamera Depan"
              checked={settings.mirrorFront}
              onChange={(v) => onUpdateSettings({ mirrorFront: v })}
            />
            <ToggleRow
              label="Suara Rana"
              icon={<Volume2 className="w-4 h-4 text-white/55" />}
              checked={settings.shutterSound}
              onChange={(v) => onUpdateSettings({ shutterSound: v })}
            />
          </section>
        </div>
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  icon,
  checked,
  onChange,
}: {
  label: string;
  icon?: React.ReactNode;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between py-2 text-left border-b border-white/8 last:border-b-0"
    >
      <span className="text-sm text-white/85 flex items-center gap-2">
        {icon}
        {label}
      </span>
      <span
        className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
          checked ? 'bg-[#FFD60A] justify-end' : 'bg-white/20 justify-start'
        }`}
      >
        <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
      </span>
    </button>
  );
}
