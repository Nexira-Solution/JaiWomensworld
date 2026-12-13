'use client';

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Ruler } from 'lucide-react';
import { normalizeSizeChart, getDisplayableRows } from '@/lib/sizeChart';

export default function SizeChartModal({
  sizeChart = null,
  category = null,
  productName = '',
  availableSizes = [],
  onClose,
}) {
  const chart = normalizeSizeChart(sizeChart, category);
  const columns = Array.isArray(chart.columns) && chart.columns.length > 0 ? chart.columns : ['Size'];
  const measurementCols = columns.slice(1);
  const rows = getDisplayableRows(chart);
  const categoryLabel = chart.category || category?.name || 'Product';
  const unitLabel = chart.unit === 'cm' ? 'CM' : 'Inches';

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!chart.enabled) return null;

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
        className="relative w-full max-w-lg sm:max-w-xl md:max-w-4xl max-h-[92vh] flex flex-col bg-white rounded-2xl shadow-2xl border border-[#F5D5DB] overflow-hidden mx-1 sm:mx-0"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#F5D5DB] bg-[#FFF4F3]">
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <div className="w-8 h-8 rounded-full bg-[#FCE4E8] flex items-center justify-center text-[#B02F5E] shrink-0">
              <Ruler size={16} />
            </div>
            <div className="min-w-0">
              <h2 id="size-chart-title" className="font-display font-bold text-base sm:text-lg md:text-xl text-[#12233F] truncate">
                {categoryLabel} Size Chart
              </h2>
              <p className="text-[11px] sm:text-xs text-[#7B5D69] truncate">
                {productName ? `${productName} · ` : ''}Measurements in {unitLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#7B5D69] hover:text-[#12233F] hover:bg-white border border-transparent hover:border-[#F5D5DB] transition-all cursor-pointer shrink-0"
            aria-label="Close size chart"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 no-scrollbar space-y-4">
          {rows.length > 0 ? (
            <>
              {/* Category & Unit Indicator Bar */}
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#12233F] truncate">
                  {categoryLabel} Measurements
                </p>
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#12233F] text-white text-[11px] font-semibold tracking-wide shrink-0">
                  Unit: {unitLabel}
                </span>
              </div>

              {/* Responsive table: compact columns on mobile, full spacing on larger screens */}
              <div className="overflow-hidden rounded-xl border border-[#F5D5DB] shadow-xs">
                <table className="w-full table-fixed text-xs sm:text-sm">
                  <thead className="bg-[#FFF4F3] text-[#12233F] uppercase tracking-wider font-semibold border-b border-[#F5D5DB]">
                    <tr>
                      <th className="w-[64px] sm:w-[92px] py-2.5 sm:py-3 px-1 sm:px-2 text-center align-middle border-r border-[#F5D5DB]">
                        {columns[0] || 'Size'}
                      </th>
                      {measurementCols.map((col) => (
                        <th
                          key={col}
                          className="py-2.5 sm:py-3 px-1 sm:px-2 text-[9px] sm:text-xs text-center align-middle leading-tight tracking-normal sm:tracking-wider whitespace-normal break-all border-r border-[#F5D5DB] last:border-r-0"
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F5D5DB] bg-white">
                    {rows.map((row, idx) => {
                      const isAvailable = availableSizes.includes(row.size);
                      return (
                        <tr
                          key={`${row.size}-${idx}`}
                          className={`hover:bg-[#FFF4F3]/60 transition-colors ${
                            isAvailable ? 'font-medium text-[#12233F]' : 'text-[#7B5D69]'
                          }`}
                        >
                          <td className="py-2.5 sm:py-3 px-1 sm:px-2 text-center font-bold text-[#12233F] whitespace-nowrap border-r border-[#F5D5DB]">
                            <div className="flex items-center justify-center gap-1.5">
                              <span>{row.size}</span>
                              {isAvailable && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#FCE4E8] text-[#B02F5E] font-semibold uppercase">
                                  In Stock
                                </span>
                              )}
                            </div>
                          </td>
                          {measurementCols.map((col) => {
                            const rawVal = row.measurements?.[col];
                            const hasVal = rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '';
                            return (
                              <td
                                key={col}
                                className="py-2.5 sm:py-3 px-1 sm:px-2 text-center whitespace-normal break-words border-r border-[#F5D5DB] last:border-r-0"
                              >
                                {hasVal ? String(rawVal) : '—'}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <p className="text-[11px] text-[#7B5D69]">
                All measurements are in {unitLabel.toLowerCase()} ({chart.unit === 'cm' ? 'centimeters' : 'inches'}) as entered for this garment.
              </p>
            </>
          ) : (
            <div className="rounded-xl border border-[#F5D5DB] bg-[#FFF4F3] px-4 py-5 text-sm text-[#7B5D69]">
              <p className="font-semibold text-[#12233F]">Size chart configuration is incomplete.</p>
              <p className="mt-1">
                Add measurement columns and at least one selected size with measurements in the admin product editor.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-[#F5D5DB] bg-white flex items-center justify-between gap-3">
          <p className="text-[11px] text-[#7B5D69] truncate">
            {categoryLabel} · Sizing provided directly by Jai Womens World.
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
