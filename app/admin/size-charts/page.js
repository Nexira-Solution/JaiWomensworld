'use client';

import { useEffect, useState, useMemo } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, X, Ruler, Eye, RotateCcw } from 'lucide-react';
import MeasurementInput from '@/components/admin/MeasurementInput';
import {
  DRESS_CATEGORIES,
  getDefaultColumnsForCategory,
  getDefaultSizesForCategory,
  getQuickAddSizesForCategory,
  getDisplayableRows,
  validateSizeChartMeasurements,
} from '@/lib/sizeChart';

function buildInitialEditorState(template = null) {
  if (template) {
    return {
      name: template.name || '',
      category: template.category || 'Kurti',
      unit: template.unit === 'cm' ? 'cm' : 'inches',
      columns:
        Array.isArray(template.columns) && template.columns.length > 0
          ? [...template.columns]
          : getDefaultColumnsForCategory(template.category || 'Kurti'),
      rows: Array.isArray(template.rows)
        ? template.rows.map((r) => ({
            size: r.size,
            measurements: { ...(r.measurements || {}) },
          }))
        : [],
    };
  }

  return {
    name: '',
    category: 'Chudidar',
    unit: 'inches',
    columns: getDefaultColumnsForCategory('Chudidar'),
    rows: getDefaultSizesForCategory('Chudidar').map((size) => ({ size, measurements: {} })),
  };
}

