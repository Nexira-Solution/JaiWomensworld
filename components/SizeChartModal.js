'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { X, ChevronLeft, ChevronRight, Ruler, Image as ImageIcon } from 'lucide-react';

export default function SizeChartModal({
  images = [],
  category = null,
  productName = '',
  onClose,
}) {
  const hasImages = Array.isArray(images) && images.length > 0;
  const [imgIndex, setImgIndex] = useState(0);

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const prev = () => setImgIndex((i) => (i === 0 ? images.length - 1 : i - 1));
  const next = () => setImgIndex((i) => (i === images.length - 1 ? 0 : i + 1));

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[10000] flex items-center justify-center p-2.5 sm:p-4 md:p-6 bg-[#12233F]/75 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-chart-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg sm:max-w-xl md:max-w-2xl max-h-[92vh] flex flex-col bg-white rounded-2xl shadow-2xl border border-[#F5D5DB] overflow-hidden mx-1 sm:mx-0"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#F5D5DB] bg-[#FFF4F3]">
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <div className="w-8 h-8 rounded-full bg-[#FCE4E8] flex items-center justify-center text-[#B02F5E] shrink-0">
              <Ruler size={16} />
            </div>
            <div className="min-w-0">
              <h2 id="size-chart-title" className="font-display font-bold text-base sm:text-lg md:text-xl text-[#12233F] truncate">
                {category?.name || 'Product'} Size Chart
              </h2>
              <p className="text-[11px] sm:text-xs text-[#7B5D69] truncate">
                {productName ? `${productName} · ` : ''}Official size chart
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#7B5D69] hover:text-[#12233F] hover:bg-white border border-transparent hover:border-[#F5D5DB] transition-all cursor-pointer shrink-0"
            aria-label="Close size chart"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 no-scrollbar">
          {hasImages ? (
            <div className="space-y-3">
              <div className="relative w-full min-h-[260px] sm:min-h-[400px] max-h-[58vh] bg-[#FFF4F3] rounded-xl border border-[#F5D5DB] overflow-hidden flex items-center justify-center">
                <Image
                  src={images[imgIndex]}
                  alt={`Size chart ${imgIndex + 1} of ${images.length}`}
                  width={800}
                  height={800}
                  className="w-full h-auto max-h-[56vh] object-contain p-2"
                  priority
                />

                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={prev}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/90 hover:bg-white text-[#12233F] shadow-md border border-[#F5D5DB] flex items-center justify-center transition-all cursor-pointer"
                      aria-label="Previous chart image"
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <button
                      type="button"
                      onClick={next}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/90 hover:bg-white text-[#12233F] shadow-md border border-[#F5D5DB] flex items-center justify-center transition-all cursor-pointer"
                      aria-label="Next chart image"
                    >
                      <ChevronRight size={20} />
                    </button>
                    <div className="absolute bottom-3 right-3 text-[11px] sm:text-xs px-2.5 py-1 rounded bg-[#12233F]/80 text-white font-medium">
                      {imgIndex + 1} / {images.length}
                    </div>
                  </>
                )}
              </div>
              <p className="text-[11px] text-center text-[#7B5D69]">
                Official size chart from Jai Womens World. Swipe or use buttons to view more if available.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 sm:py-14 px-4 text-center min-h-[260px] sm:min-h-[340px] bg-[#FFF4F3]/50 rounded-xl border border-dashed border-[#F5D5DB]">
              <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-[#FCE4E8] flex items-center justify-center text-[#B02F5E] mb-3">
                <ImageIcon size={26} />
              </div>
              <h3 className="font-display font-semibold text-base sm:text-lg text-[#12233F] mb-1.5">
                No Size Chart Images Available
              </h3>
              <p className="text-xs sm:text-sm text-[#7B5D69] max-w-sm mb-4 leading-relaxed">
                A visual measurement diagram image is not uploaded for this product.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-[#F5D5DB] bg-white flex items-center justify-between gap-3">
          <p className="text-[11px] text-[#7B5D69] truncate">
            Sizing provided directly by Jai Womens World.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 sm:px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider bg-[#12233F] hover:bg-[#B02F5E] text-white transition-all cursor-pointer shrink-0"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
