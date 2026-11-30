import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Warehouse, Package, Box, Search, Plus, Edit3, Trash2, CheckCircle2,
  AlertTriangle, X, Scale, Factory, RotateCw, TrendingDown, FileCheck2,
  Truck, Layers, ClipboardList
} from 'lucide-react';
import { api } from '../services/api';

const LOW_STOCK_THRESHOLD_KG = 120;

const formatDateInput = (val) => {
  if (!val) return new Date().toISOString().slice(0, 10);
  return String(val).slice(0, 10);
};

const formatCurrency = (val) =>
  `Rs. ${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function InventoryPage({ initialTab = 'stock', singleSection = false, onNavigate }) {
  const [activeTab, setActiveTab] = useState(initialTab); // 'overview' | 'stock' | 'inputs' | 'batches' | 'stockouts'
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notification, setNotification] = useState(null);

  // Live database states
  const [teaGrades, setTeaGrades] = useState([]);
  const [finishedOutputs, setFinishedOutputs] = useState([]);
  const [collections, setCollections] = useState([]);
  const [batches, setBatches] = useState([]);
  const [salesInvoices, setSalesInvoices] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [rates, setRates] = useState([]);

  // Filters
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [stockSearch, setStockSearch] = useState('');
  const [inputSearch, setInputSearch] = useState('');
  const [batchSearch, setBatchSearch] = useState('');
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState('ALL');

  // Stock modal (Add / Update ONLY - Delete intentionally disallowed)
  const [showStockModal, setShowStockModal] = useState(false);
  const [stockToEdit, setStockToEdit] = useState(null);
  const [stockForm, setStockForm] = useState({
    batch_id: '',
    grade_id: '',
    lot_number: '',
    out_date: new Date().toISOString().slice(0, 10),
    quantity_bags: '20',
    net_weight_kg: '1000',
    unit_cost: '1650',
    tax_percentage: '8'
  });

  // Factory Input modal (Add / Update / Delete)
  const [showInputModal, setShowInputModal] = useState(false);
  const [inputToEdit, setInputToEdit] = useState(null);
  const [inputToDelete, setInputToDelete] = useState(null);
  const [inputForm, setInputForm] = useState({
    supplier_id: '',
    schedule_id: '',
    rate_id: '',
    date: new Date().toISOString().slice(0, 10),
    time: '08:30 AM',
    gross_weight: '',
    water_deduction_kg: '2',
    bag_deduction_kg: '1.5'
  });

  // Production Batch modal (View + Add ONLY - Edit & Delete intentionally disallowed)
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [batchForm, setBatchForm] = useState({
    batch_code: '',
    prod_date: new Date().toISOString().slice(0, 10),
    input_qty: '3500',
    wastage_qty: '140',
    batch_status: 'In Progress'
  });

  const showNotification = (msg, type = 'success') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 4500);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [
        dbGrades,
        dbOutputs,
        dbCols,
        dbBatches,
        dbSales,
        dbSuppliers,
        dbSchedules,
        dbRates
      ] = await Promise.all([
        api.getTeaGrades(),
        api.getFinishedOutputs(),
        api.getCollections(),
        api.getBatches(),
        api.getSalesInvoices(),
        api.getSuppliers(),
        api.getSchedules(),
        api.getRates()
      ]);

      setTeaGrades(Array.isArray(dbGrades) ? dbGrades : []);
      setFinishedOutputs(Array.isArray(dbOutputs) ? dbOutputs : []);
      setCollections(Array.isArray(dbCols) ? dbCols : []);
      setBatches(Array.isArray(dbBatches) ? dbBatches : []);
      setSalesInvoices(Array.isArray(dbSales) ? dbSales : []);
      setSuppliers(Array.isArray(dbSuppliers) ? dbSuppliers : []);
      setSchedules(Array.isArray(dbSchedules) ? dbSchedules : []);
      setRates(Array.isArray(dbRates) ? dbRates : []);
    } catch (err) {
      showNotification(err.message || 'Failed to load live inventory data.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
    const handler = () => loadAll();
    window.addEventListener('teasync:data-changed', handler);
    return () => window.removeEventListener('teasync:data-changed', handler);
  }, [loadAll]);

  // Computed Grade Warehouse Distribution & Low Stock Alerts
  const gradeDistribution = useMemo(() => {
    const rawGrades = teaGrades.length > 0 ? teaGrades : [];
    const totalWeightAll = rawGrades.reduce((sum, g) => sum + (parseFloat(g.total_weight_kg) || 0), 0);

    return rawGrades.map((g, idx) => {
      const lotsForGrade = finishedOutputs.filter(o => Number(o.grade_id) === Number(g.grade_id));
      const computedWeight = lotsForGrade.length > 0
        ? lotsForGrade.reduce((s, o) => s + (parseFloat(o.net_weight_kg) || 0), 0)
        : (parseFloat(g.total_weight_kg) || 0);
      const computedBags = lotsForGrade.length > 0
        ? lotsForGrade.reduce((s, o) => s + (parseInt(o.quantity_bags, 10) || 0), 0)
        : (parseInt(g.total_bags, 10) || 0);
      const sharePct = totalWeightAll > 0 ? Math.round((computedWeight / totalWeightAll) * 100) : 0;

      let alertLevel = 'ok';
      if (computedWeight <= 0) alertLevel = 'out';
      else if (computedWeight < LOW_STOCK_THRESHOLD_KG) alertLevel = 'low';

      return {
        ...g,
        bay: `Bay ${String.fromCharCode(65 + (idx % 3))} - Rack ${idx + 1}`,
        lotsCount: lotsForGrade.length,
        weightKg: computedWeight,
        bags: computedBags,
        sharePct,
        alertLevel
      };
    });
  }, [teaGrades, finishedOutputs]);

  const lowStockGrades = useMemo(
    () => gradeDistribution.filter(g => g.alertLevel !== 'ok'),
    [gradeDistribution]
  );

  // Executive KPIs
  const totalStockKg = useMemo(
    () => finishedOutputs.reduce((s, o) => s + (parseFloat(o.net_weight_kg) || 0), 0),
    [finishedOutputs]
  );
  const totalStockBags = useMemo(
    () => finishedOutputs.reduce((s, o) => s + (parseInt(o.quantity_bags, 10) || 0), 0),
    [finishedOutputs]
  );
  const totalStockValuation = useMemo(
    () => finishedOutputs.reduce((s, o) => s + ((parseInt(o.quantity_bags, 10) || 0) * (parseFloat(o.unit_cost) || 0)), 0),
    [finishedOutputs]
  );
  const totalInputNetKg = useMemo(
    () => collections.reduce((s, c) => s + (parseFloat(c.net_weight) || 0), 0),
    [collections]
  );
  const completedInvoices = useMemo(
    () => salesInvoices.filter(inv => ['completed', 'paid'].includes(String(inv.payment_status).toLowerCase())),
    [salesInvoices]
  );
  const pendingInvoices = useMemo(
    () => salesInvoices.filter(inv => !['completed', 'paid'].includes(String(inv.payment_status).toLowerCase())),
    [salesInvoices]
  );
  const completedStockoutKg = useMemo(
    () => completedInvoices.reduce((s, inv) => s + (parseFloat(inv.total_weight_kg) || 0), 0),
    [completedInvoices]
  );
  const completedSalesValue = useMemo(
    () => completedInvoices.reduce((s, inv) => s + (parseFloat(inv.total_amount) || 0), 0),
    [completedInvoices]
  );

  // Filtered views
  const filteredStockLots = useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    return finishedOutputs.filter(lot => {
      if (gradeFilter !== 'ALL' && Number(lot.grade_id) !== Number(gradeFilter)) return false;
      if (!q) return true;
      return (
        String(lot.lot_number || '').toLowerCase().includes(q) ||
        String(lot.grade_name || '').toLowerCase().includes(q) ||
        String(lot.batch_code || '').toLowerCase().includes(q)
      );
    });
  }, [finishedOutputs, gradeFilter, stockSearch]);

  const filteredInputs = useMemo(() => {
    const q = inputSearch.trim().toLowerCase();
    return collections.filter(c => {
      if (!q) return true;
      return (
        String(c.slip_no || '').toLowerCase().includes(q) ||
        String(c.supplier_name || '').toLowerCase().includes(q) ||
        String(c.route_name || '').toLowerCase().includes(q)
      );
    });
  }, [collections, inputSearch]);

  const filteredBatches = useMemo(() => {
    const q = batchSearch.trim().toLowerCase();
    return batches.filter(b => {
      if (!q) return true;
      return (
        String(b.batch_code || '').toLowerCase().includes(q) ||
        String(b.batch_status || '').toLowerCase().includes(q) ||
        String(b.prod_date || '').toLowerCase().includes(q)
      );
    });
  }, [batches, batchSearch]);

  const filteredInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    return salesInvoices.filter(inv => {
      const status = String(inv.payment_status || 'Pending').toLowerCase();
      if (invoiceStatusFilter === 'COMPLETED' && status !== 'completed') return false;
      if (invoiceStatusFilter === 'PENDING' && status === 'completed') return false;
      if (!q) return true;
      return (
        String(inv.invoice_no || '').toLowerCase().includes(q) ||
        String(inv.buyer_name || '').toLowerCase().includes(q) ||
        String(inv.vehicle_no || '').toLowerCase().includes(q)
      );
    });
  }, [salesInvoices, invoiceSearch, invoiceStatusFilter]);

  // ==========================================
  // STOCK LOT HANDLERS (Add & Update ONLY)
  // ==========================================
  const openAddStockModal = () => {
    setStockToEdit(null);
    const defaultBatchId = batches[0]?.batch_id ? String(batches[0].batch_id) : '';
    const defaultGradeId = teaGrades[0]?.grade_id ? String(teaGrades[0].grade_id) : '';
    setStockForm({
      batch_id: defaultBatchId,
      grade_id: defaultGradeId,
      lot_number: `LOT-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`,
      out_date: new Date().toISOString().slice(0, 10),
      quantity_bags: '20',
      net_weight_kg: '1000',
      unit_cost: '1650',
      tax_percentage: '8'
    });
    setShowStockModal(true);
  };

  const openEditStockModal = (lot) => {
    setStockToEdit(lot);
    setStockForm({
      batch_id: String(lot.batch_id || batches[0]?.batch_id || ''),
      grade_id: String(lot.grade_id || teaGrades[0]?.grade_id || ''),
      lot_number: lot.lot_number || '',
      out_date: formatDateInput(lot.out_date),
      quantity_bags: String(lot.quantity_bags ?? 1),
      net_weight_kg: String(lot.net_weight_kg ?? 50),
      unit_cost: String(lot.unit_cost ?? 0),
      tax_percentage: String(lot.tax_percentage ?? 8)
    });
    setShowStockModal(true);
  };

  const handleSaveStock = async (e) => {
    e.preventDefault();
    if (!stockForm.batch_id || !stockForm.grade_id) {
      showNotification('Please select a Production Batch and Tea Grade.', 'error');
      return;
    }
    const bags = parseInt(stockForm.quantity_bags, 10);
    const netKg = parseFloat(stockForm.net_weight_kg);
    if (!Number.isFinite(bags) || bags <= 0 || !Number.isFinite(netKg) || netKg <= 0) {
      showNotification('Bags and Net Weight (kg) must be positive numbers.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        batch_id: Number(stockForm.batch_id),
        grade_id: Number(stockForm.grade_id),
        lot_number: stockForm.lot_number.trim(),
        out_date: stockForm.out_date,
        quantity_bags: bags,
        net_weight_kg: netKg,
        unit_cost: parseFloat(stockForm.unit_cost) || 0,
        tax_percentage: parseFloat(stockForm.tax_percentage) || 8
      };

      const res = stockToEdit
        ? await api.updateFinishedOutput(stockToEdit.output_id, payload)
        : await api.createFinishedOutput(payload);

      if (!res || res.__error) {
        showNotification(res?.error || 'Failed to save graded tea stock lot.', 'error');
        return;
      }

      setShowStockModal(false);
      setStockToEdit(null);
      await loadAll();
      showNotification(
        stockToEdit
          ? `Stock lot ${res.lot_number || payload.lot_number} updated in warehouse.`
          : `New stock lot ${res.lot_number || payload.lot_number} added (${netKg} kg).`
      );
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // FACTORY INPUT HANDLERS (Add, Update, Delete)
  // ==========================================
  const computedInputNetWeight = useMemo(() => {
    const gross = parseFloat(inputForm.gross_weight) || 0;
    const water = parseFloat(inputForm.water_deduction_kg) || 0;
    const bag = parseFloat(inputForm.bag_deduction_kg) || 0;
    return Math.max(0, gross - water - bag);
  }, [inputForm.gross_weight, inputForm.water_deduction_kg, inputForm.bag_deduction_kg]);

  const openAddInputModal = () => {
    setInputToEdit(null);
    setInputForm({
      supplier_id: suppliers[0]?.supplier_id ? String(suppliers[0].supplier_id) : '',
      schedule_id: schedules[0]?.schedule_id ? String(schedules[0].schedule_id) : '',
      rate_id: rates[0]?.rate_id ? String(rates[0].rate_id) : '',
      date: new Date().toISOString().slice(0, 10),
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      gross_weight: '',
      water_deduction_kg: '2',
      bag_deduction_kg: '1.5'
    });
    setShowInputModal(true);
  };

  const openEditInputModal = (col) => {
    setInputToEdit(col);
    setInputForm({
      supplier_id: String(col.supplier_id || suppliers[0]?.supplier_id || ''),
      schedule_id: String(col.schedule_id || schedules[0]?.schedule_id || ''),
      rate_id: String(col.rate_id || rates[0]?.rate_id || ''),
      date: formatDateInput(col.date),
      time: col.time || '08:30 AM',
      gross_weight: String(col.gross_weight ?? ''),
      water_deduction_kg: String(col.water_deduction_kg ?? 0),
      bag_deduction_kg: String(col.bag_deduction_kg ?? 0)
    });
    setShowInputModal(true);
  };

  const handleSaveInput = async (e) => {
    e.preventDefault();
    const gross = parseFloat(inputForm.gross_weight);
    const water = parseFloat(inputForm.water_deduction_kg) || 0;
    const bag = parseFloat(inputForm.bag_deduction_kg) || 0;

    if (!inputForm.supplier_id || !inputForm.schedule_id) {
      showNotification('Supplier and Collection Schedule are required.', 'error');
      return;
    }
    if (!Number.isFinite(gross) || gross <= 0 || water < 0 || bag < 0 || water + bag >= gross) {
      showNotification('Gross weight must exceed combined water & bag deductions.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        supplier_id: Number(inputForm.supplier_id),
        schedule_id: Number(inputForm.schedule_id),
        rate_id: inputForm.rate_id ? Number(inputForm.rate_id) : (rates[0]?.rate_id || 1),
        date: inputForm.date,
        time: inputForm.time.trim() || '08:30 AM',
        gross_weight: gross,
        water_deduction_kg: water,
        bag_deduction_kg: bag
      };

      const res = inputToEdit
        ? await api.updateCollection(inputToEdit.collection_id, payload)
        : await api.createCollection(payload);

      if (!res || res.__error) {
        showNotification(res?.error || 'Failed to save factory input weight.', 'error');
        return;
      }

      setShowInputModal(false);
      setInputToEdit(null);
      await loadAll();
      showNotification(
        inputToEdit
          ? `Factory input ${res.slip_no || `#${inputToEdit.collection_id}`} updated (${computedInputNetWeight.toFixed(1)} kg net).`
          : `Factory input ${res.slip_no || ''} recorded (${computedInputNetWeight.toFixed(1)} kg net).`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteInput = async () => {
    if (!inputToDelete) return;
    setSaving(true);
    try {
      const res = await api.deleteCollection(inputToDelete.collection_id);
      if (!res || res.__error) {
        showNotification(res?.error || 'Failed to delete factory input record.', 'error');
        return;
      }
      const deletedSlip = inputToDelete.slip_no || `#${inputToDelete.collection_id}`;
      setInputToDelete(null);
      await loadAll();
      showNotification(`Factory input ${deletedSlip} deleted.`, 'info');
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // PRODUCTION BATCH HANDLER (View + Add ONLY)
  // ==========================================
  const openAddBatchModal = () => {
    setBatchForm({
      batch_code: `BATCH-${new Date().toISOString().slice(0, 7)}-${Date.now().toString().slice(-3)}`,
      prod_date: new Date().toISOString().slice(0, 10),
      input_qty: '3500',
      wastage_qty: '140',
      batch_status: 'In Progress'
    });
    setShowBatchModal(true);
  };

  const handleAddBatch = async (e) => {
    e.preventDefault();
    const qty = parseFloat(batchForm.input_qty);
    const waste = parseFloat(batchForm.wastage_qty) || 0;
    if (!Number.isFinite(qty) || qty <= 0) {
      showNotification('Batch input weight (kg) must be positive.', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await api.createBatch({
        batch_code: batchForm.batch_code.trim(),
        prod_date: batchForm.prod_date,
        input_qty: qty,
        wastage_qty: waste,
        batch_status: batchForm.batch_status
      });

      if (!res || res.__error) {
        showNotification(res?.error || 'Failed to create production batch.', 'error');
        return;
      }

      setShowBatchModal(false);
      await loadAll();
      showNotification(`Production Batch ${res.batch_code} created (${qty.toLocaleString()} kg input).`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            {activeTab === 'stock' ? (
              <Box className="text-emerald-500" size={24} />
            ) : activeTab === 'inputs' ? (
              <Scale className="text-emerald-500" size={24} />
            ) : (
              <Warehouse className="text-emerald-500" size={24} />
            )}
            {singleSection && activeTab === 'stock'
              ? 'Stock Management'
              : singleSection && activeTab === 'inputs'
              ? 'Factory Leaf Inputs'
              : singleSection && activeTab === 'overview'
              ? 'Inventory & Sales Stockouts'
              : 'Inventory & Stock Operations'}
          </h1>
          <p className="text-sm text-muted">
            {singleSection && activeTab === 'stock'
              ? 'View finished tea stock lots, track low-stock grades, and add or update warehouse stock'
              : singleSection && activeTab === 'inputs'
              ? 'Enter factory leaf input weights, update moisture/bag tare deductions, or remove erroneous slips'
              : singleSection && activeTab === 'overview'
              ? 'Live warehouse distribution by tea grade, low-stock alerts, and commercial sales invoice stockouts'
              : 'Live warehouse stock by tea grade, low-stock alerts, factory leaf input weights, batch intake, and commercial sales stockouts'}
          </p>
        </div>
      </div>

      {/* Inline Feedback Toast */}
      {notification && (
        <div
          className="p-3 rounded-xl border flex items-center justify-between text-sm font-medium"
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

      {/* Executive KPI Cards */}
      {(!singleSection || activeTab === 'overview') && (
        <div className="metrics-grid">
          <div className="metric-card">
            <div className="metric-header">
              <span className="metric-title">Graded Tea Stock</span>
              <div className="metric-icon-wrapper text-emerald-500"><Package size={20} /></div>
            </div>
            <div className="metric-value">{totalStockKg.toLocaleString()} kg</div>
            <div className="metric-subtext text-emerald-500">
              {totalStockBags.toLocaleString()} Bags · {formatCurrency(totalStockValuation)}
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-header">
              <span className="metric-title">Factory Leaf Inputs</span>
              <div className="metric-icon-wrapper text-emerald-500"><Scale size={20} /></div>
            </div>
            <div className="metric-value">{totalInputNetKg.toLocaleString(undefined, { maximumFractionDigits: 1 })} kg</div>
            <div className="metric-subtext text-muted">{collections.length} verified weighment slips</div>
          </div>

          <div className="metric-card">
            <div className="metric-header">
              <span className="metric-title">Production Batches</span>
              <div className="metric-icon-wrapper text-amber-500"><Factory size={20} /></div>
            </div>
            <div className="metric-value">{batches.length}</div>
            <div className="metric-subtext text-muted">
              {batches.filter(b => b.batch_status === 'In Progress').length} active ·{' '}
              {batches.filter(b => b.batch_status === 'Completed').length} completed
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-header">
              <span className="metric-title">Sales Stockouts (Completed)</span>
              <div className="metric-icon-wrapper text-emerald-500"><FileCheck2 size={20} /></div>
            </div>
            <div className="metric-value">{completedStockoutKg.toLocaleString()} kg</div>
            <div className="metric-subtext text-emerald-500">
              {completedInvoices.length} completed invoices · {pendingInvoices.length} pending
            </div>
          </div>
        </div>
      )}

      {/* Navigation Tabs (hidden when singleSection sidebar routing is active) */}
      {!singleSection && (
        <div className="flex flex-wrap gap-2 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={() => setActiveTab('stock')}
            className={`btn btn-sm flex items-center gap-2 ${activeTab === 'stock' ? 'btn-primary' : 'btn-secondary'}`}
          >
            <Box size={15} /> Graded Tea Stock ({finishedOutputs.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('inputs')}
            className={`btn btn-sm flex items-center gap-2 ${activeTab === 'inputs' ? 'btn-primary' : 'btn-secondary'}`}
          >
            <Scale size={15} /> Factory Leaf Inputs ({collections.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('batches')}
            className={`btn btn-sm flex items-center gap-2 ${activeTab === 'batches' ? 'btn-primary' : 'btn-secondary'}`}
          >
            <Layers size={15} /> Production Batches ({batches.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('stockouts')}
            className={`btn btn-sm flex items-center gap-2 ${activeTab === 'stockouts' ? 'btn-primary' : 'btn-secondary'}`}
          >
            <Truck size={15} /> Sales Stockouts ({salesInvoices.length})
          </button>
        </div>
      )}

      {/* ========================================== */}
      {/* WAREHOUSE GRADE DISTRIBUTION & STOCK LOTS  */}
      {/* ========================================== */}
      {(activeTab === 'stock' || activeTab === 'overview') && (
        <div className="space-y-6">
          {/* Warehouse Distribution by Grade */}
          <div className="content-card">
            <div className="card-header flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-4">
              <div>
                <h2 className="card-title text-base font-semibold">Warehouse Distribution by Grade</h2>
                <p className="text-xs text-muted">
                  {activeTab === 'overview'
                    ? `Live grade inventory balance · Low stock threshold: < ${LOW_STOCK_THRESHOLD_KG} kg`
                    : `Click any tea grade card to filter lots below · Low stock threshold: < ${LOW_STOCK_THRESHOLD_KG} kg`}
                </p>
              </div>
              {activeTab === 'stock' && gradeFilter !== 'ALL' && (
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setGradeFilter('ALL')}>
                  Show All Grades
                </button>
              )}
              {activeTab === 'overview' && onNavigate && (
                <button type="button" className="btn btn-sm btn-primary" onClick={() => onNavigate('inventory_stock')}>
                  <Box size={14} /> Manage Stock Lots
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {gradeDistribution.map(g => {
                const isSelected = activeTab === 'stock' && String(gradeFilter) === String(g.grade_id);
                return (
                  <button
                    key={g.grade_id}
                    type="button"
                    onClick={() => {
                      if (activeTab === 'overview' && onNavigate) {
                        setGradeFilter(String(g.grade_id));
                        onNavigate('inventory_stock');
                      } else {
                        setGradeFilter(isSelected ? 'ALL' : String(g.grade_id));
                      }
                    }}
                    className="text-left p-4 rounded-xl border transition-all"
                    style={{
                      backgroundColor: isSelected ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-elevated)',
                      borderColor: isSelected
                        ? '#10b981'
                        : g.alertLevel === 'out'
                        ? 'rgba(239, 68, 68, 0.5)'
                        : g.alertLevel === 'low'
                        ? 'rgba(245, 158, 11, 0.5)'
                        : 'var(--border-subtle)'
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-base text-emerald-500">{g.grade_name}</span>
                      <span
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor:
                            g.alertLevel === 'out'
                              ? 'rgba(239, 68, 68, 0.15)'
                              : g.alertLevel === 'low'
                              ? 'rgba(245, 158, 11, 0.15)'
                              : 'rgba(16, 185, 129, 0.15)',
                          color:
                            g.alertLevel === 'out'
                              ? '#ef4444'
                              : g.alertLevel === 'low'
                              ? '#f59e0b'
                              : '#10b981'
                        }}
                      >
                        {g.alertLevel === 'out' ? 'Out of Stock' : g.alertLevel === 'low' ? 'Low Stock' : 'Optimal'}
                      </span>
                    </div>
                    <div className="text-xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                      {g.weightKg.toLocaleString()} kg
                    </div>
                    <div className="text-xs text-muted mt-0.5">
                      {g.bags} bags · {g.lotsCount} lots · {g.bay}
                    </div>
                    <div className="w-full h-1.5 rounded-full mt-3 overflow-hidden" style={{ backgroundColor: 'var(--border-subtle)' }}>
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(4, g.sharePct)}%`,
                          backgroundColor: g.alertLevel === 'out' ? '#ef4444' : g.alertLevel === 'low' ? '#f59e0b' : '#10b981'
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Stock Lots Ledger */}
          {activeTab === 'stock' && (
            <div className="content-card">
            <div className="card-header flex flex-col sm:flex-row justify-between sm:items-center gap-3 mb-4">
              <div>
                <h2 className="card-title text-base font-semibold">Finished Stock Lots Ledger</h2>
                <p className="text-xs text-muted">View, add, or update graded stock lots stored in the warehouse</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <input
                    type="text"
                    placeholder="Search lot, grade, batch..."
                    className="input-field pl-8 text-sm"
                    value={stockSearch}
                    onChange={(e) => setStockSearch(e.target.value)}
                  />
                </div>
                <button type="button" className="btn btn-primary btn-sm flex items-center gap-1.5" onClick={openAddStockModal}>
                  <Plus size={15} /> Add Stock Lot
                </button>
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
                    <th className="text-right">Unit Cost</th>
                    <th>Invoice Link</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStockLots.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center py-8 text-muted">
                        No stock lots match the current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredStockLots.map(lot => (
                      <tr key={lot.output_id}>
                        <td className="font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {lot.lot_number}
                        </td>
                        <td className="text-xs font-mono text-muted">
                          {lot.batch_code || `Batch #${lot.batch_id}`}
                        </td>
                        <td>
                          <span className="font-semibold text-emerald-500">{lot.grade_name}</span>
                        </td>
                        <td className="text-xs text-muted">{formatDateInput(lot.out_date)}</td>
                        <td className="text-right font-mono">{lot.quantity_bags}</td>
                        <td className="text-right font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {Number(lot.net_weight_kg || 0).toLocaleString()} kg
                        </td>
                        <td className="text-right font-mono text-xs">{formatCurrency(lot.unit_cost)}</td>
                        <td>
                          {lot.invoice_id ? (
                            <span className="status-badge-pending">Invoice #{lot.invoice_id}</span>
                          ) : (
                            <span className="status-badge-completed">Available in Warehouse</span>
                          )}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn btn-sm btn-secondary inline-flex items-center gap-1"
                            onClick={() => openEditStockModal(lot)}
                          >
                            <Edit3 size={13} /> Update
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================== */}
      {/* TAB 2: FACTORY LEAF INPUTS (Add/Update/Del)*/}
      {/* ========================================== */}
      {activeTab === 'inputs' && (
        <div className="content-card">
          <div className="card-header flex flex-col sm:flex-row justify-between sm:items-center gap-3 mb-4">
            <div>
              <h2 className="card-title text-base font-semibold">Factory Leaf Inputs & Weighment</h2>
              <p className="text-xs text-muted">Enter factory input weights, update moisture/bag tare deductions, or remove erroneous slips</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  type="text"
                  placeholder="Search slip, supplier, route..."
                  className="input-field pl-8 text-sm"
                  value={inputSearch}
                  onChange={(e) => setInputSearch(e.target.value)}
                />
              </div>
              <button type="button" className="btn btn-primary btn-sm flex items-center gap-1.5" onClick={openAddInputModal}>
                <Plus size={15} /> Enter Input Weight
              </button>
            </div>
          </div>

          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Slip No</th>
                  <th>Date & Time</th>
                  <th>Supplier</th>
                  <th>Collection Route</th>
                  <th className="text-right">Gross (kg)</th>
                  <th className="text-right">Water Ded.</th>
                  <th className="text-right">Bag Tare</th>
                  <th className="text-right">Net Weight</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredInputs.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="text-center py-8 text-muted">
                      No factory leaf input records found.
                    </td>
                  </tr>
                ) : (
                  filteredInputs.map(col => (
                    <tr key={col.collection_id}>
                      <td className="font-mono font-semibold text-emerald-500">
                        {col.slip_no || `SLIP-${col.collection_id}`}
                      </td>
                      <td className="text-xs text-muted">
                        {formatDateInput(col.date)} {col.time ? `· ${col.time}` : ''}
                      </td>
                      <td style={{ color: 'var(--text-primary)' }}>{col.supplier_name || `Supplier #${col.supplier_id}`}</td>
                      <td className="text-xs text-muted">{col.route_name || `Schedule #${col.schedule_id}`}</td>
                      <td className="text-right font-mono">{Number(col.gross_weight || 0).toFixed(1)} kg</td>
                      <td className="text-right font-mono text-amber-500">-{Number(col.water_deduction_kg || 0).toFixed(1)} kg</td>
                      <td className="text-right font-mono text-muted">-{Number(col.bag_deduction_kg || 0).toFixed(1)} kg</td>
                      <td className="text-right font-mono font-bold text-emerald-500">
                        {Number(col.net_weight || 0).toFixed(1)} kg
                      </td>
                      <td className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            className="btn btn-sm btn-secondary inline-flex items-center gap-1"
                            onClick={() => openEditInputModal(col)}
                          >
                            <Edit3 size={13} /> Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-secondary-danger inline-flex items-center gap-1"
                            onClick={() => setInputToDelete(col)}
                          >
                            <Trash2 size={13} /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* TAB 3: PRODUCTION BATCHES (View + Add ONLY)*/}
      {/* ========================================== */}
      {activeTab === 'batches' && (
        <div className="content-card">
          <div className="card-header flex flex-col sm:flex-row justify-between sm:items-center gap-3 mb-4">
            <div>
              <h2 className="card-title text-base font-semibold">Production Batches Intake</h2>
              <p className="text-xs text-muted">View all factory production batches or register a new batch run (View &amp; Add access)</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  type="text"
                  placeholder="Search batch code or status..."
                  className="input-field pl-8 text-sm"
                  value={batchSearch}
                  onChange={(e) => setBatchSearch(e.target.value)}
                />
              </div>
              <button type="button" className="btn btn-primary btn-sm flex items-center gap-1.5" onClick={openAddBatchModal}>
                <Plus size={15} /> Add Production Batch
              </button>
            </div>
          </div>

          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Batch Code</th>
                  <th>Production Date</th>
                  <th className="text-right">Green Leaf Input</th>
                  <th className="text-right">Estimated Wastage</th>
                  <th className="text-right">Expected Outturn (23%)</th>
                  <th className="text-center">Logged Stages</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredBatches.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-muted">
                      No production batches found.
                    </td>
                  </tr>
                ) : (
                  filteredBatches.map(b => {
                    const inputKg = parseFloat(b.input_qty) || 0;
                    const wasteKg = parseFloat(b.wastage_qty) || 0;
                    const estOutturn = Math.max(0, inputKg - wasteKg) * 0.23;
                    return (
                      <tr key={b.batch_id}>
                        <td className="font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {b.batch_code || `BATCH-${b.batch_id}`}
                        </td>
                        <td className="text-xs text-muted">{formatDateInput(b.prod_date)}</td>
                        <td className="text-right font-mono font-semibold">{inputKg.toLocaleString()} kg</td>
                        <td className="text-right font-mono text-amber-500">{wasteKg.toLocaleString()} kg</td>
                        <td className="text-right font-mono text-emerald-500">~{estOutturn.toFixed(1)} kg</td>
                        <td className="text-center font-mono text-xs">{b.logged_stages ?? 0} / 5</td>
                        <td>
                          <span className={b.batch_status === 'Completed' ? 'status-badge-completed' : 'status-badge-pending'}>
                            {b.batch_status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* TAB 4: COMMERCIAL SALES STOCKOUTS           */}
      {/* ========================================== */}
      {(activeTab === 'stockouts' || activeTab === 'overview') && (
        <div className="space-y-4">
          {activeTab === 'stockouts' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="content-card">
                <div className="text-xs text-muted mb-1">Completed Sales Invoices</div>
                <div className="text-2xl font-bold text-emerald-500">{completedInvoices.length} Invoices</div>
                <div className="text-xs text-muted mt-1">Confirmed dispatch &amp; warehouse stockout</div>
              </div>
              <div className="content-card">
                <div className="text-xs text-muted mb-1">Total Dispatched Weight (Completed)</div>
                <div className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  {completedStockoutKg.toLocaleString()} kg
                </div>
                <div className="text-xs text-emerald-500 mt-1">Completed invoice revenue: {formatCurrency(completedSalesValue)}</div>
              </div>
              <div className="content-card">
                <div className="text-xs text-muted mb-1">Pending Stockout / Settlement</div>
                <div className="text-2xl font-bold text-amber-500">{pendingInvoices.length} Invoices</div>
                <div className="text-xs text-muted mt-1">
                  {pendingInvoices.reduce((s, inv) => s + (parseFloat(inv.total_weight_kg) || 0), 0).toLocaleString()} kg awaiting completion
                </div>
              </div>
            </div>
          )}

          <div className="content-card">
            <div className="card-header flex flex-col sm:flex-row justify-between sm:items-center gap-3 mb-4">
              <div>
                <h2 className="card-title text-base font-semibold">Commercial Sales Stockout Monitor</h2>
                <p className="text-xs text-muted">Track stockouts reconciled against completed commercial sales invoices</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  className="select-field text-sm"
                  value={invoiceStatusFilter}
                  onChange={(e) => setInvoiceStatusFilter(e.target.value)}
                >
                  <option value="ALL">All Transactions</option>
                  <option value="COMPLETED">Completed Stockouts Only</option>
                  <option value="PENDING">Pending Transactions Only</option>
                </select>
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <input
                    type="text"
                    placeholder="Search invoice, buyer, vehicle..."
                    className="input-field pl-8 text-sm"
                    value={invoiceSearch}
                    onChange={(e) => setInvoiceSearch(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Invoice No</th>
                    <th>Invoice Date</th>
                    <th>Buyer / Auction Broker</th>
                    <th>Vehicle No</th>
                    <th>Linked Stock Lots</th>
                    <th className="text-right">Stockout Weight</th>
                    <th className="text-right">Tax</th>
                    <th className="text-right">Invoice Total</th>
                    <th>Transaction Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center py-8 text-muted">
                        No commercial sales stockout transactions found.
                      </td>
                    </tr>
                  ) : (
                    filteredInvoices.map(inv => {
                      const isCompleted = String(inv.payment_status).toLowerCase() === 'completed';
                      const linkedLots = finishedOutputs.filter(fo => Number(fo.invoice_id) === Number(inv.invoice_id));
                      return (
                        <tr key={inv.invoice_id}>
                          <td className="font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>
                            {inv.invoice_no}
                          </td>
                          <td className="text-xs text-muted">{formatDateInput(inv.invoice_date)}</td>
                          <td style={{ color: 'var(--text-primary)' }}>{inv.buyer_name}</td>
                          <td className="font-mono text-xs text-muted">{inv.vehicle_no || '—'}</td>
                          <td className="text-xs font-mono">
                            {linkedLots.length > 0
                              ? linkedLots.map(l => l.lot_number).join(', ')
                              : 'Direct Bulk Allocation'}
                          </td>
                          <td className="text-right font-mono font-semibold text-emerald-500">
                            {Number(inv.total_weight_kg || 0).toLocaleString()} kg
                          </td>
                          <td className="text-right font-mono text-xs text-muted">{formatCurrency(inv.tax_amount)}</td>
                          <td className="text-right font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>
                            {formatCurrency(inv.total_amount)}
                          </td>
                          <td>
                            <span className={isCompleted ? 'status-badge-completed' : 'status-badge-pending'}>
                              {inv.payment_status || 'Pending'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL 1: ADD / UPDATE GRADED STOCK LOT     */}
      {/* ========================================== */}
      {showStockModal && (
        <div className="modal-overlay">
          <div className="modal-content max-w-lg">
            <div className="flex justify-between items-center mb-4 pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
                {stockToEdit ? `Update Stock Lot (${stockToEdit.lot_number})` : 'Add Graded Tea Stock Lot'}
              </h3>
              <button type="button" onClick={() => setShowStockModal(false)} className="text-muted">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveStock} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-muted mb-1">Production Batch *</label>
                  <select
                    className="select-field w-full"
                    value={stockForm.batch_id}
                    onChange={(e) => setStockForm({ ...stockForm, batch_id: e.target.value })}
                    required
                  >
                    <option value="">Select Batch...</option>
                    {batches.map(b => (
                      <option key={b.batch_id} value={b.batch_id}>
                        {b.batch_code} ({formatDateInput(b.prod_date)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Tea Grade *</label>
                  <select
                    className="select-field w-full"
                    value={stockForm.grade_id}
                    onChange={(e) => setStockForm({ ...stockForm, grade_id: e.target.value })}
                    required
                  >
                    <option value="">Select Grade...</option>
                    {teaGrades.map(g => (
                      <option key={g.grade_id} value={g.grade_id}>
                        {g.grade_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-muted mb-1">Lot Number *</label>
                  <input
                    type="text"
                    className="input-field w-full font-mono"
                    value={stockForm.lot_number}
                    onChange={(e) => setStockForm({ ...stockForm, lot_number: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Output / Packed Date *</label>
                  <input
                    type="date"
                    className="input-field w-full"
                    value={stockForm.out_date}
                    onChange={(e) => setStockForm({ ...stockForm, out_date: e.target.value })}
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
                    value={stockForm.quantity_bags}
                    onChange={(e) => {
                      const bagsVal = e.target.value;
                      setStockForm(prev => ({
                        ...prev,
                        quantity_bags: bagsVal,
                        net_weight_kg: stockToEdit ? prev.net_weight_kg : String((parseInt(bagsVal, 10) || 0) * 50)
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
                    value={stockForm.net_weight_kg}
                    onChange={(e) => setStockForm({ ...stockForm, net_weight_kg: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Unit Cost (Rs.)</label>
                  <input
                    type="number"
                    step="10"
                    min="0"
                    className="input-field w-full font-mono"
                    value={stockForm.unit_cost}
                    onChange={(e) => setStockForm({ ...stockForm, unit_cost: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Tax %</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    className="input-field w-full font-mono"
                    value={stockForm.tax_percentage}
                    onChange={(e) => setStockForm({ ...stockForm, tax_percentage: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowStockModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : stockToEdit ? 'Update Stock Lot' : 'Add Stock Lot'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL 2: ADD / UPDATE FACTORY INPUT WEIGHT */}
      {/* ========================================== */}
      {showInputModal && (
        <div className="modal-overlay">
          <div className="modal-content max-w-lg">
            <div className="flex justify-between items-center mb-4 pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
                {inputToEdit ? `Update Factory Input (${inputToEdit.slip_no || `#${inputToEdit.collection_id}`})` : 'Enter Factory Leaf Input Weight'}
              </h3>
              <button type="button" onClick={() => setShowInputModal(false)} className="text-muted">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveInput} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-muted mb-1">Supplier *</label>
                  <select
                    className="select-field w-full"
                    value={inputForm.supplier_id}
                    onChange={(e) => setInputForm({ ...inputForm, supplier_id: e.target.value })}
                    required
                  >
                    <option value="">Select Supplier...</option>
                    {suppliers.map(s => (
                      <option key={s.supplier_id} value={s.supplier_id}>
                        {s.name} ({s.supplier_type})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Collection Schedule / Route *</label>
                  <select
                    className="select-field w-full"
                    value={inputForm.schedule_id}
                    onChange={(e) => setInputForm({ ...inputForm, schedule_id: e.target.value })}
                    required
                  >
                    <option value="">Select Schedule...</option>
                    {schedules.map(sc => (
                      <option key={sc.schedule_id} value={sc.schedule_id}>
                        {sc.route_name} ({formatDateInput(sc.date)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-muted mb-1">Daily Leaf Rate</label>
                  <select
                    className="select-field w-full"
                    value={inputForm.rate_id}
                    onChange={(e) => setInputForm({ ...inputForm, rate_id: e.target.value })}
                  >
                    {rates.map(r => (
                      <option key={r.rate_id} value={r.rate_id}>
                        Rs. {r.rate_per_kg}/kg ({formatDateInput(r.effective_date)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Intake Date *</label>
                  <input
                    type="date"
                    className="input-field w-full"
                    value={inputForm.date}
                    onChange={(e) => setInputForm({ ...inputForm, date: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Intake Time</label>
                  <input
                    type="text"
                    className="input-field w-full"
                    value={inputForm.time}
                    onChange={(e) => setInputForm({ ...inputForm, time: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-muted mb-1">Gross Weight (kg) *</label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    className="input-field w-full font-mono"
                    placeholder="e.g. 125.5"
                    value={inputForm.gross_weight}
                    onChange={(e) => setInputForm({ ...inputForm, gross_weight: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Water Ded. (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    className="input-field w-full font-mono"
                    value={inputForm.water_deduction_kg}
                    onChange={(e) => setInputForm({ ...inputForm, water_deduction_kg: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Bag Tare (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    className="input-field w-full font-mono"
                    value={inputForm.bag_deduction_kg}
                    onChange={(e) => setInputForm({ ...inputForm, bag_deduction_kg: e.target.value })}
                  />
                </div>
              </div>

              <div
                className="p-3 rounded-lg border flex justify-between items-center text-sm"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <span className="text-muted">Calculated Net Input Weight:</span>
                <span className="font-mono font-bold text-emerald-500">{computedInputNetWeight.toFixed(1)} kg</span>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowInputModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : inputToEdit ? 'Update Input Weight' : 'Save Input Weight'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL 3: DELETE FACTORY INPUT CONFIRMATION */}
      {/* ========================================== */}
      {inputToDelete && (
        <div className="modal-overlay">
          <div className="modal-content max-w-sm">
            <div className="flex items-center gap-3 text-red-500 mb-3">
              <AlertTriangle size={22} />
              <h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>Delete Factory Input</h3>
            </div>
            <p className="text-sm text-muted mb-5">
              Delete weighment slip <strong style={{ color: 'var(--text-primary)' }}>{inputToDelete.slip_no || `#${inputToDelete.collection_id}`}</strong> ({Number(inputToDelete.net_weight || 0).toFixed(1)} kg net)? This removes the record from the database.
            </p>
            <div className="flex justify-end gap-3">
              <button type="button" className="btn btn-secondary" onClick={() => setInputToDelete(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-secondary-danger" onClick={handleDeleteInput} disabled={saving}>
                {saving ? 'Deleting...' : 'Delete Input'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL 4: ADD PRODUCTION BATCH (Add ONLY)   */}
      {/* ========================================== */}
      {showBatchModal && (
        <div className="modal-overlay">
          <div className="modal-content max-w-md">
            <div className="flex justify-between items-center mb-4 pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-lg font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                <ClipboardList size={18} className="text-emerald-500" />
                Add Production Batch
              </h3>
              <button type="button" onClick={() => setShowBatchModal(false)} className="text-muted">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddBatch} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-muted mb-1">Batch Code *</label>
                  <input
                    type="text"
                    className="input-field w-full font-mono"
                    value={batchForm.batch_code}
                    onChange={(e) => setBatchForm({ ...batchForm, batch_code: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Production Date *</label>
                  <input
                    type="date"
                    className="input-field w-full"
                    value={batchForm.prod_date}
                    onChange={(e) => setBatchForm({ ...batchForm, prod_date: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-muted mb-1">Green Leaf Input (kg) *</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    className="input-field w-full font-mono"
                    value={batchForm.input_qty}
                    onChange={(e) => setBatchForm({ ...batchForm, input_qty: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Estimated Wastage (kg)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    className="input-field w-full font-mono"
                    value={batchForm.wastage_qty}
                    onChange={(e) => setBatchForm({ ...batchForm, wastage_qty: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-muted mb-1">Initial Batch Status</label>
                <select
                  className="select-field w-full"
                  value={batchForm.batch_status}
                  onChange={(e) => setBatchForm({ ...batchForm, batch_status: e.target.value })}
                >
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowBatchModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Creating...' : 'Create Batch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
