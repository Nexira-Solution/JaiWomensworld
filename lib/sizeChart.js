export const DEFAULT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
export const DEFAULT_QUICK_SIZES = ['Free Size', 'XS', 'S', 'M', 'L', 'XL'];

export const DRESS_CATEGORIES = [
  'Chudidar',
  'Kurti',
  'Saree',
  'Saree with Blouse',
  'Blouse',
  'Western Wear',
  'Other Categories',
];

export const CATEGORY_MEASUREMENTS = {
  Chudidar: ['Size', 'Bust', 'Waist', 'Hip', 'Shoulder', 'Sleeve Length', 'Top Length'],
  Kurti: ['Size', 'Bust', 'Waist', 'Hip', 'Shoulder', 'Sleeve Length', 'Length'],
  Saree: ['Size', 'Saree Length', 'Width'],
  'Saree with Blouse': [
    'Size',
    'Saree Length',
    'Width',
    'Blouse Bust',
    'Blouse Waist',
    'Blouse Shoulder',
    'Blouse Length',
  ],
  Blouse: ['Size', 'Bust', 'Waist', 'Shoulder', 'Sleeve Length', 'Blouse Length'],
  'Western Wear': ['Size', 'Bust', 'Waist', 'Hip', 'Shoulder', 'Length'],
  'Other Categories': ['Size', 'Chest', 'Waist', 'Hip', 'Shoulder', 'Length'],
};

export const CATEGORY_SIZES = {
  Chudidar: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'],
  Kurti: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'],
  Saree: ['Free Size'],
  'Saree with Blouse': ['Free Size', 'S', 'M', 'L', 'XL', 'XXL'],
  Blouse: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'],
  'Western Wear': ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'],
  'Other Categories': ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'],
};

export const CATEGORY_QUICK_SIZES = {
  Saree: ['Free Size', 'Standard'],
  'Saree with Blouse': ['Free Size', 'S', 'M', 'L', 'XL', 'XXL'],
};

export const FOUR_DIGIT_WARNING =
  'Invalid measurement! Please enter a valid size measurement (maximum 3 digits).';

/**
 * Strips any alphabetic or special characters, keeping only digits and a single decimal point.
 */
export function sanitizeNumericInput(raw) {
  if (raw === null || raw === undefined) return '';
  const str = String(raw);
  let out = '';
  let hasDot = false;

  for (const ch of str) {
    if (ch >= '0' && ch <= '9') {
      out += ch;
    } else if (ch === '.' && !hasDot) {
      hasDot = true;
      out += out === '' ? '0.' : '.';
    }
  }
  return out;
}

/**
 * Returns true if the non-empty value contains alphabetic or special characters.
 */
export function hasInvalidMeasurementChars(val) {
  if (val === null || val === undefined) return false;
  const str = String(val).trim();
  if (!str) return false;
  return !/^\d+(\.\d+)?$/.test(str);
}

/**
 * Returns the 4-digit warning message if the integer part has 4 or more digits.
 */
export function getMeasurementWarning(val) {
  if (val === null || val === undefined) return '';
  const str = String(val).trim();
  if (!str) return '';
  if (hasInvalidMeasurementChars(str)) {
    return 'Only numeric measurements are allowed.';
  }
  const intPart = str.split('.')[0].replace(/\D/g, '');
  if (intPart.length >= 4) {
    return FOUR_DIGIT_WARNING;
  }
  return '';
}

/**
 * Validates that all entered measurement values in a size chart are strictly numeric.
 */
export function validateSizeChartMeasurements(sizeChart) {
  if (!sizeChart || !Array.isArray(sizeChart.rows)) return { valid: true };
  const cols = Array.isArray(sizeChart.columns) ? sizeChart.columns.slice(1) : [];

  for (const row of sizeChart.rows) {
    const measurements = row?.measurements || {};
    const keys = cols.length > 0 ? cols : Object.keys(measurements);
    const hasAnyMeasurement = keys.some((col) => {
      const val = measurements[col];
      return val !== null && val !== undefined && String(val).trim() !== '';
    });

    if (!hasAnyMeasurement) continue;

    for (const col of keys) {
      const val = measurements[col];
      if (val === null || val === undefined || String(val).trim() === '') {
        return {
          valid: false,
          error: `Please enter a measurement value for size ${row.size || '?'} (${col}).`,
        };
      }
      if (hasInvalidMeasurementChars(val)) {
        return {
          valid: false,
          error: 'Only numeric measurements are allowed.',
        };
      }
      const intPart = String(val).trim().split('.')[0].replace(/\D/g, '');
      if (intPart.length >= 4) {
        return {
          valid: false,
          error: 'Invalid measurement! Please enter a valid size measurement (maximum 3 digits).',
        };
      }
    }
  }
  return { valid: true };
}

