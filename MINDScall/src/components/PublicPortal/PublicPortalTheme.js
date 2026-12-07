import axios from 'axios';

export const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

export const PORTAL_COLORS = {
  green: '#176B45',
  deepGreen: '#104B34',
  white: '#FFFFFF',
  lightBg: '#F5F8F6',
  softGreenTint: '#EAF3ED',
  border: '#E1E9E3',
  textPrimary: '#1E3027',
  textSecondary: '#68776E',
};

export const formatPublicDate = (dateStr) => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
};

export const openPublicSecureFile = async (endpointPath, filename = 'document.pdf', mode = 'view') => {
  const res = await axios.get(`${API_BASE}${endpointPath}`, {
    params: { mode },
  });
  const data = res.data?.data || {};
  if (data.storageProvider === 's3' && data.url) {
    if (mode === 'view') {
      window.open(data.url, '_blank', 'noopener,noreferrer');
    } else {
      const link = document.createElement('a');
      link.href = data.url;
      link.download = filename;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
    return;
  }

  // Local fallback stream
  const streamRes = await axios.get(`${API_BASE}${endpointPath}`, {
    params: { mode, stream: 'true' },
    responseType: 'blob',
  });
  const blobUrl = URL.createObjectURL(new Blob([streamRes.data], { type: streamRes.headers['content-type'] || 'application/pdf' }));
  if (mode === 'view') {
    window.open(blobUrl, '_blank', 'noopener,noreferrer');
  } else {
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
};
