import { useEffect, useState } from 'react';

export default function SplashScreen({ onDone, duration = 2700 }) {
  const [progress, setProgress] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const start = performance.now();
    let raf;
    const tick = (now) => {
      const pct = Math.min(100, ((now - start) / duration) * 100);
      setProgress(pct);
      if (pct < 100) {
        raf = requestAnimationFrame(tick);
      } else {
        setLeaving(true);
        setTimeout(() => onDone?.(), 420);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [duration, onDone]);

  return (
    <div className={`boz-splash ${leaving ? 'leaving' : ''}`} role="status" aria-label="BizBank жүктөлүүдө">
      <img src="/boz-uy-winter.jpg" alt="Кыргыздын улуттук боз үйү — кышкы көрүнүш" className="boz-splash-img" />
      <div className="boz-splash-overlay" />

      <div className="boz-splash-content">
        <div className="boz-emblem">
          <svg width="42" height="42" viewBox="0 0 24 24" fill="none">
            <text x="11" y="18" fontFamily="Manrope, Inter, Arial, sans-serif" fontSize="18" fontWeight="900" textAnchor="middle" fill="white">B</text>
            <circle cx="19" cy="6" r="2.3" fill="#F5B700" />
          </svg>
        </div>

        <h1 className="boz-splash-title">BizBank</h1>
        <p className="boz-splash-sub">Кыргызстандын заманбап санарип банкы</p>

        <div className="boz-loader-wrap">
          <div className="boz-loader-track">
            <div className="boz-loader-fill" style={{ width: `${progress}%` }} />
          </div>
          <div className="boz-loader-meta">
            <span>Жүктөлүүдө...</span>
            <strong>{Math.round(progress)}%</strong>
          </div>
        </div>

        <div className="boz-splash-author">
          Жасап чыккан: <strong>Асан уулу Акжол</strong> · Кичик-Алай · Ош
        </div>
      </div>
    </div>
  );
}
