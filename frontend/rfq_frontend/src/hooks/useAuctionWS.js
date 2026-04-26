import { useEffect, useRef, useState, useCallback } from 'react';

function wsUrlFor(auctionId) {
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://127.0.0.1:8000/ws/auction/${auctionId}/`;
}

export default function useAuctionWS(auctionId, options = {}) {
  const { onInit, onUpdate, autoReconnect = true, maxRetries = 10 } = options;

  const wsRef = useRef(null);
  const retryRef = useRef(0);
  const timeoutRef = useRef(null);
  const closedByUserRef = useRef(false);

  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);
  const [serverTimeOffsetMs, setServerTimeOffsetMs] = useState(0);
  const [lastMsg, setLastMsg] = useState(null);
  const [reconnectCount, setReconnectCount] = useState(0);

  const clearRetry = () => {
    retryRef.current = 0;
    if (timeoutRef.current) { clearTimeout(timeoutRef.current); timeoutRef.current = null; }
  };

  const connect = useCallback(() => {
    if (!auctionId) return;
    closedByUserRef.current = false;
    const url = wsUrlFor(auctionId);
    console.log(`[WS] Connecting to: ${url}`);
    try {
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log(`[WS] Connected to ${url}`);
        setConnected(true);
        setError(null);
        setReconnectCount(retryRef.current);
        clearRetry();
      };

      ws.onmessage = (e) => {
        console.log(`[WS] Raw message received:`, e.data);
        let msg = null;
        try {
          msg = JSON.parse(e.data);
        } catch (err) {
          console.warn(`[WS] Failed to parse message:`, e.data);
          setLastMsg({ raw: e.data });
          return;
        }

        console.log(`[WS] Parsed message:`, msg);

        if (msg && msg.status) msg.status = String(msg.status).toUpperCase();

        setLastMsg(msg);

        if (msg && msg.error) {
          console.error(`[WS] Server error:`, msg.error);
          setError(msg.error);
          try { ws.close(); } catch (err) {}
          return;
        }

        if (msg && msg.event === 'INIT') {
          console.log(`[WS] INIT event received:`, msg);
          if (msg.server_time) {
            const serverMs = Date.parse(msg.server_time);
            if (!Number.isNaN(serverMs)) {
              setServerTimeOffsetMs(serverMs - Date.now());
            }
          }
          onInit && onInit(msg);
        }

        if (msg && msg.event === 'BID_UPDATE') {
          console.log(`[WS] BID_UPDATE received — calling onUpdate:`, msg);
          onUpdate && onUpdate(msg);
        }
      };

      ws.onerror = (e) => {
        console.error(`[WS] WebSocket error:`, e);
        setError('WebSocket error');
      };

      ws.onclose = (ev) => {
        console.warn(`[WS] Connection closed. Code: ${ev.code}, Reason: ${ev.reason}, Clean: ${ev.wasClean}`);
        setConnected(false);
        wsRef.current = null;
        if (closedByUserRef.current) return;

        if (!autoReconnect) return;
        const retry = Math.min(maxRetries, (retryRef.current || 0) + 1);
        retryRef.current = retry;
        setReconnectCount(retry);
        const delay = Math.min(30000, 1000 * Math.pow(2, retry - 1));
        console.log(`[WS] Reconnecting in ${delay}ms (attempt ${retry})`);
        timeoutRef.current = setTimeout(() => connect(), delay);
      };

    } catch (err) {
      console.error(`[WS] Failed to create WebSocket:`, err);
      setError(err.message || String(err));
    }
  }, [auctionId, onInit, onUpdate, autoReconnect, maxRetries]);

  useEffect(() => {
    connect();
    return () => {
      closedByUserRef.current = true;
      if (timeoutRef.current) { clearTimeout(timeoutRef.current); timeoutRef.current = null; }
      if (wsRef.current) {
        try { wsRef.current.close(); } catch (e) {}
        wsRef.current = null;
      }
    };
  }, [connect]);

  const close = useCallback(() => {
    closedByUserRef.current = true;
    if (timeoutRef.current) { clearTimeout(timeoutRef.current); timeoutRef.current = null; }
    if (wsRef.current) {
      try { wsRef.current.close(); } catch (e) {}
      wsRef.current = null;
    }
    setConnected(false);
  }, []);

  return { connected, error, serverTimeOffsetMs, lastMsg, reconnectCount, close };
}   