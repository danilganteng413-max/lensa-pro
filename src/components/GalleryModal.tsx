import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Share2, Trash2, X } from 'lucide-react';
import type { GalleryItem } from '../types/camera';
import { formatBytes, formatDuration } from '../utils/cameraHardware';

interface GalleryModalProps {
  open: boolean;
  items: GalleryItem[];
  initialId: string | null;
  onClose: () => void;
  onDelete: (id: string) => void;
}

export function GalleryModal({ open, items, initialId, onClose, onDelete }: GalleryModalProps) {
  const [activeId, setActiveId] = useState<string | null>(initialId);

  useEffect(() => {
    if (open) {
      setActiveId(initialId ?? items[0]?.id ?? null);
    }
  }, [open, initialId, items]);

  const activeIndex = useMemo(
    () => items.findIndex((item) => item.id === activeId),
    [items, activeId]
  );
  const activeItem = activeIndex >= 0 ? items[activeIndex] : items[0] ?? null;

  const objectUrls = useMemo(() => {
    const map = new Map<string, string>();
    items.forEach((item) => {
      map.set(item.id, URL.createObjectURL(item.blob));
    });
    return map;
  }, [items]);

  useEffect(() => {
    return () => {
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [objectUrls]);

  if (!open) return null;

  const activeUrl = activeItem ? objectUrls.get(activeItem.id) ?? '' : '';

  const handleDownload = () => {
    if (!activeItem || !activeUrl) return;
    const a = document.createElement('a');
    a.href = activeUrl;
    const stamp = new Date(activeItem.createdAt).toISOString().replace(/[:.]/g, '-').slice(0, 19);
    a.download = `LensaPro-${activeItem.kind === 'video' ? 'Video' : 'Foto'}-${stamp}.${activeItem.extension}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleShare = async () => {
    if (!activeItem) return;
    const nav = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean;
    };
    const file = new File([activeItem.blob], `lensapro.${activeItem.extension}`, {
      type: activeItem.mimeType,
    });
    if (nav.share && (!nav.canShare || nav.canShare({ files: [file] }))) {
      try {
        await nav.share({
          files: [file],
          title: activeItem.kind === 'video' ? 'Video Lensa Pro' : 'Foto Lensa Pro',
        });
      } catch {
        // User canceled share dialog
      }
    } else {
      handleDownload();
    }
  };

  const handlePrev = () => {
    if (activeIndex > 0) setActiveId(items[activeIndex - 1].id);
  };

  const handleNext = () => {
    if (activeIndex < items.length - 1) setActiveId(items[activeIndex + 1].id);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Galeri Media"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-3 pt-safe border-b border-white/10">
        <button
          type="button"
          onClick={onClose}
          className="h-10 px-3 flex items-center gap-1.5 rounded-full bg-white/8 hover:bg-white/15 text-sm font-medium transition-colors"
        >
          <X className="w-4 h-4" />
          <span>Tutup</span>
        </button>

        <div className="text-center">
          <div className="text-sm font-semibold">
            {activeItem
              ? `${activeItem.kind === 'video' ? 'Video' : 'Foto'} · ${activeItem.toneStyleName}`
              : 'Galeri Kosong'}
          </div>
          {activeItem && (
            <div className="text-[11px] text-white/55 font-mono-num">
              {activeItem.width}×{activeItem.height} · {formatBytes(activeItem.sizeBytes)}
              {activeItem.durationSec ? ` · ${formatDuration(activeItem.durationSec)}` : ''}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {activeItem && (
            <>
              <button
                type="button"
                onClick={handleShare}
                className="w-10 h-10 flex items-center justify-center rounded-full bg-white/8 hover:bg-white/15 text-white transition-colors"
                aria-label="Bagikan media"
              >
                <Share2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="w-10 h-10 flex items-center justify-center rounded-full bg-[#FFD60A] text-black hover:bg-[#ffe14a] transition-colors"
                aria-label="Unduh media"
              >
                <Download className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Media Stage */}
      <div className="flex-1 relative flex items-center justify-center overflow-hidden p-4">
        {!activeItem ? (
          <div className="text-center text-white/55 space-y-2">
            <p className="text-sm font-medium text-white/80">Belum ada foto atau video tersimpan</p>
            <p className="text-xs">Ambil gambar atau rekam video untuk melihatnya di sini.</p>
          </div>
        ) : activeItem.kind === 'video' ? (
          <video
            key={activeItem.id}
            src={activeUrl}
            controls
            autoPlay
            playsInline
            className="max-h-full max-w-full rounded-xl bg-black"
          />
        ) : (
          <img
            src={activeUrl}
            alt={`Hasil foto ${activeItem.toneStyleName}`}
            className="max-h-full max-w-full object-contain rounded-lg"
          />
        )}

        {activeItem && activeIndex > 0 && (
          <button
            type="button"
            onClick={handlePrev}
            className="absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/55 border border-white/15 flex items-center justify-center text-white hover:bg-black/80 transition-colors"
            aria-label="Media sebelumnya"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
        {activeItem && activeIndex >= 0 && activeIndex < items.length - 1 && (
          <button
            type="button"
            onClick={handleNext}
            className="absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/55 border border-white/15 flex items-center justify-center text-white hover:bg-black/80 transition-colors"
            aria-label="Media berikutnya"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Metadata + Filmstrip */}
      {activeItem && (
        <div className="border-t border-white/10 bg-[#0d0d0f] pb-safe">
          <div className="px-4 py-2.5 flex items-center justify-between gap-4 text-xs text-white/60 border-b border-white/8">
            <div className="truncate">
              {new Date(activeItem.createdAt).toLocaleString('id-ID', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}{' '}
              · Stabilisasi {activeItem.stabilization === 'action' ? 'Mode Aksi' : activeItem.stabilization === 'standard' ? 'Standar' : 'Mati'}
              {activeItem.codecLabel ? ` · ${activeItem.codecLabel}` : ''}
            </div>
            <button
              type="button"
              onClick={() => onDelete(activeItem.id)}
              className="flex items-center gap-1 text-[#FF453A] hover:text-[#ff6961] font-medium shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus</span>
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto px-4 py-3 no-scrollbar">
            {items.map((item) => {
              const selected = item.id === activeItem.id;
              const thumbUrl = objectUrls.get(item.id) ?? '';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  className={`relative w-14 h-14 rounded-lg overflow-hidden shrink-0 border-2 transition-transform ${
                    selected ? 'border-[#FFD60A] scale-105' : 'border-transparent opacity-65 hover:opacity-100'
                  }`}
                >
                  {item.kind === 'video' ? (
                    <video
                      src={thumbUrl}
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img src={thumbUrl} alt="" className="w-full h-full object-cover" />
                  )}
                  {item.kind === 'video' && (
                    <span className="absolute bottom-0.5 right-0.5 px-1 py-0.5 rounded bg-black/75 text-[9px] font-mono-num text-white leading-none">
                      {formatDuration(item.durationSec ?? 0)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
