import express from 'express';
import { query, getOne, execute } from '../config/dbAdapter.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();
const GRADING_ROLES = ['Administrator', 'Factory Manager', 'Grading Officer', 'Inventory Officer'];
const PACKAGING_ROLES = ['Administrator', 'Factory Manager', 'Packaging Officer'];

/** Validates graded/packaged net weight against Stage 4 Drying output (2% tolerance) or batch input weight. */
async function validateBatchGradingCapacity(batchId, nextWeightKg, excludeOutputId = null) {
  const bId = Number(batchId);
  if (!Number.isInteger(bId) || bId <= 0) {
    return { ok: false, status: 400, error: 'A valid production batch is required.' };
  }
  if (!Number.isFinite(nextWeightKg) || nextWeightKg <= 0) {
    return { ok: false, status: 400, error: 'Net weight must be greater than 0 kg.' };
  }

  const batch = await getOne(`SELECT batch_id, batch_code, input_qty FROM production_batch WHERE batch_id = ?`, [bId]);
  if (!batch) {
    return { ok: false, status: 404, error: 'Production batch not found.' };
  }

  const dryRow = await getOne(
    `SELECT COALESCE(SUM(output_weight), 0) AS dried_kg FROM production_stage_log WHERE batch_id = ? AND stage_id = 4`,
    [bId]
  );
  const driedKg = Number(dryRow?.dried_kg || 0);
  const baseCapacity = driedKg > 0 ? driedKg : Number(batch.input_qty || 0);
  const maxAllowed = driedKg > 0 ? driedKg * 1.02 : baseCapacity;
  const limitSource = driedKg > 0 ? 'Stage 4 Drying output' : 'batch input weight';

  const gradedRow = excludeOutputId
    ? await getOne(
        `SELECT COALESCE(SUM(net_weight_kg), 0) AS graded_kg FROM finished_output WHERE batch_id = ? AND output_id != ?`,
        [bId, Number(excludeOutputId)]
      )
    : await getOne(
        `SELECT COALESCE(SUM(net_weight_kg), 0) AS graded_kg FROM finished_output WHERE batch_id = ?`,
        [bId]
      );
  const alreadyGraded = Number(gradedRow?.graded_kg || 0);

  if (maxAllowed > 0 && alreadyGraded + nextWeightKg > maxAllowed + 0.01) {
    const remaining = Math.max(0, baseCapacity - alreadyGraded);
    return {
      ok: false,
      status: 400,
      error: `Graded weight (${nextWeightKg.toFixed(1)} kg) exceeds available ${limitSource} for ${batch.batch_code} (${baseCapacity.toFixed(1)} kg total, ${alreadyGraded.toFixed(1)} kg already graded, ~${remaining.toFixed(1)} kg remaining).`
    };
  }
  return { ok: true };
}

