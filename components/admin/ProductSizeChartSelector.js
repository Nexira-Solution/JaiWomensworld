'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  Plus,
  RotateCcw,
  Check,
  Pencil,
  Trash2,
  X,
  Eye,
  Ruler,
  Save,
} from 'lucide-react';
import MeasurementInput from '@/components/admin/MeasurementInput';
import {
  DRESS_CATEGORIES,
  buildSnapshotFromMasterTemplate,
  createEmptySizeChart,
  getDefaultColumnsForCategory,
  getDefaultSizesForCategory,
  getQuickAddSizesForCategory,
  getDisplayableRows,
  validateSizeChartMeasurements,
} from '@/lib/sizeChart';

// Design tokens matching ProductForm.js
const INK = '#172A29';
const INK_SOFT = '#6B7C7A';
const TEAL = '#064E4A';
const WASH = '#F5EFE0';
const LINE = '#E7DCC5';
const PAPER = '#FFFDF5';

const cardStyle = {
  background: PAPER,
  border: `1px solid ${LINE}`,
  borderRadius: '6px',
  padding: '20px',
  marginBottom: '16px',
};

const sectionHeadStyle = {
  fontSize: '11px',
  fontWeight: '500',
  color: TEAL,
  textTransform: 'uppercase',
  letterSpacing: '0.14em',
  fontFamily: 'sans-serif',
  marginBottom: '12px',
};

const labelStyle = {
  fontSize: '12px',
  fontWeight: '500',
  color: INK_SOFT,
  fontFamily: 'sans-serif',
};

const inputStyle = {
  border: `1px solid ${LINE}`,
  borderRadius: '4px',
  padding: '8px 12px',
  fontSize: '14px',
  fontFamily: 'sans-serif',
  color: INK,
  background: PAPER,
  width: '100%',
  outline: 'none',
  marginTop: '4px',
};

function cloneChart(c) {
  return {
    enabled: Boolean(c?.enabled),
    templateId: c?.templateId ? String(c.templateId) : '',
    templateName: String(c?.templateName || ''),
    category: String(c?.category || ''),
    unit: c?.unit === 'cm' ? 'cm' : 'inches',
    columns: Array.isArray(c?.columns) ? [...c.columns] : ['Size'],
    selectedSizes: Array.isArray(c?.selectedSizes) ? [...c.selectedSizes] : [],
    rows: Array.isArray(c?.rows)
      ? c.rows.map((r) => ({
          size: String(r.size || ''),
          measurements: { ...(r.measurements || {}) },
        }))
      : [],
    isCustomized: Boolean(c?.isCustomized),
  };
}