/**
 * Infers one of the 5 standard dress category keys from a store Category object or name.
 */
export function inferDressCategory(category) {
  const text = (
    typeof category === 'string'
      ? category
      : `${category?.name || ''} ${category?.slug || ''}`
  )
    .trim()
    .toLowerCase();

  if (!text) return 'Kurti';
  if (/chudidar|churidar|salwar|suit|2[\s-]*piece|3[\s-]*piece/.test(text)) return 'Chudidar';
  if (/saree.*blouse|blouse.*saree/.test(text)) return 'Saree with Blouse';
  if (/blouse/.test(text)) return 'Blouse';
  if (/saree|sari/.test(text)) return 'Saree';
  if (/western|top|tee|t-shirt|tshirt|dress|jean|pant|palazzo|skirt|cord|co-ord/.test(text)) {
    return 'Western Wear';
  }
  if (/kurti|kurta|tunic|anarkali|nighty|nighties|gown/.test(text)) return 'Kurti';
  return 'Other Categories';
}

export function getDefaultColumnsForCategory(dressCategory) {
  const exact = CATEGORY_MEASUREMENTS[dressCategory];
  if (exact) return [...exact];
  const inferred = inferDressCategory(dressCategory);
  return [...(CATEGORY_MEASUREMENTS[inferred] || CATEGORY_MEASUREMENTS['Other Categories'])];
}

export function getDefaultSizesForCategory(dressCategory) {
  const exact = CATEGORY_SIZES[dressCategory];
  if (exact) return [...exact];
  const inferred = inferDressCategory(dressCategory);
  return [...(CATEGORY_SIZES[inferred] || DEFAULT_SIZES)];
}

export function getQuickAddSizesForCategory() {
  return [...DEFAULT_QUICK_SIZES];
}

export function createEmptySizeChart(categoryInput = null) {
  const categoryName =
    typeof categoryInput === 'string'
      ? categoryInput.trim()
      : categoryInput?.name
      ? String(categoryInput.name).trim()
      : '';

  const dressCat = categoryName || inferDressCategory(categoryInput);

  return {
    enabled: false,
    templateId: '',
    templateName: '',
    category: dressCat,
    unit: 'inches',
    columns: getDefaultColumnsForCategory(dressCat),
    selectedSizes: [],
    rows: [],
    isCustomized: false,
  };
}

export function cleanMeasurementValue(raw) {
  if (raw === null || raw === undefined) return '';
  const str = String(raw).trim();
  if (!str) return '';
  if (/^\d+(\.\d+)?$/.test(str)) {
    return Number(str);
  }
  return '';
}

export function cleanColumnName(col) {
  return String(col || '')
    .trim()
    .replace(/^\.+/, '')
    .replace(/\$/g, '')
    .replace(/\./g, ' ')
    .trim();
}

export function normalizeColumns(columns, fallbackCategory = 'Kurti') {
  const rawCols = Array.isArray(columns) ? columns : [];
  const seen = new Set(['size']);
  const measurementCols = [];

  for (const col of rawCols) {
    const cleaned = cleanColumnName(col);
    if (!cleaned) continue;
    const lower = cleaned.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    measurementCols.push(cleaned);
  }

  if (measurementCols.length === 0) {
    return getDefaultColumnsForCategory(fallbackCategory);
  }

  return ['Size', ...measurementCols];
}

