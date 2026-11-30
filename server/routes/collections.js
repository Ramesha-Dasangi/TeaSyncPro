import express from 'express';
import { query, getOne, execute } from '../config/dbAdapter.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

// GET all collections with supplier, schedule, and rate details
router.get('/', requireAuth, async (req, res) => {
  try {
    const collections = await query(`
      SELECT 
        c.*,
        s.name AS supplier_name,
        s.supplier_type,
        cs.route_name,
        cs.vehicle_no,
        r.rate_per_kg
      FROM tea_collection c
      LEFT JOIN supplier s ON c.supplier_id = s.supplier_id
      LEFT JOIN collection_schedule cs ON c.schedule_id = cs.schedule_id
      LEFT JOIN daily_leaf_rate r ON c.rate_id = r.rate_id
      ORDER BY c.collection_id DESC
    `);
    res.json(collections);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST new collection
router.post('/', requireAuth, requireRole('Administrator', 'Factory Manager', 'Collection Officer', 'Inventory Officer'), async (req, res) => {
  try {
    const {
      slip_no,
      schedule_id = 1,
      supplier_id,
      date,
      time,
      gross_weight,
      water_deduction_kg = 0,
      bag_deduction_kg = 0,
      rate_id = 1,
      verification_status = 'Pending Verification',
      verified_by = null
    } = req.body;

    const gross = parseFloat(gross_weight);
    const water = parseFloat(water_deduction_kg) || 0;
    const bag = parseFloat(bag_deduction_kg) || 0;
    if (!Number.isFinite(gross) || gross <= 0 || water < 0 || bag < 0 || (water + bag) > gross) {
      return res.status(400).json({ error: 'Invalid weight values: gross_weight must be > 0 and deductions cannot exceed gross weight.' });
    }
    const net = Math.max(0, gross - water - bag);

    const generatedSlip = slip_no || `SLIP-${Date.now().toString().slice(-6)}`;
    const collectionDate = date || new Date().toISOString().slice(0, 10);
    const collectionTime = time || new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const verStatus = ['Pending Verification', 'Verified', 'Flagged'].includes(verification_status)
      ? verification_status
      : 'Pending Verification';

    const result = await execute(`
      INSERT INTO tea_collection (
        slip_no, schedule_id, supplier_id, date, time,
        gross_weight, water_deduction_kg, bag_deduction_kg, net_weight, rate_id,
        verification_status, verified_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [generatedSlip, schedule_id, supplier_id, collectionDate, collectionTime, gross, water, bag, net, rate_id, verStatus, verStatus === 'Verified' ? (verified_by || req.user?.name || null) : verified_by]);

    const newRecord = await getOne(`
      SELECT 
        c.*,
        s.name AS supplier_name,
        s.supplier_type,
        cs.route_name,
        cs.vehicle_no,
        r.rate_per_kg
      FROM tea_collection c
      LEFT JOIN supplier s ON c.supplier_id = s.supplier_id
      LEFT JOIN collection_schedule cs ON c.schedule_id = cs.schedule_id
      LEFT JOIN daily_leaf_rate r ON c.rate_id = r.rate_id
      WHERE c.collection_id = ?
    `, [result.lastInsertRowid]);

    res.status(201).json(newRecord);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update collection
router.put('/:id', requireAuth, requireRole('Administrator', 'Factory Manager', 'Collection Officer', 'Inventory Officer'), async (req, res) => {
  try {
    const { id } = req.params;
    const {
      schedule_id,
      supplier_id,
      date,
      time,
      gross_weight,
      water_deduction_kg,
      bag_deduction_kg
    } = req.body;

    const gross = parseFloat(gross_weight) || 0;
    const water = parseFloat(water_deduction_kg) || 0;
    const bag = parseFloat(bag_deduction_kg) || 0;
    const net = Math.max(0, gross - water - bag);

    await execute(`
      UPDATE tea_collection
      SET schedule_id = ?, supplier_id = ?, date = ?, time = ?,
          gross_weight = ?, water_deduction_kg = ?, bag_deduction_kg = ?, net_weight = ?
      WHERE collection_id = ?
    `, [schedule_id, supplier_id, date, time, gross, water, bag, net, id]);

    const updated = await getOne(`SELECT * FROM tea_collection WHERE collection_id = ?`, [id]);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT verify / flag collection slip
router.put('/:id/verify', requireAuth, requireRole('Administrator', 'Factory Manager', 'Collection Officer', 'Inventory Officer'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const status = req.body?.verification_status || 'Verified';
    if (!['Pending Verification', 'Verified', 'Flagged'].includes(status)) {
      return res.status(400).json({ error: 'Invalid verification_status.' });
    }
    const verifier = req.user?.name || req.body?.verified_by || null;
    await execute(
      `UPDATE tea_collection SET verification_status = ?, verified_by = ? WHERE collection_id = ?`,
      [status, verifier, id]
    );
    const updated = await getOne(`
      SELECT c.*, s.name AS supplier_name, s.supplier_type, cs.route_name, cs.vehicle_no, r.rate_per_kg
      FROM tea_collection c
      LEFT JOIN supplier s ON c.supplier_id = s.supplier_id
      LEFT JOIN collection_schedule cs ON c.schedule_id = cs.schedule_id
      LEFT JOIN daily_leaf_rate r ON c.rate_id = r.rate_id
      WHERE c.collection_id = ?
    `, [id]);
    if (!updated) return res.status(404).json({ error: 'Collection slip not found.' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE collection
router.delete('/:id', requireAuth, requireRole('Administrator', 'Factory Manager', 'Collection Officer', 'Inventory Officer'), async (req, res) => {
  try {
    const { id } = req.params;
    await execute(`DELETE FROM tea_collection WHERE collection_id = ?`, [id]);
    res.json({ message: 'Collection deleted successfully', id: Number(id) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET schedules
router.get('/meta/schedules', requireAuth, async (req, res) => {
  try {
    const schedules = await query(`SELECT * FROM collection_schedule ORDER BY date DESC`);
    res.json(schedules);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST schedule
router.post('/meta/schedules', requireAuth, requireRole('Administrator', 'Factory Manager'), async (req, res) => {
  try {
    const { date, route_name, vehicle_no } = req.body;
    if (!date || !route_name?.trim() || !vehicle_no?.trim()) {
      return res.status(400).json({ error: 'Date, route_name, and vehicle_no are required.' });
    }
    const result = await execute(`
      INSERT INTO collection_schedule (date, route_name, vehicle_no)
      VALUES (?, ?, ?)
    `, [date, route_name.trim(), vehicle_no.trim()]);
    const newSchedule = await getOne(`SELECT * FROM collection_schedule WHERE schedule_id = ?`, [result.lastInsertRowid]);
    res.status(201).json(newSchedule);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update schedule
router.put('/meta/schedules/:id', requireAuth, requireRole('Administrator', 'Factory Manager'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { date, route_name, vehicle_no } = req.body;
    if (!date || !route_name?.trim() || !vehicle_no?.trim()) {
      return res.status(400).json({ error: 'Date, route_name, and vehicle_no are required.' });
    }
    const result = await execute(`
      UPDATE collection_schedule SET date = ?, route_name = ?, vehicle_no = ? WHERE schedule_id = ?
    `, [date, route_name.trim(), vehicle_no.trim(), id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Schedule not found.' });
    const updated = await getOne(`SELECT * FROM collection_schedule WHERE schedule_id = ?`, [id]);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE schedule
router.delete('/meta/schedules/:id', requireAuth, requireRole('Administrator', 'Factory Manager'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const result = await execute(`DELETE FROM collection_schedule WHERE schedule_id = ?`, [id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Schedule not found.' });
    res.json({ message: 'Schedule deleted successfully', id });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.code === 'ER_ROW_IS_REFERENCED') {
      return res.status(409).json({ error: 'Cannot delete schedule: existing green leaf collections reference this schedule.' });
    }
    res.status(500).json({ error: err.message });
  }
});

// GET rates
router.get('/meta/rates', requireAuth, async (req, res) => {
  try {
    const rates = await query(`SELECT * FROM daily_leaf_rate ORDER BY effective_date DESC, rate_id DESC`);
    res.json(rates);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST rate
router.post('/meta/rates', requireAuth, requireRole('Administrator', 'Factory Manager'), async (req, res) => {
  try {
    const { effective_date, rate_per_kg } = req.body;
    const rateVal = parseFloat(rate_per_kg);
    if (!effective_date || !Number.isFinite(rateVal) || rateVal <= 0) {
      return res.status(400).json({ error: 'Valid effective_date and positive rate_per_kg are required.' });
    }
    const result = await execute(`
      INSERT INTO daily_leaf_rate (effective_date, rate_per_kg)
      VALUES (?, ?)
    `, [effective_date, rateVal]);
    const newRate = await getOne(`SELECT * FROM daily_leaf_rate WHERE rate_id = ?`, [result.lastInsertRowid]);
    res.status(201).json(newRate);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update rate
router.put('/meta/rates/:id', requireAuth, requireRole('Administrator', 'Factory Manager'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { effective_date, rate_per_kg } = req.body;
    const rateVal = parseFloat(rate_per_kg);
    if (!effective_date || !Number.isFinite(rateVal) || rateVal <= 0) {
      return res.status(400).json({ error: 'Valid effective_date and positive rate_per_kg are required.' });
    }
    const result = await execute(`
      UPDATE daily_leaf_rate SET effective_date = ?, rate_per_kg = ? WHERE rate_id = ?
    `, [effective_date, rateVal, id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Daily rate not found.' });
    const updated = await getOne(`SELECT * FROM daily_leaf_rate WHERE rate_id = ?`, [id]);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE rate
router.delete('/meta/rates/:id', requireAuth, requireRole('Administrator', 'Factory Manager'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const result = await execute(`DELETE FROM daily_leaf_rate WHERE rate_id = ?`, [id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Daily rate not found.' });
    res.json({ message: 'Daily rate deleted successfully', id });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.code === 'ER_ROW_IS_REFERENCED') {
      return res.status(409).json({ error: 'Cannot delete rate: existing leaf collection slips reference this buying rate.' });
    }
    res.status(500).json({ error: err.message });
  }
});

export default router;