export default function ProductSizeChartSelector({
  value,
  onChange,
  categories = [],
  productCategoryId = '',
  productId = null,
  productSizes = [],
}) {
  const [templates, setTemplates] = useState([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [linkedMaster, setLinkedMaster] = useState(null);

  // 'view' | 'edit-table' | 'create-custom'
  const [editorMode, setEditorMode] = useState('view');
  const [draft, setDraft] = useState(null);
  const [newColName, setNewColName] = useState('');
  const [savingProductChart, setSavingProductChart] = useState(false);
  const [saveAttempted, setSaveAttempted] = useState(false);

  const chart = value || createEmptySizeChart();

  // Build available dress category options from the existing product category system + standard dress categories
  const dressCategoryOptions = useMemo(() => {
    const list = [];
    const seen = new Set();
    for (const c of categories) {
      const name = String(c?.name || '').trim();
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      list.push(name);
    }
    for (const std of DRESS_CATEGORIES.slice(0, -1)) {
      if (seen.has(std.toLowerCase())) continue;
      seen.add(std.toLowerCase());
      list.push(std);
    }
    return list;
  }, [categories]);

  const productCategoryObj = useMemo(
    () => categories.find((c) => c._id === productCategoryId) || null,
    [categories, productCategoryId]
  );

  // Selected Dress Category inside Size Chart section
  const selectedDressCategory = chart.category || productCategoryObj?.name || '';

  // When Enable Size Chart is checked for the first time without a category yet, seed from productCategoryObj
  const handleToggleEnabled = (enabled) => {
    if (enabled && !chart.category && productCategoryObj?.name) {
      onChange({
        ...chart,
        enabled: true,
        category: productCategoryObj.name,
      });
    } else {
      onChange({
        ...chart,
        enabled,
      });
    }
    if (!enabled) {
      setEditorMode('view');
      setDraft(null);
    }
  };

  // Fetch master templates whenever enabled & selectedDressCategory changes
  useEffect(() => {
    if (!chart.enabled || !selectedDressCategory) {
      setTemplates([]);
      return;
    }

    let active = true;
    setLoadingTemplates(true);

    fetch(`/api/size-charts?category=${encodeURIComponent(selectedDressCategory)}`, {
      cache: 'no-store',
    })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const fetched = d.sizeCharts || [];
        setTemplates(fetched);

        // If a master template exists and the product doesn't already have rows assigned for this category,
        // automatically create an independent product-level snapshot from the first matching template.
        const currentHasData = getDisplayableRows(chart).length > 0;
        if (fetched.length > 0 && !chart.templateId && !currentHasData) {
          onChange(buildSnapshotFromMasterTemplate(fetched[0], null, selectedDressCategory));
        }
      })
      .catch(() => {
        if (active) setTemplates([]);
      })
      .finally(() => {
        if (active) setLoadingTemplates(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chart.enabled, selectedDressCategory]);

  // If editing a product with a saved templateId, fetch its master template solely to expose unselected sizes
  // (never overwrites saved product-specific customized measurements)
  useEffect(() => {
    if (!chart.enabled || !chart.templateId) {
      setLinkedMaster(null);
      return;
    }
    const localMatch = templates.find((t) => String(t._id) === String(chart.templateId));
    if (localMatch) {
      setLinkedMaster(localMatch);
      return;
    }
    let active = true;
    fetch(`/api/size-charts/${chart.templateId}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.sizeChart) setLinkedMaster(d.sizeChart);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [chart.enabled, chart.templateId, templates]);

  // Step 1: Select Dress Category
  const handleSelectDressCategory = async (nextCategory) => {
    setEditorMode('view');
    setDraft(null);
    setNewColName('');

    if (!nextCategory) {
      onChange({
        ...createEmptySizeChart(),
        enabled: true,
        category: '',
      });
      return;
    }

    // Clear previous chart snapshot when switching to a different category so the new category's
    // master template (or Customize Your Chart prompt) loads cleanly.
    setLoadingTemplates(true);
    try {
      const res = await fetch(
        `/api/size-charts?category=${encodeURIComponent(nextCategory)}`,
        { cache: 'no-store' }
      );
      const d = await res.json();
      const fetched = d.sizeCharts || [];
      setTemplates(fetched);

      if (fetched.length > 0) {
        onChange(buildSnapshotFromMasterTemplate(fetched[0], null, nextCategory));
      } else {
        onChange({
          ...createEmptySizeChart(nextCategory),
          enabled: true,
          category: nextCategory,
          templateId: '',
          templateName: '',
          rows: [],
          selectedSizes: [],
        });
      }
    } catch {
      onChange({
        ...createEmptySizeChart(nextCategory),
        enabled: true,
        category: nextCategory,
      });
    } finally {
      setLoadingTemplates(false);
    }
  };

  const handleTemplateSelect = (templateId) => {
    setEditorMode('view');
    setDraft(null);
    if (!templateId) {
      onChange({
        ...createEmptySizeChart(selectedDressCategory),
        enabled: true,
        category: selectedDressCategory,
        rows: [],
        selectedSizes: [],
      });
      return;
    }
    const tpl = templates.find((t) => String(t._id) === String(templateId));
    if (!tpl) return;
    onChange(buildSnapshotFromMasterTemplate(tpl, null, selectedDressCategory));
  };

  // Master template sizes + any product-specific sizes on this product snapshot
  const availableSizesPool = useMemo(() => {
    const list = [];
    const seen = new Set();
    const pushSize = (sz) => {
      const s = String(sz || '').trim();
      if (!s) return;
      const key = s.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push(s);
    };

    (linkedMaster?.rows || []).forEach((r) => pushSize(r.size));
    (chart.rows || []).forEach((r) => pushSize(r.size));
    (productSizes || []).forEach((s) => pushSize(s));
    return list;
  }, [linkedMaster, chart.rows, productSizes]);

  const selectedSizes = Array.isArray(chart.selectedSizes) ? chart.selectedSizes : [];
  const selectedLowerSet = useMemo(
    () => new Set(selectedSizes.map((s) => String(s).trim().toLowerCase())),
    [selectedSizes]
  );

  const handleToggleSize = (sizeName) => {
    const lower = sizeName.toLowerCase();
    const isCurrentlySelected = selectedLowerSet.has(lower);

    if (isCurrentlySelected) {
      const nextSelected = selectedSizes.filter((s) => s.toLowerCase() !== lower);
      const nextRows = (chart.rows || []).filter((r) => r.size.toLowerCase() !== lower);
      onChange({
        ...chart,
        selectedSizes: nextSelected,
        rows: nextRows,
      });
    } else {
      const existingRow = (chart.rows || []).find((r) => r.size.toLowerCase() === lower);
      let nextRows = [...(chart.rows || [])];

      if (!existingRow) {
        const masterRow = (linkedMaster?.rows || []).find(
          (r) => r.size.toLowerCase() === lower
        );
        const measurements = {};
        if (masterRow?.measurements) {
          for (const col of (chart.columns || []).slice(1)) {
            if (masterRow.measurements[col] !== undefined) {
              measurements[col] = masterRow.measurements[col];
            }
          }
        }
        nextRows.push({ size: sizeName, measurements });
      }

      const orderMap = new Map(availableSizesPool.map((s, idx) => [s.toLowerCase(), idx]));
      nextRows.sort(
        (a, b) =>
          (orderMap.get(a.size.toLowerCase()) ?? 999) -
          (orderMap.get(b.size.toLowerCase()) ?? 999)
      );

      onChange({
        ...chart,
        selectedSizes: nextRows.map((r) => r.size),
        rows: nextRows,
      });
    }
  };

  // Start "Edit This Table" (isolated draft from product's current snapshot)
  const openEditThisTable = () => {
    setSaveAttempted(false);
    setDraft(cloneChart(chart));
    setNewColName('');
    setEditorMode('edit-table');
  };

  // Start "Customize Your Chart" (when no master template exists for category)
  const openCustomizeYourChart = () => {
    setSaveAttempted(false);
    const defaultCols = getDefaultColumnsForCategory(selectedDressCategory);
    const defaultSizes = getDefaultSizesForCategory(selectedDressCategory);
    setDraft({
      enabled: true,
      templateId: '',
      templateName: '',
      category: selectedDressCategory,
      unit: 'inches',
      columns: defaultCols,
      selectedSizes: defaultSizes,
      rows: defaultSizes.map((size) => ({ size, measurements: {} })),
      isCustomized: true,
    });
    setNewColName('');
    setEditorMode('create-custom');
  };

  const cancelDraft = () => {
    setSaveAttempted(false);
    setDraft(null);
    setNewColName('');
    setEditorMode('view');
  };

  // Draft editing handlers (isolated to `draft` until Save Changes)
  const draftMeasurementCols = draft ? draft.columns.slice(1) : [];

  const draftAddColumn = () => {
    if (!draft) return;
    const cleaned = newColName
      .trim()
      .replace(/^\.+/, '')
      .replace(/\$/g, '')
      .replace(/\./g, ' ')
      .trim();
    if (!cleaned) return;
    if (draft.columns.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
      toast.error('Column already exists');
      return;
    }
    setDraft((d) => ({ ...d, columns: [...d.columns, cleaned] }));
    setNewColName('');
  };

  const draftRemoveColumn = (colName) => {
    if (!draft || draftMeasurementCols.length <= 1) {
      toast.error('At least one measurement column is required');
      return;
    }
    setDraft((d) => ({
      ...d,
      columns: d.columns.filter((c) => c !== colName),
      rows: d.rows.map((r) => {
        const nextM = { ...(r.measurements || {}) };
        delete nextM[colName];
        return { ...r, measurements: nextM };
      }),
    }));
  };

  const draftAddRow = (sizeName = '') => {
    if (!draft) return;
    if (sizeName && draft.rows.some((r) => r.size.toLowerCase() === sizeName.toLowerCase())) {
      return;
    }
    setDraft((d) => ({
      ...d,
      rows: [...d.rows, { size: sizeName, measurements: {} }],
    }));
  };

  const draftUpdateRowSize = (idx, val) => {
    setDraft((d) => ({
      ...d,
      rows: d.rows.map((r, i) => (i === idx ? { ...r, size: val } : r)),
    }));
  };

  const draftUpdateMeasurement = (rowIdx, colName, val) => {
    setDraft((d) => ({
      ...d,
      rows: d.rows.map((r, i) => {
        if (i !== rowIdx) return r;
        const nextM = { ...(r.measurements || {}) };
        if (val === '') delete nextM[colName];
        else nextM[colName] = val;
        return { ...r, measurements: nextM };
      }),
    }));
  };

  const draftRemoveRow = (idx) => {
    setDraft((d) => ({
      ...d,
      rows: d.rows.filter((_, i) => i !== idx),
    }));
  };

  const saveDraft = async () => {
    if (!draft) return;
    setSaveAttempted(true);

    const validation = validateSizeChartMeasurements(draft);
    if (!validation.valid) {
      toast.error(validation.error);
      return;
    }

    const mCols = draft.columns.slice(1);
    const validRows = draft.rows.filter((r) => {
      if (!String(r.size || '').trim()) return false;
      return mCols.some((c) => String(r.measurements?.[c] ?? '').trim() !== '');
    });

    if (validRows.length === 0) {
      toast.error('Please enter measurements for at least one size row');
      return;
    }

    const finalSnapshot = {
      ...draft,
      enabled: true,
      selectedSizes: validRows.map((r) => r.size.trim()),
      rows: validRows.map((r) => ({
        size: r.size.trim(),
        measurements: { ...(r.measurements || {}) },
      })),
      isCustomized: true,
    };

    // If editing an existing saved product, persist ONLY to this product's isolated endpoint
    // (never touches any master SizeChart template)
    if (productId) {
      setSavingProductChart(true);
      try {
        const res = await fetch(`/api/products/${productId}/size-chart`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sizeChart: finalSnapshot }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to update product size chart');
        onChange(data.sizeChart || finalSnapshot);
        toast.success('Product-specific Size Chart saved (master template remains unchanged)');
      } catch (err) {
        toast.error(err.message);
        setSavingProductChart(false);
        return;
      } finally {
        setSavingProductChart(false);
      }
    } else {
      onChange(finalSnapshot);
      toast.success('Product-specific Size Chart ready to save with this product');
    }

    setDraft(null);
    setNewColName('');
    setEditorMode('view');
  };

  const handleResetToMaster = () => {
    if (!linkedMaster) return;
    onChange(buildSnapshotFromMasterTemplate(linkedMaster, selectedSizes, selectedDressCategory));
    toast.success('Reset to master template values for this product');
  };

  const previewColumns = Array.isArray(chart.columns) ? chart.columns : ['Size'];
  const previewMeasurementCols = previewColumns.slice(1);
  const previewRows = getDisplayableRows(chart);
  const unitLabel = chart.unit === 'cm' ? 'CM' : 'Inches';
  const hasSavedChartData = previewRows.length > 0;
  const templateExistsForCategory = templates.length > 0;

  const draftQuickSizes = draft ? getQuickAddSizesForCategory(draft.category || selectedDressCategory) : [];
  const missingDraftDefaultSizes = draft
    ? draftQuickSizes.filter(
        (sz) => !draft.rows.some((r) => String(r.size || '').trim().toLowerCase() === sz.toLowerCase())
      )
    : [];

  const draftPreviewRows = draft
    ? draft.rows.filter((r) => {
        if (!String(r.size || '').trim()) return false;
        return draftMeasurementCols.some((c) => String(r.measurements?.[c] ?? '').trim() !== '');
      })
    : [];

  return (
    <div style={cardStyle}>
      {/* Enable Size Chart Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p style={{ ...sectionHeadStyle, marginBottom: '4px' }}>Size Chart</p>
          <p style={{ fontSize: '12px', color: INK_SOFT, fontFamily: 'sans-serif' }}>
            Enable to assign a category template or build a product-specific Size Chart.
          </p>
        </div>

        <label
          className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer shrink-0 px-3 py-2 rounded"
          style={{
            background: chart.enabled ? WASH : PAPER,
            border: `1px solid ${chart.enabled ? TEAL : LINE}`,
            color: chart.enabled ? TEAL : INK_SOFT,
            fontFamily: 'sans-serif',
          }}
        >
          <input
            type="checkbox"
            checked={!!chart.enabled}
            onChange={(e) => handleToggleEnabled(e.target.checked)}
            style={{ accentColor: TEAL, width: '16px', height: '16px' }}
          />
          <span>Enable Size Chart</span>
        </label>
      </div>

      {chart.enabled && (
        <div className="mt-4 pt-4 space-y-4" style={{ borderTop: `1px solid ${LINE}` }}>
          {/* Step 1: Select Dress Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label style={labelStyle}>Select Dress Category *</label>
              <select
                style={inputStyle}
                value={selectedDressCategory}
                onChange={(e) => handleSelectDressCategory(e.target.value)}
                disabled={editorMode !== 'view'}
              >
                <option value="">— Select Dress Category —</option>
                {selectedDressCategory &&
                  !dressCategoryOptions.some(
                    (c) => c.toLowerCase() === selectedDressCategory.toLowerCase()
                  ) && (
                    <option value={selectedDressCategory}>{selectedDressCategory}</option>
                  )}
                {dressCategoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Template selector when multiple master templates exist for this category */}
            {selectedDressCategory && templateExistsForCategory && editorMode === 'view' && (
              <div>
                <label style={labelStyle}>Master Size Chart Template</label>
                <select
                  style={inputStyle}
                  value={chart.templateId || ''}
                  onChange={(e) => handleTemplateSelect(e.target.value)}
                  disabled={loadingTemplates}
                >
                  {!chart.templateId && <option value="">Custom Product Chart</option>}
                  {templates.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name && t.name.toLowerCase() !== String(t.category || '').toLowerCase()
                        ? `${t.name} (${t.category} · ${t.unit === 'cm' ? 'CM' : 'Inches'})`
                        : `${t.category} Size Chart (${t.unit === 'cm' ? 'CM' : 'Inches'})`}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {loadingTemplates && (
            <p className="text-xs" style={{ color: INK_SOFT, fontFamily: 'sans-serif' }}>
              Checking saved templates for {selectedDressCategory}...
            </p>
          )}

          {/* Case A: View Mode — Template Assigned OR Custom Product Chart Saved */}
          {!loadingTemplates &&
            selectedDressCategory &&
            editorMode === 'view' &&
            (hasSavedChartData || chart.templateId) && (
              <div className="space-y-4">
                {/* Available Sizes Selection (when linked to template or has pool) */}
                {availableSizesPool.length > 0 && (
                  <div>
                    <label style={{ ...labelStyle, color: INK, fontWeight: 600 }}>
                      Available Sizes for This Product
                    </label>
                    <p
                      style={{
                        fontSize: '11px',
                        color: INK_SOFT,
                        fontFamily: 'sans-serif',
                        marginTop: '2px',
                        marginBottom: '8px',
                      }}
                    >
                      Select which sizes appear in this product&apos;s Size Chart.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {availableSizesPool.map((sz) => {
                        const checked = selectedLowerSet.has(sz.toLowerCase());
                        return (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => handleToggleSize(sz)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors"
                            style={{
                              borderRadius: '4px',
                              border: `1px solid ${checked ? TEAL : LINE}`,
                              background: checked ? TEAL : PAPER,
                              color: checked ? PAPER : INK_SOFT,
                              fontFamily: 'sans-serif',
                              cursor: 'pointer',
                            }}
                          >
                            {checked && <Check size={12} />}
                            <span>{sz}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Product-Specific Chart Preview + Edit This Table button */}
                <div
                  className="p-3.5 sm:p-4 rounded-lg"
                  style={{ background: '#FFF4F3', border: '1px solid #F5D5DB' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Ruler size={15} style={{ color: '#B02F5E' }} />
                      <span className="text-sm font-semibold" style={{ color: '#12233F' }}>
                        {selectedDressCategory} Size Chart
                      </span>
                      <span
                        className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                        style={{ background: '#12233F', color: '#FFFFFF' }}
                      >
                        Unit: {unitLabel}
                      </span>
                      {chart.isCustomized && (
                        <span
                          className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                          style={{ background: '#FCE4E8', color: '#B02F5E' }}
                        >
                          Product-Specific Customized
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {chart.isCustomized && linkedMaster && (
                        <button
                          type="button"
                          onClick={handleResetToMaster}
                          className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded border border-[#E7DCC5] bg-white"
                          style={{ color: INK_SOFT, cursor: 'pointer', fontFamily: 'sans-serif' }}
                        >
                          <RotateCcw size={12} /> Reset to Master
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={openEditThisTable}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-1.5 rounded transition-colors"
                        style={{
                          background: TEAL,
                          color: PAPER,
                          fontFamily: 'sans-serif',
                          cursor: 'pointer',
                        }}
                      >
                        <Pencil size={13} /> Edit This Table
                      </button>
                    </div>
                  </div>

                  {previewRows.length === 0 ? (
                    <p className="text-xs text-center py-4" style={{ color: '#7B5D69' }}>
                      Select at least one size above or click &quot;Edit This Table&quot; to customize measurements.
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-[#F5D5DB] bg-white">
                      <table className="w-full text-left text-xs min-w-[420px]">
                        <thead className="bg-[#FFF4F3] text-[#12233F] uppercase tracking-wider border-b border-[#F5D5DB]">
                          <tr>
                            {previewColumns.map((col) => (
                              <th key={col} className="py-2.5 px-3 font-semibold whitespace-nowrap">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F5D5DB]">
                          {previewRows.map((row, idx) => (
                            <tr key={`${row.size}-${idx}`}>
                              <td className="py-2 px-3 font-bold text-[#12233F] whitespace-nowrap">
                                {row.size}
                              </td>
                              {previewMeasurementCols.map((col) => {
                                const val = row.measurements?.[col];
                                const hasVal =
                                  val !== undefined && val !== null && String(val).trim() !== '';
                                return (
                                  <td
                                    key={col}
                                    className="py-2 px-3 text-[#7B5D69] whitespace-nowrap"
                                  >
                                    {hasVal ? String(val) : '—'}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

          {/* Case B: No Template Exists for Selected Category */}
          {!loadingTemplates &&
            selectedDressCategory &&
            editorMode === 'view' &&
            !templateExistsForCategory &&
            !hasSavedChartData && (
              <div
                className="p-4 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{ background: WASH, border: `1px dashed ${LINE}` }}
              >
                <div>
                  <p className="text-sm font-medium" style={{ color: INK, fontFamily: 'sans-serif' }}>
                    No master Size Chart template found for &ldquo;{selectedDressCategory}&rdquo;.
                  </p>
                  <p className="text-xs mt-0.5" style={{ color: INK_SOFT, fontFamily: 'sans-serif' }}>
                    Create a custom chart specifically for this product, or{' '}
                    <Link href="/admin/size-charts" className="underline" style={{ color: TEAL }}>
                      create a master template
                    </Link>
                    .
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openCustomizeYourChart}
                  className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold px-4 py-2.5 rounded shrink-0"
                  style={{
                    background: TEAL,
                    color: PAPER,
                    fontFamily: 'sans-serif',
                    cursor: 'pointer',
                  }}
                >
                  <Plus size={14} /> Customize Your Chart
                </button>
              </div>
            )}

          {/* Case C: Edit This Table OR Customize Your Chart Isolated Editor */}
          {editorMode !== 'view' && draft && (
            <div
              className="p-4 rounded-lg space-y-4"
              style={{ background: WASH, border: `1px solid ${TEAL}` }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2" style={{ borderBottom: `1px solid ${LINE}` }}>
                <div>
                  <h3 className="text-sm font-semibold" style={{ color: TEAL, fontFamily: 'sans-serif' }}>
                    {editorMode === 'create-custom'
                      ? `Customize Your Chart (${selectedDressCategory} — Product Only)`
                      : `Edit This Table (${selectedDressCategory} — Product Snapshot)`}
                  </h3>
                  <p className="text-[11px]" style={{ color: INK_SOFT, fontFamily: 'sans-serif' }}>
                    Changes here apply ONLY to this product. Master templates and other products remain unchanged.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={cancelDraft}
                  className="text-xs flex items-center gap-1"
                  style={{ color: INK_SOFT, cursor: 'pointer', fontFamily: 'sans-serif' }}
                >
                  <X size={14} /> Cancel
                </button>
              </div>

              {/* Measurement Unit Switcher for this Product */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span style={{ ...labelStyle, color: INK, fontWeight: 600 }}>
                  Measurement Unit
                </span>
                <div className="inline-flex gap-2">
                  {[
                    ['inches', 'Inches (in)'],
                    ['cm', 'Centimeters (cm)'],
                  ].map(([uVal, uLabel]) => {
                    const active = draft.unit === uVal;
                    return (
                      <button
                        key={uVal}
                        type="button"
                        onClick={() => setDraft((d) => ({ ...d, unit: uVal }))}
                        className="px-3 py-1.5 rounded text-xs font-semibold"
                        style={{
                          background: active ? TEAL : PAPER,
                          color: active ? PAPER : INK_SOFT,
                          border: `1px solid ${active ? TEAL : LINE}`,
                          fontFamily: 'sans-serif',
                          cursor: 'pointer',
                        }}
                      >
                        {uLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Product-Specific Measurement Columns */}
              <div className="p-3 rounded bg-white border border-[#E7DCC5] space-y-2.5">
                <span style={{ ...labelStyle, color: INK, fontWeight: 600 }}>
                  Measurement Columns
                </span>
                <div className="flex flex-wrap gap-2">
                  <span
                    className="inline-flex items-center px-2.5 py-1 text-xs font-semibold rounded"
                    style={{ background: TEAL, color: PAPER, fontFamily: 'sans-serif' }}
                  >
                    Size (Fixed)
                  </span>
                  {draftMeasurementCols.map((col) => (
                    <span
                      key={col}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded"
                      style={{
                        background: PAPER,
                        color: INK,
                        border: `1px solid ${LINE}`,
                        fontFamily: 'sans-serif',
                      }}
                    >
                      <span>{col}</span>
                      {draftMeasurementCols.length > 1 && (
                        <button
                          type="button"
                          onClick={() => draftRemoveColumn(col)}
                          aria-label={`Remove ${col}`}
                          style={{ color: INK_SOFT, cursor: 'pointer' }}
                        >
                          <X size={13} />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    placeholder="Add custom column (e.g. Armhole, Sleeve)"
                    value={newColName}
                    onChange={(e) => setNewColName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        draftAddColumn();
                      }
                    }}
                    style={{
                      ...inputStyle,
                      marginTop: 0,
                      flex: 1,
                      padding: '6px 10px',
                      fontSize: '12px',
                    }}
                  />
                  <button
                    type="button"
                    onClick={draftAddColumn}
                    disabled={!newColName.trim()}
                    className="px-3 py-1.5 rounded text-xs font-semibold disabled:opacity-40 inline-flex items-center justify-center gap-1 shrink-0"
                    style={{
                      background: PAPER,
                      color: TEAL,
                      border: `1px solid ${TEAL}`,
                      fontFamily: 'sans-serif',
                      cursor: newColName.trim() ? 'pointer' : 'not-allowed',
                    }}
                  >
                    <Plus size={13} /> Add Column
                  </button>
                </div>
              </div>

              {/* Editable Product-Specific Measurement Table */}
              <div className="overflow-x-auto rounded border border-[#E7DCC5] bg-white">
                <table className="w-full text-left border-collapse min-w-[520px]">
                  <thead>
                    <tr style={{ background: WASH, borderBottom: `1px solid ${LINE}` }}>
                      <th
                        className="py-2 px-2.5 text-xs font-semibold uppercase tracking-wider whitespace-nowrap"
                        style={{ color: TEAL, fontFamily: 'sans-serif', minWidth: '90px' }}
                      >
                        Size
                      </th>
                      {draftMeasurementCols.map((col) => (
                        <th
                          key={col}
                          className="py-2 px-2 text-xs font-semibold uppercase tracking-wider whitespace-nowrap"
                          style={{ color: TEAL, fontFamily: 'sans-serif', minWidth: '100px' }}
                        >
                          {col} ({draft.unit === 'cm' ? 'cm' : 'in'})
                        </th>
                      ))}
                      <th className="py-2 px-2 w-9" />
                    </tr>
                  </thead>
                  <tbody>
                    {draft.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={draftMeasurementCols.length + 2}
                          className="py-5 text-center text-xs"
                          style={{ color: INK_SOFT }}
                        >
                          No size rows yet. Add sizes below.
                        </td>
                      </tr>
                    ) : (
                      draft.rows.map((row, rowIdx) => (
                        <tr key={rowIdx} style={{ borderBottom: `1px solid ${LINE}` }}>
                          <td className="p-2 align-top">
                            <input
                              type="text"
                              placeholder="Size"
                              value={row.size}
                              onChange={(e) => draftUpdateRowSize(rowIdx, e.target.value)}
                              style={{
                                ...inputStyle,
                                marginTop: 0,
                                padding: '5px 8px',
                                fontSize: '12px',
                                fontWeight: 600,
                                minWidth: '72px',
                              }}
                            />
                          </td>
                          {draftMeasurementCols.map((col) => (
                            <td key={col} className="p-2 align-top">
                              <MeasurementInput
                                value={row.measurements?.[col] ?? ''}
                                onChange={(val) =>
                                  draftUpdateMeasurement(rowIdx, col, val)
                                }
                                ariaLabel={`${row.size || 'Size'} ${col}`}
                                required
                                showRequired={saveAttempted}
                              />
                            </td>
                          ))}
                          <td className="p-2 align-top text-center pt-2.5">
                            <button
                              type="button"
                              onClick={() => draftRemoveRow(rowIdx)}
                              style={{ color: INK_SOFT, cursor: 'pointer' }}
                              aria-label="Delete size row"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Add Sizes to Draft */}
              <div className="flex flex-wrap items-center gap-2">
                {missingDraftDefaultSizes.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => draftAddRow(sz)}
                    className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded"
                    style={{
                      background: PAPER,
                      color: TEAL,
                      border: `1px solid ${LINE}`,
                      fontFamily: 'sans-serif',
                      cursor: 'pointer',
                    }}
                  >
                    <Plus size={12} /> {sz}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => draftAddRow('')}
                  className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1 rounded"
                  style={{
                    background: PAPER,
                    color: TEAL,
                    border: `1px solid ${TEAL}`,
                    fontFamily: 'sans-serif',
                    cursor: 'pointer',
                  }}
                >
                  <Plus size={13} /> Add Custom Size
                </button>
              </div>

              {/* Live Preview inside Custom Chart Creation */}
              {editorMode === 'create-custom' && (
                <div className="p-3 rounded-lg bg-[#FFF4F3] border border-[#F5D5DB] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#12233F]">
                      <Eye size={14} /> Live Preview ({selectedDressCategory})
                    </span>
                    <span className="text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full bg-[#12233F] text-white">
                      Unit: {draft.unit === 'cm' ? 'CM' : 'Inches'}
                    </span>
                  </div>
                  {draftPreviewRows.length === 0 ? (
                    <p className="text-xs text-[#7B5D69] text-center py-2">
                      Enter numeric measurements above to preview.
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded border border-[#F5D5DB] bg-white">
                      <table className="w-full text-left text-xs min-w-[400px]">
                        <thead className="bg-[#FFF4F3] text-[#12233F] uppercase border-b border-[#F5D5DB]">
                          <tr>
                            {draft.columns.map((c) => (
                              <th key={c} className="py-2 px-3 font-semibold whitespace-nowrap">
                                {c}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F5D5DB]">
                          {draftPreviewRows.map((row, idx) => (
                            <tr key={idx}>
                              <td className="py-2 px-3 font-bold text-[#12233F] whitespace-nowrap">
                                {row.size}
                              </td>
                              {draftMeasurementCols.map((c) => (
                                <td key={c} className="py-2 px-3 text-[#7B5D69] whitespace-nowrap">
                                  {row.measurements?.[c] ?? '—'}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Save Changes & Cancel Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={saveDraft}
                  disabled={savingProductChart}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded disabled:opacity-50"
                  style={{
                    background: TEAL,
                    color: PAPER,
                    fontFamily: 'sans-serif',
                    cursor: savingProductChart ? 'not-allowed' : 'pointer',
                  }}
                >
                  <Save size={14} />{' '}
                  {savingProductChart
                    ? 'Saving...'
                    : editorMode === 'create-custom'
                    ? 'Save Product Chart'
                    : 'Save Changes'}
                </button>
                <button
                  type="button"
                  onClick={cancelDraft}
                  disabled={savingProductChart}
                  className="text-xs font-medium px-4 py-2 rounded border"
                  style={{
                    background: PAPER,
                    color: INK_SOFT,
                    borderColor: LINE,
                    fontFamily: 'sans-serif',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
