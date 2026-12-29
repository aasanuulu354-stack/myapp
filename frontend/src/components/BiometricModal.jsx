import { useEffect, useState } from 'react';

export default function BiometricModal({ type, open, onClose, onSuccess }) {
  const [status, setStatus] = useState('scanning'); // scanning | done

  useEffect(() => {
    if (!open) return;
    setStatus('scanning');
    const t1 = setTimeout(() => setStatus('done'), 1250);
    const t2 = setTimeout(() => onSuccess?.(), 1750);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [open, type]);

  if (!open) return null;
  const isFace = type === 'face';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card bio-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <button className="modal-close" onClick={onClose} aria-label="Жабуу">✕</button>

        <div className={`bio-scanner ${status}`}>
          {isFace ? (
            <svg viewBox="0 0 64 64" width="66" height="66" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
              <path d="M18 10h-6a4 4 0 0 0-4 4v6M46 10h6a4 4 0 0 1 4 4v6M18 54h-6a4 4 0 0 1-4-4v-6M46 54h6a4 4 0 0 0 4-4v-6" />
              <circle cx="24" cy="27" r="2.2" fill="currentColor" stroke="none" />
              <circle cx="40" cy="27" r="2.2" fill="currentColor" stroke="none" />
              <path d="M32 25v10h-3" />
              <path d="M23 41c2.5 3.5 15.5 3.5 18 0" />
            </svg>
          ) : (
            <svg viewBox="0 0 64 64" width="66" height="66" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
              <path d="M20 26a12 12 0 0 1 24 0c0 10-2 18-6 26" />
              <path d="M14 28c0-11 8-19 18-19s18 8 18 19c0 8-1 15-4 22" />
              <path d="M26 27a6 6 0 0 1 12 0c0 9-3 17-7 25" />
              <path d="M32 27c0 8-2 15-6 23" />
              <path d="M20 35c-.5 5-2 9-4 13" />
            </svg>
          )}
          {status === 'scanning' && <div className="bio-scan-line" />}
          {status === 'done' && <div className="bio-check">✓</div>}
        </div>

        <h2 style={{ marginTop: 14 }}>
          {status === 'done'
            ? 'Тастыкталды! Кирүүдө...'
            : isFace
            ? 'Face ID — бет таанылууда...'
            : 'Бармак изи текшерилүүдө...'}
        </h2>
        <p className="muted" style={{ marginTop: 6 }}>
          {isFace ? 'Камерага түз карап туруңуз' : 'Бармагыңызды сенсорго басып туруңуз'}
        </p>
        <div className="sms-honest-note" style={{ marginTop: 14, textAlign: 'left' }}>
          ℹ️ Демо биометрия сканери (чындыгында телефондун Face ID / Touch ID сенсору HTTPS WebAuthn аркылуу иштейт).
        </div>
      </div>
    </div>
  );
}
