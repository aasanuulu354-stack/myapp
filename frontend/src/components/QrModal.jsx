export default function QrModal({ open, onClose, user, onPayQr, onCopy }) {
  if (!open) return null;

  const size = 180;
  const cells = 15;
  const step = size / cells;
  const rects = [];
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      if ((r < 4 && c < 4) || (r < 4 && c >= cells - 4) || (r >= cells - 4 && c < 4)) continue;
      const hash = Math.sin((r * 31 + c * 17 + 4219) * 12.9898) * 43758.5453;
      if (hash - Math.floor(hash) > 0.48) {
        rects.push(
          <rect key={`${r}-${c}`} x={c * step + 1} y={r * step + 1} width={step - 2} height={step - 2} rx="2" fill="#0b1220" />
        );
      }
    }
  }

  const finder = (x, y) => (
    <g>
      <rect x={x} y={y} width={step * 3.5} height={step * 3.5} rx="6" fill="none" stroke="#009d65" strokeWidth="5" />
      <rect x={x + step * 0.9} y={y + step * 0.9} width={step * 1.7} height={step * 1.7} rx="3" fill="#0b1220" />
    </g>
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <button className="modal-close" onClick={onClose} aria-label="Жабуу">✕</button>
        <div className="qr-box">
          <h2>Bizbank QR</h2>
          <p className="muted">Акча алуу үчүн көрсөтүңүз же дүкөндө 5% кэшбэк менен төлөңүз</p>
          <div className="qr-frame">
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
              {finder(4, 4)}
              {finder(size - step * 3.5 - 4, 4)}
              {finder(4, size - step * 3.5 - 4)}
              {rects}
            </svg>
          </div>
          <div style={{ fontWeight: 700 }}>{user?.full_name} · {user?.phone}</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, width: '100%', marginTop: 6 }}>
            <button className="btn-secondary" onClick={onCopy}>Шилтемени көчүрүү</button>
            <button className="btn-primary" onClick={onPayQr}>QR төлөм (250 сом)</button>
          </div>
        </div>
      </div>
    </div>
  );
}
