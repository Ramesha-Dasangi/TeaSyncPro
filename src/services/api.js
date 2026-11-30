// TeaSyncPro Central API Client
// Connects React frontend directly to Node.js / MySQL REST API

const BASE_URL = '/api';
const TOKEN_KEY = 'teasync_token';

let authToken = typeof window !== 'undefined' ? window.sessionStorage.getItem(TOKEN_KEY) : null;

function emitDataChanged(action) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('teasync:data-changed', { detail: { action } }));
  }
}

export function setAuthToken(token) {
  authToken = token || null;
  if (typeof window !== 'undefined') {
    if (token) window.sessionStorage.setItem(TOKEN_KEY, token);
    else window.sessionStorage.removeItem(TOKEN_KEY);
  }
}

async function request(endpoint, options = {}) {
  try {
    const headers = {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...options.headers
    };

    const res = await fetch(`${BASE_URL}${endpoint}`, {
      ...options,
      headers
    });

    if (res.status === 401 || res.status === 403) {
      const errData = await res.json().catch(() => ({}));
      console.warn(`[API] Access denied (${res.status}) for ${endpoint}:`, errData.error || res.statusText);
      return null;
    }

    if (!res.ok) {
      throw new Error(`HTTP error! status: ${res.status}`);
    }

    return await res.json();
  } catch (err) {
    console.warn(`[API] Request failed for ${endpoint}:`, err.message);
    return null;
  }
}

