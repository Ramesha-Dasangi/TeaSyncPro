import React, { useState, useEffect } from 'react';
import {
  Users, Truck, Calendar, DollarSign, Award, FileText,
  Plus, Pencil, Trash2, Search, X, ChevronRight, Printer,
  ShieldCheck, TrendingUp, Package, AlertCircle,
  UserCheck, Settings, Phone, Mail, Briefcase, Building2,
  Bell, Shield, Database, Globe, Palette, Save, Download
} from 'lucide-react';
import { ROLES } from '../data/mockData';
import { api } from '../services/api';

// ─── helpers ────────────────────────────────────────────────────────────────
const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-GB') : '—';
const fmtCur  = (n) => `Rs. ${Number(n).toLocaleString('en-LK', { minimumFractionDigits: 2 })}`;

function Notification({ notice, onClose }) {
  if (!notice) return null;
  const msg = typeof notice === 'string' ? notice : notice.msg;
  const isError = typeof notice === 'object' && notice.type === 'error';
  if (!msg) return null;
  return (
    <div style={{
      position: 'fixed', top: 24, right: 24, zIndex: 9999,
      background: isError ? '#dc2626' : '#16a34a', color: '#fff', borderRadius: 10,
      padding: '14px 22px', boxShadow: '0 4px 20px rgba(0,0,0,0.25)',
      display: 'flex', alignItems: 'center', gap: 12, minWidth: 280
    }}>
      {isError ? <AlertCircle size={18} /> : <ShieldCheck size={18} />}
      <span style={{ flex: 1, fontSize: 14, fontWeight: 500 }}>{msg}</span>
      <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}><X size={16} /></button>
    </div>
  );
}

function Modal({ title, onClose, children }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 560 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h3 style={{ color: '#10b981', margin: 0, fontSize: 17, fontWeight: 700 }}>{title}</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function FormRow({ label, children }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</label>
      {children}
    </div>
  );
}

