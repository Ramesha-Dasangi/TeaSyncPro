import express from 'express';
import { query, getOne, execute } from '../config/dbAdapter.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();
const BATCH_WRITE_ROLES = ['Factory Manager'];
const STAGE_LOG_ROLES = ['Administrator', 'Factory Manager', 'Withering Officer', 'Rolling Officer', 'Aeration Officer', 'Drying Officer'];
const STAGE_ROLE_LOCKS = {
  'Withering Officer': 1,
  'Rolling Officer': 2,
  'Aeration Officer': 3,
  'Drying Officer': 4
};

// GET all production batches with stage logs summary
router.get('/', requireAuth, async (req, res) => {
  try {
    const batches = await query(`
      SELECT 
        b.*,
        COUNT(l.stage_log_id) AS logged_stages,
        COALESCE(SUM(l.output_weight), b.input_qty) AS current_output
      FROM production_batch b
      LEFT JOIN production_stage_log l ON b.batch_id = l.batch_id
      GROUP BY b.batch_id
      ORDER BY b.batch_id DESC
    `);
    res.json(batches);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET single batch with full logs
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const batch = await getOne(`SELECT * FROM production_batch WHERE batch_id = ?`, [req.params.id]);
    if (!batch) return res.status(404).json({ error: 'Batch not found' });

    const logs = await query(`
      SELECT 
        l.*,
        s.stage_name,
        s.stage_no
      FROM production_stage_log l
      JOIN production_stage s ON l.stage_id = s.stage_id
      WHERE l.batch_id = ?
      ORDER BY s.stage_no ASC
    `, [req.params.id]);

    res.json({ ...batch, logs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** Recomputes cumulative stage wastage and auto-completes batch when Drying (stage 4) finishes. */
async function syncBatchProgressFromStages(batchId) {
  if (!batchId) return;
  const agg = await getOne(`
    SELECT COALESCE(SUM(weight_loss), 0) AS total_loss,
           MAX(CASE WHEN stage_id = 4 AND output_weight > 0 AND end_time IS NOT NULL THEN 1 ELSE 0 END) AS drying_completed
    FROM production_stage_log
    WHERE batch_id = ?
  `, [batchId]);
  const totalLoss = Number(agg?.total_loss || 0);
  if (agg?.drying_completed) {
    await execute(
      `UPDATE production_batch SET wastage_qty = ?, batch_status = 'Completed' WHERE batch_id = ?`,
      [totalLoss, batchId]
    );
  } else {
    await execute(
      `UPDATE production_batch SET wastage_qty = ? WHERE batch_id = ?`,
      [totalLoss, batchId]
    );
  }
}

// POST new production batch
router.post('/', requireAuth, requireRole(...BATCH_WRITE_ROLES), async (req, res) => {
  try {
    const {
      batch_code,
      prod_date,
      input_qty,
      wastage_qty = 0,
      batch_status = 'In Progress',
      collection_ids = []
    } = req.body;

    const code = batch_code || `BATCH-${new Date().toISOString().slice(0, 7)}-${Date.now().toString().slice(-3)}`;
    const date = prod_date || new Date().toISOString().slice(0, 10);
    const qty = parseFloat(input_qty) || 0;
    const waste = parseFloat(wastage_qty) || 0;

    const result = await execute(`
      INSERT INTO production_batch (batch_code, prod_date, input_qty, wastage_qty, batch_status)
      VALUES (?, ?, ?, ?, ?)
    `, [code, date, qty, waste, batch_status]);

    const newBatchId = result.lastInsertRowid;
    const validIds = Array.isArray(collection_ids)
      ? collection_ids.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0)
      : [];
    if (validIds.length > 0) {
      const placeholders = validIds.map(() => '?').join(', ');
      await execute(
        `UPDATE tea_collection SET batch_id = ? WHERE collection_id IN (${placeholders}) AND batch_id IS NULL`,
        [newBatchId, ...validIds]
      );
    }

    const newBatch = await getOne(`SELECT * FROM production_batch WHERE batch_id = ?`, [newBatchId]);
    res.status(201).json(newBatch);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update production batch
router.put('/:id', requireAuth, requireRole(...BATCH_WRITE_ROLES), async (req, res) => {
  try {
    const { id } = req.params;
    const { batch_status, wastage_qty, input_qty } = req.body;

    await execute(`
      UPDATE production_batch
      SET batch_status = COALESCE(?, batch_status),
          wastage_qty = COALESCE(?, wastage_qty),
          input_qty = COALESCE(?, input_qty)
      WHERE batch_id = ?
    `, [batch_status, wastage_qty, input_qty, id]);

    const updated = await getOne(`SELECT * FROM production_batch WHERE batch_id = ?`, [id]);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE production batch
router.delete('/:id', requireAuth, requireRole(...BATCH_WRITE_ROLES), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const result = await execute(`DELETE FROM production_batch WHERE batch_id = ?`, [id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Production batch not found.' });
    res.json({ message: 'Production batch deleted successfully', id });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.code === 'ER_ROW_IS_REFERENCED') {
      return res.status(409).json({ error: 'Cannot delete batch: stage logs, collections, or graded lots reference this batch.' });
    }
    res.status(500).json({ error: err.message });
  }
});

// GET all production stage logs
router.get('/logs/all', requireAuth, async (req, res) => {
  try {
    const logs = await query(`
      SELECT 
        l.*,
        b.batch_code,
        s.stage_name,
        s.stage_no
      FROM production_stage_log l
      JOIN production_batch b ON l.batch_id = b.batch_id
      JOIN production_stage s ON l.stage_id = s.stage_id
      ORDER BY l.stage_log_id DESC
    `);
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST production stage log
router.post('/logs', requireAuth, requireRole(...STAGE_LOG_ROLES), async (req, res) => {
  try {
    const {
      batch_id,
      stage_id,
      machine_no,
      input_weight,
      output_weight,
      temperature_celsius = null,
      start_time = null,
      end_time = null
    } = req.body;

    const requiredStage = STAGE_ROLE_LOCKS[req.user?.role];
    if (requiredStage && Number(stage_id) !== requiredStage) {
      return res.status(403).json({ error: `${req.user.role} may only create stage ${requiredStage} logs.` });
    }

    const inWeight = parseFloat(input_weight) || 0;
    const outWeight = parseFloat(output_weight) || 0;
    const loss = Math.max(0, inWeight - outWeight);

    const result = await execute(`
      INSERT INTO production_stage_log (
        batch_id, stage_id, machine_no, input_weight, output_weight,
        weight_loss, temperature_celsius, start_time, end_time
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [batch_id, stage_id, machine_no, inWeight, outWeight, loss, temperature_celsius, start_time, end_time]);

    await syncBatchProgressFromStages(Number(batch_id));

    const newLog = await getOne(`
      SELECT 
        l.*,
        b.batch_code,
        s.stage_name,
        s.stage_no
      FROM production_stage_log l
      JOIN production_batch b ON l.batch_id = b.batch_id
      JOIN production_stage s ON l.stage_id = s.stage_id
      WHERE l.stage_log_id = ?
    `, [result.lastInsertRowid]);

    res.status(201).json(newLog);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update production stage log
router.put('/logs/:id', requireAuth, requireRole(...STAGE_LOG_ROLES), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await getOne(`SELECT * FROM production_stage_log WHERE stage_log_id = ?`, [id]);
    if (!existing) return res.status(404).json({ error: 'Stage log not found.' });

    const requiredStage = STAGE_ROLE_LOCKS[req.user?.role];
    if (requiredStage && Number(existing.stage_id) !== requiredStage) {
      return res.status(403).json({ error: `${req.user.role} may only update stage ${requiredStage} logs.` });
    }

    const {
      batch_id,
      machine_no,
      input_weight,
      output_weight,
      temperature_celsius,
      start_time,
      end_time
    } = req.body || {};

    const inWeight = input_weight !== undefined ? (parseFloat(input_weight) || 0) : (parseFloat(existing.input_weight) || 0);
    const outWeight = output_weight !== undefined ? (parseFloat(output_weight) || 0) : (parseFloat(existing.output_weight) || 0);
    const loss = Math.max(0, inWeight - outWeight);

    await execute(`
      UPDATE production_stage_log
      SET batch_id = ?, machine_no = ?, input_weight = ?, output_weight = ?,
          weight_loss = ?, temperature_celsius = ?, start_time = ?, end_time = ?
      WHERE stage_log_id = ?
    `, [
      batch_id !== undefined ? Number(batch_id) : existing.batch_id,
      machine_no ?? existing.machine_no,
      inWeight,
      outWeight,
      loss,
      temperature_celsius !== undefined ? (temperature_celsius === null ? null : parseFloat(temperature_celsius)) : existing.temperature_celsius,
      start_time !== undefined ? start_time : existing.start_time,
      end_time !== undefined ? end_time : existing.end_time,
      id
    ]);

    const targetBatchId = batch_id !== undefined ? Number(batch_id) : Number(existing.batch_id);
    await syncBatchProgressFromStages(targetBatchId);
    if (Number(existing.batch_id) !== targetBatchId) {
      await syncBatchProgressFromStages(Number(existing.batch_id));
    }

    const updatedLog = await getOne(`
      SELECT
        l.*,
        b.batch_code,
        s.stage_name,
        s.stage_no
      FROM production_stage_log l
      JOIN production_batch b ON l.batch_id = b.batch_id
      JOIN production_stage s ON l.stage_id = s.stage_id
      WHERE l.stage_log_id = ?
    `, [id]);

    res.json(updatedLog);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE production stage log
router.delete('/logs/:id', requireAuth, requireRole(...STAGE_LOG_ROLES), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await getOne(`SELECT * FROM production_stage_log WHERE stage_log_id = ?`, [id]);
    if (!existing) return res.status(404).json({ error: 'Stage log not found.' });

    const requiredStage = STAGE_ROLE_LOCKS[req.user?.role];
    if (requiredStage && Number(existing.stage_id) !== requiredStage) {
      return res.status(403).json({ error: `${req.user.role} may only delete stage ${requiredStage} logs.` });
    }

    await execute(`DELETE FROM production_stage_log WHERE stage_log_id = ?`, [id]);
    await syncBatchProgressFromStages(Number(existing.batch_id));
    res.json({ message: 'Stage log deleted successfully', id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET stages list
router.get('/meta/stages', requireAuth, async (req, res) => {
  try {
    const stages = await query(`SELECT * FROM production_stage ORDER BY stage_no ASC`);
    res.json(stages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
