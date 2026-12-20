import { RotateCcw, SplitSquareHorizontal } from 'lucide-react';
import type { ToneStyle, ToneStyleId } from '../types/camera';
import { TONE_STYLES } from '../utils/cameraHardware';

interface TonePaletteProps {
  activeStyleId: ToneStyleId;
  onSelectStyle: (style: ToneStyle) => void;
  toneAdjust: number;
  warmthAdjust: number;
  onToneChange: (val: number) => void;
  onWarmthChange: (val: number) => void;
  onResetAdjustments: () => void;
  compareRaw: boolean;
  onToggleCompareRaw: () => void;
  compact?: boolean;
}

export function TonePalette({
  activeStyleId,
  onSelectStyle,
  toneAdjust,
  warmthAdjust,
  onToneChange,
  onWarmthChange,
  onResetAdjustments,
  compareRaw,
  onToggleCompareRaw,
  compact = false,
}: TonePaletteProps) {
  const activeStyle = TONE_STYLES.find((s) => s.id === activeStyleId) ?? TONE_STYLES[0];
  const isModified = toneAdjust !== activeStyle.defaultTone || warmthAdjust !== activeStyle.defaultWarmth;

  return (
    <div className={compact ? 'space-y-3' : 'space-y-4'}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-white">{activeStyle.name}</div>
          {!compact && (
            <p className="text-[11px] text-white/55 mt-0.5 leading-snug">{activeStyle.description}</p>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleCompareRaw}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
              compareRaw
                ? 'bg-[#FFD60A] text-black'
                : 'bg-white/8 text-white/75 hover:bg-white/15 hover:text-white'
            }`}
            title="Bandingkan gambar sensor asli dan hasil tone"
          >
            <SplitSquareHorizontal className="w-3.5 h-3.5" />
            <span>Banding</span>
          </button>
          {isModified && (
            <button
              type="button"
              onClick={onResetAdjustments}
              className="w-8 h-8 rounded-lg bg-white/8 hover:bg-white/15 text-white/75 hover:text-white flex items-center justify-center transition-colors"
              aria-label="Reset tone dan kehangatan"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Style swatches */}
      <div className={compact ? 'flex gap-2 overflow-x-auto no-scrollbar pb-1' : 'grid grid-cols-4 gap-2'}>
        {TONE_STYLES.map((style) => {
          const active = style.id === activeStyleId;
          return (
            <button
              key={style.id}
              type="button"
              onClick={() => onSelectStyle(style)}
              className={`group flex flex-col items-center gap-1.5 p-1.5 rounded-xl transition-colors ${
                compact ? 'min-w-[60px] shrink-0' : ''
              } ${active ? 'bg-white/12' : 'hover:bg-white/[0.06]'}`}
            >
              <span
                className={`w-9 h-9 rounded-full transition-transform ${
                  active
                    ? 'ring-2 ring-[#FFD60A] ring-offset-2 ring-offset-black scale-105'
                    : 'ring-1 ring-white/15 group-hover:scale-105'
                }`}
                style={{ background: style.swatchGradient }}
              />
              <span
                className={`text-[11px] font-medium whitespace-nowrap ${
                  active ? 'text-[#FFD60A]' : 'text-white/70'
                }`}
              >
                {style.shortName}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tone & Warmth sliders */}
      <div className={compact ? 'grid grid-cols-2 gap-4 pt-1' : 'space-y-3 pt-1'}>
        <label className="block space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-white/65">Tone</span>
            <span className="font-mono-num text-white/90">
              {toneAdjust > 0 ? `+${toneAdjust}` : toneAdjust}
            </span>
          </div>
          <input
            type="range"
            min={-50}
            max={50}
            value={toneAdjust}
            onChange={(e) => onToneChange(Number(e.target.value))}
            className="camera-slider w-full"
          />
        </label>

        <label className="block space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-white/65">Kehangatan</span>
            <span className="font-mono-num text-white/90">
              {warmthAdjust > 0 ? `+${warmthAdjust}` : warmthAdjust}
            </span>
          </div>
          <input
            type="range"
            min={-50}
            max={50}
            value={warmthAdjust}
            onChange={(e) => onWarmthChange(Number(e.target.value))}
            className="camera-slider w-full"
          />
        </label>
      </div>
    </div>
  );
}