// ─── USERS TAB ───────────────────────────────────────────────────────────────
function UsersTab({ notify }) {
  const [records, setRecords] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [suppliersCount, setSuppliersCount] = useState(0);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [deleteItem, setDeleteItem] = useState(null);
  const emptyForm = { name: '', username: '', email: '', password: '', role: ROLES.WITHERING_OFFICER, status: 'Active', employee_id: '' };
  const [form, setForm] = useState(emptyForm);

  const loadUsers = async () => {
    const [data, emps, sups] = await Promise.all([api.getUsers(), api.getEmployees(), api.getSuppliers()]);
    if (data) setRecords(data.map(u => ({ ...u, name: u.name || u.username, status: u.status || 'Active' })));
    if (emps) setEmployees(emps);
    if (Array.isArray(sups)) setSuppliersCount(sups.length);
  };

  useEffect(() => {
    loadUsers();
    const handler = () => loadUsers();
    window.addEventListener('teasync:data-changed', handler);
    return () => window.removeEventListener('teasync:data-changed', handler);
  }, []);

  const filtered = records.filter(r =>
    (r.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (r.username || '').toLowerCase().includes(search.toLowerCase()) ||
    (r.role || '').toLowerCase().includes(search.toLowerCase())
  );

  const roleOptions = Object.values(ROLES);
  const kpiCards = [
    { label: 'Total Users', value: records.length, icon: Users, color: '#10b981' },
    { label: 'Active Accounts', value: records.filter(r => (r.status || 'Active') === 'Active').length, icon: ShieldCheck, color: '#3b82f6' },
    { label: 'Active Roles', value: new Set(records.map(r => r.role)).size, icon: Award, color: '#8b5cf6' },
    { label: 'Registered Suppliers', value: suppliersCount, icon: Truck, color: '#f59e0b' },
  ];

  const handleAdd = async () => {
    const saved = await api.createUser({
      username: form.username.trim(),
      email: form.email?.trim() || null,
      password: form.password,
      role: form.role,
      status: form.status || 'Active',
      employee_id: form.employee_id ? Number(form.employee_id) : null
    });
    if (saved?.__error) { notify(saved.error, 'error'); return; }
    if (saved && !saved.__offline) {
      setRecords(prev => [...prev, { ...saved, name: saved.name || form.name || saved.username }]);
    } else {
      const newId = Math.max(0, ...records.map(r => r.user_id || 0)) + 1;
      setRecords(prev => [...prev, { ...form, user_id: newId, employee_id: form.employee_id ? Number(form.employee_id) : null }]);
    }
    setShowAdd(false); setForm(emptyForm);
    notify('User created and saved to database!');
  };

  const handleEdit = async () => {
    const saved = await api.updateUser(editItem.user_id, {
      username: editItem.username.trim(),
      email: editItem.email?.trim() || null,
      password: editItem.password || undefined,
      role: editItem.role,
      status: editItem.status || 'Active',
      employee_id: editItem.employee_id ? Number(editItem.employee_id) : null
    });
    if (saved?.__error) { notify(saved.error, 'error'); return; }
    const updatedRow = saved && !saved.__offline ? saved : editItem;
    setRecords(prev => prev.map(r => r.user_id === editItem.user_id ? { ...updatedRow, name: updatedRow.name || editItem.name } : r));
    setEditItem(null);
    notify('User account & role updated in database!');
  };

  const handleToggleStatus = async (userRow) => {
    const nextStatus = (userRow.status || 'Active') === 'Active' ? 'Inactive' : 'Active';
    const saved = await api.updateUser(userRow.user_id, { status: nextStatus });
    if (saved?.__error) { notify(saved.error, 'error'); return; }
    setRecords(prev => prev.map(r => r.user_id === userRow.user_id ? { ...r, status: nextStatus } : r));
    notify(`User ${userRow.username} set to ${nextStatus}.`);
  };

  const handleDelete = async () => {
    const res = await api.deleteUser(deleteItem.user_id);
    if (res?.__error) { notify(res.error, 'error'); setDeleteItem(null); return; }
    setRecords(prev => prev.filter(r => r.user_id !== deleteItem.user_id));
    setDeleteItem(null);
    notify('User deleted from database!');
  };

  return (
    <div>
      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 24 }}>
        {kpiCards.map(c => (
          <div key={c.label} className="metric-card" style={{ borderTop: `3px solid ${c.color}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 24, fontWeight: 800, color: c.color }}>{c.value}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{c.label}</div>
              </div>
              <c.icon size={28} color={c.color} opacity={0.7} />
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 12, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', width: 280, maxWidth: '100%', flex: '1 1 220px' }}>
          <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
          <input className="input-field" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search users…" style={{ paddingLeft: 32 }} />
        </div>
        <button className="btn-primary" onClick={() => { setForm(emptyForm); setShowAdd(true); }}>
          <Plus size={15} /> Add User
        </button>
      </div>

      {/* Table */}
      <div className="content-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'var(--table-header-bg)', borderBottom: '2px solid var(--border-color)' }}>
                {['ID', 'Name', 'Username', 'Role', 'Status', 'Emp ID'].map(h => (
                  <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>{h}</th>
                ))}
                <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r, i) => (
                <tr key={r.user_id} style={{ borderBottom: '1px solid var(--border-color)', background: i % 2 === 0 ? 'var(--table-row-even)' : 'transparent' }}>
                  <td style={{ padding: '10px 16px', fontSize: 13, color: 'var(--text-secondary)' }}>#{r.user_id}</td>
                  <td style={{ padding: '10px 16px', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{r.name}</td>
                  <td style={{ padding: '10px 16px', fontSize: 13, color: 'var(--text-secondary)', fontFamily: 'monospace' }}>{r.username}</td>
                  <td style={{ padding: '10px 16px' }}>
                    <span className={`status-badge-${r.role === ROLES.ADMIN ? 'completed' : r.role === ROLES.FACTORY_MANAGER ? 'in-progress' : 'pending'}`}>{r.role}</span>
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(r)}
                      title="Click to Enable / Disable User"
                      className={(r.status || 'Active') === 'Active' ? 'status-badge-completed' : 'status-badge-pending'}
                      style={{ cursor: 'pointer', border: 'none' }}
                    >
                      {r.status || 'Active'}
                    </button>
                  </td>
                  <td style={{ padding: '10px 16px', fontSize: 13, color: 'var(--text-secondary)' }}>{r.employee_id ?? '—'}</td>
                  <td style={{ padding: '10px 16px', textAlign: 'center' }}>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                      <button className="action-btn-edit" title="Edit User / Assign Role" onClick={() => setEditItem({ ...r, password: '' })}><Pencil size={14} /></button>
                      <button className="action-btn-delete" title="Delete User" onClick={() => setDeleteItem(r)}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Modal */}
      {showAdd && (
        <Modal title="Add New User" onClose={() => setShowAdd(false)}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="Username *"><input className="input-field" value={form.username} onChange={e => setForm(p => ({ ...p, username: e.target.value }))} placeholder="kamal01" /></FormRow>
            <FormRow label="Email"><input className="input-field" type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="user@teasyncpro.lk" /></FormRow>
            <FormRow label="Password * (min 6)"><input className="input-field" type="password" value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} placeholder="••••••••" /></FormRow>
            <FormRow label="Assign Role">
              <select className="select-field" value={form.role} onChange={e => setForm(p => ({ ...p, role: e.target.value }))}>
                {roleOptions.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </FormRow>
            <FormRow label="Account Status">
              <select className="select-field" value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value }))}>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </FormRow>
            <FormRow label="Link Employee (Optional)">
              <select className="select-field" value={form.employee_id} onChange={e => setForm(p => ({ ...p, employee_id: e.target.value }))}>
                <option value="">— None —</option>
                {employees.map(emp => <option key={emp.employee_id} value={emp.employee_id}>#{emp.employee_id} — {emp.name}</option>)}
              </select>
            </FormRow>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button className="btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
            <button className="btn-primary" onClick={handleAdd} disabled={!form.username || !form.password}>Add User</button>
          </div>
        </Modal>
      )}

      {/* Edit Modal */}
      {editItem && (
        <Modal title="Edit User & Role Assignment" onClose={() => setEditItem(null)}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="Username"><input className="input-field" value={editItem.username} onChange={e => setEditItem(p => ({ ...p, username: e.target.value }))} /></FormRow>
            <FormRow label="Email"><input className="input-field" type="email" value={editItem.email || ''} onChange={e => setEditItem(p => ({ ...p, email: e.target.value }))} /></FormRow>
            <FormRow label="New Password (optional)"><input className="input-field" type="password" value={editItem.password || ''} onChange={e => setEditItem(p => ({ ...p, password: e.target.value }))} placeholder="Leave blank to keep current" /></FormRow>
            <FormRow label="Assign Role">
              <select className="select-field" value={editItem.role} onChange={e => setEditItem(p => ({ ...p, role: e.target.value }))}>
                {editItem.role === 'Unassigned' && <option value="Unassigned">Unassigned (Assign a Role)</option>}
                {roleOptions.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </FormRow>
            <FormRow label="Account Status">
              <select className="select-field" value={editItem.status || 'Active'} onChange={e => setEditItem(p => ({ ...p, status: e.target.value }))}>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </FormRow>
            <FormRow label="Link Employee">
              <select className="select-field" value={editItem.employee_id ?? ''} onChange={e => setEditItem(p => ({ ...p, employee_id: e.target.value ? Number(e.target.value) : null }))}>
                <option value="">— None —</option>
                {employees.map(emp => <option key={emp.employee_id} value={emp.employee_id}>#{emp.employee_id} — {emp.name}</option>)}
              </select>
            </FormRow>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button className="btn-secondary" onClick={() => setEditItem(null)}>Cancel</button>
            <button className="btn-primary" onClick={handleEdit}>Save Changes</button>
          </div>
        </Modal>
      )}

      {/* Delete Modal */}
      {deleteItem && (
        <Modal title="Delete User" onClose={() => setDeleteItem(null)}>
          <div style={{ textAlign: 'center', padding: '10px 0 20px' }}>
            <Trash2 size={40} color="#ef4444" style={{ marginBottom: 12 }} />
            <p style={{ color: 'var(--text-primary)', marginBottom: 6 }}>Delete user <strong>{deleteItem.name}</strong> ({deleteItem.username})?</p>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>This action cannot be undone.</p>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button className="btn-secondary" onClick={() => setDeleteItem(null)}>Cancel</button>
            <button className="btn-secondary-danger" onClick={handleDelete}>Delete User</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ─── SUPPLIERS TAB ───────────────────────────────────────────────────────────
function SuppliersTab({ notify, isReadOnly = false }) {
  const [records, setRecords] = useState([]);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('All');
  const [showAdd, setShowAdd] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [deleteItem, setDeleteItem] = useState(null);
  const emptyForm = { name: '', supplier_type: 'Smallholder', phone: '', email: '', nic: '', address: '', payment: 'Monthly', transport_mode: 'Own Vehicle', bank_name: '', bank_account: '', status: 'Active' };
  const [form, setForm] = useState(emptyForm);

  // Load real suppliers from DB
  useEffect(() => {
    api.getSuppliers().then(data => {
      if (data) {
        setRecords(data.map(s => ({
          ...s,
          join_date: s.registered_date || s.join_date || new Date().toISOString().slice(0, 10),
          status: s.status || 'Active',
          payment: s.payment || 'Monthly'
        })));
      }
    });
  }, []);

  const filtered = records.filter(r => {
    const matchSearch = r.name.toLowerCase().includes(search.toLowerCase()) || r.phone.includes(search);
    const matchType = filterType === 'All' || r.supplier_type === filterType;
    return matchSearch && matchType;
  });

  const kpiCards = [
    { label: 'Total Suppliers', value: records.length, icon: Truck, color: '#10b981' },
    { label: 'Smallholder', value: records.filter(r => r.supplier_type === 'Smallholder').length, icon: Users, color: '#3b82f6' },
    { label: 'Commercial', value: records.filter(r => r.supplier_type === 'Commercial').length, icon: TrendingUp, color: '#8b5cf6' },
    { label: 'Internal Pluckers', value: records.filter(r => r.supplier_type === 'Internal Plucker').length, icon: Award, color: '#f59e0b' },
  ];

  const supplierTypes = Array.from(new Set(['Smallholder', 'Commercial', 'Internal Plucker', ...records.map(r => r.supplier_type).filter(Boolean)]));

  const handleAdd = async () => {
    const regDate = new Date().toISOString().slice(0, 10);
    const saved = await api.createSupplier({ ...form, registered_date: regDate });
    if (saved?.__error) { notify(saved.error, 'error'); return; }
    const newId = (!saved?.__offline && saved?.supplier_id) ? saved.supplier_id : (Math.max(0, ...records.map(r => r.supplier_id || 0)) + 1);
    setRecords(prev => [...prev, { ...form, ...(saved && !saved.__offline ? saved : {}), supplier_id: newId, join_date: saved?.registered_date || regDate, status: form.status || 'Active' }]);
    setShowAdd(false); setForm(emptyForm);
    notify('Supplier added to database!');
  };
  const handleEdit = async () => {
    const saved = await api.updateSupplier(editItem.supplier_id, editItem);
    if (saved?.__error) { notify(saved.error, 'error'); return; }
    const updatedRow = saved && !saved.__offline ? { ...editItem, ...saved, join_date: saved.registered_date || editItem.join_date } : editItem;
    setRecords(prev => prev.map(r => r.supplier_id === editItem.supplier_id ? updatedRow : r));
    setEditItem(null);
    notify('Supplier updated in database!');
  };
  const handleDelete = async () => {
    const res = await api.deleteSupplier(deleteItem.supplier_id);
    if (res?.__error) { notify(res.error, 'error'); setDeleteItem(null); return; }
    setRecords(prev => prev.filter(r => r.supplier_id !== deleteItem.supplier_id));
    setDeleteItem(null);
    notify('Supplier deleted from database!');
  };

  const SupplierForm = ({ data, onChange }) => (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <FormRow label="Full Name"><input className="input-field" value={data.name} onChange={e => onChange(p => ({ ...p, name: e.target.value }))} placeholder="Supplier name" /></FormRow>
        <FormRow label="Supplier Type">
          <select className="select-field" value={data.supplier_type} onChange={e => onChange(p => ({ ...p, supplier_type: e.target.value }))}>
            {supplierTypes.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </FormRow>
        <FormRow label="Phone"><input className="input-field" value={data.phone} onChange={e => onChange(p => ({ ...p, phone: e.target.value }))} placeholder="07XXXXXXXX" /></FormRow>
        <FormRow label="Email"><input className="input-field" value={data.email} onChange={e => onChange(p => ({ ...p, email: e.target.value }))} placeholder="email@domain.com" /></FormRow>
        <FormRow label="NIC"><input className="input-field" value={data.nic} onChange={e => onChange(p => ({ ...p, nic: e.target.value }))} placeholder="NIC Number" /></FormRow>
        <FormRow label="Payment">
          <select className="select-field" value={data.payment} onChange={e => onChange(p => ({ ...p, payment: e.target.value }))}>
            <option>Monthly</option><option>Daily</option>
          </select>
        </FormRow>
        <FormRow label="Transport">
          <select className="select-field" value={data.transport_mode} onChange={e => onChange(p => ({ ...p, transport_mode: e.target.value }))}>
            <option>Own Vehicle</option><option>Factory Vehicle</option><option>Walk-in</option>
          </select>
        </FormRow>
        <FormRow label="Status">
          <select className="select-field" value={data.status} onChange={e => onChange(p => ({ ...p, status: e.target.value }))}>
            <option>Active</option><option>Inactive</option>
          </select>
        </FormRow>
      </div>
      <FormRow label="Address"><input className="input-field" value={data.address} onChange={e => onChange(p => ({ ...p, address: e.target.value }))} placeholder="Street, City" /></FormRow>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <FormRow label="Bank Name"><input className="input-field" value={data.bank_name} onChange={e => onChange(p => ({ ...p, bank_name: e.target.value }))} placeholder="Bank of Ceylon" /></FormRow>
        <FormRow label="Bank Account"><input className="input-field" value={data.bank_account} onChange={e => onChange(p => ({ ...p, bank_account: e.target.value }))} placeholder="XXXXXXXXXX" /></FormRow>
      </div>
    </>
  );

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 24 }}>
        {kpiCards.map(c => (
          <div key={c.label} className="metric-card" style={{ borderTop: `3px solid ${c.color}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 24, fontWeight: 800, color: c.color }}>{c.value}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{c.label}</div>
              </div>
              <c.icon size={28} color={c.color} opacity={0.7} />
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', flex: '1 1 300px' }}>
          <div style={{ position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input className="input-field" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search suppliers…" style={{ paddingLeft: 32, width: 240 }} />
          </div>
          <select className="select-field" value={filterType} onChange={e => setFilterType(e.target.value)} style={{ width: 190 }}>
            <option value="All">All Types</option>
            {supplierTypes.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        {isReadOnly ? (
          <span className="status-badge-pending" style={{ padding: '6px 12px', fontSize: 12 }}>
            View-Only Supplier Directory
          </span>
        ) : (
          <button className="btn-primary" onClick={() => { setForm(emptyForm); setShowAdd(true); }}>
            <Plus size={15} /> Add Supplier
          </button>
        )}
      </div>

      <div className="content-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'var(--table-header-bg)', borderBottom: '2px solid var(--border-color)' }}>
                {(isReadOnly
                  ? ['ID', 'Name', 'Type', 'Phone', 'Payment', 'Join Date', 'Status']
                  : ['ID', 'Name', 'Type', 'Phone', 'Payment', 'Join Date', 'Status', 'Actions']
                ).map(h => (
                  <th key={h} style={{ padding: '12px 14px', textAlign: h === 'Actions' ? 'center' : 'left', fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((r, i) => (
                <tr key={r.supplier_id} style={{ borderBottom: '1px solid var(--border-color)', background: i % 2 === 0 ? 'var(--table-row-even)' : 'transparent' }}>
                  <td style={{ padding: '10px 14px', fontSize: 13, color: 'var(--text-secondary)' }}>#{r.supplier_id}</td>
                  <td style={{ padding: '10px 14px', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{r.name}</td>
                  <td style={{ padding: '10px 14px' }}><span className={r.supplier_type === 'Commercial' ? 'status-badge-completed' : 'status-badge-in-progress'}>{r.supplier_type}</span></td>
                  <td style={{ padding: '10px 14px', fontSize: 13, color: 'var(--text-secondary)' }}>{r.phone}</td>
                  <td style={{ padding: '10px 14px', fontSize: 13, color: 'var(--text-secondary)' }}>{r.payment}</td>
                  <td style={{ padding: '10px 14px', fontSize: 13, color: 'var(--text-secondary)' }}>{fmtDate(r.join_date)}</td>
                  <td style={{ padding: '10px 14px' }}><span className={r.status === 'Active' ? 'status-badge-completed' : 'status-badge-pending'}>{r.status}</span></td>
                  {!isReadOnly && (
                    <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                        <button className="action-btn-edit" onClick={() => setEditItem({ ...r })}><Pencil size={14} /></button>
                        <button className="action-btn-delete" onClick={() => setDeleteItem(r)}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <Modal title="Add New Supplier" onClose={() => setShowAdd(false)}>
          <div style={{ maxHeight: '65vh', overflowY: 'auto', paddingRight: 4 }}>
            <SupplierForm data={form} onChange={setForm} />
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button className="btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
            <button className="btn-primary" onClick={handleAdd} disabled={!form.name}>Add Supplier</button>
          </div>
        </Modal>
      )}
      {editItem && (
        <Modal title="Edit Supplier" onClose={() => setEditItem(null)}>
          <div style={{ maxHeight: '65vh', overflowY: 'auto', paddingRight: 4 }}>
            <SupplierForm data={editItem} onChange={setEditItem} />
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button className="btn-secondary" onClick={() => setEditItem(null)}>Cancel</button>
            <button className="btn-primary" onClick={handleEdit}>Save Changes</button>
          </div>
        </Modal>
      )}
      {deleteItem && (
        <Modal title="Delete Supplier" onClose={() => setDeleteItem(null)}>
          <div style={{ textAlign: 'center', padding: '10px 0 20px' }}>
            <Trash2 size={40} color="#ef4444" style={{ marginBottom: 12 }} />
            <p style={{ color: 'var(--text-primary)', marginBottom: 6 }}>Delete supplier <strong>{deleteItem.name}</strong>?</p>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>This action cannot be undone.</p>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button className="btn-secondary" onClick={() => setDeleteItem(null)}>Cancel</button>
            <button className="btn-secondary-danger" onClick={handleDelete}>Delete Supplier</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ─── SCHEDULES TAB ───────────────────────────────────────────────────────────
function SchedulesTab({ notify }) {
  const [records, setRecords] = useState([]);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [deleteItem, setDeleteItem] = useState(null);
  const emptyForm = { date: '', route_name: '', vehicle_no: '' };
  const [form, setForm] = useState(emptyForm);

  // Load real schedules from DB
  useEffect(() => {
    api.getSchedules().then(data => { if (data && data.length) setRecords(data); });
  }, []);

  const filtered = records.filter(r =>
    r.route_name.toLowerCase().includes(search.toLowerCase()) ||
    r.vehicle_no.toLowerCase().includes(search.toLowerCase())
  );

  const routes = [...new Set(records.map(r => r.route_name))];
  const kpiCards = [
    { label: 'Total Schedules', value: records.length, icon: Calendar, color: '#10b981' },
    { label: 'Routes', value: routes.length, icon: ChevronRight, color: '#3b82f6' },
    { label: 'This Week', value: records.filter(r => { const d = new Date(r.date); const diffDays = (new Date() - d) / 86400000; return Number.isFinite(diffDays) && diffDays >= -7 && diffDays <= 7; }).length, icon: TrendingUp, color: '#8b5cf6' },
    { label: 'Vehicles', value: new Set(records.map(r => r.vehicle_no)).size, icon: Truck, color: '#f59e0b' },
  ];

  const handleAdd = async () => {
    const saved = await api.createSchedule(form);
    const newId = saved?.schedule_id || (Math.max(0, ...records.map(r => r.schedule_id || 0)) + 1);
    setRecords(prev => [{ ...(saved || form), schedule_id: newId }, ...prev]);
    setShowAdd(false); setForm(emptyForm);
    notify('Collection schedule saved to database!');
  };
  const handleEdit = async () => {
    const saved = await api.updateSchedule(editItem.schedule_id, editItem);
    if (saved?.__error) { notify(saved.error, 'error'); return; }
    const updatedRow = saved && !saved.__offline ? saved : editItem;
    setRecords(prev => prev.map(r => r.schedule_id === editItem.schedule_id ? updatedRow : r));
    setEditItem(null);
    notify('Collection schedule updated in database!');
  };
  const handleDelete = async () => {
    const res = await api.deleteSchedule(deleteItem.schedule_id);
    if (res?.__error) { notify(res.error, 'error'); setDeleteItem(null); return; }
    setRecords(prev => prev.filter(r => r.schedule_id !== deleteItem.schedule_id));
    setDeleteItem(null);
    notify('Collection schedule deleted from database!');
  };

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 24 }}>
        {kpiCards.map(c => (
          <div key={c.label} className="metric-card" style={{ borderTop: `3px solid ${c.color}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 24, fontWeight: 800, color: c.color }}>{c.value}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{c.label}</div>
              </div>
              <c.icon size={28} color={c.color} opacity={0.7} />
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 12, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: '100%' }}>
          <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
          <input className="input-field" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search schedules…" style={{ paddingLeft: 32, width: 260 }} />
        </div>
        <button className="btn-primary" onClick={() => { setForm(emptyForm); setShowAdd(true); }}>
          <Plus size={15} /> Add Schedule
        </button>
      </div>

      <div className="content-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'var(--table-header-bg)', borderBottom: '2px solid var(--border-color)' }}>
                {['ID', 'Date', 'Route', 'Vehicle No', 'Actions'].map(h => (
                  <th key={h} style={{ padding: '12px 16px', textAlign: h === 'Actions' ? 'center' : 'left', fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((r, i) => (
                <tr key={r.schedule_id} style={{ borderBottom: '1px solid var(--border-color)', background: i % 2 === 0 ? 'var(--table-row-even)' : 'transparent' }}>
                  <td style={{ padding: '10px 16px', fontSize: 13, color: 'var(--text-secondary)' }}>#{r.schedule_id}</td>
                  <td style={{ padding: '10px 16px', fontSize: 13, color: 'var(--text-primary)', fontWeight: 600 }}>{fmtDate(r.date)}</td>
                  <td style={{ padding: '10px 16px', fontSize: 13, color: 'var(--text-secondary)' }}>{r.route_name}</td>
                  <td style={{ padding: '10px 16px' }}><span className="status-badge-completed">{r.vehicle_no}</span></td>
                  <td style={{ padding: '10px 16px', textAlign: 'center' }}>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                      <button className="action-btn-edit" onClick={() => setEditItem({ ...r })}><Pencil size={14} /></button>
                      <button className="action-btn-delete" onClick={() => setDeleteItem(r)}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <Modal title="Add Collection Schedule" onClose={() => setShowAdd(false)}>
          <FormRow label="Date"><input className="input-field" type="date" value={form.date} onChange={e => setForm(p => ({ ...p, date: e.target.value }))} /></FormRow>
          <FormRow label="Route Name"><input className="input-field" value={form.route_name} onChange={e => setForm(p => ({ ...p, route_name: e.target.value }))} placeholder="Route A - Nuwara Eliya" /></FormRow>
          <FormRow label="Vehicle No"><input className="input-field" value={form.vehicle_no} onChange={e => setForm(p => ({ ...p, vehicle_no: e.target.value }))} placeholder="WP-KA-1234" /></FormRow>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button className="btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
            <button className="btn-primary" onClick={handleAdd} disabled={!form.date || !form.route_name}>Add Schedule</button>
          </div>
        </Modal>
      )}
      {editItem && (
        <Modal title="Edit Schedule" onClose={() => setEditItem(null)}>
          <FormRow label="Date"><input className="input-field" type="date" value={editItem.date} onChange={e => setEditItem(p => ({ ...p, date: e.target.value }))} /></FormRow>
          <FormRow label="Route Name"><input className="input-field" value={editItem.route_name} onChange={e => setEditItem(p => ({ ...p, route_name: e.target.value }))} /></FormRow>
          <FormRow label="Vehicle No"><input className="input-field" value={editItem.vehicle_no} onChange={e => setEditItem(p => ({ ...p, vehicle_no: e.target.value }))} /></FormRow>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button className="btn-secondary" onClick={() => setEditItem(null)}>Cancel</button>
            <button className="btn-primary" onClick={handleEdit}>Save Changes</button>
          </div>
        </Modal>
      )}
      {deleteItem && (
        <Modal title="Delete Schedule" onClose={() => setDeleteItem(null)}>
          <div style={{ textAlign: 'center', padding: '10px 0 20px' }}>
            <Trash2 size={40} color="#ef4444" style={{ marginBottom: 12 }} />
            <p style={{ color: 'var(--text-primary)' }}>Delete schedule <strong>{deleteItem.route_name}</strong> on {fmtDate(deleteItem.date)}?</p>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button className="btn-secondary" onClick={() => setDeleteItem(null)}>Cancel</button>
            <button className="btn-secondary-danger" onClick={handleDelete}>Delete</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ─── DAILY RATES TAB ─────────────────────────────────────────────────────────
function RatesTab({ notify }) {
  const [records, setRecords] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [deleteItem, setDeleteItem] = useState(null);
  const emptyForm = { effective_date: '', rate_per_kg: '' };
  const [form, setForm] = useState(emptyForm);

  // Load real rates from DB
  useEffect(() => {
    api.getRates().then(data => {
      if (data && data.length) setRecords([...data].sort((a, b) => new Date(b.effective_date) - new Date(a.effective_date)));
    });
  }, []);

  const currentRate = records[0];
  const numericRates = records.map(r => Number(r.rate_per_kg)).filter(Number.isFinite);
  const kpiCards = [
    { label: 'Current Rate', value: currentRate ? `Rs. ${Number(currentRate.rate_per_kg).toFixed(2)}` : '—', icon: DollarSign, color: '#10b981' },
    { label: 'Total Rate Records', value: records.length, icon: FileText, color: '#3b82f6' },
    { label: 'Highest Rate', value: numericRates.length ? `Rs. ${Math.max(...numericRates).toFixed(2)}` : '—', icon: TrendingUp, color: '#8b5cf6' },
    { label: 'Lowest Rate', value: numericRates.length ? `Rs. ${Math.min(...numericRates).toFixed(2)}` : '—', icon: AlertCircle, color: '#f59e0b' },
  ];

  const handleAdd = async () => {
    const rateVal = parseFloat(form.rate_per_kg);
    const saved = await api.createRate({ effective_date: form.effective_date, rate_per_kg: rateVal });
    const newId = saved?.rate_id || (Math.max(0, ...records.map(r => r.rate_id || 0)) + 1);
    const newRec = { ...form, rate_id: newId, rate_per_kg: saved?.rate_per_kg ?? rateVal };
    setRecords(prev => [...prev, newRec].sort((a, b) => new Date(b.effective_date) - new Date(a.effective_date)));
    setShowAdd(false); setForm(emptyForm);
    notify('Daily leaf rate saved to database!');
  };
  const handleEdit = async () => {
    const rateVal = parseFloat(editItem.rate_per_kg);
    const saved = await api.updateRate(editItem.rate_id, { effective_date: editItem.effective_date, rate_per_kg: rateVal });
    if (saved?.__error) { notify(saved.error, 'error'); return; }
    const updatedRec = saved && !saved.__offline ? saved : { ...editItem, rate_per_kg: rateVal };
    setRecords(prev => prev.map(r => r.rate_id === editItem.rate_id ? updatedRec : r)
      .sort((a, b) => new Date(b.effective_date) - new Date(a.effective_date)));
    setEditItem(null);
    notify('Daily leaf rate updated in database!');
  };
  const handleDelete = async () => {
    const res = await api.deleteRate(deleteItem.rate_id);
    if (res?.__error) { notify(res.error, 'error'); setDeleteItem(null); return; }
    setRecords(prev => prev.filter(r => r.rate_id !== deleteItem.rate_id));
    setDeleteItem(null);
    notify('Daily leaf rate deleted from database!');
  };

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 24 }}>
        {kpiCards.map(c => (
          <div key={c.label} className="metric-card" style={{ borderTop: `3px solid ${c.color}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 20, fontWeight: 800, color: c.color }}>{c.value}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{c.label}</div>
              </div>
              <c.icon size={28} color={c.color} opacity={0.7} />
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <button className="btn-primary" onClick={() => { setForm(emptyForm); setShowAdd(true); }}>
          <Plus size={15} /> Add Rate
        </button>
      </div>

      <div className="content-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: 'var(--table-header-bg)', borderBottom: '2px solid var(--border-color)' }}>
              {['Rate ID', 'Effective Date', 'Rate per kg (Rs.)', 'Status', 'Actions'].map(h => (
                <th key={h} style={{ padding: '12px 16px', textAlign: h === 'Actions' ? 'center' : 'left', fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {records.map((r, i) => (
              <tr key={r.rate_id} style={{ borderBottom: '1px solid var(--border-color)', background: i % 2 === 0 ? 'var(--table-row-even)' : 'transparent' }}>
                <td style={{ padding: '10px 16px', fontSize: 13, color: 'var(--text-secondary)' }}>#{r.rate_id}</td>
                <td style={{ padding: '10px 16px', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{fmtDate(r.effective_date)}</td>
                <td style={{ padding: '10px 16px', fontSize: 15, fontWeight: 700, color: '#10b981' }}>Rs. {r.rate_per_kg.toFixed(2)}</td>
                <td style={{ padding: '10px 16px' }}>
                  <span className={i === 0 ? 'status-badge-completed' : 'status-badge-pending'}>{i === 0 ? 'Current' : 'Historical'}</span>
                </td>
                <td style={{ padding: '10px 16px', textAlign: 'center' }}>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                    <button className="action-btn-edit" onClick={() => setEditItem({ ...r })}><Pencil size={14} /></button>
                    <button className="action-btn-delete" onClick={() => setDeleteItem(r)}><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>

      {showAdd && (
        <Modal title="Add Daily Leaf Rate" onClose={() => setShowAdd(false)}>
          <FormRow label="Effective Date"><input className="input-field" type="date" value={form.effective_date} onChange={e => setForm(p => ({ ...p, effective_date: e.target.value }))} /></FormRow>
          <FormRow label="Rate per kg (Rs.)"><input className="input-field" type="number" step="0.01" value={form.rate_per_kg} onChange={e => setForm(p => ({ ...p, rate_per_kg: e.target.value }))} placeholder="148.50" /></FormRow>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button className="btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
            <button className="btn-primary" onClick={handleAdd} disabled={!form.effective_date || !form.rate_per_kg}>Add Rate</button>
          </div>
        </Modal>
      )}
      {editItem && (
        <Modal title="Edit Daily Rate" onClose={() => setEditItem(null)}>
          <FormRow label="Effective Date"><input className="input-field" type="date" value={editItem.effective_date} onChange={e => setEditItem(p => ({ ...p, effective_date: e.target.value }))} /></FormRow>
          <FormRow label="Rate per kg (Rs.)"><input className="input-field" type="number" step="0.01" value={editItem.rate_per_kg} onChange={e => setEditItem(p => ({ ...p, rate_per_kg: e.target.value }))} /></FormRow>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button className="btn-secondary" onClick={() => setEditItem(null)}>Cancel</button>
            <button className="btn-primary" onClick={handleEdit}>Save Changes</button>
          </div>
        </Modal>
      )}
      {deleteItem && (
        <Modal title="Delete Rate" onClose={() => setDeleteItem(null)}>
          <div style={{ textAlign: 'center', padding: '10px 0 20px' }}>
            <Trash2 size={40} color="#ef4444" style={{ marginBottom: 12 }} />
            <p style={{ color: 'var(--text-primary)' }}>Delete rate <strong>Rs. {deleteItem.rate_per_kg}</strong> effective {fmtDate(deleteItem.effective_date)}?</p>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button className="btn-secondary" onClick={() => setDeleteItem(null)}>Cancel</button>
            <button className="btn-secondary-danger" onClick={handleDelete}>Delete</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ─── TEA GRADES TAB ──────────────────────────────────────────────────────────
function GradesTab({ notify }) {
  const [grades, setGrades] = useState([]);
  const [gradingRecs, setGradingRecs] = useState([]);
  const [batches, setBatches] = useState([]);
  const [subTab, setSubTab] = useState('grades');
  const [showAdd, setShowAdd] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [deleteItem, setDeleteItem] = useState(null);
  const emptyGradeForm = { grade_name: '', description: '' };
  const [gradeForm, setGradeForm] = useState(emptyGradeForm);
  const emptyGradingForm = { batch_id: '1', grade_id: '1', quantity: '', unit_cost: '', out_date: '', tax_percentage: '8' };
  const [gradingForm, setGradingForm] = useState(emptyGradingForm);

  useEffect(() => {
    api.getTeaGrades().then(data => { if (data && data.length) setGrades(data); });
    api.getBatches().then(data => {
      if (data && data.length) {
        setBatches(data);
        setGradingForm(p => ({ ...p, batch_id: String(data[0].batch_id) }));
      }
    });
    api.getFinishedOutputs().then(data => {
      if (data && data.length) {
        setGradingRecs(data.map(o => ({
          ...o,
          quantity: o.quantity_bags ?? o.quantity ?? 0
        })));
      }
    });
  }, []);

  const kpiCards = [
    { label: 'Tea Grades', value: grades.length, icon: Award, color: '#10b981' },
    { label: 'Grading Records', value: gradingRecs.length, icon: FileText, color: '#3b82f6' },
    { label: 'Total Bags', value: gradingRecs.reduce((s, r) => s + (Number(r.quantity) || 0), 0), icon: Package, color: '#8b5cf6' },
    { label: 'Est. Value', value: `Rs. ${(gradingRecs.reduce((s, r) => s + (Number(r.quantity_bags ?? r.quantity ?? 1) || 0) * (Number(r.unit_cost) || 0), 0) / 1000).toFixed(0)}K`, icon: DollarSign, color: '#f59e0b' },
  ];

  const handleAddGrade = async () => {
    const saved = await api.createTeaGrade({ grade_name: gradeForm.grade_name.trim(), description: gradeForm.description });
    if (saved?.__error) { notify(saved.error, 'error'); return; }
    const newId = (!saved?.__offline && saved?.grade_id) ? saved.grade_id : (Math.max(0, ...grades.map(g => g.grade_id || 0)) + 1);
    setGrades(prev => [...prev, { ...(saved && !saved.__offline ? saved : gradeForm), grade_id: newId }]);
    setShowAdd(false); setGradeForm(emptyGradeForm);
    notify('Tea grade saved to database!');
  };
  const handleEditGrade = async () => {
    const saved = await api.updateTeaGrade(editItem.grade_id, { grade_name: editItem.grade_name.trim(), description: editItem.description });
    if (saved?.__error) { notify(saved.error, 'error'); return; }
    const updatedRow = saved && !saved.__offline ? saved : editItem;
    setGrades(prev => prev.map(g => g.grade_id === editItem.grade_id ? updatedRow : g));
    setEditItem(null);
    notify('Tea grade updated in database!');
  };
  const handleDeleteGrade = async () => {
    const res = await api.deleteTeaGrade(deleteItem.grade_id);
    if (res?.__error) { notify(res.error, 'error'); setDeleteItem(null); return; }
    setGrades(prev => prev.filter(g => g.grade_id !== deleteItem.grade_id));
    setDeleteItem(null);
    notify('Tea grade deleted from database!');
  };
  const handleAddGrading = async () => {
    const qty = parseFloat(gradingForm.quantity) || 1;
    const payload = {
      batch_id: parseInt(gradingForm.batch_id),
      grade_id: parseInt(gradingForm.grade_id),
      quantity_bags: qty,
      net_weight_kg: qty * 50,
      unit_cost: parseFloat(gradingForm.unit_cost) || 0,
      out_date: gradingForm.out_date || new Date().toISOString().slice(0, 10),
      tax_percentage: parseFloat(gradingForm.tax_percentage) || 8,
    };
    const saved = await api.createFinishedOutput(payload);
    const newId = saved?.output_id || (Math.max(...gradingRecs.map(r => r.output_id), 0) + 1);
    setGradingRecs(prev => [...prev, {
      output_id: newId,
      batch_id: payload.batch_id,
      grade_id: payload.grade_id,
      quantity: qty,
      unit_cost: payload.unit_cost,
      out_date: payload.out_date,
      tax_percentage: payload.tax_percentage,
    }]);
    setGradingForm(emptyGradingForm);
    notify('Grading record added!');
  };

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 24 }}>
        {kpiCards.map(c => (
          <div key={c.label} className="metric-card" style={{ borderTop: `3px solid ${c.color}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 20, fontWeight: 800, color: c.color }}>{c.value}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{c.label}</div>
              </div>
              <c.icon size={28} color={c.color} opacity={0.7} />
            </div>
          </div>
        ))}
      </div>

      {/* Sub-tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {[{ key: 'grades', label: 'Tea Grades' }, { key: 'grading', label: 'Add Grading Record' }].map(t => (
          <button key={t.key} className={`tab-nav-btn ${subTab === t.key ? 'active' : ''}`} onClick={() => setSubTab(t.key)}>{t.label}</button>
        ))}
      </div>

      {subTab === 'grades' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
            <button className="btn-primary" onClick={() => { setGradeForm(emptyGradeForm); setShowAdd(true); }}>
              <Plus size={15} /> Add Grade
            </button>
          </div>
          <div className="content-card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--table-header-bg)', borderBottom: '2px solid var(--border-color)' }}>
                  {['ID', 'Grade Name', 'Description', 'Actions'].map(h => (
                    <th key={h} style={{ padding: '12px 16px', textAlign: h === 'Actions' ? 'center' : 'left', fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grades.map((g, i) => (
                  <tr key={g.grade_id} style={{ borderBottom: '1px solid var(--border-color)', background: i % 2 === 0 ? 'var(--table-row-even)' : 'transparent' }}>
                    <td style={{ padding: '10px 16px', fontSize: 13, color: 'var(--text-secondary)' }}>#{g.grade_id}</td>
                    <td style={{ padding: '10px 16px' }}><span className="status-badge-completed">{g.grade_name}</span></td>
                    <td style={{ padding: '10px 16px', fontSize: 13, color: 'var(--text-secondary)' }}>{g.description}</td>
                    <td style={{ padding: '10px 16px', textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                        <button className="action-btn-edit" onClick={() => setEditItem({ ...g })}><Pencil size={14} /></button>
                        <button className="action-btn-delete" onClick={() => setDeleteItem(g)}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        </>
      )}

      {subTab === 'grading' && (
        <div>
          <div className="content-card" style={{ marginBottom: 24 }}>
            <h4 style={{ color: '#10b981', marginBottom: 16, fontWeight: 700 }}>Add Grading Record</h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14 }}>
              <FormRow label="Batch">
                <select className="select-field" value={gradingForm.batch_id} onChange={e => setGradingForm(p => ({ ...p, batch_id: e.target.value }))}>
                  {batches.map(b => <option key={b.batch_id} value={b.batch_id}>{b.batch_code || `Batch #${b.batch_id}`} ({b.prod_date})</option>)}
                </select>
              </FormRow>
              <FormRow label="Grade">
                <select className="select-field" value={gradingForm.grade_id} onChange={e => setGradingForm(p => ({ ...p, grade_id: e.target.value }))}>
                  {grades.map(g => <option key={g.grade_id} value={g.grade_id}>{g.grade_name}</option>)}
                </select>
              </FormRow>
              <FormRow label="Quantity (kg)">
                <input className="input-field" type="number" value={gradingForm.quantity} onChange={e => setGradingForm(p => ({ ...p, quantity: e.target.value }))} placeholder="125" />
              </FormRow>
              <FormRow label="Unit Cost (Rs./kg)">
                <input className="input-field" type="number" value={gradingForm.unit_cost} onChange={e => setGradingForm(p => ({ ...p, unit_cost: e.target.value }))} placeholder="1850" />
              </FormRow>
              <FormRow label="Output Date">
                <input className="input-field" type="date" value={gradingForm.out_date} onChange={e => setGradingForm(p => ({ ...p, out_date: e.target.value }))} />
              </FormRow>
              <FormRow label="Tax %">
                <input className="input-field" type="number" value={gradingForm.tax_percentage} onChange={e => setGradingForm(p => ({ ...p, tax_percentage: e.target.value }))} placeholder="8" />
              </FormRow>
            </div>
            {gradingForm.quantity && gradingForm.unit_cost && (
              <div style={{ background: 'var(--preview-bg, #f0fdf4)', border: '1px solid #bbf7d0', borderRadius: 8, padding: '10px 14px', marginTop: 10, display: 'flex', gap: 24 }}>
                <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Total Value: <strong style={{ color: '#10b981' }}>{fmtCur(gradingForm.quantity * gradingForm.unit_cost)}</strong></span>
                <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Tax Amount: <strong style={{ color: '#f59e0b' }}>{fmtCur(gradingForm.quantity * gradingForm.unit_cost * gradingForm.tax_percentage / 100)}</strong></span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <button className="btn-primary" onClick={handleAddGrading} disabled={!gradingForm.quantity || !gradingForm.unit_cost || !gradingForm.out_date}>
                <Plus size={15} /> Add Grading Record
              </button>
            </div>
          </div>

          <h4 style={{ color: 'var(--text-primary)', fontWeight: 700, marginBottom: 12 }}>Existing Grading Records</h4>
          <div className="content-card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--table-header-bg)', borderBottom: '2px solid var(--border-color)' }}>
                  {['Output ID', 'Batch', 'Grade', 'Qty (kg)', 'Unit Cost', 'Total Value', 'Tax %', 'Out Date'].map(h => (
                    <th key={h} style={{ padding: '10px 14px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {gradingRecs.map((r, i) => {
                  const grade = grades.find(g => g.grade_id === r.grade_id);
                  return (
                    <tr key={r.output_id} style={{ borderBottom: '1px solid var(--border-color)', background: i % 2 === 0 ? 'var(--table-row-even)' : 'transparent' }}>
                      <td style={{ padding: '8px 14px', fontSize: 12, color: 'var(--text-secondary)' }}>#{r.output_id}</td>
                      <td style={{ padding: '8px 14px' }}><span className="batch-pill">Batch #{r.batch_id}</span></td>
                      <td style={{ padding: '8px 14px' }}><span className="status-badge-completed">{grade?.grade_name ?? r.grade_id}</span></td>
                      <td style={{ padding: '8px 14px', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{r.quantity} kg</td>
                      <td style={{ padding: '8px 14px', fontSize: 12, color: 'var(--text-secondary)' }}>Rs. {r.unit_cost.toLocaleString()}</td>
                      <td style={{ padding: '8px 14px', fontSize: 13, fontWeight: 700, color: '#10b981' }}>{fmtCur(r.quantity * r.unit_cost)}</td>
                      <td style={{ padding: '8px 14px', fontSize: 12, color: 'var(--text-secondary)' }}>{r.tax_percentage}%</td>
                      <td style={{ padding: '8px 14px', fontSize: 12, color: 'var(--text-secondary)' }}>{fmtDate(r.out_date)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}

      {/* Grade modals */}
      {showAdd && (
        <Modal title="Add Tea Grade" onClose={() => setShowAdd(false)}>
          <FormRow label="Grade Name"><input className="input-field" value={gradeForm.grade_name} onChange={e => setGradeForm(p => ({ ...p, grade_name: e.target.value }))} placeholder="BOP" /></FormRow>
          <FormRow label="Description"><input className="input-field" value={gradeForm.description} onChange={e => setGradeForm(p => ({ ...p, description: e.target.value }))} placeholder="Broken Orange Pekoe - Premium grade" /></FormRow>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button className="btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
            <button className="btn-primary" onClick={handleAddGrade} disabled={!gradeForm.grade_name}>Add Grade</button>
          </div>
        </Modal>
      )}
      {editItem && subTab === 'grades' && (
        <Modal title="Edit Tea Grade" onClose={() => setEditItem(null)}>
          <FormRow label="Grade Name"><input className="input-field" value={editItem.grade_name} onChange={e => setEditItem(p => ({ ...p, grade_name: e.target.value }))} /></FormRow>
          <FormRow label="Description"><input className="input-field" value={editItem.description} onChange={e => setEditItem(p => ({ ...p, description: e.target.value }))} /></FormRow>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button className="btn-secondary" onClick={() => setEditItem(null)}>Cancel</button>
            <button className="btn-primary" onClick={handleEditGrade}>Save Changes</button>
          </div>
        </Modal>
      )}
      {deleteItem && (
        <Modal title="Delete Grade" onClose={() => setDeleteItem(null)}>
          <div style={{ textAlign: 'center', padding: '10px 0 20px' }}>
            <Trash2 size={40} color="#ef4444" style={{ marginBottom: 12 }} />
            <p style={{ color: 'var(--text-primary)' }}>Delete grade <strong>{deleteItem.grade_name}</strong>?</p>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button className="btn-secondary" onClick={() => setDeleteItem(null)}>Cancel</button>
            <button className="btn-secondary-danger" onClick={handleDeleteGrade}>Delete</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ─── REPORTS TAB (LIVE DB DATA) ──────────────────────────────────────────────
function ReportsTab() {
  const [reportType, setReportType] = useState('collection');
  const [fromDate, setFromDate] = useState('2025-01-01');
  const [toDate, setToDate] = useState('2026-12-31');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [liveData, setLiveData] = useState({
    collections: [], batches: [], stageLogs: [], outputs: [],
    grades: [], payments: [], suppliers: [], invoices: [], employees: [], users: []
  });

  const loadLiveReportsData = async () => {
    setLoading(true);
    const [cols, bats, logs, outs, gds, pays, sups, invs, emps, usrs] = await Promise.all([
      api.getCollections(),
      api.getBatches(),
      api.getStageLogs(),
      api.getFinishedOutputs(),
      api.getTeaGrades(),
      api.getSupplierPayments(),
      api.getSuppliers(),
      api.getSalesInvoices(),
      api.getEmployees(),
      api.getUsers(),
    ]);
    setLiveData({
      collections: Array.isArray(cols) ? cols : [],
      batches: Array.isArray(bats) ? bats : [],
      stageLogs: Array.isArray(logs) ? logs : [],
      outputs: Array.isArray(outs) ? outs : [],
      grades: Array.isArray(gds) ? gds : [],
      payments: Array.isArray(pays) ? pays : [],
      suppliers: Array.isArray(sups) ? sups : [],
      invoices: Array.isArray(invs) ? invs : [],
      employees: Array.isArray(emps) ? emps : [],
      users: Array.isArray(usrs) ? usrs : [],
    });
    setLoading(false);
  };

  useEffect(() => { loadLiveReportsData(); }, []);

  const inDateRange = (dateStr) => {
    if (!dateStr) return true;
    const d = new Date(String(dateStr).slice(0, 10));
    const from = fromDate ? new Date(fromDate) : null;
    const to = toDate ? new Date(toDate) : null;
    if (from && d < from) return false;
    if (to && d > to) return false;
    return true;
  };

  const generateReport = () => {
    const period = `${fromDate ? fmtDate(fromDate) : 'Start'} – ${toDate ? fmtDate(toDate) : 'Present'}`;

    if (reportType === 'collection') {
      const rows = liveData.collections.filter(c => inDateRange(c.date));
      const totalGross = rows.reduce((s, r) => s + (Number(r.gross_weight) || 0), 0);
      const totalNet = rows.reduce((s, r) => s + (Number(r.net_weight) || 0), 0);
      setReport({
        title: 'Leaf Collection Summary Report (Live DB)',
        period,
        headers: ['Slip No', 'Date', 'Supplier', 'Gross (kg)', 'Deductions (kg)', 'Net (kg)', 'Rate (Rs./kg)'],
        rows: rows.map(r => {
          const supName = r.supplier_name || liveData.suppliers.find(s => s.supplier_id === r.supplier_id)?.name || `#${r.supplier_id}`;
          const ded = (Number(r.water_deduction_kg) || 0) + (Number(r.bag_deduction_kg) || 0);
          return [r.slip_no || `#REC-${r.collection_id}`, fmtDate(r.date), supName, Number(r.gross_weight || 0).toFixed(1), ded.toFixed(1), Number(r.net_weight || 0).toFixed(1), r.rate_per_kg ? `Rs. ${Number(r.rate_per_kg).toFixed(2)}` : `#${r.rate_id}`];
        }),
        summary: [
          { label: 'Total Intakes', value: rows.length },
          { label: 'Total Gross Leaf', value: `${totalGross.toFixed(1)} kg` },
          { label: 'Total Net Payable Leaf', value: `${totalNet.toFixed(1)} kg` },
        ],
      });
    } else if (reportType === 'production') {
      const rows = liveData.batches.filter(b => inDateRange(b.prod_date));
      setReport({
        title: 'Production Batch Report (Live DB)',
        period,
        headers: ['Batch Code', 'Date', 'Input Qty (kg)', 'Wastage (kg)', 'Logged Stages', 'Status'],
        rows: rows.map(r => [r.batch_code || `#${r.batch_id}`, fmtDate(r.prod_date), Number(r.input_qty || 0).toFixed(1), Number(r.wastage_qty || 0).toFixed(1), r.logged_stages ?? '—', r.batch_status]),
        summary: [
          { label: 'Total Batches', value: rows.length },
          { label: 'Completed', value: rows.filter(r => r.batch_status === 'Completed').length },
          { label: 'Total Input', value: `${rows.reduce((s, r) => s + (Number(r.input_qty) || 0), 0).toLocaleString()} kg` },
        ],
      });
    } else if (reportType === 'stages') {
      const rows = liveData.stageLogs.filter(w => inDateRange(w.start_time || w.wither_date));
      setReport({
        title: 'Stage Processing & Yield Report (Live DB)',
        period,
        headers: ['Log ID', 'Batch', 'Stage', 'Machine', 'Input (kg)', 'Output (kg)', 'Loss (kg)', 'Temp (°C)'],
        rows: rows.map(r => [
          `#${r.stage_log_id || r.wither_id}`,
          r.batch_code || `#${r.batch_id}`,
          r.stage_name || `Stage ${r.stage_id}`,
          r.machine_no || r.trough_no || '—',
          Number(r.input_weight || r.green_leaf_qty || 0).toFixed(1),
          Number(r.output_weight || r.withered_leaf_qty || 0).toFixed(1),
          Number(r.weight_loss || 0).toFixed(1),
          r.temperature_celsius ?? r.temperature ?? '—',
        ]),
        summary: [
          { label: 'Total Stage Logs', value: rows.length },
          { label: 'Total Input', value: `${rows.reduce((s, r) => s + (Number(r.input_weight) || 0), 0).toFixed(1)} kg` },
          { label: 'Total Weight Loss', value: `${rows.reduce((s, r) => s + (Number(r.weight_loss) || 0), 0).toFixed(1)} kg` },
        ],
      });
    } else if (reportType === 'grading') {
      const rows = liveData.outputs.filter(o => inDateRange(o.out_date));
      const totalKg = rows.reduce((s, r) => s + (Number(r.net_weight_kg) || (Number(r.quantity_bags || r.quantity || 0) * 50)), 0);
      const totalValue = rows.reduce((s, r) => s + ((Number(r.quantity_bags ?? r.quantity ?? 1) || 0) * (Number(r.unit_cost) || 0)), 0);
      setReport({
        title: 'Grading Outputs & Inventory Report (Live DB)',
        period,
        headers: ['Lot Number', 'Batch', 'Grade', 'Bags', 'Net Weight (kg)', 'Unit Cost / Bag', 'Total Value', 'Out Date'],
        rows: rows.map(r => {
          const gName = r.grade_name || liveData.grades.find(g => g.grade_id === r.grade_id)?.grade_name || r.grade_id;
          const bags = Number(r.quantity_bags ?? r.quantity ?? 1);
          const wt = Number(r.net_weight_kg ?? (bags * 50) ?? 0);
          return [r.lot_number || `#OUT-${r.output_id}`, r.batch_code || `#${r.batch_id}`, gName, bags, `${wt.toFixed(1)} kg`, `Rs. ${Number(r.unit_cost || 0).toLocaleString()}`, fmtCur(bags * Number(r.unit_cost || 0)), fmtDate(r.out_date)];
        }),
        summary: [
          { label: 'Total Graded Lots', value: rows.length },
          { label: 'Total Finished Stock', value: `${totalKg.toFixed(1)} kg` },
          { label: 'Inventory Valuation', value: fmtCur(totalValue) },
        ],
      });
    } else if (reportType === 'finance') {
      const pays = liveData.payments.filter(p => inDateRange(p.pay_date));
      const invs = liveData.invoices.filter(i => inDateRange(i.invoice_date));
      const totalPayout = pays.reduce((s, p) => s + (Number(p.net_payable ?? p.amount) || 0), 0);
      const totalSales = invs.reduce((s, i) => s + (Number(i.total_amount) || 0), 0);
      setReport({
        title: 'Financial Payouts & Sales Report (Live DB)',
        period,
        headers: ['Type', 'Reference No', 'Party', 'Date / Month', 'Weight (kg)', 'Net Amount (LKR)', 'Status'],
        rows: [
          ...pays.map(p => ['Supplier Payout', p.invoice_no || `#PAY-${p.payment_id}`, p.supplier_name || `Supplier #${p.supplier_id}`, p.pay_date || p.billing_month, Number(p.total_leaf_kg || 0).toFixed(1), fmtCur(p.net_payable ?? p.amount ?? 0), p.payment_status]),
          ...invs.map(i => ['Commercial Sale', i.invoice_no || `#SINV-${i.invoice_id}`, i.buyer_name, fmtDate(i.invoice_date), Number(i.total_weight_kg || 0).toFixed(1), fmtCur(i.total_amount || 0), i.payment_status]),
        ],
        summary: [
          { label: 'Supplier Payouts', value: fmtCur(totalPayout) },
          { label: 'Commercial Sales', value: fmtCur(totalSales) },
          { label: 'Pending Settlements', value: pays.filter(p => p.payment_status === 'Pending').length + invs.filter(i => i.payment_status === 'Pending').length },
        ],
      });
    } else if (reportType === 'anomalies') {
      const anomalies = [];
      liveData.collections.forEach(c => {
        const ded = (Number(c.water_deduction_kg) || 0) + (Number(c.bag_deduction_kg) || 0);
        if (Number(c.net_weight) <= 0 || ded > Number(c.gross_weight) * 0.35) {
          anomalies.push(['High Deduction / Net Anomaly', c.slip_no || `#REC-${c.collection_id}`, `Gross ${c.gross_weight}kg, Net ${c.net_weight}kg (>35% deduction)`, 'Review Collection']);
        }
      });
      liveData.batches.forEach(b => {
        if (Number(b.input_qty) > 0 && (Number(b.wastage_qty) / Number(b.input_qty)) > 0.15) {
          anomalies.push(['Excess Batch Wastage', b.batch_code || `#${b.batch_id}`, `Wastage ${b.wastage_qty}kg exceeds 15% of ${b.input_qty}kg`, 'Inspect Production']);
        }
      });
      liveData.grades.forEach(g => {
        if (Number(g.total_weight_kg) < 100) {
          anomalies.push(['Low Grade Stock Alert', g.grade_name, `Only ${Number(g.total_weight_kg || 0).toFixed(1)} kg in warehouse`, 'Schedule Grading']);
        }
      });
      liveData.payments.filter(p => p.payment_status === 'Pending').forEach(p => {
        anomalies.push(['Pending Supplier Payout', p.invoice_no || `#PAY-${p.payment_id}`, `${p.supplier_name || `Supplier #${p.supplier_id}`} — ${fmtCur(p.net_payable ?? p.amount ?? 0)}`, 'Process Settlement']);
      });
      liveData.users.filter(u => (u.status || 'Active') !== 'Active').forEach(u => {
        anomalies.push(['Inactive / Suspended User', u.username, `${u.role} account currently disabled`, 'Verify Access']);
      });

      setReport({
        title: 'Overall Platform Statistics & Data Anomalies Audit',
        period: `Live Snapshot (${new Date().toLocaleDateString('en-GB')})`,
        headers: ['Category', 'Reference', 'Observed Detail', 'Recommended Action'],
        rows: anomalies.length ? anomalies : [['System Healthy', 'All Modules', 'Zero data anomalies detected across collections, batches, stock, or payouts.', 'No Action Required']],
        summary: [
          { label: 'Active Users / Staff', value: `${liveData.users.length} / ${liveData.employees.length}` },
          { label: 'Suppliers / Collections', value: `${liveData.suppliers.length} / ${liveData.collections.length}` },
          { label: 'Batches / Graded Lots', value: `${liveData.batches.length} / ${liveData.outputs.length}` },
          { label: 'Flagged Anomalies', value: anomalies.length },
        ],
      });
    }
  };

  const handlePrint = () => window.print();

  const handleExportCSV = () => {
    if (!report) return;
    const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const csvLines = [
      report.headers.map(escapeCell).join(','),
      ...report.rows.map(row => row.map(escapeCell).join(','))
    ].join('\n');
    const blob = new Blob([csvLines], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${reportType}_report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      {/* Platform Overview Live Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 20 }}>
        {[
          { label: 'DB Leaf Collections', value: liveData.collections.length, icon: FileText, color: '#10b981' },
          { label: 'Production Batches', value: liveData.batches.length, icon: Package, color: '#3b82f6' },
          { label: 'Graded Lots', value: liveData.outputs.length, icon: Award, color: '#8b5cf6' },
          { label: 'Payments & Invoices', value: liveData.payments.length + liveData.invoices.length, icon: DollarSign, color: '#f59e0b' },
        ].map(c => (
          <div key={c.label} className="metric-card" style={{ borderTop: `3px solid ${c.color}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 22, fontWeight: 800, color: c.color }}>{loading ? '…' : c.value}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{c.label}</div>
              </div>
              <c.icon size={26} color={c.color} opacity={0.7} />
            </div>
          </div>
        ))}
      </div>

      <div className="content-card no-print" style={{ marginBottom: 24 }}>
        <h4 style={{ color: '#10b981', fontWeight: 700, marginBottom: 16 }}>Generate System &amp; Anomaly Reports (Live MySQL Data)</h4>
        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1fr auto', gap: 14, alignItems: 'flex-end' }}>
          <FormRow label="Report Type">
            <select className="select-field" value={reportType} onChange={e => { setReportType(e.target.value); setReport(null); }}>
              <option value="collection">Tea Collection Summary</option>
              <option value="production">Production Batch Report</option>
              <option value="stages">Stage Processing &amp; Yield Report</option>
              <option value="grading">Grading Outputs &amp; Inventory</option>
              <option value="finance">Financial Payouts &amp; Sales Report</option>
              <option value="anomalies">Platform Stats &amp; Data Anomalies Audit</option>
            </select>
          </FormRow>
          <FormRow label="From Date"><input className="input-field" type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} /></FormRow>
          <FormRow label="To Date"><input className="input-field" type="date" value={toDate} onChange={e => setToDate(e.target.value)} /></FormRow>
          <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
            <button className="btn-primary" onClick={generateReport} disabled={loading}>
              <FileText size={15} /> {loading ? 'Loading…' : 'Generate'}
            </button>
            <button className="btn-secondary" onClick={loadLiveReportsData} title="Refresh live database records">Refresh</button>
          </div>
        </div>
      </div>

      {report && (
        <div className="content-card" id="report-preview">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
            <div>
              <h3 style={{ color: '#10b981', fontWeight: 800, fontSize: 18, margin: 0 }}>{report.title}</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>Period: {report.period}</p>
              <p style={{ color: 'var(--text-secondary)', fontSize: 12, marginTop: 2 }}>Generated: {new Date().toLocaleString('en-GB')}</p>
            </div>
            <div style={{ display: 'flex', gap: 8 }} className="no-print">
              <button className="btn-secondary" onClick={handlePrint}>
                <Printer size={15} /> Print Report
              </button>
              <button className="btn-primary" onClick={handleExportCSV}>
                <Download size={15} /> Export CSV
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 16, marginBottom: 20, flexWrap: 'wrap' }}>
            {report.summary.map(s => (
              <div key={s.label} style={{ background: 'var(--table-header-bg)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '12px 20px', minWidth: 160 }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#10b981' }}>{s.value}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{s.label}</div>
              </div>
            ))}
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--table-header-bg)', borderBottom: '2px solid #10b981' }}>
                  {report.headers.map(h => (
                    <th key={h} style={{ padding: '10px 14px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.rows.length === 0 ? (
                  <tr>
                    <td colSpan={report.headers.length} style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>
                      No records found for the selected date range.
                    </td>
                  </tr>
                ) : report.rows.map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border-color)', background: i % 2 === 0 ? 'var(--table-row-even)' : 'transparent' }}>
                    {row.map((cell, j) => (
                      <td key={j} style={{ padding: '9px 14px', fontSize: 13, color: j === 0 ? 'var(--text-secondary)' : 'var(--text-primary)' }}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── EMPLOYEES TAB ───────────────────────────────────────────────────────────
const DEPARTMENTS = ['Factory', 'Administration', 'Collection', 'Finance', 'Quality Control'];
const DESIGNATIONS = ['Factory Manager', 'Collection Officer', 'Finance Officer', 'Withering Officer', 'Rolling Officer', 'Aeration Officer', 'Drying Officer', 'Grading Officer', 'Admin'];
const SAMPLE_EMPLOYEES = [
  { emp_id: 'E001', name: 'Kamal Perera',    designation: 'Factory Manager',    department: 'Administration',    phone: '077-1234567', email: 'kamal@teasync.lk',    status: 'Active',   joined: '2021-03-15' },
  { emp_id: 'E002', name: 'Nimal Silva',     designation: 'Withering Officer',  department: 'Factory',           phone: '076-2345678', email: 'nimal@teasync.lk',    status: 'Active',   joined: '2022-06-01' },
  { emp_id: 'E003', name: 'Sunil Fernando', designation: 'Collection Officer', department: 'Collection',        phone: '071-3456789', email: 'sunil@teasync.lk',    status: 'Active',   joined: '2020-11-20' },
  { emp_id: 'E004', name: 'Amara De Silva', designation: 'Finance Officer',    department: 'Finance',           phone: '070-4567890', email: 'amara@teasync.lk',    status: 'Active',   joined: '2023-01-10' },
  { emp_id: 'E005', name: 'Ravi Jayawardena', designation: 'Grading Officer', department: 'Quality Control',  phone: '075-5678901', email: 'ravi@teasync.lk',     status: 'On Leave', joined: '2021-08-05' },
  { emp_id: 'E006', name: 'Priya Kumari',   designation: 'Rolling Officer',    department: 'Factory',           phone: '074-6789012', email: 'priya@teasync.lk',    status: 'Active',   joined: '2022-04-18' },
  { emp_id: 'E007', name: 'Dhanushka Rajapaksa', designation: 'Drying Officer', department: 'Factory',         phone: '077-7890123', email: 'dhanushka@teasync.lk', status: 'Active',  joined: '2023-07-22' },
];

function EmployeesTab({ notify }) {
  const [subTab, setSubTab] = useState('directory');
  const [records, setRecords] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [search, setSearch]   = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [showAdd, setShowAdd] = useState(false);
  const [showAddAtt, setShowAddAtt] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [deleteItem, setDeleteItem] = useState(null);
  const emptyForm = { emp_id: '', name: '', designation: DESIGNATIONS[0], department: DEPARTMENTS[0], phone: '', email: '', status: 'Active', joined: '' };
  const [form, setForm] = useState(emptyForm);
  const [attForm, setAttForm] = useState({ employee_id: '', date: new Date().toISOString().slice(0, 10), work_hours: '8.0', status: 'Present' });

  const loadEmployeesData = () => {
    api.getEmployees().then(data => {
      if (Array.isArray(data)) {
        setRecords(data.map(e => ({
          employee_id: e.employee_id,
          emp_id: `E${String(e.employee_id).padStart(3, '0')}`,
          name: e.name,
          designation: e.role || 'Unassigned',
          department: e.role?.includes('Finance') ? 'Finance' : e.role?.includes('Collect') ? 'Collection' : e.role?.includes('Grad') ? 'Quality Control' : 'Factory',
          phone: e.phone || '',
          email: e.email || '',
          status: e.status || 'Active',
          joined: e.join_date || ''
        })));
        if (data.length) setAttForm(p => ({ ...p, employee_id: p.employee_id || String(data[0].employee_id) }));
      }
    });
    api.getAttendance().then(data => { if (Array.isArray(data)) setAttendance(data); });
  };

  useEffect(() => {
    loadEmployeesData();
    window.addEventListener('teasync:data-changed', loadEmployeesData);
    return () => window.removeEventListener('teasync:data-changed', loadEmployeesData);
  }, []);

  const filtered = records.filter(r => {
    const matchSearch = r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.designation.toLowerCase().includes(search.toLowerCase()) ||
      r.emp_id.toLowerCase().includes(search.toLowerCase());
    const matchDept = deptFilter === 'All' || r.department === deptFilter;
    return matchSearch && matchDept;
  });

  const stats = [
    { label: 'Total Employees', value: records.length, icon: Users, color: '#10b981' },
    { label: 'Active',          value: records.filter(r => r.status === 'Active').length, icon: UserCheck, color: '#3b82f6' },
    { label: 'On Leave',        value: records.filter(r => r.status === 'On Leave').length, icon: Briefcase, color: '#f59e0b' },
    { label: 'Departments',     value: new Set(records.map(r => r.department)).size, icon: Building2, color: '#8b5cf6' },
  ];

  const handleAdd = async () => {
    const saved = await api.createEmployee({
      name: form.name,
      phone: form.phone,
      email: form.email?.trim() || null,
      status: form.status,
      join_date: form.joined || new Date().toISOString().slice(0, 10)
    });
    if (!saved || saved.__error) {
      notify(saved?.error || 'Failed to add employee to database.', 'error');
      return;
    }
    setShowAdd(false); setForm(emptyForm);
    loadEmployeesData();
    notify(`Employee added & linked user "${saved.username || ''}" created in database!`);
  };
  const handleEdit = async () => {
    if (editItem.employee_id) {
      const saved = await api.updateEmployee(editItem.employee_id, {
        name: editItem.name,
        phone: editItem.phone,
        email: editItem.email?.trim() || null,
        status: editItem.status
      });
      if (!saved || saved.__error) {
        notify(saved?.error || 'Failed to update employee.', 'error');
        return;
      }
    }
    setEditItem(null);
    loadEmployeesData();
    notify('Employee updated in database!');
  };
  const handleDelete = async () => {
    if (deleteItem.employee_id) {
      const res = await api.deleteEmployee(deleteItem.employee_id);
      if (!res || res.__error) {
        notify(res?.error || 'Failed to delete employee.', 'error');
        setDeleteItem(null);
        return;
      }
    }
    setDeleteItem(null);
    loadEmployeesData();
    notify('Employee removed from database.');
  };

  const handleMarkAttendance = async () => {
    const saved = await api.markAttendance({
      employee_id: Number(attForm.employee_id),
      date: attForm.date,
      work_hours: parseFloat(attForm.work_hours) || 8.0,
      status: attForm.status
    });
    if (saved) {
      setAttendance(prev => [saved, ...prev]);
    }
    setShowAddAtt(false);
    notify('Attendance recorded in database!');
  };

  return (
    <div>
      {/* Sub-tabs for Employee Directory & Attendance Records */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {[
          { key: 'directory', label: 'Employee Directory' },
          { key: 'attendance', label: `Shift Attendance (${attendance.length})` },
        ].map(t => (
          <button key={t.key} className={`tab-nav-btn ${subTab === t.key ? 'active' : ''}`} onClick={() => setSubTab(t.key)}>{t.label}</button>
        ))}
      </div>

      {subTab === 'attendance' ? (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h4 style={{ margin: 0, color: 'var(--text-primary)', fontWeight: 700 }}>Factory Shift Attendance Ledger</h4>
            <button className="btn-primary" onClick={() => setShowAddAtt(true)} disabled={!records.length}>
              <Plus size={15} /> Mark Attendance
            </button>
          </div>
          <div className="content-card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: 'var(--table-header-bg)', borderBottom: '2px solid var(--border-color)' }}>
                    {['ID', 'Employee', 'Date', 'Work Hours', 'Status'].map(h => (
                      <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {attendance.length === 0 ? (
                    <tr><td colSpan={5} style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>No attendance records yet. Click Mark Attendance to log a shift.</td></tr>
                  ) : attendance.map((a, i) => (
                    <tr key={a.attendance_id || i} style={{ borderBottom: '1px solid var(--border-color)', background: i % 2 === 0 ? 'var(--table-row-even)' : 'transparent' }}>
                      <td style={{ padding: '10px 16px', fontSize: 13, color: 'var(--text-secondary)' }}>#{a.attendance_id}</td>
                      <td style={{ padding: '10px 16px', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{a.employee_name || `Employee #${a.employee_id}`}</td>
                      <td style={{ padding: '10px 16px', fontSize: 13, color: 'var(--text-secondary)' }}>{fmtDate(a.date)}</td>
                      <td style={{ padding: '10px 16px', fontSize: 13, color: 'var(--text-primary)' }}>{Number(a.work_hours || 8).toFixed(1)} hrs</td>
                      <td style={{ padding: '10px 16px' }}>
                        <span className={a.status === 'Present' ? 'status-badge-completed' : 'status-badge-pending'}>{a.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {showAddAtt && (
            <Modal title="Mark Employee Shift Attendance" onClose={() => setShowAddAtt(false)}>
              <FormRow label="Employee">
                <select className="select-field" value={attForm.employee_id} onChange={e => setAttForm(p => ({ ...p, employee_id: e.target.value }))}>
                  {records.map(emp => <option key={emp.employee_id} value={emp.employee_id}>{emp.name} ({emp.emp_id})</option>)}
                </select>
              </FormRow>
              <FormRow label="Shift Date"><input className="input-field" type="date" value={attForm.date} onChange={e => setAttForm(p => ({ ...p, date: e.target.value }))} /></FormRow>
              <FormRow label="Work Hours"><input className="input-field" type="number" step="0.5" value={attForm.work_hours} onChange={e => setAttForm(p => ({ ...p, work_hours: e.target.value }))} /></FormRow>
              <FormRow label="Status">
                <select className="select-field" value={attForm.status} onChange={e => setAttForm(p => ({ ...p, status: e.target.value }))}>
                  <option>Present</option><option>Absent</option><option>Leave</option>
                </select>
              </FormRow>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}>
                <button className="btn-secondary" onClick={() => setShowAddAtt(false)}>Cancel</button>
                <button className="btn-primary" onClick={handleMarkAttendance} disabled={!attForm.employee_id}>Save Attendance</button>
              </div>
            </Modal>
          )}
        </div>
      ) : (
        <>
      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 24 }}>
        {stats.map(c => (
          <div key={c.label} className="metric-card" style={{ borderTop: `3px solid ${c.color}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 24, fontWeight: 800, color: c.color }}>{c.value}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{c.label}</div>
              </div>
              <c.icon size={28} color={c.color} opacity={0.7} />
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
          <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
          <input className="input-field" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search employees…" style={{ paddingLeft: 32, width: '100%' }} />
        </div>
        <select className="select-field" value={deptFilter} onChange={e => setDeptFilter(e.target.value)} style={{ width: 180 }}>
          <option value="All">All Departments</option>
          {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <button className="btn-primary" onClick={() => { setForm(emptyForm); setShowAdd(true); }}>
          <Plus size={15} /> Add Employee
        </button>
      </div>

      {/* Table */}
      <div className="content-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'var(--table-header-bg)', borderBottom: '2px solid var(--border-color)' }}>
                {['Emp ID', 'Name', 'Designation', 'Department', 'Phone', 'Status', 'Joined', 'Actions'].map(h => (
                  <th key={h} style={{ padding: '12px 14px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((r, i) => (
                <tr key={r.emp_id} style={{ borderBottom: '1px solid var(--border-color)', background: i % 2 === 0 ? 'var(--table-row-even)' : 'transparent' }}>
                  <td style={{ padding: '10px 14px', fontSize: 12, color: 'var(--text-secondary)', fontFamily: 'monospace' }}>{r.emp_id}</td>
                  <td style={{ padding: '10px 14px', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>{r.name}</td>
                  <td style={{ padding: '10px 14px', fontSize: 12, color: 'var(--text-secondary)' }}>{r.designation}</td>
                  <td style={{ padding: '10px 14px', fontSize: 12 }}>
                    <span style={{ background: '#10b98115', color: '#059669', borderRadius: 999, padding: '2px 10px', fontSize: 11, fontWeight: 600 }}>{r.department}</span>
                  </td>
                  <td style={{ padding: '10px 14px', fontSize: 12, color: 'var(--text-secondary)' }}>{r.phone}</td>
                  <td style={{ padding: '10px 14px' }}>
                    <span className={r.status === 'Active' ? 'status-badge-completed' : 'status-badge-pending'}>{r.status}</span>
                  </td>
                  <td style={{ padding: '10px 14px', fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{r.joined}</td>
                  <td style={{ padding: '10px 14px' }}>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="action-btn-edit" onClick={() => setEditItem({ ...r })}><Pencil size={14} /></button>
                      <button className="action-btn-delete" onClick={() => setDeleteItem(r)}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Modal */}
      {showAdd && (
        <Modal title="Add New Employee" onClose={() => setShowAdd(false)}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
            <FormRow label="Employee ID"><input className="input-field" value={form.emp_id} onChange={e => setForm(p => ({ ...p, emp_id: e.target.value }))} placeholder="E008" /></FormRow>
            <FormRow label="Full Name"><input className="input-field" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Kasun Bandara" /></FormRow>
            <FormRow label="Designation">
              <select className="select-field" value={form.designation} onChange={e => setForm(p => ({ ...p, designation: e.target.value }))}>
                {DESIGNATIONS.map(d => <option key={d}>{d}</option>)}
              </select>
            </FormRow>
            <FormRow label="Department">
              <select className="select-field" value={form.department} onChange={e => setForm(p => ({ ...p, department: e.target.value }))}>
                {DEPARTMENTS.map(d => <option key={d}>{d}</option>)}
              </select>
            </FormRow>
            <FormRow label="Phone"><input className="input-field" value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} placeholder="077-0000000" /></FormRow>
            <FormRow label="Email"><input className="input-field" type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="name@teasync.lk" /></FormRow>
            <FormRow label="Joined Date"><input className="input-field" type="date" value={form.joined} onChange={e => setForm(p => ({ ...p, joined: e.target.value }))} /></FormRow>
            <FormRow label="Status">
              <select className="select-field" value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value }))}>
                <option>Active</option><option>On Leave</option><option>Resigned</option>
              </select>
            </FormRow>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}>
            <button className="btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
            <button className="btn-primary" onClick={handleAdd} disabled={!form.name || !form.emp_id}>Add Employee</button>
          </div>
        </Modal>
      )}

      {/* Edit Modal */}
      {editItem && (
        <Modal title="Edit Employee" onClose={() => setEditItem(null)}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
            <FormRow label="Full Name"><input className="input-field" value={editItem.name} onChange={e => setEditItem(p => ({ ...p, name: e.target.value }))} /></FormRow>
            <FormRow label="Designation">
              <select className="select-field" value={editItem.designation} onChange={e => setEditItem(p => ({ ...p, designation: e.target.value }))}>
                {DESIGNATIONS.map(d => <option key={d}>{d}</option>)}
              </select>
            </FormRow>
            <FormRow label="Department">
              <select className="select-field" value={editItem.department} onChange={e => setEditItem(p => ({ ...p, department: e.target.value }))}>
                {DEPARTMENTS.map(d => <option key={d}>{d}</option>)}
              </select>
            </FormRow>
            <FormRow label="Phone"><input className="input-field" value={editItem.phone} onChange={e => setEditItem(p => ({ ...p, phone: e.target.value }))} /></FormRow>
            <FormRow label="Status">
              <select className="select-field" value={editItem.status} onChange={e => setEditItem(p => ({ ...p, status: e.target.value }))}>
                <option>Active</option><option>On Leave</option><option>Resigned</option>
              </select>
            </FormRow>
            <FormRow label="Joined Date"><input className="input-field" type="date" value={editItem.joined} onChange={e => setEditItem(p => ({ ...p, joined: e.target.value }))} /></FormRow>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}>
            <button className="btn-secondary" onClick={() => setEditItem(null)}>Cancel</button>
            <button className="btn-primary" onClick={handleEdit}>Save Changes</button>
          </div>
        </Modal>
      )}

      {/* Delete Modal */}
      {deleteItem && (
        <Modal title="Remove Employee" onClose={() => setDeleteItem(null)}>
          <div style={{ textAlign: 'center', padding: '10px 0 20px' }}>
            <Trash2 size={40} color="#ef4444" style={{ marginBottom: 12 }} />
            <p style={{ color: 'var(--text-primary)', marginBottom: 6 }}>Remove employee <strong>{deleteItem.name}</strong>?</p>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>This action cannot be undone.</p>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button className="btn-secondary" onClick={() => setDeleteItem(null)}>Cancel</button>
            <button className="btn-secondary-danger" onClick={handleDelete}>Remove</button>
          </div>
        </Modal>
      )}
        </>
      )}
    </div>
  );
}

// ─── SETTINGS TAB ─────────────────────────────────────────────────────────────
function SettingsTab({ notify }) {
  const defaultSettings = {
    factoryName: 'TeaSyncPro Ceylon Tea Factory',
    factoryCode: 'TSP-CLN-001',
    location: 'Kandy District, Central Province, Sri Lanka',
    contactEmail: 'teasyncpro.portal@gmail.com',
    contactPhone: '+94 72 560 3073',
    leafRateUnit: 'kg',
    currency: 'LKR',
    timeZone: 'Asia/Colombo',
    language: 'English',
    autoBackup: true,
    emailNotifications: true,
    smsNotifications: false,
    lowStockAlert: true,
    lowStockThreshold: 100,
    sessionTimeout: 30,
    maxLoginAttempts: 5,
  };
  const [settings, setSettings] = useState(() => {
    try {
      const saved = window.localStorage.getItem('teasync_admin_settings');
      return saved ? { ...defaultSettings, ...JSON.parse(saved) } : defaultSettings;
    } catch {
      return defaultSettings;
    }
  });

  const handleSave = (section) => {
    try {
      window.localStorage.setItem('teasync_admin_settings', JSON.stringify(settings));
    } catch { /* ignore storage quota */ }
    notify(`${section} settings saved successfully!`);
  };

  const Row = ({ label, children }) => (
    <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', alignItems: 'center', gap: 16, padding: '12px 0', borderBottom: '1px solid var(--border-color)' }}>
      <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>{label}</label>
      <div>{children}</div>
    </div>
  );

  const Toggle = ({ value, onChange }) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
      <div
        onClick={() => onChange(!value)}
        style={{
          width: 44, height: 24, borderRadius: 999, background: value ? '#10b981' : 'var(--slate-700)',
          position: 'relative', transition: 'background 0.2s', cursor: 'pointer',
        }}
      >
        <div style={{
          position: 'absolute', top: 3, left: value ? 23 : 3,
          width: 18, height: 18, borderRadius: '50%', background: '#fff',
          transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.3)',
        }} />
      </div>
      <span style={{ fontSize: 13, color: 'var(--text-primary)' }}>{value ? 'Enabled' : 'Disabled'}</span>
    </label>
  );

  const sections = [
    {
      title: 'Factory Information', icon: Building2, color: '#10b981',
      content: (
        <>
          <Row label="Factory Name"><input className="input-field" value={settings.factoryName} onChange={e => setSettings(p => ({ ...p, factoryName: e.target.value }))} /></Row>
          <Row label="Factory Code"><input className="input-field" value={settings.factoryCode} onChange={e => setSettings(p => ({ ...p, factoryCode: e.target.value }))} /></Row>
          <Row label="Location"><input className="input-field" value={settings.location} onChange={e => setSettings(p => ({ ...p, location: e.target.value }))} /></Row>
          <Row label="Contact Email"><input className="input-field" type="email" value={settings.contactEmail} onChange={e => setSettings(p => ({ ...p, contactEmail: e.target.value }))} /></Row>
          <Row label="Contact Phone"><input className="input-field" value={settings.contactPhone} onChange={e => setSettings(p => ({ ...p, contactPhone: e.target.value }))} /></Row>
        </>
      ),
    },
    {
      title: 'System Preferences', icon: Globe, color: '#3b82f6',
      content: (
        <>
          <Row label="Currency">
            <select className="select-field" value={settings.currency} onChange={e => setSettings(p => ({ ...p, currency: e.target.value }))}>
              <option value="LKR">LKR – Sri Lankan Rupee</option>
              <option value="USD">USD – US Dollar</option>
            </select>
          </Row>
          <Row label="Time Zone">
            <select className="select-field" value={settings.timeZone} onChange={e => setSettings(p => ({ ...p, timeZone: e.target.value }))}>
              <option value="Asia/Colombo">Asia/Colombo (IST+30)</option>
              <option value="UTC">UTC</option>
            </select>
          </Row>
          <Row label="Language">
            <select className="select-field" value={settings.language} onChange={e => setSettings(p => ({ ...p, language: e.target.value }))}>
              <option>English</option><option>Sinhala</option><option>Tamil</option>
            </select>
          </Row>
          <Row label="Leaf Weight Unit">
            <select className="select-field" value={settings.leafRateUnit} onChange={e => setSettings(p => ({ ...p, leafRateUnit: e.target.value }))}>
              <option value="kg">Kilograms (kg)</option>
              <option value="g">Grams (g)</option>
            </select>
          </Row>
        </>
      ),
    },
    {
      title: 'Notifications', icon: Bell, color: '#8b5cf6',
      content: (
        <>
          <Row label="Email Notifications"><Toggle value={settings.emailNotifications} onChange={v => setSettings(p => ({ ...p, emailNotifications: v }))} /></Row>
          <Row label="SMS Notifications"><Toggle value={settings.smsNotifications} onChange={v => setSettings(p => ({ ...p, smsNotifications: v }))} /></Row>
          <Row label="Low Stock Alerts"><Toggle value={settings.lowStockAlert} onChange={v => setSettings(p => ({ ...p, lowStockAlert: v }))} /></Row>
          <Row label="Low Stock Threshold (kg)">
            <input className="input-field" type="number" value={settings.lowStockThreshold} onChange={e => setSettings(p => ({ ...p, lowStockThreshold: e.target.value }))} style={{ width: 120 }} />
          </Row>
        </>
      ),
    },
    {
      title: 'Security', icon: Shield, color: '#ef4444',
      content: (
        <>
          <Row label="Session Timeout (min)">
            <input className="input-field" type="number" value={settings.sessionTimeout} onChange={e => setSettings(p => ({ ...p, sessionTimeout: e.target.value }))} style={{ width: 120 }} />
          </Row>
          <Row label="Max Login Attempts">
            <input className="input-field" type="number" value={settings.maxLoginAttempts} onChange={e => setSettings(p => ({ ...p, maxLoginAttempts: e.target.value }))} style={{ width: 120 }} />
          </Row>
          <Row label="Auto Backup"><Toggle value={settings.autoBackup} onChange={v => setSettings(p => ({ ...p, autoBackup: v }))} /></Row>
        </>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {sections.map(sec => (
        <div key={sec.title} className="content-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, paddingBottom: 12, borderBottom: '2px solid var(--border-color)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ background: sec.color + '1a', borderRadius: 8, padding: '6px 8px', display: 'flex' }}>
                <sec.icon size={18} color={sec.color} />
              </div>
              <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>{sec.title}</h3>
            </div>
            <button className="btn-primary" onClick={() => handleSave(sec.title)} style={{ padding: '7px 16px', fontSize: 12 }}>
              <Save size={13} /> Save
            </button>
          </div>
          {sec.content}
        </div>
      ))}
    </div>
  );
}

// ─── MAIN ADMIN PAGE ─────────────────────────────────────────────────────────
const SECTION_META = {
  users:     { title: 'Users & Role Assignment',          subtitle: 'Create, update, enable/disable accounts and assign 12 RBAC roles' },
  suppliers: { title: 'Supplier Directory',               subtitle: 'View supplier types and manage smallholder & commercial suppliers' },
  employees: { title: 'Employees & Shift Attendance',     subtitle: 'Manage factory employee directory and shift attendance ledger' },
  schedules: { title: 'Collection Schedules',             subtitle: 'Configure daily green leaf collection routes and assigned vehicles' },
  rates:     { title: 'Daily Leaf Buying Rates',          subtitle: 'Manage green leaf price revisions (LKR/kg) across dates' },
  grades:    { title: 'Tea Grades Management',            subtitle: 'Configure commercial tea grades and review graded lot outputs' },
  reports:   { title: 'System Reports & Anomalies Audit', subtitle: 'Generate live MySQL reports, platform statistics & data anomaly checks' },
  settings:  { title: 'System Settings',                  subtitle: 'Configure factory preferences, alerts and security policies' },
};

export default function AdminPage({ user, initialTab = 'users', singleSection = false, onNavigate }) {
  const [activeTab, setActiveTab] = useState(() => {
    if (singleSection) return initialTab || 'users';
    if (initialTab && initialTab !== 'users') return initialTab;
    try {
      return window.sessionStorage.getItem('teasync_admin_tab') || initialTab || 'users';
    } catch {
      return initialTab || 'users';
    }
  });
  const [notification, setNotification] = useState(null);

  React.useEffect(() => {
    if (singleSection && initialTab) {
      setActiveTab(initialTab);
    } else if (initialTab && initialTab !== 'users') {
      setActiveTab(initialTab);
    }
  }, [initialTab, singleSection]);

  const selectTab = (key) => {
    setActiveTab(key);
    try { window.sessionStorage.setItem('teasync_admin_tab', key); } catch { /* ignore */ }
  };

  const notify = (msg, type = 'success') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 4500);
  };

  const tabs = [
    { key: 'users',     label: 'Users',              icon: Users },
    { key: 'suppliers', label: 'Suppliers',           icon: Truck },
    { key: 'employees', label: 'Employees',           icon: UserCheck },
    { key: 'schedules', label: 'Collection Schedules',icon: Calendar },
    { key: 'rates',     label: 'Daily Leaf Rates',    icon: DollarSign },
    { key: 'grades',    label: 'Tea Grades',          icon: Award },
    { key: 'reports',   label: 'System Reports',      icon: FileText },
    { key: 'settings',  label: 'Settings',            icon: Settings },
  ];

  const activeMeta = SECTION_META[activeTab] || { title: 'Administration Panel', subtitle: 'Manage users, suppliers, schedules, rates, grades & reports' };
  const ActiveIcon = tabs.find(t => t.key === activeTab)?.icon || ShieldCheck;

  return (
    <div style={{ padding: '24px 28px' }}>
      <Notification notice={notification} onClose={() => setNotification(null)} />

      {/* Page Header */}
      <div style={{ marginBottom: singleSection ? 22 : 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
          <div style={{ background: 'linear-gradient(135deg,#10b981,#059669)', borderRadius: 10, padding: '8px 10px', display: 'flex' }}>
            <ActiveIcon size={22} color="white" />
          </div>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
              {singleSection ? activeMeta.title : 'Administration Panel'}
            </h1>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>
              {singleSection ? activeMeta.subtitle : 'Manage users, suppliers, schedules, rates, grades & reports'}
            </p>
          </div>
        </div>
      </div>

      {/* Tab Navigation (shown only when not opened in direct sidebar singleSection mode) */}
      {!singleSection && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', borderBottom: '2px solid var(--border-color)', paddingBottom: 0, marginBottom: 28 }}>
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => selectTab(t.key)}
              style={{
                display: 'flex', alignItems: 'center', gap: 7,
                padding: '10px 18px',
                background: activeTab === t.key ? '#10b981' : 'transparent',
                color: activeTab === t.key ? '#fff' : 'var(--text-secondary)',
                border: 'none',
                borderBottom: activeTab === t.key ? '2px solid #10b981' : '2px solid transparent',
                borderRadius: '8px 8px 0 0',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: activeTab === t.key ? 700 : 500,
                transition: 'all 0.2s',
                marginBottom: -2,
              }}
            >
              <t.icon size={15} />
              {t.label}
            </button>
          ))}
        </div>
      )}

      {/* Tab Content */}
      {activeTab === 'users'     && <UsersTab notify={notify} />}
      {activeTab === 'suppliers' && <SuppliersTab notify={notify} isReadOnly={[ROLES.FINANCE_OFFICER, ROLES.COLLECTION_OFFICER].includes(user?.role)} />}
      {activeTab === 'employees' && <EmployeesTab notify={notify} />}
      {activeTab === 'schedules' && <SchedulesTab notify={notify} />}
      {activeTab === 'rates'     && <RatesTab notify={notify} />}
      {activeTab === 'grades'    && <GradesTab notify={notify} />}
      {activeTab === 'reports'   && <ReportsTab />}
      {activeTab === 'settings'  && <SettingsTab notify={notify} />}
    </div>
  );
}