export default function AdminSizeChartsPage() {
  const [sizeCharts, setSizeCharts] = useState([]);
  const [storeCategories, setStoreCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('All');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveAttempted, setSaveAttempted] = useState(false);
  const [form, setForm] = useState(() => buildInitialEditorState());
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [newColName, setNewColName] = useState('');
  const [showPreview, setShowPreview] = useState(true);

  async function loadCharts() {
    setLoading(true);
    try {
      const res = await fetch('/api/size-charts', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load size charts');
      setSizeCharts(data.sizeCharts || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCharts();
    fetch('/api/categories')
      .then((r) => r.json())
      .then((d) => setStoreCategories(d.categories || []))
      .catch(() => {});
  }, []);

  const dressCategoryOptions = useMemo(() => {
    const list = [];
    const seen = new Set();
    for (const c of DRESS_CATEGORIES.slice(0, -1)) {
      seen.add(c.toLowerCase());
      list.push(c);
    }
    for (const sc of storeCategories) {
      const name = String(sc?.name || '').trim();
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      list.push(name);
    }
    if (!seen.has('other categories')) {
      list.push('Other Categories');
    }
    return list;
  }, [storeCategories]);

  function startCreate() {
    setEditingId(null);
    setForm(buildInitialEditorState());
    setCustomCategoryName('');
    setNewColName('');
    setShowForm(true);
  }

  function startEdit(template) {
    setEditingId(template._id);
    const isKnownOption = dressCategoryOptions.some(
      (c) => c.toLowerCase() === String(template.category || '').toLowerCase()
    );
    const matchedOpt = dressCategoryOptions.find(
      (c) => c.toLowerCase() === String(template.category || '').toLowerCase()
    );
    setForm(
      buildInitialEditorState({
        ...template,
        category: isKnownOption ? matchedOpt : 'Other Categories',
      })
    );
    setCustomCategoryName(isKnownOption ? '' : template.category || '');
    setNewColName('');
    setShowForm(true);
  }

  function cancelForm() {
    setShowForm(false);
    setEditingId(null);
    setCustomCategoryName('');
    setSaveAttempted(false);
  }

  function handleCategoryChange(nextCategory) {
    const nextCols = getDefaultColumnsForCategory(nextCategory);
    const nextMeasurementCols = nextCols.slice(1);
    const updatedRows = form.rows.map((row) => {
      const nextMeasurements = {};
      for (const col of nextMeasurementCols) {
        if (row.measurements && row.measurements[col] !== undefined) {
          nextMeasurements[col] = row.measurements[col];
        }
      }
      return { size: row.size, measurements: nextMeasurements };
    });

    const hasAnyCarriedMeasurements = updatedRows.some((r) =>
      nextMeasurementCols.some((col) => {
        const v = r.measurements?.[col];
        return v !== undefined && v !== null && String(v).trim() !== '';
      })
    );

    const finalRows = hasAnyCarriedMeasurements
      ? updatedRows
      : getDefaultSizesForCategory(nextCategory).map((size) => ({ size, measurements: {} }));

    if (nextCategory !== 'Other Categories') {
      setCustomCategoryName('');
    }
    setForm((f) => ({
      ...f,
      category: nextCategory,
      columns: nextCols,
      rows: finalRows,
    }));
  }

  function handleResetColumns() {
    handleCategoryChange(form.category);
  }

  function handleAddColumn() {
    const cleaned = newColName
      .trim()
      .replace(/^\.+/, '')
      .replace(/\$/g, '')
      .replace(/\./g, ' ')
      .trim();
    if (!cleaned) return;
    if (form.columns.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
      toast.error('Column already exists');
      return;
    }
    setForm((f) => ({ ...f, columns: [...f.columns, cleaned] }));
    setNewColName('');
  }

  function handleRemoveColumn(colName) {
    const measurementCols = form.columns.slice(1);
    if (measurementCols.length <= 1) {
      toast.error('At least one measurement column is required');
      return;
    }
    const nextCols = form.columns.filter((c) => c !== colName);
    const nextRows = form.rows.map((r) => {
      const nextMeasurements = { ...(r.measurements || {}) };
      delete nextMeasurements[colName];
      return { ...r, measurements: nextMeasurements };
    });
    setForm((f) => ({ ...f, columns: nextCols, rows: nextRows }));
  }

  function handleAddRow(sizeName = '') {
    if (sizeName && form.rows.some((r) => r.size.toLowerCase() === sizeName.toLowerCase())) {
      return;
    }
    setForm((f) => ({
      ...f,
      rows: [...f.rows, { size: sizeName, measurements: {} }],
    }));
  }

  function handleUpdateRowSize(idx, value) {
    setForm((f) => ({
      ...f,
      rows: f.rows.map((r, i) => (i === idx ? { ...r, size: value } : r)),
    }));
  }

  function handleUpdateMeasurement(rowIdx, colName, rawVal) {
    setForm((f) => ({
      ...f,
      rows: f.rows.map((r, i) => {
        if (i !== rowIdx) return r;
        const nextMeasurements = { ...(r.measurements || {}) };
        if (rawVal === '') delete nextMeasurements[colName];
        else nextMeasurements[colName] = rawVal;
        return { ...r, measurements: nextMeasurements };
      }),
    }));
  }

  function handleRemoveRow(idx) {
    setForm((f) => ({
      ...f,
      rows: f.rows.filter((_, i) => i !== idx),
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaveAttempted(true);

    const effectiveCategory =
      form.category === 'Other Categories' && customCategoryName.trim()
        ? customCategoryName.trim()
        : form.category;

    const validation = validateSizeChartMeasurements(form);
    if (!validation.valid) {
      toast.error(validation.error);
      return;
    }

    const validRows = getDisplayableRows(form);
    if (validRows.length === 0) {
      toast.error('Please enter measurements for at least one size row');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: effectiveCategory,
        category: effectiveCategory,
        unit: form.unit,
        columns: form.columns,
        rows: validRows,
      };

      const url = editingId ? `/api/size-charts/${editingId}` : '/api/size-charts';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save size chart');

      toast.success(
        editingId
          ? 'Master Size Chart updated (existing product snapshots remain unchanged)'
          : 'Master Size Chart created'
      );
      cancelForm();
      loadCharts();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(template) {
    if (
      !confirm(
        `Delete master size chart "${template.category || template.name}"? Products already using a saved snapshot will remain unaffected.`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/size-charts/${template._id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete size chart');
      toast.success('Master Size Chart deleted');
      if (editingId === template._id) cancelForm();
      loadCharts();
    } catch (err) {
      toast.error(err.message);
    }
  }

  const measurementCols = form.columns.slice(1);
  const categoryQuickSizes = getQuickAddSizesForCategory(form.category);
  const missingDefaultSizes = categoryQuickSizes.filter(
    (sz) => !form.rows.some((r) => String(r.size || '').trim().toLowerCase() === sz.toLowerCase())
  );
  const previewRows = getDisplayableRows(form);
  const effectiveCategoryLabel =
    form.category === 'Other Categories' && customCategoryName.trim()
      ? customCategoryName.trim()
      : form.category;

  const filteredCharts =
    categoryFilter === 'All'
      ? sizeCharts
      : categoryFilter === 'Other Categories'
      ? sizeCharts.filter(
          (sc) => !DRESS_CATEGORIES.slice(0, -1).includes(sc.category)
        )
      : sizeCharts.filter((sc) => sc.category === categoryFilter);

  return (
    <div className="max-w-5xl w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-magenta">
            Size Chart Management
          </h1>
          <p className="text-xs text-brand-ink/60 mt-0.5">
            Create and manage master size chart templates by dress category. Products snapshot these templates independently.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (showForm && !editingId ? cancelForm() : startCreate())}
          className="btn-primary text-sm flex items-center justify-center gap-1.5 self-start sm:self-auto"
        >
          {showForm && !editingId ? <X size={15} /> : <Plus size={15} />}
          <span>{showForm && !editingId ? 'Cancel' : 'New Size Chart'}</span>
        </button>
      </div>

      {/* Master Size Chart Editor Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="card-soft p-4 sm:p-6 mb-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#F5D5DB] pb-3">
            <div className="flex items-center gap-2">
              <Ruler size={17} className="text-[#B02F5E]" />
              <h2 className="font-semibold text-base text-[#12233F]">
                {editingId ? 'Edit Master Size Chart' : 'Create Master Size Chart'}
              </h2>
            </div>
            <button
              type="button"
              onClick={cancelForm}
              className="text-xs text-brand-ink/60 hover:text-brand-ink flex items-center gap-1"
            >
              <X size={15} /> Close
            </button>
          </div>

          {/* Basic Template Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-brand-ink/70 block mb-1">
                Dress Category *
              </label>
              <select
                className="w-full border rounded-lg px-3 py-2 text-sm bg-white"
                value={form.category}
                onChange={(e) => handleCategoryChange(e.target.value)}
              >
                {dressCategoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-brand-ink/70 block mb-1">
                Measurement Unit
              </label>
              <div className="flex gap-2">
                {[
                  ['inches', 'Inches (in)'],
                  ['cm', 'Centimeters (cm)'],
                ].map(([val, text]) => {
                  const active = form.unit === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, unit: val }))}
                      className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                        active
                          ? 'bg-[#12233F] text-white border-[#12233F]'
                          : 'bg-white text-[#7B5D69] border-[#F5D5DB] hover:border-[#12233F]'
                      }`}
                    >
                      {text}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {form.category === 'Other Categories' && (
            <div>
              <label className="text-xs font-medium text-brand-ink/70 block mb-1">
                Custom Category Label (optional)
              </label>
              <input
                placeholder="e.g. Lehenga, Gown, Nightwear"
                className="w-full sm:max-w-xs border rounded-lg px-3 py-2 text-sm bg-white"
                value={customCategoryName}
                onChange={(e) => setCustomCategoryName(e.target.value)}
              />
            </div>
          )}

          {/* Measurement Columns Management */}
          <div className="p-3.5 sm:p-4 rounded-xl bg-[#FFF4F3] border border-[#F5D5DB] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#12233F]">
                Measurement Columns ({measurementCols.length})
              </span>
              <button
                type="button"
                onClick={handleResetColumns}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#B02F5E] hover:underline"
              >
                <RotateCcw size={12} /> Reset to {form.category} defaults
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center px-2.5 py-1 rounded bg-[#12233F] text-white text-xs font-semibold">
                Size (Fixed)
              </span>
              {measurementCols.map((col) => (
                <span
                  key={col}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white border border-[#F5D5DB] text-xs font-medium text-[#12233F]"
                >
                  <span>{col}</span>
                  {measurementCols.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveColumn(col)}
                      className="text-[#7B5D69] hover:text-[#B02F5E]"
                      aria-label={`Remove ${col}`}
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
                placeholder="Add custom column (e.g. Armhole, Bottom Length)"
                className="flex-1 border rounded-lg px-3 py-1.5 text-sm bg-white"
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddColumn();
                  }
                }}
              />
              <button
                type="button"
                onClick={handleAddColumn}
                disabled={!newColName.trim()}
                className="px-4 py-1.5 rounded-lg border border-[#12233F] text-[#12233F] text-xs font-semibold hover:bg-[#12233F] hover:text-white transition-colors disabled:opacity-40 flex items-center justify-center gap-1 shrink-0"
              >
                <Plus size={14} /> Add Column
              </button>
            </div>
          </div>

          {/* Size Rows Editor */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold text-[#12233F]">
                Size Rows &amp; Measurements ({form.unit === 'cm' ? 'CM' : 'Inches'})
              </span>
              <span className="text-[11px] text-brand-ink/50">
                Leave unused rows empty or remove them.
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#F5D5DB] bg-white">
              <table className="w-full text-left border-collapse min-w-[540px]">
                <thead className="bg-[#FFF4F3] border-b border-[#F5D5DB]">
                  <tr>
                    <th className="py-2.5 px-3 text-xs font-semibold uppercase tracking-wider text-[#12233F] min-w-[100px]">
                      Size
                    </th>
                    {measurementCols.map((col) => (
                      <th
                        key={col}
                        className="py-2.5 px-2 text-xs font-semibold uppercase tracking-wider text-[#12233F] min-w-[95px] whitespace-nowrap"
                      >
                        {col} ({form.unit === 'cm' ? 'cm' : 'in'})
                      </th>
                    ))}
                    <th className="py-2.5 px-2 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5D5DB]">
                  {form.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={measurementCols.length + 2}
                        className="py-6 text-center text-xs text-brand-ink/50"
                      >
                        No size rows yet. Add sizes below.
                      </td>
                    </tr>
                  ) : (
                    form.rows.map((row, rowIdx) => (
                      <tr key={rowIdx}>
                        <td className="p-2 align-top">
                          <input
                            type="text"
                            placeholder="Size"
                            className="w-full min-w-[75px] border rounded px-2 py-1 text-xs font-semibold bg-white"
                            value={row.size}
                            onChange={(e) => handleUpdateRowSize(rowIdx, e.target.value)}
                          />
                        </td>
                        {measurementCols.map((col) => (
                          <td key={col} className="p-2 align-top">
                            <MeasurementInput
                              value={row.measurements?.[col] ?? ''}
                              onChange={(val) =>
                                handleUpdateMeasurement(rowIdx, col, val)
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
                            onClick={() => handleRemoveRow(rowIdx)}
                            className="text-brand-ink/50 hover:text-brand-magenta"
                            aria-label="Remove size row"
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center gap-2 mt-3">
              {missingDefaultSizes.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => handleAddRow(sz)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium bg-[#FCE4E8] text-[#B02F5E] hover:bg-[#B02F5E] hover:text-white transition-colors"
                >
                  <Plus size={12} /> {sz}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleAddRow('')}
                className="inline-flex items-center gap-1 px-3 py-1 rounded text-xs font-medium border border-[#12233F] text-[#12233F] hover:bg-[#12233F] hover:text-white transition-colors"
              >
                <Plus size={13} /> Add Custom Size
              </button>
            </div>
          </div>

          {/* Complete Size Chart Preview */}
          <div className="pt-3 border-t border-[#F5D5DB]">
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#12233F]">
                <Eye size={14} /> Template Preview
              </span>
              <button
                type="button"
                onClick={() => setShowPreview((p) => !p)}
                className="text-xs text-[#7B5D69] hover:text-[#12233F]"
              >
                {showPreview ? 'Hide Preview' : 'Show Preview'}
              </button>
            </div>

            {showPreview && (
              <div className="p-3.5 rounded-xl bg-[#FFF4F3] border border-[#F5D5DB]">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="text-sm font-semibold text-[#12233F]">
                    {effectiveCategoryLabel} Size Chart
                  </span>
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#12233F] text-white">
                    Unit: {form.unit === 'cm' ? 'CM' : 'Inches'}
                  </span>
                </div>
                {previewRows.length === 0 ? (
                  <p className="text-xs text-[#7B5D69] text-center py-3">
                    Enter measurements above to preview the size chart.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-[#F5D5DB] bg-white">
                    <table className="w-full text-left text-xs min-w-[400px]">
                      <thead className="bg-[#FFF4F3] text-[#12233F] uppercase border-b border-[#F5D5DB]">
                        <tr>
                          {form.columns.map((c) => (
                            <th key={c} className="py-2 px-3 font-semibold whitespace-nowrap">
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F5D5DB]">
                        {previewRows.map((row, i) => (
                          <tr key={i}>
                            <td className="py-2 px-3 font-bold text-[#12233F] whitespace-nowrap">
                              {row.size}
                            </td>
                            {measurementCols.map((c) => (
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
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button type="submit" disabled={saving} className="btn-primary text-sm">
              {saving
                ? 'Saving...'
                : editingId
                ? 'Update Size Chart'
                : 'Save Size Chart'}
            </button>
            <button
              type="button"
              onClick={cancelForm}
              className="px-4 py-2 rounded-lg border text-sm text-brand-ink/70 hover:bg-neutral-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2 mb-4">
        {['All', ...DRESS_CATEGORIES].map((cat) => {
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                active
                  ? 'bg-[#12233F] text-white border-[#12233F]'
                  : 'bg-white text-[#7B5D69] border-[#F5D5DB] hover:border-[#12233F]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Saved Master Size Charts Listing */}
      {loading ? (
        <p className="text-sm text-brand-ink/50">Loading size charts...</p>
      ) : filteredCharts.length === 0 ? (
        <div className="card-soft p-8 text-center">
          <Ruler size={28} className="mx-auto text-[#B02F5E] mb-2 opacity-75" />
          <p className="text-sm font-medium text-[#12233F]">
            No size chart templates found{categoryFilter !== 'All' ? ` for ${categoryFilter}` : ''}.
          </p>
          <p className="text-xs text-[#7B5D69] mt-1 mb-4">
            Create a master size chart template to assign it cleanly on Add/Edit Product pages.
          </p>
          <button type="button" onClick={startCreate} className="btn-primary text-xs">
            + Create First Size Chart
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredCharts.map((sc) => (
            <div
              key={sc._id}
              className="card-soft p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sm text-[#12233F]">
                    {sc.category} Size Chart
                  </span>
                  {sc.name && sc.name.toLowerCase() !== String(sc.category || '').toLowerCase() && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#FCE4E8] text-[#B02F5E] font-medium">
                      {sc.name}
                    </span>
                  )}
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#12233F]/10 text-[#12233F] font-medium">
                    {sc.unit === 'cm' ? 'CM' : 'Inches'}
                  </span>
                </div>
                <p className="text-xs text-[#7B5D69] mt-1.5">
                  <strong>Sizes:</strong> {(sc.rows || []).map((r) => r.size).join(', ') || 'None'} ·{' '}
                  <strong>Columns:</strong> {(sc.columns || []).slice(1).join(', ')}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => startEdit(sc)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#F5D5DB] text-xs font-medium text-[#12233F] hover:bg-[#FFF4F3]"
                >
                  <Pencil size={13} /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(sc)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#F5D5DB] text-xs font-medium text-[#B02F5E] hover:bg-[#FCE4E8]"
                >
                  <Trash2 size={13} /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
