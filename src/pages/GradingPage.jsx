import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Package, Award, Tag, Box, CheckCircle2, QrCode, X, Plus,
  Edit3, Trash2, AlertTriangle, Printer, Download, Search
} from 'lucide-react';
import { ROLES } from '../data/mockData';
import api from '../services/api';

const formatDateInput = (val) => {
  if (!val) return new Date().toISOString().slice(0, 10);
  return String(val).slice(0, 10);
};

export default function GradingPage({ user }) {
  const isReadOnly = user?.role === ROLES.PACKAGING_OFFICER || user?.role === ROLES.ADMIN;
  const [selectedGrade, setSelectedGrade] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [outputs, setOutputs] = useState([]);
  const [gradesList, setGradesList] = useState([]);
  const [batchesList, setBatchesList] = useState([]);
  const [stageLogs, setStageLogs] = useState([]);
  const [saving, setSaving] = useState(false);

  // Add / Edit / Delete modals
  const [showModal, setShowModal] = useState(false);
  const [lotToEdit, setLotToEdit] = useState(null);
  const [lotToDelete, setLotToDelete] = useState(null);
  const [notification, setNotification] = useState(null);

  const [form, setForm] = useState({
    batch_id: '1',
    grade_id: '1',
    lot_number: '',
    quantity_bags: '20',
    net_weight_kg: '1000',
    unit_cost: '1650',
    out_date: new Date().toISOString().slice(0, 10),
    tax_percentage: '8'
  });

  const notify = (msg, type = 'success') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const loadData = useCallback(async () => {
    try {
      const [dbOutputs, dbGrades, dbBatches, dbLogs] = await Promise.all([
        api.getFinishedOutputs(),
        api.getTeaGrades(),
        api.getBatches(),
        api.getStageLogs()
      ]);

      const outs = Array.isArray(dbOutputs) ? dbOutputs : [];
      const gds = Array.isArray(dbGrades) ? dbGrades : [];
      const bats = Array.isArray(dbBatches) ? dbBatches : [];
      const logs = Array.isArray(dbLogs) ? dbLogs : [];

      setGradesList(gds);
      setBatchesList(bats);
      setStageLogs(logs);
      setOutputs(
        outs.map(o => {
          const bags = parseInt(o.quantity_bags ?? o.quantity ?? 1, 10) || 1;
          const netKg = parseFloat(o.net_weight_kg ?? (bags * 50)) || bags * 50;
          return {
            output_id: o.output_id,
            batch_id: o.batch_id,
            batch_code: o.batch_code || `Batch #${o.batch_id}`,
            grade_id: o.grade_id,
            grade_name: o.grade_name || gds.find(g => Number(g.grade_id) === Number(o.grade_id))?.grade_name || `Grade #${o.grade_id}`,
            lot_number: o.lot_number || `LOT-2026-${100 + (o.output_id || 0)}`,
            quantity_bags: bags,
            net_weight_kg: netKg,
            unit_cost: parseFloat(o.unit_cost) || 0,
            out_date: formatDateInput(o.out_date),
            tax_percentage: parseFloat(o.tax_percentage ?? 8)
          };
        })
      );
    } catch (err) {
      notify(err.message || 'Failed to load grading records.', 'error');
    }
  }, []);

  useEffect(() => {
    loadData();
    const handler = () => loadData();
    window.addEventListener('teasync:data-changed', handler);
    return () => window.removeEventListener('teasync:data-changed', handler);
  }, [loadData]);

  const totalBags = useMemo(() => outputs.reduce((s, o) => s + (o.quantity_bags || 0), 0), [outputs]);
  const totalNetKg = useMemo(() => outputs.reduce((s, o) => s + (o.net_weight_kg || 0), 0), [outputs]);
  const totalValuation = useMemo(
    () =>
      outputs.reduce((s, o) => {
        const base = (o.quantity_bags || 0) * (o.unit_cost || 0);
        return s + base + base * ((o.tax_percentage || 0) / 100);
      }, 0),
    [outputs]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return outputs.filter(o => {
      if (selectedGrade !== 'ALL' && String(o.grade_id) !== String(selectedGrade)) return false;
      if (!q) return true;
      return (
        String(o.lot_number || '').toLowerCase().includes(q) ||
        String(o.grade_name || '').toLowerCase().includes(q) ||
        String(o.batch_code || `batch #${o.batch_id}`).toLowerCase().includes(q)
      );
    });
  }, [outputs, selectedGrade, searchQuery]);

  const openAddModal = () => {
    setLotToEdit(null);
    setForm({
      batch_id: String(batchesList[0]?.batch_id || 1),
      grade_id: String(gradesList[0]?.grade_id || 1),
      lot_number: `LOT-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`,
      quantity_bags: '20',
      net_weight_kg: '1000',
      unit_cost: '1650',
      out_date: new Date().toISOString().slice(0, 10),
      tax_percentage: '8'
    });
    setShowModal(true);
  };

  const openEditModal = (lot) => {
    setLotToEdit(lot);
    setForm({
      batch_id: String(lot.batch_id || batchesList[0]?.batch_id || 1),
      grade_id: String(lot.grade_id || gradesList[0]?.grade_id || 1),
      lot_number: lot.lot_number || '',
      quantity_bags: String(lot.quantity_bags ?? 1),
      net_weight_kg: String(lot.net_weight_kg ?? 50),
      unit_cost: String(lot.unit_cost ?? 0),
      out_date: formatDateInput(lot.out_date),
      tax_percentage: String(lot.tax_percentage ?? 8)
    });
    setShowModal(true);
  };

  const handleSaveLot = async (e) => {
    e.preventDefault();
    const bags = parseInt(form.quantity_bags, 10);
    const netKg = parseFloat(form.net_weight_kg);
    if (!Number.isFinite(bags) || bags <= 0 || !Number.isFinite(netKg) || netKg <= 0) {
      notify('Number of bags and net weight (kg) must be positive.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        batch_id: Number(form.batch_id),
        grade_id: Number(form.grade_id),
        lot_number: form.lot_number.trim() || `LOT-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`,
        out_date: form.out_date,
        quantity_bags: bags,
        net_weight_kg: netKg,
        unit_cost: parseFloat(form.unit_cost) || 0,
        tax_percentage: parseFloat(form.tax_percentage) || 0
      };

      const res = lotToEdit
        ? await api.updateFinishedOutput(lotToEdit.output_id, payload)
        : await api.createFinishedOutput(payload);

      if (!res || res.__error) {
        notify(res?.error || 'Failed to save grading lot.', 'error');
        return;
      }

      setShowModal(false);
      setLotToEdit(null);
      await loadData();
      notify(
        lotToEdit
          ? `Grading lot ${res.lot_number || payload.lot_number} updated successfully.`
          : `New grading lot ${res.lot_number || payload.lot_number} saved to database.`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLot = async () => {
    if (!lotToDelete) return;
    setSaving(true);
    try {
      const res = await api.deleteFinishedOutput(lotToDelete.output_id);
      if (!res || res.__error) {
        notify(res?.error || 'Failed to delete grading lot.', 'error');
        return;
      }
      const deletedNo = lotToDelete.lot_number;
      setLotToDelete(null);
      await loadData();
      notify(`Grading lot ${deletedNo} deleted.`, 'info');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCSV = () => {
    const headers = [
      'Lot Number', 'Batch Ref', 'Tea Grade', 'Pack Date',
      'Bags', 'Net Weight (kg)', 'Unit Cost (Rs.)', 'Duty/Tax (%)', 'Total Value (Rs.)'
    ];
    const rows = filtered.map(o => {
      const grossVal = (o.quantity_bags || 0) * (o.unit_cost || 0);
      const tax = grossVal * ((o.tax_percentage || 0) / 100);
      return [
        o.lot_number,
        o.batch_code || `Batch #${o.batch_id}`,
        o.grade_name,
        o.out_date,
        o.quantity_bags,
        o.net_weight_kg,
        o.unit_cost,
        o.tax_percentage,
        (grossVal + tax).toFixed(2)
      ];
    });
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    a.download = `Finished_Tea_Grading_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  return (
    <div className="page-container">
      {notification && (
        <div
          className="p-3 rounded-xl border flex items-center justify-between text-sm font-medium mb-5 no-print"
          style={{
            backgroundColor:
              notification.type === 'error'
                ? 'rgba(239, 68, 68, 0.12)'
                : notification.type === 'info'
                  ? 'rgba(59, 130, 246, 0.12)'
                  : 'rgba(16, 185, 129, 0.12)',
            borderColor:
              notification.type === 'error'
                ? 'rgba(239, 68, 68, 0.4)'
                : notification.type === 'info'
                  ? 'rgba(59, 130, 246, 0.4)'
                  : 'rgba(16, 185, 129, 0.4)',
            color:
              notification.type === 'error'
                ? '#ef4444'
                : notification.type === 'info'
                  ? '#3b82f6'
                  : '#10b981'
          }}
        >
          <span className="flex items-center gap-2">
            {notification.type === 'error' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
            {notification.msg}
          </span>
          <button type="button" onClick={() => setNotification(null)}>
            <X size={15} />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Package className="text-emerald-500" size={26} />
            Tea Grading &amp; Finished Output Lots
          </h1>
          <p className="text-muted text-sm">
            Ceylon Black Tea sorting grades (BOP, BOPF, Pekoe, OP, Dust), auction lot weights, unit cost, duty % &amp; export
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button type="button" className="btn btn-secondary btn-sm flex items-center gap-1.5" onClick={() => window.print()}>
            <Printer size={14} /> Print
          </button>
          <button type="button" className="btn btn-secondary btn-sm flex items-center gap-1.5" onClick={handleExportCSV}>
            <Download size={14} /> Export CSV
          </button>
          {isReadOnly ? (
            <span className="status-badge-pending" style={{ padding: '6px 12px', fontSize: 12 }}>
              View-Only Mode ({user?.role || 'Read Only'})
            </span>
          ) : (
            <button type="button" className="btn btn-primary btn-sm flex items-center gap-1.5" onClick={openAddModal}>
              <Box size={15} /> Create Grading Lot
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="metrics-grid mb-6">
        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-title">Packed Lots &amp; Bags</span>
            <div className="metric-icon-wrapper text-emerald-500"><Package size={20} /></div>
          </div>
          <div className="metric-value">{totalBags.toLocaleString()} <span className="text-sm font-normal text-muted">Bags</span></div>
          <div className="metric-subtext text-emerald-500">Total Net Weight: {totalNetKg.toLocaleString()} kg</div>
        </div>

        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-title">Total Auction Valuation</span>
            <div className="metric-icon-wrapper text-emerald-500"><Award size={20} /></div>
          </div>
          <div className="metric-value">Rs. {(totalValuation / 1000).toFixed(1)}k</div>
          <div className="metric-subtext text-muted">Incl. export duty / tax across {outputs.length} lots</div>
        </div>

        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-title">Active Tea Grades</span>
            <div className="metric-icon-wrapper text-amber-500"><Tag size={20} /></div>
          </div>
          <div className="metric-value">{gradesList.length}</div>
          <div className="metric-subtext text-muted">Export grade classifications</div>
        </div>

        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-title">QC Certification</span>
            <div className="metric-icon-wrapper text-emerald-500"><CheckCircle2 size={20} /></div>
          </div>
          <div className="metric-value text-lg">ISO 22000</div>
          <div className="metric-subtext text-emerald-500">Colombo Auction Ready</div>
        </div>
      </div>

      {/* Grade Filter Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4 mb-6 no-print">
        {gradesList.map(g => {
          const gradeLots = outputs.filter(o => Number(o.grade_id) === Number(g.grade_id));
          const bags = gradeLots.reduce((s, o) => s + (o.quantity_bags || 0), 0);
          const kg = gradeLots.reduce((s, o) => s + (o.net_weight_kg || 0), 0);
          const isSelected = String(selectedGrade) === String(g.grade_id);
          return (
            <button
              key={g.grade_id}
              type="button"
              onClick={() => setSelectedGrade(isSelected ? 'ALL' : String(g.grade_id))}
              className="text-left p-4 rounded-xl border transition-all"
              style={{
                backgroundColor: isSelected ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-elevated)',
                borderColor: isSelected ? '#10b981' : 'var(--border-subtle)'
              }}
            >
              <div className="flex justify-between items-center mb-1">
                <span className="font-bold text-emerald-500 text-base">{g.grade_name}</span>
                <span className="text-xs font-mono text-muted">{bags} Bags</span>
              </div>
              <div className="text-sm font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
                {kg.toLocaleString()} kg
              </div>
              <p className="text-[11px] text-muted line-clamp-2">{g.description}</p>
            </button>
          );
        })}
      </div>

      {/* Graded Packaging Table */}
      <div className="content-card">
        <div className="card-header flex flex-col sm:flex-row justify-between sm:items-center gap-3 mb-4">
          <div>
            <h2 className="card-title text-base font-semibold">Finished Output &amp; Grading Ledger</h2>
            <span className="text-xs text-muted">Showing {filtered.length} graded tea lots</span>
          </div>
          <div className="flex items-center gap-2 no-print">
            {selectedGrade !== 'ALL' && (
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => setSelectedGrade('ALL')}>
                All Grades
              </button>
            )}
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="text"
                placeholder="Search lot, grade, batch..."
                className="input-field pl-8 text-sm"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Lot Number</th>
                <th>Batch Ref</th>
                <th>Tea Grade</th>
                <th>Pack Date</th>
                <th className="text-right">Bags</th>
                <th className="text-right">Net Weight</th>
                <th className="text-right">Unit Cost (Rs.)</th>
                <th className="text-right">Duty / Tax</th>
                <th className="text-right">Total Value (Rs.)</th>
                {!isReadOnly && <th className="text-right no-print">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={isReadOnly ? 9 : 10} className="text-center py-8 text-muted">
                    No grading lots found matching your filter.
                  </td>
                </tr>
              ) : (
                filtered.map(o => {
                  const grossVal = (o.quantity_bags || 0) * (o.unit_cost || 0);
                  const tax = grossVal * ((o.tax_percentage || 0) / 100);
                  const total = grossVal + tax;

                  return (
                    <tr key={o.output_id}>
                      <td>
                        <div className="flex items-center gap-2">
                          <QrCode size={15} className="text-emerald-500" />
                          <span className="font-mono text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                            {o.lot_number}
                          </span>
                        </div>
                      </td>
                      <td className="font-mono text-xs text-muted">{o.batch_code}</td>
                      <td>
                        <span className="status-badge status-badge-success font-bold">{o.grade_name}</span>
                      </td>
                      <td className="text-xs text-muted">{o.out_date}</td>
                      <td className="text-right font-mono">{o.quantity_bags}</td>
                      <td className="text-right font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {o.net_weight_kg.toLocaleString()} kg
                      </td>
                      <td className="text-right font-mono text-xs">Rs. {Number(o.unit_cost).toLocaleString()}</td>
                      <td className="text-right font-mono text-xs text-muted">
                        {o.tax_percentage}% (Rs. {tax.toLocaleString(undefined, { maximumFractionDigits: 0 })})
                      </td>
                      <td className="text-right font-mono font-semibold text-emerald-500">
                        Rs. {total.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </td>
                      {!isReadOnly && (
                        <td className="text-right no-print">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              className="btn btn-sm btn-secondary inline-flex items-center gap-1"
                              onClick={() => openEditModal(o)}
                            >
                              <Edit3 size={13} /> Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-secondary-danger inline-flex items-center gap-1"
                              onClick={() => setLotToDelete(o)}
                            >
                              <Trash2 size={13} /> Delete
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Create / Edit Grading Lot */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content max-w-lg" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4 pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-lg font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                <Box size={18} className="text-emerald-500" />
                {lotToEdit ? `Update Grading Lot (${lotToEdit.lot_number})` : 'Create Grading & Finished Output Lot'}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-muted">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveLot} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-muted mb-1">Production Batch *</label>
                  <select
                    className="select-field w-full"
                    value={form.batch_id}
                    onChange={e => setForm({ ...form, batch_id: e.target.value })}
                    required
                  >
                    {batchesList.map(b => (
                      <option key={b.batch_id} value={b.batch_id}>
                        {b.batch_code || `Batch #${b.batch_id}`} ({formatDateInput(b.prod_date)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-muted mb-1">Tea Grade *</label>
                  <select
                    className="select-field w-full"
                    value={form.grade_id}
                    onChange={e => setForm({ ...form, grade_id: e.target.value })}
                    required
                  >
                    {gradesList.map(g => (
                      <option key={g.grade_id} value={g.grade_id}>
                        {g.grade_name} — {g.description}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(() => {
                const bId = Number(form.batch_id);
                const selectedBatch = batchesList.find(b => Number(b.batch_id) === bId);
                const driedKg = stageLogs
                  .filter(l => Number(l.batch_id) === bId && Number(l.stage_id) === 4)
                  .reduce((s, l) => s + Number(l.output_weight || 0), 0);
                const capKg = driedKg > 0 ? driedKg : Number(selectedBatch?.input_qty || 0);
                const alreadyGradedKg = outputs
                  .filter(o => Number(o.batch_id) === bId && (!lotToEdit || Number(o.output_id) !== Number(lotToEdit.output_id)))
                  .reduce((s, o) => s + Number(o.net_weight_kg || 0), 0);
                const remainingKg = Math.max(0, capKg - alreadyGradedKg);
                return (
                  <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-700/60 text-xs flex flex-wrap justify-between gap-2">
                    <span className="text-slate-300">
                      {driedKg > 0 ? 'Stage 4 Drying Output:' : 'Batch Input Ceiling:'}{' '}
                      <strong className="text-emerald-400 font-mono">{capKg.toFixed(1)} kg</strong>
                    </span>
                    <span className="text-slate-300">
                      Already Graded: <strong className="text-amber-400 font-mono">{alreadyGradedKg.toFixed(1)} kg</strong>
                    </span>
                    <span className="text-slate-300">
                      Remaining Ungraded: <strong className="text-sky-400 font-mono">{remainingKg.toFixed(1)} kg</strong>
                    </span>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-muted mb-1">Unique Lot Number *</label>
                  <input
                    type="text"
                    className="input-field w-full font-mono"
                    value={form.lot_number}
                    onChange={e => setForm({ ...form, lot_number: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Output / Pack Date *</label>
                  <input
                    type="date"
                    className="input-field w-full"
                    value={form.out_date}
                    onChange={e => setForm({ ...form, out_date: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs text-muted mb-1">Bags *</label>
                  <input
                    type="number"
                    min="1"
                    className="input-field w-full font-mono"
                    value={form.quantity_bags}
                    onChange={e => {
                      const val = e.target.value;
                      setForm(prev => ({
                        ...prev,
                        quantity_bags: val,
                        net_weight_kg: lotToEdit ? prev.net_weight_kg : String((parseInt(val, 10) || 0) * 50)
                      }));
                    }}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Net Weight (kg) *</label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    className="input-field w-full font-mono"
                    value={form.net_weight_kg}
                    onChange={e => setForm({ ...form, net_weight_kg: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Unit Cost (Rs.) *</label>
                  <input
                    type="number"
                    step="10"
                    min="0"
                    className="input-field w-full font-mono"
                    value={form.unit_cost}
                    onChange={e => setForm({ ...form, unit_cost: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Duty / Tax %</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    className="input-field w-full font-mono"
                    value={form.tax_percentage}
                    onChange={e => setForm({ ...form, tax_percentage: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : lotToEdit ? 'Update Grading Lot' : 'Save Lot to Database'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Delete Grading Lot Confirmation */}
      {lotToDelete && (
        <div className="modal-overlay" onClick={() => setLotToDelete(null)}>
          <div className="modal-content max-w-sm" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 text-red-500 mb-3">
              <AlertTriangle size={22} />
              <h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>Delete Grading Lot</h3>
            </div>
            <p className="text-sm text-muted mb-5">
              Delete lot <strong style={{ color: 'var(--text-primary)' }}>{lotToDelete.lot_number}</strong> ({lotToDelete.grade_name} · {lotToDelete.net_weight_kg} kg)? This removes the finished output record from the database.
            </p>
            <div className="flex justify-end gap-3">
              <button type="button" className="btn btn-secondary" onClick={() => setLotToDelete(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-secondary-danger" onClick={handleDeleteLot} disabled={saving}>
                {saving ? 'Deleting...' : 'Delete Lot'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
