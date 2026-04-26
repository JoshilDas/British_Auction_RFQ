const BASE = '/api';

function getToken() {
  return localStorage.getItem('token');
}

async function request(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers['Authorization'] = `Token ${token}`;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  // Try to parse JSON, but handle empty responses gracefully
  let data = null;
  try {
    data = await res.json();
  } catch (e) {
    data = null;
  }

  if (!res.ok) {
    // Prefer common error fields
    const msg = (data && (data.detail || data.message || data.error)) || res.statusText || 'Request failed';
    throw new Error(msg);
  }

  // If backend wraps responses in { success, data } keep compatibility
  if (data && typeof data === 'object' && Object.prototype.hasOwnProperty.call(data, 'success') && data.success && Object.prototype.hasOwnProperty.call(data, 'data')) {
    return data.data;
  }

  return data;
}

function normalizeAuctionObj(a) {
  if (!a || typeof a !== 'object') return a;
  if (a.status) a.status = String(a.status).toUpperCase();
  return a;
}

export const api = {
  get:    (path)        => request('GET',    path),
  post:   (path, body)  => request('POST',   path, body),
  put:    (path, body)  => request('PUT',    path, body),
  patch:  (path, body)  => request('PATCH',  path, body),
  del:    (path)        => request('DELETE', path),

  
  login:        (creds)     => request('POST', '/auth/login/', creds),
  register:     (data)      => request('POST', '/auth/register/', data),
  
  me:            ()         => request('GET', '/auth/user/'),

  
  getAuctions:  ()          => request('GET',  '/auctions/'),
  createAuction:(data)      => request('POST', '/auctions/', data),
  getAuction:   (id)        => request('GET',  `/auctions/${id}/`).then(normalizeAuctionObj),
  getAuctions:  ()          => request('GET',  '/auctions/').then(list => Array.isArray(list) ? list.map(normalizeAuctionObj) : list),
  updateAuction:(id, data)  => request('PUT',  `/auctions/${id}/`, data),
  partialAuction:(id, data) => request('PATCH',`/auctions/${id}/`, data),
  deleteAuction:(id)        => request('DELETE',`/auctions/${id}/`),
  activateAuction:(id)      => request('POST', `/auctions/${id}/activate/`),
  
  placeBid:     (id, data)  => request('POST', `/auctions/${id}/bids/`, data),
};


export function createAuctionWS(auctionId, onMessage) {
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  const host  = window.location.host;
  let ws, retryTimer;

  function connect() {
    ws = new WebSocket(`${proto}://127.0.0.1:8000/ws/auction/${auctionId}/`);
    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (msg && msg.status) msg.status = String(msg.status).toUpperCase();
        if (msg && msg.bid_close_time) msg.bid_close_time = msg.bid_close_time;
        onMessage(msg);
      } catch (err) {
        
        onMessage(e.data);
      }
    };
    ws.onclose   = () => { retryTimer = setTimeout(connect, 3000); };
    ws.onerror   = () => ws.close();
  }

  connect();

  return () => {
    clearTimeout(retryTimer);
    ws && ws.close();
  };
}