function normalizeRowsList(rawRows, measurementCols) {
  if (!Array.isArray(rawRows)) return [];
  return rawRows
    .map((row) => {
      const size = String(row?.size || '').trim();
      if (!size) return null;
      const measurements = {};
      const sourceMap =
        row?.measurements && typeof row.measurements === 'object' ? row.measurements : {};

      for (const col of measurementCols) {
        const val = cleanMeasurementValue(sourceMap[col]);
        if (val !== '') {
          measurements[col] = val;
        }
      }
      return { size, measurements };
    })
    .filter(Boolean);
}

/**
 * Sanitizes a Master Size Chart template payload.
 */
export function sanitizeMasterSizeChart(input) {
  const category = String(input?.category || '').trim() || 'Other Categories';
  const name = String(input?.name || '').trim() || category;
  const unit = String(input?.unit || '').toLowerCase() === 'cm' ? 'cm' : 'inches';
  const columns = normalizeColumns(input?.columns, category);
  const measurementCols = columns.slice(1);
  const allRows = normalizeRowsList(input?.rows, measurementCols);

  const validRows = allRows.filter((row) =>
    measurementCols.some((col) => {
      const v = row.measurements?.[col];
      return v !== undefined && v !== null && String(v).trim() !== '';
    })
  );

  return {
    name,
    category,
    unit,
    columns,
    rows: validRows,
  };
}

/**
 * Normalizes product size chart data for both admin and storefront.
 * Maintains backward compatibility with legacy docs.
 */
export function normalizeSizeChart(rawSizeChart, categoryObj = null, legacyTable = null) {
  const fallbackCat = categoryObj?.name
    ? String(categoryObj.name).trim()
    : inferDressCategory(categoryObj);

  if (rawSizeChart && typeof rawSizeChart === 'object' && !Array.isArray(rawSizeChart)) {
    const chartCategory = String(rawSizeChart.category || '').trim() || fallbackCat;
    const unit = String(rawSizeChart.unit || '').toLowerCase() === 'cm' ? 'cm' : 'inches';
    const columns = normalizeColumns(rawSizeChart.columns, chartCategory);
    const measurementCols = columns.slice(1);
    const rows = normalizeRowsList(rawSizeChart.rows, measurementCols);

    const rawSelected = Array.isArray(rawSizeChart.selectedSizes)
      ? rawSizeChart.selectedSizes.map((s) => String(s || '').trim()).filter(Boolean)
      : rows.map((r) => r.size);

    return {
      enabled: Boolean(rawSizeChart.enabled),
      templateId: rawSizeChart.templateId ? String(rawSizeChart.templateId) : '',
      templateName: String(rawSizeChart.templateName || '').trim(),
      category: chartCategory,
      unit,
      columns,
      selectedSizes: Array.from(new Set(rawSelected)),
      rows,
      isCustomized: Boolean(rawSizeChart.isCustomized),
    };
  }

  // Backward compatibility: convert legacy `sizeChartTable` array if present
  if (Array.isArray(legacyTable) && legacyTable.length > 0) {
    const fieldMap = [
      ['bust', 'Bust'],
      ['chest', 'Bust'],
      ['waist', 'Waist'],
      ['hip', 'Hip'],
      ['shoulder', 'Shoulder'],
      ['length', 'Length'],
    ];
    const measurementCols = [];
    const keyByCol = {};
    for (const [key, label] of fieldMap) {
      if (legacyTable.some((r) => String(r?.[key] || '').trim() !== '') && !keyByCol[label]) {
        measurementCols.push(label);
        keyByCol[label] = key;
      }
    }

    if (measurementCols.length > 0) {
      const columns = ['Size', ...measurementCols];
      const rows = legacyTable
        .map((r) => {
          const size = String(r?.size || '').trim();
          if (!size) return null;
          const measurements = {};
          for (const col of measurementCols) {
            const val = cleanMeasurementValue(r?.[keyByCol[col]]);
            if (val !== '') measurements[col] = val;
          }
          if (Object.keys(measurements).length === 0) return null;
          return { size, measurements };
        })
        .filter(Boolean);

      if (rows.length > 0) {
        return {
          enabled: true,
          templateId: '',
          templateName: '',
          category: fallbackCat,
          unit: 'inches',
          columns,
          selectedSizes: rows.map((r) => r.size),
          rows,
          isCustomized: true,
        };
      }
    }
  }

  return createEmptySizeChart(categoryObj);
}

