'use client';

import { useEffect, useState } from 'react';
import { getMeasurementWarning } from '@/lib/sizeChart';

/**
 * Shared numeric-only measurement input used by both the Master Size Chart Editor
 * and the Product-Specific Size Chart Editor.
 * - Blocks alphabetic & special characters while allowing decimals.
 * - Renders an inline 4-digit warning directly below the exact input field.
 */
export default function MeasurementInput({
  value,
  onChange,
  placeholder = '—',
  ariaLabel = 'Measurement value',
  className = '',
  style = {},
  required = false,
  showRequired = false,
}) {
  const [blockedWarning, setBlockedWarning] = useState('');
  const strVal = value === null || value === undefined ? '' : String(value);
  const warning =
    blockedWarning ||
    getMeasurementWarning(strVal) ||
    (required && showRequired && strVal.trim() === '' ? 'Measurement value is required.' : '');

  useEffect(() => {
    if (!getMeasurementWarning(strVal)) setBlockedWarning('');
  }, [strVal]);

  const handleChange = (e) => {
    const raw = e.target.value;
    const inputType = e.nativeEvent?.inputType || '';
    const isPaste = inputType.includes('Paste') || inputType === 'insertFromPaste';
    const error = getMeasurementWarning(raw);

    if (error && !isPaste) {
      setBlockedWarning(error);
      return;
    }

    setBlockedWarning('');
    onChange(raw);
  };

  return (
    <div className="flex flex-col items-stretch">
      <input
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        aria-invalid={Boolean(warning)}
        aria-required={required}
        placeholder={placeholder}
        value={strVal}
        onChange={handleChange}
        className={`w-full min-w-[75px] border rounded px-2 py-1 text-xs bg-white outline-none transition-colors ${
          warning
            ? 'border-red-600 focus:border-red-700 bg-red-50/40'
            : 'border-[#E7DCC5] focus:border-[#064E4A]'
        } ${className}`}
        style={style}
      />
      {warning && (
        <p
          role="alert"
          className="text-[10.5px] leading-snug font-medium text-red-700 mt-1 min-w-[140px]"
        >
          {warning}
        </p>
      )}
    </div>
  );
}