// GET all finished outputs (packaged lots)
router.get('/', requireAuth, async (req, res) => {
  try {
    const outputs = await query(`
      SELECT 
        fo.*,
        tg.grade_name,
        tg.description AS grade_description,
        pb.batch_code,
        pb.prod_date
      FROM finished_output fo
      JOIN tea_grade tg ON fo.grade_id = tg.grade_id
      JOIN production_batch pb ON fo.batch_id = pb.batch_id
      ORDER BY fo.output_id DESC
    `);
    res.json(outputs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST new finished output (packaging lot)
router.post('/', requireAuth, requireRole(...GRADING_ROLES), async (req, res) => {
  try {
    const {
      batch_id,
      grade_id,
      lot_number,
      out_date,
      quantity_bags = 1,
      net_weight_kg,
      unit_cost = 0,
      tax_percentage = 8.00
    } = req.body;

    const lotNo = lot_number || `LOT-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    const date = out_date || new Date().toISOString().slice(0, 10);
    const bags = parseInt(quantity_bags, 10) || 1;
    const weight = parseFloat(net_weight_kg) || (bags * 50);
    const cost = parseFloat(unit_cost) || 0;
    const tax = parseFloat(tax_percentage) || 8.0;

    const capCheck = await validateBatchGradingCapacity(batch_id, weight);
    if (!capCheck.ok) {
      return res.status(capCheck.status).json({ error: capCheck.error });
    }

    const result = await execute(`
      INSERT INTO finished_output (
        batch_id, grade_id, lot_number, out_date, quantity_bags, net_weight_kg, unit_cost, tax_percentage
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [batch_id, grade_id, lotNo, date, bags, weight, cost, tax]);

    const newOutput = await getOne(`
      SELECT 
        fo.*,
        tg.grade_name,
        tg.description AS grade_description,
        pb.batch_code,
        pb.prod_date
      FROM finished_output fo
      JOIN tea_grade tg ON fo.grade_id = tg.grade_id
      JOIN production_batch pb ON fo.batch_id = pb.batch_id
      WHERE fo.output_id = ?
    `, [result.lastInsertRowid]);

    res.status(201).json(newOutput);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update finished output (stock lot update)
router.put('/:id', requireAuth, requireRole(...GRADING_ROLES), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await getOne(`SELECT * FROM finished_output WHERE output_id = ?`, [id]);
    if (!existing) return res.status(404).json({ error: 'Finished output stock lot not found.' });

    const {
      batch_id,
      grade_id,
      lot_number,
      out_date,
      quantity_bags,
      net_weight_kg,
      unit_cost,
      tax_percentage
    } = req.body || {};

    const targetBatchId = batch_id !== undefined ? Number(batch_id) : Number(existing.batch_id);
    const bags = quantity_bags !== undefined ? (parseInt(quantity_bags, 10) || 1) : existing.quantity_bags;
    const weight = net_weight_kg !== undefined ? parseFloat(net_weight_kg) : (quantity_bags !== undefined ? bags * 50 : existing.net_weight_kg);

    const capCheck = await validateBatchGradingCapacity(targetBatchId, weight, id);
    if (!capCheck.ok) {
      return res.status(capCheck.status).json({ error: capCheck.error });
    }

    await execute(`
      UPDATE finished_output
      SET batch_id = ?, grade_id = ?, lot_number = ?, out_date = ?,
          quantity_bags = ?, net_weight_kg = ?, unit_cost = ?, tax_percentage = ?
      WHERE output_id = ?
    `, [
      batch_id !== undefined ? Number(batch_id) : existing.batch_id,
      grade_id !== undefined ? Number(grade_id) : existing.grade_id,
      lot_number?.trim() || existing.lot_number,
      out_date || existing.out_date,
      bags,
      weight,
      unit_cost !== undefined ? parseFloat(unit_cost) : existing.unit_cost,
      tax_percentage !== undefined ? parseFloat(tax_percentage) : existing.tax_percentage,
      id
    ]);

    const updated = await getOne(`
      SELECT fo.*, tg.grade_name, tg.description AS grade_description, pb.batch_code, pb.prod_date
      FROM finished_output fo
      JOIN tea_grade tg ON fo.grade_id = tg.grade_id
      JOIN production_batch pb ON fo.batch_id = pb.batch_id
      WHERE fo.output_id = ?
    `, [id]);

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE finished output
router.delete('/:id', requireAuth, requireRole(...GRADING_ROLES), async (req, res) => {
  try {
    const { id } = req.params;
    await execute(`DELETE FROM finished_output WHERE output_id = ?`, [id]);
    res.json({ message: 'Finished output record deleted', id: Number(id) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Packaging-scoped endpoints backed by finished_output (enforces Packaging Officer CRUD without grading write access)
router.post('/packaging', requireAuth, requireRole(...PACKAGING_ROLES), async (req, res) => {
  try {
    const { batch_id, grade_id, lot_number, out_date, quantity_bags, net_weight_kg, unit_cost = 1650, tax_percentage = 8.0 } = req.body;
    const lotNo = lot_number || `PKG-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    const date = out_date || new Date().toISOString().slice(0, 10);
    const bags = parseInt(quantity_bags, 10) || 1;
    const weight = parseFloat(net_weight_kg) || (bags * 50);

    const capCheck = await validateBatchGradingCapacity(batch_id, weight);
    if (!capCheck.ok) {
      return res.status(capCheck.status).json({ error: capCheck.error });
    }
    const result = await execute(
      `INSERT INTO finished_output (batch_id, grade_id, lot_number, out_date, quantity_bags, net_weight_kg, unit_cost, tax_percentage)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [batch_id, grade_id, lotNo, date, bags, weight, parseFloat(unit_cost) || 0, parseFloat(tax_percentage) || 8.0]
    );
    const created = await getOne(`
      SELECT fo.*, tg.grade_name, tg.description AS grade_description, pb.batch_code, pb.prod_date
      FROM finished_output fo
      JOIN tea_grade tg ON fo.grade_id = tg.grade_id
      JOIN production_batch pb ON fo.batch_id = pb.batch_id
      WHERE fo.output_id = ?
    `, [result.lastInsertRowid]);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/packaging/:id', requireAuth, requireRole(...PACKAGING_ROLES), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await getOne(`SELECT * FROM finished_output WHERE output_id = ?`, [id]);
    if (!existing) return res.status(404).json({ error: 'Packaging lot not found.' });
    const { batch_id, grade_id, lot_number, out_date, quantity_bags, net_weight_kg, unit_cost, tax_percentage } = req.body || {};
    const targetBatchId = batch_id !== undefined ? Number(batch_id) : Number(existing.batch_id);
    const bags = quantity_bags !== undefined ? (parseInt(quantity_bags, 10) || 1) : existing.quantity_bags;
    const weight = net_weight_kg !== undefined ? parseFloat(net_weight_kg) : existing.net_weight_kg;

    const capCheck = await validateBatchGradingCapacity(targetBatchId, weight, id);
    if (!capCheck.ok) {
      return res.status(capCheck.status).json({ error: capCheck.error });
    }
    await execute(`
      UPDATE finished_output
      SET batch_id = ?, grade_id = ?, lot_number = ?, out_date = ?, quantity_bags = ?, net_weight_kg = ?, unit_cost = ?, tax_percentage = ?
      WHERE output_id = ?
    `, [
      batch_id !== undefined ? Number(batch_id) : existing.batch_id,
      grade_id !== undefined ? Number(grade_id) : existing.grade_id,
      lot_number?.trim() || existing.lot_number,
      out_date || existing.out_date,
      bags,
      weight,
      unit_cost !== undefined ? parseFloat(unit_cost) : existing.unit_cost,
      tax_percentage !== undefined ? parseFloat(tax_percentage) : existing.tax_percentage,
      id
    ]);
    const updated = await getOne(`
      SELECT fo.*, tg.grade_name, tg.description AS grade_description, pb.batch_code, pb.prod_date
      FROM finished_output fo
      JOIN tea_grade tg ON fo.grade_id = tg.grade_id
      JOIN production_batch pb ON fo.batch_id = pb.batch_id
      WHERE fo.output_id = ?
    `, [id]);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/packaging/:id', requireAuth, requireRole(...PACKAGING_ROLES), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const result = await execute(`DELETE FROM finished_output WHERE output_id = ?`, [id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Packaging lot not found.' });
    res.json({ message: 'Packaging lot deleted successfully', id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET tea grades
router.get('/grades', requireAuth, async (req, res) => {
  try {
    const grades = await query(`
      SELECT 
        tg.*,
        COALESCE(SUM(fo.quantity_bags), 0) AS total_bags,
        COALESCE(SUM(fo.net_weight_kg), 0) AS total_weight_kg
      FROM tea_grade tg
      LEFT JOIN finished_output fo ON tg.grade_id = fo.grade_id
      GROUP BY tg.grade_id
      ORDER BY tg.grade_id ASC
    `);
    res.json(grades);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create tea grade
router.post('/grades', requireAuth, requireRole('Administrator', 'Factory Manager', 'Grading Officer'), async (req, res) => {
  try {
    const { grade_name, description = null } = req.body || {};
    if (!grade_name?.trim()) {
      return res.status(400).json({ error: 'Grade name is required.' });
    }
    const existing = await getOne('SELECT grade_id FROM tea_grade WHERE LOWER(grade_name) = LOWER(?)', [grade_name.trim()]);
    if (existing) {
      return res.status(409).json({ error: `Tea grade "${grade_name.trim()}" already exists.` });
    }
    const result = await execute(
      'INSERT INTO tea_grade (grade_name, description) VALUES (?, ?)',
      [grade_name.trim(), description?.trim() || null]
    );
    const created = await getOne('SELECT *, 0 AS total_bags, 0 AS total_weight_kg FROM tea_grade WHERE grade_id = ?', [result.lastInsertRowid]);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update tea grade
router.put('/grades/:id', requireAuth, requireRole('Administrator', 'Factory Manager', 'Grading Officer'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { grade_name, description = null } = req.body || {};
    if (!grade_name?.trim()) {
      return res.status(400).json({ error: 'Grade name is required.' });
    }
    const dup = await getOne('SELECT grade_id FROM tea_grade WHERE LOWER(grade_name) = LOWER(?) AND grade_id != ?', [grade_name.trim(), id]);
    if (dup) {
      return res.status(409).json({ error: `Tea grade "${grade_name.trim()}" already exists.` });
    }
    const result = await execute(
      'UPDATE tea_grade SET grade_name = ?, description = ? WHERE grade_id = ?',
      [grade_name.trim(), description?.trim() || null, id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Tea grade not found.' });
    const updated = await getOne(`
      SELECT tg.*, COALESCE(SUM(fo.quantity_bags), 0) AS total_bags, COALESCE(SUM(fo.net_weight_kg), 0) AS total_weight_kg
      FROM tea_grade tg
      LEFT JOIN finished_output fo ON tg.grade_id = fo.grade_id
      WHERE tg.grade_id = ?
      GROUP BY tg.grade_id
    `, [id]);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE tea grade
router.delete('/grades/:id', requireAuth, requireRole('Administrator', 'Factory Manager', 'Grading Officer'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const result = await execute('DELETE FROM tea_grade WHERE grade_id = ?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Tea grade not found.' });
    res.json({ message: 'Tea grade deleted successfully', id });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.code === 'ER_ROW_IS_REFERENCED') {
      return res.status(409).json({ error: 'Cannot delete tea grade: finished tea lots reference this grade.' });
    }
    res.status(500).json({ error: err.message });
  }
});

export default router;