/**
 * Creates a deep product-level snapshot copy from a master SizeChart template.
 */
export function buildSnapshotFromMasterTemplate(masterTemplate, selectedSizes = null, categoryOverride = null) {
  if (!masterTemplate) return createEmptySizeChart(categoryOverride);
  const columns = normalizeColumns(masterTemplate.columns, masterTemplate.category);
  const measurementCols = columns.slice(1);
  const rows = normalizeRowsList(masterTemplate.rows, measurementCols);
  const templateSizeNames = rows.map((r) => r.size);

  const chosen = Array.isArray(selectedSizes) && selectedSizes.length > 0
    ? selectedSizes.filter((s) => templateSizeNames.includes(s))
    : templateSizeNames;

  const chosenSet = new Set(chosen);
  const filteredRows = rows.filter((r) => chosenSet.has(r.size));

  return {
    enabled: true,
    templateId: String(masterTemplate._id || ''),
    templateName: String(masterTemplate.name || '').trim(),
    category: String(categoryOverride || masterTemplate.category || '').trim(),
    unit: String(masterTemplate.unit || '').toLowerCase() === 'cm' ? 'cm' : 'inches',
    columns,
    selectedSizes: chosen,
    rows: filteredRows,
    isCustomized: false,
  };
}

/**
 * Sanitizes incoming product `sizeChart` payload for database persistence in POST/PUT APIs.
 * Stores only selected sizes & rows with entered numeric measurements.
 */
export function sanitizeSizeChartPayload(rawSizeChart, categoryObj = null) {
  const normalized = normalizeSizeChart(rawSizeChart, categoryObj);
  const measurementCols = normalized.columns.slice(1);
  const selectedSet = new Set(
    (normalized.selectedSizes || []).map((s) => s.toLowerCase())
  );

  const validRows = normalized.rows.filter((row) => {
    if (!row.size) return false;
    if (selectedSet.size > 0 && !selectedSet.has(row.size.toLowerCase())) {
      return false;
    }
    return measurementCols.some((col) => {
      const val = row.measurements?.[col];
      return val !== undefined && val !== null && String(val).trim() !== '';
    });
  });

  const finalSelectedSizes = validRows.map((r) => r.size);

  return {
    enabled: Boolean(normalized.enabled && validRows.length > 0 && measurementCols.length > 0),
    templateId: normalized.templateId || '',
    templateName: normalized.templateName || '',
    category: normalized.category,
    unit: normalized.unit,
    columns: normalized.columns,
    selectedSizes: finalSelectedSizes,
    rows: validRows,
    isCustomized: Boolean(normalized.isCustomized),
  };
}

/**
 * Returns rows that are selected for the product and have at least one entered measurement.
 */
export function getDisplayableRows(sizeChart) {
  if (!sizeChart || !Array.isArray(sizeChart.rows) || !Array.isArray(sizeChart.columns)) {
    return [];
  }
  const measurementCols = sizeChart.columns.slice(1);
  const hasSelectedList =
    Array.isArray(sizeChart.selectedSizes) && sizeChart.selectedSizes.length > 0;
  const selectedSet = hasSelectedList
    ? new Set(sizeChart.selectedSizes.map((s) => String(s || '').trim().toLowerCase()))
    : null;

  return sizeChart.rows.filter((row) => {
    const sz = String(row?.size || '').trim();
    if (!sz) return false;
    if (selectedSet && !selectedSet.has(sz.toLowerCase())) return false;
    return measurementCols.some((col) => {
      const v = row.measurements?.[col];
      return v !== undefined && v !== null && String(v).trim() !== '';
    });
  });
}

/**
 * Checks whether a product has an active, valid table-based size chart to show on storefront.
 */
export function isSizeChartAvailable(sizeChart) {
  if (!sizeChart || typeof sizeChart !== 'object' || Array.isArray(sizeChart)) {
    return false;
  }
  if (!sizeChart.enabled) return false;
  if (!Array.isArray(sizeChart.columns) || sizeChart.columns.length < 2) return false;
  return getDisplayableRows(sizeChart).length > 0;
}
