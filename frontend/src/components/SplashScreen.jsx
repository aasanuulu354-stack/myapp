import { useEffect, useState } from 'react';
import BizBankLogo from './BizBankLogo';

export default function SplashScreen({ onDone, duration = 2600 }) {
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
      <img src="/boz-uy-winter.jpg" alt="Кыргыздын улуттук боз үйү" className="boz-splash-img" />
      <div className="boz-splash-overlay" />

      <div className="boz-splash-content">
        <div className="boz-emblem-wrap">
          <BizBankLogo size={92} />
        </div>

        <h1 className="boz-splash-title">BizBank</h1>

        <div className="boz-loader-wrap">
          <div className="boz-loader-track">
            <div className="boz-loader-fill" style={{ width: `${progress}%` }} />
          </div>
          <div className="boz-loader-meta">
            <span>Жүктөлүүдө...</span>
            <strong>{Math.round(progress)}%</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
