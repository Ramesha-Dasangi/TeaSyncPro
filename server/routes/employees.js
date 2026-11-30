import express from 'express';
import crypto from 'node:crypto';
import { query, getOne, execute } from '../config/dbAdapter.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

function createRandomPasswordHash() {
  const salt = crypto.randomBytes(16).toString('hex');
  const secret = crypto.randomBytes(24).toString('hex');
  const hash = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

// GET employees
router.get('/', requireAuth, requireRole('Administrator', 'Factory Manager', 'Finance Officer'), async (req, res) => {
  try {
    const employees = await query(`
      SELECT 
        e.*,
        u.user_id,
        u.username,
        u.role,
        u.email
      FROM employee e
      LEFT JOIN user u ON e.employee_id = u.employee_id
      ORDER BY e.employee_id ASC
    `);
    res.json(employees);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST employee (automatically ensures a linked row exists in user table)
router.post('/', requireAuth, requireRole('Administrator', 'Factory Manager'), async (req, res) => {
  try {
    const { name, phone, email = null, status = 'Active', join_date } = req.body;
    if (!name?.trim() || !phone?.trim()) {
      return res.status(400).json({ error: 'Employee name and phone are required.' });
    }
    const date = join_date || new Date().toISOString().slice(0, 10);
    const result = await execute(`
      INSERT INTO employee (name, phone, status, join_date)
      VALUES (?, ?, ?, ?)
    `, [name.trim(), phone.trim(), status, date]);

    const newEmpId = result.lastInsertRowid;
    const baseSlug = name.trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'staff';
    const autoUsername = `${baseSlug}${newEmpId}`;
    const existingUser = await getOne(`SELECT user_id FROM user WHERE employee_id = ?`, [newEmpId]);
    if (!existingUser) {
      await execute(`
        INSERT INTO user (username, email, password_hash, role, status, employee_id)
        VALUES (?, ?, ?, 'Unassigned', 'Inactive', ?)
      `, [autoUsername, email?.trim() || null, createRandomPasswordHash(), newEmpId]);
    }

    const newEmp = await getOne(`
      SELECT e.*, u.user_id, u.username, u.role, u.email
      FROM employee e
      LEFT JOIN user u ON e.employee_id = u.employee_id
      WHERE e.employee_id = ?
    `, [newEmpId]);
    res.status(201).json(newEmp);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT employee (syncs status & email updates to linked user account)
router.put('/:id', requireAuth, requireRole('Administrator', 'Factory Manager'), async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await getOne(`SELECT * FROM employee WHERE employee_id = ?`, [id]);
    if (!existing) return res.status(404).json({ error: 'Employee not found' });
    const { name, phone, status, email } = req.body || {};
    const nextStatus = status ?? existing.status;
    await execute(
      `UPDATE employee SET name = ?, phone = ?, status = ? WHERE employee_id = ?`,
      [name ?? existing.name, phone ?? existing.phone, nextStatus, id]
    );

    const linkedUser = await getOne(`SELECT user_id, role, status, email FROM user WHERE employee_id = ?`, [id]);
    if (linkedUser) {
      const syncedUserStatus = nextStatus === 'Inactive'
        ? 'Inactive'
        : (nextStatus === 'Active' && linkedUser.role !== 'Unassigned' ? 'Active' : linkedUser.status);
      const nextEmail = email !== undefined ? (email?.trim() || null) : linkedUser.email;
      await execute(
        `UPDATE user SET status = ?, email = ? WHERE user_id = ?`,
        [syncedUserStatus, nextEmail, linkedUser.user_id]
      );
    }

    const updated = await getOne(`
      SELECT e.*, u.user_id, u.username, u.role, u.email
      FROM employee e
      LEFT JOIN user u ON e.employee_id = u.employee_id
      WHERE e.employee_id = ?
    `, [id]);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE employee (cleans up or unlinks corresponding user record cleanly)
router.delete('/:id', requireAuth, requireRole('Administrator', 'Factory Manager'), async (req, res) => {
  try {
    const { id } = req.params;
    const linkedUser = await getOne(`SELECT user_id, role FROM user WHERE employee_id = ?`, [id]);
    if (linkedUser) {
      if (linkedUser.role === 'Unassigned') {
        await execute(`DELETE FROM user WHERE user_id = ?`, [linkedUser.user_id]);
      } else {
        await execute(`UPDATE user SET employee_id = NULL, status = 'Inactive' WHERE user_id = ?`, [linkedUser.user_id]);
      }
    }
    await execute(`DELETE FROM employee WHERE employee_id = ?`, [id]);
    res.json({ message: 'Employee deleted', id: Number(id) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET attendance
router.get('/meta/attendance', requireAuth, requireRole('Administrator', 'Factory Manager', 'Finance Officer'), async (req, res) => {
  try {
    const attendance = await query(`
      SELECT 
        a.*,
        e.name AS employee_name
      FROM attendance a
      JOIN employee e ON a.employee_id = e.employee_id
      ORDER BY a.date DESC, a.attendance_id DESC
    `);
    res.json(attendance);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST attendance
router.post('/meta/attendance', requireAuth, requireRole('Administrator', 'Factory Manager'), async (req, res) => {
  try {
    const { employee_id, date, status = 'Present', work_hours = 8.0 } = req.body;
    const attDate = date || new Date().toISOString().slice(0, 10);
    const result = await execute(`
      INSERT INTO attendance (employee_id, date, status, work_hours)
      VALUES (?, ?, ?, ?)
    `, [employee_id, attDate, status, work_hours]);

    const newAtt = await getOne(`
      SELECT a.*, e.name AS employee_name
      FROM attendance a
      JOIN employee e ON a.employee_id = e.employee_id
      WHERE a.attendance_id = ?
    `, [result.lastInsertRowid]);

    res.status(201).json(newAtt);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
