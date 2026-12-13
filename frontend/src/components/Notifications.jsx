import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { API_BASE, api, getAccessToken } from '../api';
import { useAuth } from '../auth';
import { dateTime } from '../hooks';

/** Bell icon with a live notification list, fed by Socket.IO (order updates; new orders for staff). */
export default function Notifications() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [live, setLive] = useState('');
  const socketRef = useRef(null);

  useEffect(() => {
    if (!user) return undefined;
    api('/notifications').then((res) => { setItems(res.data); setUnread(res.unread); }).catch(() => {});

    const socket = io(API_BASE, { auth: (cb) => cb({ token: getAccessToken() }) });
    socketRef.current = socket;
    const push = (n) => {
      setItems((prev) => [n, ...prev].slice(0, 20));
      setUnread((u) => u + 1);
      setLive(n.message);
    };
    socket.on('notification', push);
    socket.on('order:new', (o) => push({ id: `live-${o.id}`, message: `New order #${o.id} - $${Number(o.total).toFixed(2)}`, created_at: new Date().toISOString() }));
    return () => { socket.disconnect(); };
  }, [user]);

  if (!user) return null;

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next && unread > 0) {
      setUnread(0);
      try { await api('/notifications/read-all', { method: 'PATCH' }); } catch { /* ignore */ }
    }
  };

  return (
    <div className="notif">
      <button type="button" className="btn btn-ghost" onClick={toggle} aria-expanded={open} aria-controls="notif-panel">
        Alerts{unread > 0 && <span className="count" aria-label={`${unread} unread`}>{unread}</span>}
      </button>
      <div className="sr-only" role="status" aria-live="polite">{live}</div>
      {open && (
        <div id="notif-panel" className="notif-panel">
          {items.length === 0 ? <p className="muted">No notifications yet.</p> : (
            <ul>
              {items.map((n) => (
                <li key={n.id}><span>{n.message}</span><time dateTime={n.created_at}>{dateTime(n.created_at)}</time></li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
