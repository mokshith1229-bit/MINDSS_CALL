import { create } from 'zustand';
import api from '../utils/api';

const usePresentationRecordsStore = create((set, get) => ({
  records: [],
  kpis: {
    totalPresentations: 0,
    totalPresenters: 0,
    totalHours: 0,
    pdfAttachments: 0,
    departmentBreakdown: [],
  },
  pagination: {
    total: 0,
    page: 1,
    limit: 25,
    totalPages: 1,
  },
  importBatches: [],
  loading: false,
  submitting: false,
  error: null,

  fetchRecords: async (params = {}) => {
    set({ loading: true, error: null });
    try {
      const res = await api.get('/presentation-records', { params });
      const data = res.data?.data || {};
      set({
        records: data.records || [],
        pagination: data.pagination || { total: 0, page: 1, limit: 25, totalPages: 1 },
        kpis: data.kpis || get().kpis,
        loading: false,
      });
      return data;
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to load presentation records';
      set({ error: msg, loading: false });
      throw err;
    }
  },

  fetchKPIs: async () => {
    try {
      const res = await api.get('/presentation-records/kpis');
      const kpis = res.data?.data;
      if (kpis) set({ kpis });
      return kpis;
    } catch (err) {
      console.error('Failed to fetch KPIs:', err);
      return get().kpis;
    }
  },

  createRecord: async (payload) => {
    set({ submitting: true, error: null });
    try {
      const res = await api.post('/presentation-records', payload);
      const data = res.data?.data || {};
      if (data.kpis) set({ kpis: data.kpis });
      set({ submitting: false });
      return data.record;
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to create presentation record';
      set({ submitting: false, error: msg });
      throw new Error(msg);
    }
  },

  updateRecord: async (id, payload) => {
    set({ submitting: true, error: null });
    try {
      const res = await api.put(`/presentation-records/${id}`, payload);
      const data = res.data?.data || {};
      set((state) => ({
        records: state.records.map((r) => (r._id === id ? data.record : r)),
        kpis: data.kpis || state.kpis,
        submitting: false,
      }));
      return data.record;
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to update presentation record';
      set({ submitting: false, error: msg });
      throw new Error(msg);
    }
  },

  deleteRecord: async (id) => {
    set({ submitting: true, error: null });
    try {
      const res = await api.delete(`/presentation-records/${id}`);
      const data = res.data?.data || {};
      set((state) => ({
        records: state.records.filter((r) => r._id !== id),
        kpis: data.kpis || state.kpis,
        submitting: false,
      }));
      return data;
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to delete presentation record';
      set({ submitting: false, error: msg });
      throw new Error(msg);
    }
  },

  validateBulkImport: async (rows) => {
    try {
      const res = await api.post('/presentation-records/import/validate', { rows });
      return res.data?.data;
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Validation failed';
      throw new Error(msg);
    }
  },

  bulkImport: async (formData) => {
    set({ submitting: true, error: null });
    try {
      const res = await api.post('/presentation-records/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const data = res.data?.data || {};
      if (data.kpis) set({ kpis: data.kpis });
      set({ submitting: false });
      return data;
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Bulk Excel import failed';
      set({ submitting: false, error: msg });
      throw new Error(msg);
    }
  },

  uploadPdf: async (id, file) => {
    set({ submitting: true, error: null });
    try {
      const formData = new FormData();
      formData.append('pdf', file);
      const res = await api.post(`/presentation-records/${id}/pdf`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const data = res.data?.data || {};
      set((state) => ({
        records: state.records.map((r) => (r._id === id ? data.record : r)),
        kpis: data.kpis || state.kpis,
        submitting: false,
      }));
      return data.record;
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to upload PDF';
      set({ submitting: false, error: msg });
      throw new Error(msg);
    }
  },

  deletePdf: async (id) => {
    set({ submitting: true, error: null });
    try {
      const res = await api.delete(`/presentation-records/${id}/pdf`);
      const data = res.data?.data || {};
      set((state) => ({
        records: state.records.map((r) => (r._id === id ? data.record : r)),
        kpis: data.kpis || state.kpis,
        submitting: false,
      }));
      return data.record;
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to remove PDF';
      set({ submitting: false, error: msg });
      throw new Error(msg);
    }
  },

  openOrDownloadPdf: async (record, mode = 'view') => {
    if (!record?._id || !record?.pdfFileKey) {
      throw new Error('No PDF document attached to this record');
    }
    const res = await api.get(`/presentation-records/${record._id}/pdf`, {
      params: { mode },
    });
    const data = res.data?.data || {};
    if (data.storageProvider === 's3' && data.url) {
      if (mode === 'view') {
        window.open(data.url, '_blank', 'noopener,noreferrer');
      } else {
        const link = document.createElement('a');
        link.href = data.url;
        link.download = record.pdfFileName || 'presentation.pdf';
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
      return;
    }

    // Local fallback: authenticated blob stream
    const blobRes = await api.get(`/presentation-records/${record._id}/pdf/stream`, {
      params: { mode },
      responseType: 'blob',
    });
    const blob = new Blob([blobRes.data], { type: 'application/pdf' });
    const blobUrl = URL.createObjectURL(blob);
    if (mode === 'view') {
      window.open(blobUrl, '_blank', 'noopener,noreferrer');
    } else {
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = record.pdfFileName || 'presentation.pdf';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  },

  fetchImportBatches: async () => {
    try {
      const res = await api.get('/presentation-records/import-batches');
      const batches = res.data?.data?.batches || [];
      set({ importBatches: batches });
      return batches;
    } catch (err) {
      console.error('Failed to fetch import batches:', err);
      return [];
    }
  },

  downloadImportBatchFile: async (batch) => {
    const res = await api.get(`/presentation-records/import-batches/${batch._id}/download`);
    if (res.headers['content-type']?.includes('application/json') && res.data?.data?.url) {
      const link = document.createElement('a');
      link.href = res.data.data.url;
      link.download = batch.originalFileName || 'presentations.xlsx';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    // Local binary fallback
    const blobRes = await api.get(`/presentation-records/import-batches/${batch._id}/download`, {
      responseType: 'blob',
    });
    const blobUrl = URL.createObjectURL(new Blob([blobRes.data]));
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = batch.originalFileName || 'presentations.xlsx';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  },

  deleteImportBatch: async (batchId) => {
    set({ submitting: true });
    try {
      const res = await api.delete(`/presentation-records/import-batches/${batchId}`);
      const payload = res.data?.data || {};
      set((state) => ({
        importBatches: state.importBatches.filter((b) => b._id !== batchId),
        ...(payload.kpis ? { kpis: payload.kpis } : {}),
        submitting: false,
      }));
      return payload;
    } catch (err) {
      set({ submitting: false });
      throw new Error(err.response?.data?.message || err.message || 'Failed to delete import batch');
    }
  },
}));

export default usePresentationRecordsStore;
