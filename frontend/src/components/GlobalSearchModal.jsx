import { useEffect, useRef, useState } from 'react';
import { fmtMoney } from '../api';

const SECTIONS = [
  { tab: 'home', icon: '🏠', title: 'Башкы бет', sub: 'Баланс, карталар жана курс' },
  { tab: 'transfers', icon: '↗️', title: 'Которуулар', sub: 'Телефон, карта, өз эсептер' },
  { tab: 'payments', icon: '💳', title: 'Төлөмдөр', sub: 'Ошэлектро, байланыш, салык, ОСАГО' },
  { tab: 'cards', icon: '💎', title: 'Virtual Visa & Карталар', sub: 'Онлайн төлөм, лимит, реквизиттер' },
  { tab: 'history', icon: '📊', title: 'Тарых & Аналитика', sub: 'Киреше жана чыгаша' },
  { tab: 'services', icon: '📈', title: 'Кызматтар', sub: 'Депозит 16%, кредит, Копилка' },
  { tab: 'profile', icon: '👤', title: 'Профиль & Коопсуздук', sub: 'Аты-жөнү, ИНН, пароль, 2FA, PIN' },
  { tab: 'bio', icon: '📖', title: 'Сайтты түзгөн адамдын өмүр баяны', sub: 'Асан уулу Акжол · Банктын тарыхы · ОшТУ' },
];

export default function GlobalSearchModal({ open, onClose, data, onNavigate, onPayProvider, onSelectContact, onSelectTx }) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  if (!open) return null;
  const q = query.trim().toLowerCase();

  const matchedSections = SECTIONS.filter((s) => !q || s.title.toLowerCase().includes(q) || s.sub.toLowerCase().includes(q)).slice(0, 4);
  const matchedProviders = (data?.providers || []).filter((p) => !q || p.name.toLowerCase().includes(q)).slice(0, q ? 6 : 4);
  const matchedContacts = (data?.favorites || []).filter((c) => q && (c.name.toLowerCase().includes(q) || c.phone.includes(q)));
  const matchedTxs = (data?.transactions || []).filter((t) => q && (t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q))).slice(0, 5);

  const nothing = !matchedSections.length && !matchedProviders.length && !matchedContacts.length && !matchedTxs.length;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="search-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Издөө">
        <div className="search-modal-head">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Кызмат, Ошэлектро, контакт же бөлүм издөө..."
          />
          <button className="modal-close-inline" onClick={onClose}>Esc</button>
        </div>

        <div className="search-modal-results">
          {matchedSections.length > 0 && (
            <>
              <div className="search-group-label">Бөлүмдөр</div>
              {matchedSections.map((s) => (
                <button key={s.tab} className="search-result-item" onClick={() => { onClose(); onNavigate(s.tab); }}>
                  <span className="sr-icon">{s.icon}</span>
                  <span><div className="sr-title">{s.title}</div><div className="sr-sub">{s.sub}</div></span>
                </button>
              ))}
            </>
          )}

          {matchedProviders.length > 0 && (
            <>
              <div className="search-group-label">Төлөмдөр жана кызматтар</div>
              {matchedProviders.map((p) => (
                <button key={p.id} className="search-result-item" onClick={() => { onClose(); onPayProvider(p); }}>
                  <span className="sr-icon" style={{ background: p.bg }}>{p.icon}</span>
                  <span><div className="sr-title">{p.name}</div><div className="sr-sub">Комиссия {p.fee}</div></span>
                </button>
              ))}
            </>
          )}

          {matchedContacts.length > 0 && (
            <>
              <div className="search-group-label">Контакттар</div>
              {matchedContacts.map((c) => (
                <button key={c.phone} className="search-result-item" onClick={() => { onClose(); onSelectContact(c); }}>
                  <span className="sr-icon" style={{ background: c.color, color: '#fff', fontWeight: 700, fontSize: '0.82rem' }}>{c.initials}</span>
                  <span><div className="sr-title">{c.name}</div><div className="sr-sub">{c.phone} · {c.bank}</div></span>
                </button>
              ))}
            </>
          )}

          {matchedTxs.length > 0 && (
            <>
              <div className="search-group-label">Операциялар</div>
              {matchedTxs.map((t) => (
                <button key={t.id} className="search-result-item" onClick={() => { onClose(); onSelectTx(t); }}>
                  <span className="sr-icon" style={{ background: t.bg }}>{t.icon}</span>
                  <span><div className="sr-title">{t.title}</div><div className="sr-sub">{t.created_at} · {fmtMoney(t.amount, t.currency)}</div></span>
                </button>
              ))}
            </>
          )}

          {nothing && <p className="muted" style={{ padding: 20, textAlign: 'center' }}>«{query}» боюнча эч нерсе табылган жок</p>}
        </div>
      </div>
    </div>
  );
}