async function requestStrict(endpoint, options = {}) {
  try {
    const headers = {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...options.headers
    };

    const res = await fetch(`${BASE_URL}${endpoint}`, {
      ...options,
      headers
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { __error: true, status: res.status, error: data.error || res.statusText };
    }
    return data;
  } catch (err) {
    console.warn(`[API] Network error for ${endpoint}:`, err.message);
    return { __error: true, __offline: true, error: 'Cannot reach backend API server.' };
  }
}

export const api = {
  // COLLECTIONS
  async getCollections() {
    const data = await request('/collections');
    return Array.isArray(data) ? data : [];
  },

  async createCollection(collectionData) {
    const res = await requestStrict('/collections', {
      method: 'POST',
      body: JSON.stringify(collectionData)
    });
    if (res && !res.__error) emitDataChanged('collection:create');
    return res;
  },

  async updateCollection(id, collectionData) {
    const res = await requestStrict(`/collections/${id}`, {
      method: 'PUT',
      body: JSON.stringify(collectionData)
    });
    if (res && !res.__error) emitDataChanged('collection:update');
    return res;
  },

  async deleteCollection(id) {
    const res = await requestStrict(`/collections/${id}`, {
      method: 'DELETE'
    });
    if (res && !res.__error) emitDataChanged('collection:delete');
    return res;
  },

  async verifyCollection(id, verification_status = 'Verified') {
    const res = await requestStrict(`/collections/${id}/verify`, {
      method: 'PUT',
      body: JSON.stringify({ verification_status })
    });
    if (res && !res.__error) emitDataChanged('collection:verify');
    return res;
  },

  async getSchedules() {
    const data = await request('/collections/meta/schedules');
    return Array.isArray(data) ? data : [];
  },

  async createSchedule(scheduleData) {
    const res = await requestStrict('/collections/meta/schedules', {
      method: 'POST',
      body: JSON.stringify(scheduleData)
    });
    if (res && !res.__error) emitDataChanged('schedule:create');
    return res;
  },

  async updateSchedule(id, scheduleData) {
    const res = await requestStrict(`/collections/meta/schedules/${id}`, {
      method: 'PUT',
      body: JSON.stringify(scheduleData)
    });
    if (res && !res.__error) emitDataChanged('schedule:update');
    return res;
  },

  async deleteSchedule(id) {
    const res = await requestStrict(`/collections/meta/schedules/${id}`, {
      method: 'DELETE'
    });
    if (res && !res.__error) emitDataChanged('schedule:delete');
    return res;
  },

  async getRates() {
    const data = await request('/collections/meta/rates');
    return Array.isArray(data) ? data : [];
  },

  async createRate(rateData) {
    const res = await requestStrict('/collections/meta/rates', {
      method: 'POST',
      body: JSON.stringify(rateData)
    });
    if (res && !res.__error) emitDataChanged('rate:create');
    return res;
  },

  async updateRate(id, rateData) {
    const res = await requestStrict(`/collections/meta/rates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(rateData)
    });
    if (res && !res.__error) emitDataChanged('rate:update');
    return res;
  },

  async deleteRate(id) {
    const res = await requestStrict(`/collections/meta/rates/${id}`, {
      method: 'DELETE'
    });
    if (res && !res.__error) emitDataChanged('rate:delete');
    return res;
  },

  // SUPPLIERS
  async getSuppliers() {
    const data = await request('/suppliers');
    return Array.isArray(data) ? data : [];
  },

  async createSupplier(supplierData) {
    const res = await requestStrict('/suppliers', {
      method: 'POST',
      body: JSON.stringify(supplierData)
    });
    if (res && !res.__error) emitDataChanged('supplier:create');
    return res;
  },

  async updateSupplier(id, supplierData) {
    const res = await requestStrict(`/suppliers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(supplierData)
    });
    if (res && !res.__error) emitDataChanged('supplier:update');
    return res;
  },

  async deleteSupplier(id) {
    const res = await requestStrict(`/suppliers/${id}`, {
      method: 'DELETE'
    });
    if (res && !res.__error) emitDataChanged('supplier:delete');
    return res;
  },

  // PRODUCTION BATCHES & STAGES
  async getBatches() {
    const data = await request('/batches');
    return Array.isArray(data) ? data : [];
  },

  async createBatch(batchData) {
    const res = await requestStrict('/batches', {
      method: 'POST',
      body: JSON.stringify(batchData)
    });
    if (res && !res.__error) emitDataChanged('batch:create');
    return res;
  },

  async updateBatch(id, batchData) {
    const res = await requestStrict(`/batches/${id}`, {
      method: 'PUT',
      body: JSON.stringify(batchData)
    });
    if (res && !res.__error) emitDataChanged('batch:update');
    return res;
  },

  async deleteBatch(id) {
    const res = await requestStrict(`/batches/${id}`, {
      method: 'DELETE'
    });
    if (res && !res.__error) emitDataChanged('batch:delete');
    return res;
  },

  async getStageLogs() {
    const data = await request('/batches/logs/all');
    return Array.isArray(data) ? data : [];
  },

  async createStageLog(logData) {
    const res = await requestStrict('/batches/logs', {
      method: 'POST',
      body: JSON.stringify(logData)
    });
    if (res && !res.__error) emitDataChanged('stage:create');
    return res;
  },

  async updateStageLog(id, logData) {
    const res = await requestStrict(`/batches/logs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(logData)
    });
    if (res && !res.__error) emitDataChanged('stage:update');
    return res;
  },

  async deleteStageLog(id) {
    const res = await requestStrict(`/batches/logs/${id}`, {
      method: 'DELETE'
    });
    if (res && !res.__error) emitDataChanged('stage:delete');
    return res;
  },

  async getProductionStages() {
    const data = await request('/batches/meta/stages');
    return Array.isArray(data) ? data : [];
  },

  // GRADING & PACKAGING (finished_output)
  async getFinishedOutputs() {
    const data = await request('/grading');
    return Array.isArray(data) ? data : [];
  },

  async createFinishedOutput(outputData) {
    const res = await requestStrict('/grading', {
      method: 'POST',
      body: JSON.stringify(outputData)
    });
    if (res && !res.__error) emitDataChanged('grading:create');
    return res;
  },

  async updateFinishedOutput(id, outputData) {
    const res = await requestStrict(`/grading/${id}`, {
      method: 'PUT',
      body: JSON.stringify(outputData)
    });
    if (res && !res.__error) emitDataChanged('grading:update');
    return res;
  },

  async deleteFinishedOutput(id) {
    const res = await requestStrict(`/grading/${id}`, {
      method: 'DELETE'
    });
    if (res && !res.__error) emitDataChanged('grading:delete');
    return res;
  },

  async createPackagingLot(lotData) {
    const res = await requestStrict('/grading/packaging', {
      method: 'POST',
      body: JSON.stringify(lotData)
    });
    if (res && !res.__error) emitDataChanged('packaging:create');
    return res;
  },

  async updatePackagingLot(id, lotData) {
    const res = await requestStrict(`/grading/packaging/${id}`, {
      method: 'PUT',
      body: JSON.stringify(lotData)
    });
    if (res && !res.__error) emitDataChanged('packaging:update');
    return res;
  },

  async deletePackagingLot(id) {
    const res = await requestStrict(`/grading/packaging/${id}`, {
      method: 'DELETE'
    });
    if (res && !res.__error) emitDataChanged('packaging:delete');
    return res;
  },

  async getTeaGrades() {
    const data = await request('/grading/grades');
    return Array.isArray(data) ? data : [];
  },

  async createTeaGrade(gradeData) {
    const res = await requestStrict('/grading/grades', {
      method: 'POST',
      body: JSON.stringify(gradeData)
    });
    if (res && !res.__error) emitDataChanged('grade:create');
    return res;
  },

  async updateTeaGrade(id, gradeData) {
    const res = await requestStrict(`/grading/grades/${id}`, {
      method: 'PUT',
      body: JSON.stringify(gradeData)
    });
    if (res && !res.__error) emitDataChanged('grade:update');
    return res;
  },

  async deleteTeaGrade(id) {
    const res = await requestStrict(`/grading/grades/${id}`, {
      method: 'DELETE'
    });
    if (res && !res.__error) emitDataChanged('grade:delete');
    return res;
  },

  // FINANCE & PAYMENTS
  async getSupplierPayments() {
    const data = await request('/finance/payments');
    return Array.isArray(data) ? data : [];
  },

  async createSupplierPayment(paymentData) {
    const res = await requestStrict('/finance/payments', {
      method: 'POST',
      body: JSON.stringify(paymentData)
    });
    if (res && !res.__error) emitDataChanged('payment:create');
    return res;
  },

  async updatePayment(id, paymentData) {
    const res = await requestStrict(`/finance/payments/${id}`, {
      method: 'PUT',
      body: JSON.stringify(paymentData)
    });
    if (res && !res.__error) emitDataChanged('payment:update');
    return res;
  },

  async updatePaymentStatus(id, payment_status) {
    const res = await requestStrict(`/finance/payments/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ payment_status })
    });
    if (res && !res.__error) emitDataChanged('payment:update');
    return res;
  },

  async deletePayment(id) {
    const res = await requestStrict(`/finance/payments/${id}`, {
      method: 'DELETE'
    });
    if (res && !res.__error) emitDataChanged('payment:delete');
    return res;
  },

  // EMPLOYEES & ATTENDANCE
  async getEmployees() {
    const data = await request('/employees');
    return Array.isArray(data) ? data : [];
  },

  async createEmployee(employeeData) {
    const res = await requestStrict('/employees', {
      method: 'POST',
      body: JSON.stringify(employeeData)
    });
    if (res && !res.__error) emitDataChanged('employee:create');
    return res;
  },

  async updateEmployee(id, employeeData) {
    const res = await requestStrict(`/employees/${id}`, {
      method: 'PUT',
      body: JSON.stringify(employeeData)
    });
    if (res && !res.__error) emitDataChanged('employee:update');
    return res;
  },

  async deleteEmployee(id) {
    const res = await requestStrict(`/employees/${id}`, {
      method: 'DELETE'
    });
    if (res && !res.__error) emitDataChanged('employee:delete');
    return res;
  },

  async getAttendance() {
    const data = await request('/employees/meta/attendance');
    return Array.isArray(data) ? data : [];
  },

  async markAttendance(attendanceData) {
    const res = await requestStrict('/employees/meta/attendance', {
      method: 'POST',
      body: JSON.stringify(attendanceData)
    });
    if (res && !res.__error) emitDataChanged('attendance:create');
    return res;
  },

  // SALES INVOICES
  async getSalesInvoices() {
    const data = await request('/sales');
    return Array.isArray(data) ? data : [];
  },

  async createSalesInvoice(invoiceData) {
    const res = await requestStrict('/sales', {
      method: 'POST',
      body: JSON.stringify(invoiceData)
    });
    if (res && !res.__error) emitDataChanged('sales:create');
    return res;
  },

  async updateSalesInvoiceStatus(id, payment_status) {
    const res = await requestStrict(`/sales/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ payment_status })
    });
    if (res && !res.__error) emitDataChanged('sales:update');
    return res;
  },

  // DASHBOARD SUMMARY & LIVE NOTIFICATIONS
  async getDashboardSummary() {
    return await request('/dashboard/summary');
  },

  async getNotifications() {
    return await request('/dashboard/notifications');
  },

  // AUTHENTICATION & USER MANAGEMENT
  async getUsers() {
    const data = await request('/auth/users');
    return Array.isArray(data) ? data : [];
  },

  async createUser(userData) {
    const res = await requestStrict('/auth/users', {
      method: 'POST',
      body: JSON.stringify(userData)
    });
    if (res && !res.__error) emitDataChanged('user:create');
    return res;
  },

  async updateUser(id, userData) {
    const res = await requestStrict(`/auth/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(userData)
    });
    if (res && !res.__error) emitDataChanged('user:update');
    return res;
  },

  async deleteUser(id) {
    const res = await requestStrict(`/auth/users/${id}`, {
      method: 'DELETE'
    });
    if (res && !res.__error) emitDataChanged('user:delete');
    return res;
  },

  async login(username, password) {
    try {
      const res = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (res.status === 401 || res.status === 403 || res.status === 400) {
        const err = await res.json().catch(() => ({}));
        return { error: err.error || 'Invalid username or password. Please try again.' };
      }
      if (res.status === 429) {
        return { error: 'Too many login attempts. Please try again later.' };
      }
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const data = await res.json();
      if (data?.token) setAuthToken(data.token);
      return { user: data };
    } catch (err) {
      return { error: `Authentication server unavailable (${err.message}). Please ensure the backend server & MySQL are running.` };
    }
  },

  async requestPasswordReset(username, email) {
    try {
      const res = await fetch(`${BASE_URL}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { error: data.error || 'Could not process password reset request.' };
      return data;
    } catch {
      return { error: 'Backend server is offline. Start the server to reset passwords.' };
    }
  },

  async resetPassword(username, code, newPassword) {
    try {
      const res = await fetch(`${BASE_URL}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, code, newPassword })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { error: data.error || 'Password reset failed.' };
      return data;
    } catch {
      return { error: 'Backend server is offline. Start the server to reset passwords.' };
    }
  },

  logout() {
    setAuthToken(null);
  }
};

export default api;
