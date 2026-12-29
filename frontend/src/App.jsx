import { useEffect, useMemo, useRef, useState } from 'react';
import { api, firstNameOf, fmtMoney, fmtNum, getToken, initialsOf, maskCard, setLastUser, setToken } from './api';
import AuthScreen from './components/AuthScreen';
import AuthorBioView from './components/AuthorBioView';
import BankCard from './components/BankCard';
import GlobalSearchModal from './components/GlobalSearchModal';
import QrModal from './components/QrModal';
import SnowCanvas from './components/SnowCanvas';
import SplashScreen from './components/SplashScreen';
import SupportDrawer from './components/SupportDrawer';

const NAV_ITEMS = [
  { id: 'home', label: 'Башкы бет', icon: '🏠' },
  { id: 'transfers', label: 'Которуулар', icon: '↗️' },
  { id: 'payments', label: 'Төлөмдөр', icon: '💳' },
  { id: 'cards', label: 'Virtual Visa', icon: '💎' },
  { id: 'history', label: 'Тарых & Чыгым', icon: '📊' },
  { id: 'services', label: 'Кызматтар', icon: '📈' },
  { id: 'profile', label: 'Профиль', icon: '👤' },
  { id: 'bio', label: 'Өмүр баяны', icon: '📖' },
];

const PAYMENT_CATS = [
  { id: 'all', label: 'Баары' },
  { id: 'utilities', label: 'Ош / Коммуналка' },
  { id: 'mobile', label: 'Байланыш' },
  { id: 'internet', label: 'Интернет' },
  { id: 'gov', label: 'Мамлекеттик / ОСАГО' },
  { id: 'other', label: 'Окуу & Саякат' },
];

const VIRTUAL_STORES = [
  { name: 'Wildberries', cat: 'Онлайн соода', icon: '🛍️', suggested: 1850 },
  { name: 'Ozon Market', cat: 'Онлайн соода', icon: '📦', suggested: 1200 },
  { name: 'Netflix / Spotify', cat: 'Жазылуу', icon: '🎬', suggested: 650 },
  { name: 'Apple App Store', cat: 'Жазылуу', icon: '🍎', suggested: 420 },
  { name: 'Glovo / Тамак', cat: 'Жеткирүү', icon: '🍔', suggested: 590 },
];

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('bizbank_theme') || 'light');
  const [snow, setSnow] = useState(true);
  const [showSplash, setShowSplash] = useState(true);
  const [loading, setLoading] = useState(true);
  const [btnLoading, setBtnLoading] = useState(false);
  const [authBioOpen, setAuthBioOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('home');
  const loaderTimerRef = useRef(null);

  const withLoader = (fn, ms = 380) => {
    clearTimeout(loaderTimerRef.current);
    setBtnLoading(true);
    loaderTimerRef.current = setTimeout(() => {
      try { fn?.(); } finally { setBtnLoading(false); }
    }, ms);
  };

  const goTab = (nextTab) => {
    withLoader(() => {
      setTab(nextTab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 340);
  };

  // UI overlays
  const [toast, setToast] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [receipt, setReceipt] = useState(null); // { tx, bonus }
  const [modal, setModal] = useState(null); // { type, payload }

  // Revealed cards
  const [revealedIds, setRevealedIds] = useState(() => new Set());

  // Transfer form
  const [tType, setTType] = useState('phone');
  const [tFromId, setTFromId] = useState('');
  const [tToId, setTToId] = useState('');
  const [tRec, setTRec] = useState('');
  const [tBank, setTBank] = useState('Bizbank');
  const [tAmount, setTAmount] = useState('');
  const [tComment, setTComment] = useState('');

  // Payments filter
  const [pCat, setPCat] = useState('all');
  const [pQuery, setPQuery] = useState('');

  // History filter
  const [hFilter, setHFilter] = useState('all');
  const [hQuery, setHQuery] = useState('');

  // Calculators
  const [depAmt, setDepAmt] = useState(100000);
  const [depMonths, setDepMonths] = useState(12);
  const [loanAmt, setLoanAmt] = useState(50000);
  const [loanMonths, setLoanMonths] = useState(12);

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    full_name: '', email: '', birth_date: '', city: 'Ош ш.', address: '', inn: '', passport_id: '',
  });

  // Converter state
  const [convCur, setConvCur] = useState('USD');
  const [convAmt, setConvAmt] = useState(100);

  const notify = (msg) => {
    setToast(msg);
    clearTimeout(notify._t);
    notify._t = setTimeout(() => setToast(''), 3200);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('bizbank_theme', theme);
  }, [theme]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && data) {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setQrOpen(false);
        setModal(null);
        setReceipt(null);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [data]);

  const syncData = (payload) => {
    setData(payload);
    if (payload?.user) {
      setLastUser(payload.user);
      setProfileForm({
        full_name: payload.user.full_name || '',
        email: payload.user.email || '',
        birth_date: payload.user.birth_date || '',
        city: payload.user.city || 'Ош ш.',
        address: payload.user.address || '',
        inn: payload.user.inn || '',
        passport_id: payload.user.passport_id || '',
      });
    }
    if (payload?.cards?.length) {
      setTFromId((prev) => (prev && payload.cards.some((c) => c.id === Number(prev)) ? prev : String(payload.cards[0].id)));
      setTToId((prev) => (prev && payload.cards.some((c) => c.id === Number(prev)) ? prev : String((payload.cards[1] || payload.cards[0]).id)));
    }
  };

  useEffect(() => {
    const tok = getToken();
    if (!tok) {
      setLoading(false);
      return;
    }
    api('/api/bootstrap')
      .then((res) => syncData(res))
      .catch(() => {
        setToken('');
        setAuthMode('pin');
      })
      .finally(() => setLoading(false));
  }, []);

  const handleAuthSuccess = (token, payload) => {
    setToken(token);
    syncData(payload);
    setTab('home');
  };

  const handleLock = () => {
    setToken('');
    setData(null);
    setAuthMode('pin');
    notify('Тиркеме PIN-код менен кулпуланды 🔒');
  };

  const handleLogout = async () => {
    try { await api('/api/auth/logout', { method: 'POST' }); } catch {}
    setToken('');
    setLastUser(null);
    setData(null);
    setAuthMode('login');
    notify('Аккаунттан чыктыңыз');
  };

  const totalKgs = useMemo(() => {
    if (!data?.cards) return 0;
    return data.cards.reduce((sum, c) => {
      if (c.currency === 'USD') return sum + c.balance * 86.7;
      if (c.currency === 'EUR') return sum + c.balance * 91.4;
      return sum + c.balance;
    }, 0);
  }, [data]);

  const unreadCount = useMemo(() => (data?.notifications || []).filter((n) => !n.is_read).length, [data]);

  const user = data?.user;
  const hidden = Boolean(user?.hide_balance);
  const kgsCards = (data?.cards || []).filter((c) => c.currency === 'KGS' && !c.frozen);

  const toggleReveal = (id) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const copyText = (text, label = 'Көчүрүлдү') => {
    navigator.clipboard?.writeText(text).catch(() => {});
    notify(`${label} ✓`);
  };

  const toggleHideBalance = async () => {
    try {
      const res = await api('/api/security', { method: 'PUT', body: JSON.stringify({ hide_balance: !user.hide_balance }) });
      syncData(res);
    } catch (e) { notify(e.message); }
  };

  // ==================== Actions ====================
  const submitTransfer = async (e) => {
    e.preventDefault();
    const amt = Number(tAmount);
    if (!amt || amt <= 0) return notify('Сумманы туура жазыңыз');
    const doSend = async () => {
      try {
        const res = await api('/api/transfers', {
          method: 'POST',
          body: JSON.stringify({
            transfer_type: tType,
            from_card_id: Number(tFromId),
            to_card_id: tType === 'own' ? Number(tToId) : null,
            recipient: tRec,
            bank: tBank,
            amount: amt,
            comment: tComment,
          }),
        });
        syncData(res.data);
        setTAmount('');
        setTComment('');
        setReceipt({ tx: res.receipt, bonus: 0 });
      } catch (err) {
        notify(err.message);
      }
    };
    if (user.two_factor && tType !== 'own' && amt >= 1000) {
      const code = String(Math.floor(1000 + Math.random() * 9000));
      setModal({ type: '2fa', payload: { code, onConfirm: doSend } });
    } else {
      await doSend();
    }
  };

  const handlePayQr = async () => {
    const card = kgsCards[0] || data.cards[0];
    if (!card) return notify('Жарактуу карта жок');
    try {
      const res = await api('/api/qr-pay', {
        method: 'POST',
        body: JSON.stringify({ card_id: card.id, merchant: 'Globus Ош (QR төлөм)', amount: 250 }),
      });
      setQrOpen(false);
      syncData(res.data);
      setReceipt({ tx: res.receipt, bonus: res.bonus_earned });
    } catch (err) { notify(err.message); }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await api('/api/profile', { method: 'PUT', body: JSON.stringify(profileForm) });
      syncData(res);
      notify('Профиль маалыматтары сакталды ✓');
    } catch (err) { notify(err.message); }
  };

  const handleAvatarFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return notify('Сүрөт файлын тандаңыз (JPG/PNG)');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        try {
          const res = await api('/api/profile', {
            method: 'PUT',
            body: JSON.stringify({ ...profileForm, avatar_url: dataUrl }),
          });
          syncData(res);
          notify('Профиль сүрөтү сакталды! ✓');
        } catch (err) { notify(err.message); }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveAvatar = async () => {
    try {
      const res = await api('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ ...profileForm, avatar_url: '' }),
      });
      syncData(res);
      notify('Сүрөт өчүрүлдү');
    } catch (err) { notify(err.message); }
  };

  const handleUpdateSec = async (patch) => {
    try {
      const res = await api('/api/security', { method: 'PUT', body: JSON.stringify(patch) });
      syncData(res);
    } catch (err) { notify(err.message); }
  };

  const secScore = user ? 55 + (user.pin_enabled ? 15 : 0) + (user.two_factor ? 20 : 0) + (user.three_ds ? 10 : 0) : 0;

  const actionLoaderEl = btnLoading && (
    <div className="action-loader" role="status" aria-label="Жүктөлүүдө">
      <div className="action-loader-card">
        <div className="loader-spinner" />
        <span>Жүктөлүүдө...</span>
      </div>
    </div>
  );

  if (showSplash || loading) {
    return (
      <>
        <SnowCanvas enabled={snow} density={80} />
        <SplashScreen duration={2700} onDone={() => setShowSplash(false)} />
      </>
    );
  }

  if (!data) {
    if (authBioOpen) {
      return (
        <div className="bio-standalone-shell">
          <SnowCanvas enabled={snow} density={55} />
          <div className="bio-standalone-inner">
            <AuthorBioView onBack={() => withLoader(() => setAuthBioOpen(false), 320)} />
          </div>
          {actionLoaderEl}
          {toast && <div className="toast">{toast}</div>}
        </div>
      );
    }
    return (
      <>
        <SnowCanvas enabled={snow} density={75} />
        <AuthScreen
          initialMode={authMode}
          onAuthSuccess={(tok, payload) => withLoader(() => handleAuthSuccess(tok, payload), 420)}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          snow={snow}
          onToggleSnow={() => setSnow((s) => !s)}
          notify={notify}
          withLoader={withLoader}
          onOpenBio={() => withLoader(() => setAuthBioOpen(true), 360)}
        />
        {actionLoaderEl}
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  // Filtered Payments & History
  const filteredProviders = data.providers.filter((p) => (pCat === 'all' || p.cat === pCat) && (!pQuery.trim() || p.name.toLowerCase().includes(pQuery.trim().toLowerCase())));
  const kgsTxs = data.transactions.filter((t) => t.currency === 'KGS');
  const incomeSum = kgsTxs.filter((t) => t.tx_type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenseSum = kgsTxs.filter((t) => t.tx_type === 'expense').reduce((s, t) => s + t.amount, 0);
  const filteredTxs = data.transactions.filter((t) => (hFilter === 'all' || t.tx_type === hFilter) && (!hQuery.trim() || t.title.toLowerCase().includes(hQuery.trim().toLowerCase()) || t.category.toLowerCase().includes(hQuery.trim().toLowerCase())));

  const catBreakdown = Object.entries(
    kgsTxs.filter((t) => t.tx_type === 'expense').reduce((acc, t) => {
      acc[t.category] = (acc[t.category] || 0) + t.amount;
      return acc;
    }, {})
  ).sort((a, b) => b[1] - a[1]);
  const catColors = ['#009d65', '#0284c7', '#f59e0b', '#ec4899', '#6366f1', '#64748b'];

  // Calculators math
  const depRate = depMonths >= 12 ? 16 : 13.5;
  const depProfit = Math.round(depAmt * (depRate / 100) * (depMonths / 12));
  const loanR = 0.219 / 12;
  const loanMonthly = Math.round((loanAmt * loanR) / (1 - Math.pow(1 + loanR, -loanMonths)));

  const pageMeta = {
    home: [`Салам, ${firstNameOf(user.full_name)}! ❄️`, `${user.city} · Баары корголгон · Кыш 2026`],
    transfers: ['Которуулар', 'Телефон, карта же өз эсептериңизге заматта'],
    payments: ['Төлөмдөр & Шаблондор', 'Ошэлектро, байланыш, салык, ОСАГО — комиссия 0%'],
    cards: ['Virtual Visa & Карталар', 'Интернет төлөм, CVV, лимиттер жана жаңы карта ачуу'],
    history: ['Тарых & Аналитика', 'Киреше жана чыгымдардын так эсеби'],
    services: ['Кызматтар & Копилка', 'Депозит 16%, онлайн кредит, максаттар жана бонус'],
    profile: ['Профиль & Коопсуздук', `${user.full_name} · ${user.iban}`],
    bio: ['Сайтты түзгөн адамдын өмүр баяны', 'Асан уулу Акжол · BizBank тарыхы · ОшТУ'],
  }[tab];

  const fromCardObj = data.cards.find((c) => c.id === Number(tFromId)) || data.cards[0];
  const transferFee = tType !== 'own' && tBank !== 'Bizbank' ? Math.round((Number(tAmount) || 0) * 0.005) : 0;

  return (
    <div className="app-shell">
      <SnowCanvas enabled={snow} density={48} />

      {/* Sidebar */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <text x="11" y="18" fontFamily="Manrope, Inter, Arial, sans-serif" fontSize="18" fontWeight="800" textAnchor="middle" fill="white">B</text>
              <circle cx="19" cy="6" r="2.3" fill="#F5B700" />
            </svg>
          </div>
          <div className="brand-text">
            <span className="brand-name">BizBank</span>
            <span className="brand-tag">Ош · Санарип банк</span>
          </div>
        </div>

        <nav className="side-nav">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              id={`nav-${item.id}`}
              className={`nav-item ${tab === item.id ? 'active' : ''}`}
              onClick={() => goTab(item.id)}
            >
              <span className="nav-emoji">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button className="qr-sidebar-btn" onClick={() => withLoader(() => setQrOpen(true), 260)}>
            <span>📱</span> QR Төлөм (5% ★)
          </button>

          <button className="profile-mini" onClick={() => goTab('profile')}>
            {user.avatar_url ? (
              <img src={user.avatar_url} alt={user.full_name} className="avatar avatar-img" />
            ) : (
              <div className="avatar">{initialsOf(user.full_name)}</div>
            )}
            <div className="profile-info">
              <div className="profile-name">{user.full_name}</div>
              <div className="profile-status">{user.tariff} ✓</div>
            </div>
          </button>
          <div className="author-credit-sidebar">
            Жасап чыккан: <strong>Асан уулу Акжол</strong>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <div className="mobile-brand">
              <div className="brand-logo sm">B</div>
              <span className="mobile-brand-name">Bizbank</span>
            </div>
            <div className="page-greeting">
              <h1>{pageMeta[0]}</h1>
              <p className="subtitle">{pageMeta[1]}</p>
            </div>
          </div>

          <div className="topbar-actions">
            <button className="search-trigger" id="globalSearchBtn" onClick={() => setSearchOpen(true)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
              <span className="search-trigger-text">Издөө...</span>
              <kbd className="search-kbd">⌘K</kbd>
            </button>
            <button className="icon-btn" onClick={() => setSnow((s) => !s)} title="Кар эффекти">
              <span style={{ opacity: snow ? 1 : 0.4 }}>❄️</span>
            </button>
            <button className="icon-btn" id="lockAppBtn" onClick={handleLock} title="Кулпулоо (PIN)">🔒</button>
            <button className="icon-btn" id="appThemeBtn" onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))} title="Караңгы/Жарык тема">
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>
            <button className="icon-btn" onClick={toggleHideBalance} title="Балансты жашыруу">👁</button>
            <button className="icon-btn notif-btn" onClick={() => setNotifOpen((o) => !o)} title="Билдирүүлөр">
              🔔
              {unreadCount > 0 && <span className="notif-dot" />}
            </button>
          </div>
        </header>

        <main className="content">
          {/* ==================== HOME ==================== */}
          {tab === 'home' && (
            <div className="tab-view active">
              {/* Osh Winter Banner + Stories */}
              <div className="stories-strip">
                <button className="story-card story-osh" onClick={() => goTab('services')}>
                  <img src="/osh-winter.jpg" alt="" className="story-osh-img" />
                  <div className="story-osh-shade" />
                  <div className="story-osh-text">
                    <strong>❄️ 16% Депозит</strong>
                    <span>Жаңы жылдык акция</span>
                  </div>
                </button>
                <button className="story-card story-green" onClick={() => goTab('cards')}>
                  <span className="story-emoji">💎</span>
                  <div><strong>Virtual Visa</strong><span>Онлайн төлөм 3% ★</span></div>
                </button>
                <button className="story-card story-gold" onClick={() => setQrOpen(true)}>
                  <span className="story-emoji">📱</span>
                  <div><strong>5% Кэшбэк</strong><span>QR төлөмдөргө</span></div>
                </button>
                <button className="story-card story-dark" onClick={() => goTab('profile')}>
                  <span className="story-emoji">🛡️</span>
                  <div><strong>Коопсуздук {secScore}%</strong><span>Профиль &amp; 2FA</span></div>
                </button>
              </div>

              <div className="home-grid">
                <div className="home-primary">
                  {/* Balance Hero */}
                  <div className="balance-hero">
                    <div className="balance-top">
                      <div>
                        <span className="balance-label">Жалпы баланс (бардык эсептер)</span>
                        <div className="balance-amount">{hidden ? '•••••••• сом' : `${fmtNum(totalKgs, 2)} сом`}</div>
                      </div>
                      <button className="bonus-chip" onClick={() => goTab('services')}>
                        <span className="bonus-star">★</span>
                        <strong>{hidden ? '•••' : fmtNum(user.bonus, 0)}</strong> бонус
                      </button>
                    </div>

                    <div className="wallet-pills">
                      <span className="wallet-pill">🇰🇬 {hidden ? '••••' : fmtNum(data.cards.filter((c) => c.currency === 'KGS').reduce((s, c) => s + c.balance, 0), 0) + ' сом'}</span>
                      <span className="wallet-pill">🇺🇸 {hidden ? '••••' : '$' + fmtNum(data.cards.filter((c) => c.currency === 'USD').reduce((s, c) => s + c.balance, 0), 2)}</span>
                      <span className="wallet-pill">📍 {user.city}</span>
                    </div>

                    <div className="quick-actions">
                      <button className="qa-btn" onClick={() => goTab('transfers')}><span className="qa-icon">↗️</span><span>Которуу</span></button>
                      <button className="qa-btn" onClick={() => setModal({ type: 'topup', payload: data.cards[0] })}><span className="qa-icon">➕</span><span>Толуктоо</span></button>
                      <button className="qa-btn" onClick={() => setQrOpen(true)}><span className="qa-icon">📱</span><span>QR төлөм</span></button>
                      <button className="qa-btn" onClick={() => goTab('services')}><span className="qa-icon">💰</span><span>Кредит</span></button>
                    </div>
                  </div>

                  {/* Cards Strip */}
                  <section>
                    <div className="section-header">
                      <h2>Менин карталарым ({data.cards.length})</h2>
                      <button className="link-btn" onClick={() => goTab('cards')}>Virtual Visa башкаруу →</button>
                    </div>
                    <div className="cards-strip">
                      {data.cards.slice(0, 3).map((c) => (
                        <BankCard key={c.id} card={c} revealed={revealedIds.has(c.id)} hiddenBalance={hidden} onClick={() => goTab('cards')} />
                      ))}
                    </div>
                  </section>

                  {/* Quick Services + Templates */}
                  <section>
                    <div className="section-header">
                      <h2>Тез төлөмдөр (Ош &amp; Кыргызстан)</h2>
                      <button className="link-btn" onClick={() => goTab('payments')}>Бардык кызматтар →</button>
                    </div>
                    <div className="services-grid">
                      {data.providers.slice(0, 6).map((p) => (
                        <button key={p.id} className="service-tile" onClick={() => setModal({ type: 'pay', payload: { provider: p } })}>
                          <span className="st-icon" style={{ background: p.bg }}>{p.icon}</span>
                          <span>
                            <div className="st-name">{p.name}</div>
                            <div className="st-sub">Комиссия {p.fee}</div>
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>
                </div>

                <div className="home-secondary">
                  {/* Currency Rates */}
                  <div className="panel-card">
                    <div className="panel-header">
                      <h2>Валюта курсу</h2>
                      <button className="link-btn" onClick={() => setModal({ type: 'converter' })}>Конвертер</button>
                    </div>
                    <div className="rates-table">
                      <div className="rate-row header"><span>Валюта</span><span style={{ textAlign: 'right' }}>Сатып алуу</span><span style={{ textAlign: 'right' }}>Сатуу</span></div>
                      {data.exchange_rates.map((r) => (
                        <div className="rate-row" key={r.code}>
                          <span className="rate-cur">{r.flag} {r.code}</span>
                          <span className="rate-val">{r.buy.toFixed(2)}</span>
                          <span className="rate-val">{r.sell.toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Savings Goals Quick Preview */}
                  {data.goals.length > 0 && (
                    <div className="panel-card">
                      <div className="panel-header">
                        <h2>Копилка (Максаттар)</h2>
                        <button className="link-btn" onClick={() => goTab('services')}>Баары →</button>
                      </div>
                      <div className="goals-mini-list">
                        {data.goals.slice(0, 2).map((g) => {
                          const pct = Math.min(100, Math.round((g.saved_amount / g.target_amount) * 100));
                          return (
                            <div className="goal-mini" key={g.id}>
                              <div className="goal-mini-head">
                                <span>{g.icon} <strong>{g.title}</strong></span>
                                <span className="positive" style={{ fontWeight: 700 }}>{pct}%</span>
                              </div>
                              <div className="cbar-track"><div className="cbar-fill" style={{ width: `${pct}%`, background: '#009d65' }} /></div>
                              <div className="muted" style={{ fontSize: '0.75rem' }}>{fmtNum(g.saved_amount, 0)} / {fmtNum(g.target_amount, 0)} сом</div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Recent Operations */}
                  <div className="panel-card">
                    <div className="panel-header">
                      <h2>Акыркы операциялар</h2>
                      <button className="link-btn" onClick={() => goTab('history')}>Баары →</button>
                    </div>
                    <div className="tx-list">
                      {data.transactions.slice(0, 5).map((tx) => (
                        <button key={tx.id} className="tx-item" onClick={() => setReceipt({ tx, bonus: 0 })}>
                          <span className="tx-avatar" style={{ background: tx.bg }}>{tx.icon}</span>
                          <span className="tx-info">
                            <div className="tx-title">{tx.title}</div>
                            <div className="tx-meta">{tx.category} · {tx.created_at}</div>
                          </span>
                          <span className={`tx-amount ${tx.tx_type === 'income' ? 'positive' : 'negative'}`}>
                            {hidden ? '•••' : `${tx.tx_type === 'income' ? '+' : '−'}${fmtMoney(tx.amount, tx.currency)}`}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TRANSFERS ==================== */}
          {tab === 'transfers' && (
            <div className="tab-view active two-col-layout">
              <div className="panel-card">
                <h2>Акча которуу</h2>
                <div className="segmented">
                  {[['phone', 'Телефон боюнча'], ['card', 'Картага'], ['own', 'Өз эсептериме']].map(([id, label]) => (
                    <button key={id} className={`seg-btn ${tType === id ? 'active' : ''}`} onClick={() => setTType(id)}>{label}</button>
                  ))}
                </div>

                <div className="favorites-row">
                  {data.favorites.map((c) => (
                    <button key={c.phone} className="fav-contact" onClick={() => { setTType('phone'); setTRec(c.phone); setTBank(c.bank); notify(`${c.name} тандалды`); }}>
                      <span className="fav-avatar" style={{ background: c.color }}>{c.initials}</span>
                      <span>{c.name}</span>
                    </button>
                  ))}
                </div>

                <form className="stack-form" onSubmit={submitTransfer}>
                  <div className="form-group">
                    <label>Кайдан которуу</label>
                    <select className="input-field" value={tFromId} onChange={(e) => setTFromId(e.target.value)}>
                      {data.cards.map((c) => (
                        <option key={c.id} value={c.id}>{c.name} ({maskCard(c.card_number)}) — {fmtMoney(c.balance, c.currency)}</option>
                      ))}
                    </select>
                  </div>

                  {tType === 'own' ? (
                    <div className="form-group">
                      <label>Кайсы эсепке (валюта автоматтык алмаштырылат)</label>
                      <select className="input-field" value={tToId} onChange={(e) => setTToId(e.target.value)}>
                        {data.cards.map((c) => (
                          <option key={c.id} value={c.id}>{c.name} ({c.currency}) — {fmtMoney(c.balance, c.currency)}</option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <>
                      <div className="form-group">
                        <label>{tType === 'phone' ? 'Алуучунун телефону' : 'Карта номери (16 сан)'}</label>
                        <input className="input-field" value={tRec} onChange={(e) => setTRec(e.target.value)} placeholder={tType === 'phone' ? '+996 555 123 456' : '4169 0000 0000 0000'} required />
                      </div>
                      <div className="form-group">
                        <label>Банк / капчык</label>
                        <select className="input-field" value={tBank} onChange={(e) => setTBank(e.target.value)}>
                          <option value="Bizbank">Bizbank (0% комиссия)</option>
                          <option value="MBANK">MBANK</option>
                          <option value="O!Dengi">O!Dengi</option>
                          <option value="MegaPay">MegaPay</option>
                          <option value="Optima Bank">Optima Bank</option>
                          <option value="DemirBank">DemirBank</option>
                        </select>
                      </div>
                    </>
                  )}

                  <div className="form-group">
                    <label>Сумма ({fromCardObj?.currency || 'KGS'})</label>
                    <input type="number" className="input-field amount-big" value={tAmount} onChange={(e) => setTAmount(e.target.value)} placeholder="0" min="1" step="any" required />
                    <div className="preset-amounts">
                      {[500, 1000, 5000, 10000].map((v) => (
                        <button type="button" key={v} className="preset-chip" onClick={() => setTAmount(String(v))}>{fmtNum(v, 0)}</button>
                      ))}
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Билдирүү (милдеттүү эмес)</label>
                    <input className="input-field" value={tComment} onChange={(e) => setTComment(e.target.value)} placeholder="Мисалы: Апам үчүн" />
                  </div>

                  <div className="fee-summary">
                    <span>Комиссия</span>
                    <strong>{transferFee === 0 ? '0 сом (акысыз)' : `${transferFee} сом (0.5%)`}</strong>
                  </div>
                  <button type="submit" className="btn-primary btn-lg">Которууну аткаруу</button>
                </form>
              </div>

              <div className="panel-card">
                <h2 style={{ marginBottom: 14 }}>Акыркы которуулар</h2>
                <div className="tx-list">
                  {data.transactions.filter((t) => t.category === 'Которуу' || t.tx_type === 'income').slice(0, 8).map((tx) => (
                    <button key={tx.id} className="tx-item" onClick={() => setReceipt({ tx, bonus: 0 })}>
                      <span className="tx-avatar" style={{ background: tx.bg }}>{tx.icon}</span>
                      <span className="tx-info">
                        <div className="tx-title">{tx.title}</div>
                        <div className="tx-meta">{tx.created_at}</div>
                      </span>
                      <span className={`tx-amount ${tx.tx_type === 'income' ? 'positive' : 'negative'}`}>
                        {tx.tx_type === 'income' ? '+' : '−'}{fmtMoney(tx.amount, tx.currency, hidden)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== PAYMENTS ==================== */}
          {tab === 'payments' && (
            <div className="tab-view active" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {data.templates.length > 0 && (
                <div className="panel-card">
                  <h2 style={{ marginBottom: 12 }}>⭐ Сакталган шаблондор (1 басуу менен)</h2>
                  <div className="templates-row">
                    {data.templates.map((tpl) => {
                      const prov = data.providers.find((p) => p.id === tpl.provider_id);
                      return (
                        <div key={tpl.id} className="template-card">
                          <div className="tpl-info" onClick={() => prov && setModal({ type: 'pay', payload: { provider: prov, account: tpl.account_number, amount: tpl.amount } })}>
                            <span className="st-icon sm" style={{ background: prov?.bg || '#eee' }}>{prov?.icon || '💳'}</span>
                            <div>
                              <strong>{tpl.title}</strong>
                              <div className="muted">{tpl.account_number} · {fmtNum(tpl.amount, 0)} сом</div>
                            </div>
                          </div>
                          <button className="tpl-del" title="Өчүрүү" onClick={async () => {
                            const res = await api(`/api/templates/${tpl.id}`, { method: 'DELETE' });
                            syncData(res);
                            notify('Шаблон өчүрүлдү');
                          }}>✕</button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="panel-card">
                <div className="payments-top">
                  <div>
                    <h2>Төлөмдөр жана кызматтар</h2>
                    <p className="muted">Ош, Бишкек жана бүт Кыргызстан боюнча 0% комиссия</p>
                  </div>
                  <div className="search-box">
                    <span>🔍</span>
                    <input value={pQuery} onChange={(e) => setPQuery(e.target.value)} placeholder="Кызмат издөө (мис: Ошэлектро)..." />
                  </div>
                </div>

                <div className="category-chips">
                  {PAYMENT_CATS.map((c) => (
                    <button key={c.id} className={`cat-chip ${pCat === c.id ? 'active' : ''}`} onClick={() => setPCat(c.id)}>{c.label}</button>
                  ))}
                </div>

                <div className="providers-grid">
                  {filteredProviders.map((p) => (
                    <button key={p.id} className="provider-card" onClick={() => setModal({ type: 'pay', payload: { provider: p } })}>
                      <span className="st-icon" style={{ background: p.bg }}>{p.icon}</span>
                      <span>
                        <div className="st-name">{p.name}</div>
                        <div className="st-sub">Комиссия {p.fee}</div>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== CARDS & WORKING VIRTUAL VISA ==================== */}
          {tab === 'cards' && (
            <div className="tab-view active">
              <div className="section-header" style={{ marginBottom: 20 }}>
                <div>
                  <h2>Карталар &amp; Virtual Visa</h2>
                  <p className="muted">Реквизиттерди көчүрүңүз, лимит коюңуз же онлайн төлөмдөрдү дароо аткарыңыз</p>
                </div>
                <button className="btn-primary" id="newVirtualCardBtn" onClick={() => setModal({ type: 'newCard' })}>+ Жаңы Virtual Visa</button>
              </div>

              <div className="cards-manage-grid">
                {data.cards.map((c) => {
                  const isRev = revealedIds.has(c.id);
                  return (
                    <div className="card-manage-box" key={c.id}>
                      <BankCard card={c} revealed={isRev} hiddenBalance={hidden} onClick={() => toggleReveal(c.id)} />

                      <div>
                        <div className="card-meta-row">
                          <span>Карта номери</span>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <strong>{isRev ? c.card_number : maskCard(c.card_number)}</strong>
                            {isRev && <button className="copy-mini" onClick={() => copyText(c.card_number.replace(/\s/g, ''), 'Номер көчүрүлдү')}>📋</button>}
                          </span>
                        </div>
                        <div className="card-meta-row">
                          <span>Мөөнөтү / CVV</span>
                          <strong>{c.exp} · {isRev ? c.cvv : '•••'}</strong>
                        </div>
                        <div className="card-meta-row">
                          <span>Интернет төлөмдөр</span>
                          <label className="switch sm">
                            <input
                              type="checkbox"
                              checked={c.online_enabled}
                              onChange={async (e) => {
                                const res = await api(`/api/cards/${c.id}`, { method: 'PATCH', body: JSON.stringify({ online_enabled: e.target.checked }) });
                                syncData(res);
                                notify(e.target.checked ? 'Онлайн төлөмдөр күйгүзүлдү ✓' : 'Онлайн төлөмдөр өчүрүлдү');
                              }}
                            />
                            <span className="slider" />
                          </label>
                        </div>
                        <div className="card-meta-row" style={{ borderBottom: 'none' }}>
                          <span>Айлык лимит</span>
                          <strong>{fmtMoney(c.monthly_limit, c.currency)}</strong>
                        </div>
                      </div>

                      <div className="card-manage-actions">
                        <button className="btn-secondary" onClick={() => toggleReveal(c.id)}>{isRev ? 'Жашыруу' : '👁 Реквизиттер'}</button>
                        <button className="btn-secondary" onClick={async () => {
                          const res = await api(`/api/cards/${c.id}`, { method: 'PATCH', body: JSON.stringify({ frozen: !c.frozen }) });
                          syncData(res);
                          notify(!c.frozen ? 'Карта тоңдурулду ❄️' : 'Карта кайра активдүү ✓');
                        }}>{c.frozen ? 'Ачуу' : '❄️ Тоңдуруу'}</button>
                        <button className="btn-secondary" onClick={() => setModal({ type: 'topup', payload: c })}>+ Толуктоо</button>
                        <button className="btn-primary" id={`virtualPayBtn-${c.id}`} onClick={() => setModal({ type: 'virtualPay', payload: c })}>🛍️ Онлайн төлөө</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================== HISTORY ==================== */}
          {tab === 'history' && (
            <div className="tab-view active">
              <div className="analytics-row">
                <div className="panel-card stat-card"><span className="stat-label">Киреше (сом)</span><div className="stat-value positive">{hidden ? '••••' : `+${fmtMoney(incomeSum, 'KGS')}`}</div></div>
                <div className="panel-card stat-card"><span className="stat-label">Чыгаша (сом)</span><div className="stat-value">{hidden ? '••••' : `−${fmtMoney(expenseSum, 'KGS')}`}</div></div>
                <div className="panel-card stat-card"><span className="stat-label">Таза калдык</span><div className="stat-value">{hidden ? '••••' : fmtMoney(incomeSum - expenseSum, 'KGS')}</div></div>
              </div>

              <div className="two-col-layout" style={{ marginTop: 20 }}>
                <div className="panel-card">
                  <div className="panel-header">
                    <h2>Операциялардын тарыхы</h2>
                    <div className="search-box compact">
                      <span>🔍</span>
                      <input value={hQuery} onChange={(e) => setHQuery(e.target.value)} placeholder="Издөө..." />
                    </div>
                  </div>
                  <div className="segmented" style={{ marginBottom: 16 }}>
                    {[['all', 'Баары'], ['income', 'Киреше'], ['expense', 'Чыгаша']].map(([id, label]) => (
                      <button key={id} className={`seg-btn ${hFilter === id ? 'active' : ''}`} onClick={() => setHFilter(id)}>{label}</button>
                    ))}
                  </div>
                  <div className="tx-list">
                    {filteredTxs.map((tx) => (
                      <button key={tx.id} className="tx-item" onClick={() => setReceipt({ tx, bonus: 0 })}>
                        <span className="tx-avatar" style={{ background: tx.bg }}>{tx.icon}</span>
                        <span className="tx-info">
                          <div className="tx-title">{tx.title}</div>
                          <div className="tx-meta">{tx.category} · {tx.created_at}</div>
                        </span>
                        <span className={`tx-amount ${tx.tx_type === 'income' ? 'positive' : 'negative'}`}>
                          {tx.tx_type === 'income' ? '+' : '−'}{fmtMoney(tx.amount, tx.currency, hidden)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="panel-card">
                  <h2 style={{ marginBottom: 16 }}>Категориялар боюнча чыгым</h2>
                  <div className="category-bars">
                    {catBreakdown.map(([cat, val], idx) => (
                      <div className="cbar-row" key={cat}>
                        <div className="cbar-head"><span>{cat}</span><span>{hidden ? '•••' : fmtMoney(val, 'KGS')}</span></div>
                        <div className="cbar-track">
                          <div className="cbar-fill" style={{ width: `${Math.round((val / (catBreakdown[0]?.[1] || 1)) * 100)}%`, background: catColors[idx % catColors.length] }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== SERVICES ==================== */}
          {tab === 'services' && (
            <div className="tab-view active" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <div className="services-hub-grid">
                {/* New Year Deposit 16% */}
                <div className="panel-card">
                  <div className="hub-badge">❄️ Жаңы жылдык · {depRate}% жылдык</div>
                  <h2>Bizbank Депозит</h2>
                  <p className="muted">Акчаңызды көбөйтүңүз — ай сайын ишенимдүү пайыз.</p>
                  <div className="calc-group">
                    <div className="calc-label"><span>Суммасы</span><strong>{fmtNum(depAmt, 0)} сом</strong></div>
                    <input type="range" min="10000" max="1000000" step="10000" value={depAmt} onChange={(e) => setDepAmt(Number(e.target.value))} />
                  </div>
                  <div className="calc-group">
                    <div className="calc-label"><span>Мөөнөтү</span><strong>{depMonths} ай</strong></div>
                    <input type="range" min="3" max="36" step="3" value={depMonths} onChange={(e) => setDepMonths(Number(e.target.value))} />
                  </div>
                  <div className="calc-result">
                    <div><span className="muted">Таза киреше</span><div className="result-big positive">+{fmtNum(depProfit, 0)} сом</div></div>
                    <div><span className="muted">Жалпы</span><div className="result-val">{fmtNum(depAmt + depProfit, 0)} сом</div></div>
                  </div>
                  <button className="btn-primary btn-lg" onClick={async () => {
                    try {
                      const res = await api('/api/products', { method: 'POST', body: JSON.stringify({ kind: 'deposit', title: 'Жаңы жылдык депозит', principal: depAmt, months: depMonths }) });
                      syncData(res);
                      notify('Депозит ийгиликтүү ачылды! 🎉');
                    } catch (e) { notify(e.message); }
                  }}>Депозит ачуу</button>
                </div>

                {/* Online Loan */}
                <div className="panel-card">
                  <div className="hub-badge amber">⚡ 2 мүнөттө картага</div>
                  <h2>Онлайн кредит</h2>
                  <p className="muted">Күрөөсүз жана документсиз — түз Virtual Visa картаңызга.</p>
                  <div className="calc-group">
                    <div className="calc-label"><span>Кредит суммасы</span><strong>{fmtNum(loanAmt, 0)} сом</strong></div>
                    <input type="range" min="5000" max="500000" step="5000" value={loanAmt} onChange={(e) => setLoanAmt(Number(e.target.value))} />
                  </div>
                  <div className="calc-group">
                    <div className="calc-label"><span>Мөөнөтү</span><strong>{loanMonths} ай</strong></div>
                    <input type="range" min="3" max="36" step="3" value={loanMonths} onChange={(e) => setLoanMonths(Number(e.target.value))} />
                  </div>
                  <div className="calc-result">
                    <div><span className="muted">Ай сайын төлөм</span><div className="result-big">{fmtNum(loanMonthly, 0)} сом</div></div>
                    <div><span className="muted">Чен</span><div className="result-val">21.9%</div></div>
                  </div>
                  <button className="btn-primary btn-lg" onClick={async () => {
                    try {
                      const res = await api('/api/products', { method: 'POST', body: JSON.stringify({ kind: 'loan', title: 'Онлайн кредит', principal: loanAmt, months: loanMonths }) });
                      syncData(res);
                      notify(`+${fmtNum(loanAmt, 0)} сом картаңызга түштү! 💰`);
                    } catch (e) { notify(e.message); }
                  }}>Онлайн алуу</button>
                </div>

                {/* BizBonus */}
                <div className="panel-card bonus-panel">
                  <div className="bonus-panel-top">
                    <div><h2>BizBonus</h2><p className="muted">1 бонус = 1 сом</p></div>
                    <div className="bonus-big-num">{fmtNum(user.bonus, 0)} ★</div>
                  </div>
                  <div className="cashback-tiers">
                    <div className="tier-item"><span>QR төлөмдөр</span><strong>5% кэшбэк</strong></div>
                    <div className="tier-item"><span>Virtual Visa онлайн</span><strong>3% кэшбэк</strong></div>
                    <div className="tier-item"><span>Коммуналка &amp; байланыш</span><strong>2% кэшбэк</strong></div>
                  </div>
                  <button className="btn-secondary btn-lg" onClick={async () => {
                    try {
                      const res = await api('/api/bonus/redeem', { method: 'POST' });
                      syncData(res.data);
                      setReceipt({ tx: res.receipt, bonus: 0 });
                    } catch (e) { notify(e.message); }
                  }}>Бонустарды сомго алмаштыруу</button>
                </div>
              </div>

              {/* Savings Goals (Копилка) */}
              <div className="panel-card">
                <div className="section-header">
                  <div><h2>🎯 Копилка (Акча топтоо максаттары)</h2><p className="muted">Унаа, саякат же окуу үчүн оңой топтоңуз</p></div>
                  <button className="btn-primary" onClick={() => setModal({ type: 'newGoal' })}>+ Жаңы максат</button>
                </div>
                <div className="goals-grid">
                  {data.goals.map((g) => {
                    const pct = Math.min(100, Math.round((g.saved_amount / g.target_amount) * 100));
                    return (
                      <div className="goal-card" key={g.id}>
                        <div className="goal-card-head">
                          <span className="goal-icon">{g.icon}</span>
                          <div><strong>{g.title}</strong><div className="muted">{g.deadline ? `Мөөнөтү: ${g.deadline}` : 'Эркин топтоо'}</div></div>
                          <span className="goal-pct">{pct}%</span>
                        </div>
                        <div className="cbar-track" style={{ margin: '12px 0' }}><div className="cbar-fill" style={{ width: `${pct}%`, background: '#009d65' }} /></div>
                        <div className="goal-card-foot">
                          <strong>{fmtNum(g.saved_amount, 0)} / {fmtNum(g.target_amount, 0)} сом</strong>
                          <button className="btn-secondary sm" onClick={() => setModal({ type: 'topupGoal', payload: g })}>+ Толуктоо</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Active Deposits & Loans */}
              {data.products.length > 0 && (
                <div className="panel-card">
                  <h2 style={{ marginBottom: 14 }}>Активдүү депозиттер жана кредиттер</h2>
                  <div className="products-grid">
                    {data.products.map((pr) => (
                      <div className="product-item" key={pr.id}>
                        <div>
                          <span className={`hub-badge ${pr.kind === 'loan' ? 'amber' : ''}`}>{pr.kind === 'deposit' ? 'Депозит' : 'Кредит'} · {pr.rate}%</span>
                          <div style={{ fontWeight: 700 }}>{pr.title}</div>
                          <div className="muted">{pr.months} ай · {pr.created_at}</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{fmtNum(pr.principal, 0)} сом</div>
                          <div className={pr.kind === 'deposit' ? 'positive' : 'muted'} style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                            {pr.kind === 'deposit' ? `+${fmtNum(pr.expected_profit, 0)} сом киреше` : `${fmtNum(pr.monthly_payment, 0)} сом/ай`}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== FULL PROFILE & SECURITY ==================== */}
          {tab === 'profile' && (
            <div className="tab-view active">
              <div className="profile-hero panel-card">
                <div className="sec-hero-left">
                  <div className="avatar-upload-wrap">
                    {user.avatar_url ? (
                      <img src={user.avatar_url} alt={user.full_name} className="avatar xl avatar-img" />
                    ) : (
                      <div className="avatar xl">{initialsOf(user.full_name)}</div>
                    )}
                    <label className="avatar-cam-btn" title="Сүрөт коюу / алмаштыруу">
                      📷
                      <input id="avatarFileInput" type="file" accept="image/*" onChange={handleAvatarFile} hidden />
                    </label>
                  </div>
                  <div>
                    <h2>{user.full_name}</h2>
                    <div className="profile-hero-meta">
                      <span>📱 {user.phone}</span>
                      {user.email && <span>✉️ {user.email}</span>}
                      <span>📍 {user.city}</span>
                      <span className="verified-pill">✓ Тастыкталган</span>
                    </div>
                    <div className="avatar-actions-row">
                      <label className="copy-inline" style={{ marginLeft: 0, cursor: 'pointer' }}>
                        📷 {user.avatar_url ? 'Сүрөттү алмаштыруу' : 'Сүрөт коюу'}
                        <input type="file" accept="image/*" onChange={handleAvatarFile} hidden />
                      </label>
                      {user.avatar_url && (
                        <button type="button" className="copy-inline" style={{ color: '#fda4af' }} onClick={handleRemoveAvatar}>
                          Сүрөттү өчүрүү
                        </button>
                      )}
                    </div>
                    <div className="muted" style={{ color: 'rgba(255,255,255,.7)', marginTop: 4 }}>
                      Эсеп IBAN: <strong>{user.iban}</strong>{' '}
                      <button className="copy-inline" onClick={() => copyText(user.iban, 'IBAN көчүрүлдү')}>Көчүрүү</button>
                    </div>
                  </div>
                </div>
                <div className="sec-score-box">
                  <div className="muted" style={{ color: 'rgba(255,255,255,.75)' }}>Коопсуздук деңгээли</div>
                  <div className="sec-score-num">{secScore}%</div>
                  <div className="sec-score-track"><div className="sec-score-fill" style={{ width: `${secScore}%` }} /></div>
                </div>
              </div>

              <div className="two-col-layout" style={{ marginTop: 20 }}>
                {/* Editable Full Personal Info */}
                <div className="panel-card">
                  <h2 style={{ marginBottom: 14 }}>👤 Жеке маалыматтар (Толук профиль)</h2>
                  <form className="stack-form" onSubmit={handleSaveProfile}>
                    <div className="form-group">
                      <label>Толук аты-жөнү (Ф.А.А.)</label>
                      <input className="input-field" value={profileForm.full_name} onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })} required />
                    </div>
                    <div className="form-row-2">
                      <div className="form-group">
                        <label>Электрондук почта (Email)</label>
                        <input type="email" className="input-field" value={profileForm.email} onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })} placeholder="name@mail.kg" />
                      </div>
                      <div className="form-group">
                        <label>Туулган күнү</label>
                        <input type="date" className="input-field" value={profileForm.birth_date} onChange={(e) => setProfileForm({ ...profileForm, birth_date: e.target.value })} />
                      </div>
                    </div>
                    <div className="form-row-2">
                      <div className="form-group">
                        <label>ИНН (Жеке идентификациялык номер)</label>
                        <input className="input-field" value={profileForm.inn} onChange={(e) => setProfileForm({ ...profileForm, inn: e.target.value })} placeholder="14 сан" />
                      </div>
                      <div className="form-group">
                        <label>Паспорт №</label>
                        <input className="input-field" value={profileForm.passport_id} onChange={(e) => setProfileForm({ ...profileForm, passport_id: e.target.value })} placeholder="ID 1234567" />
                      </div>
                    </div>
                    <div className="form-row-2">
                      <div className="form-group">
                        <label>Шаар</label>
                        <input className="input-field" value={profileForm.city} onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })} />
                      </div>
                      <div className="form-group">
                        <label>Тариф</label>
                        <input className="input-field" value={user.tariff} disabled />
                      </div>
                    </div>
                    <div className="form-group">
                      <label>Жашаган дареги</label>
                      <input className="input-field" value={profileForm.address} onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })} placeholder="Көчө, үй, батир" />
                    </div>
                    <button type="submit" className="btn-primary btn-lg">Профилди сактоо</button>
                  </form>
                </div>

                {/* Security Controls & Sessions */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                  <div className="panel-card">
                    <h2 style={{ marginBottom: 14 }}>🛡️ Коопсуздук жөндөөлөрү</h2>
                    <div className="sec-list">
                      <div className="sec-row">
                        <div><strong>Эки этаптуу коргоо (2FA)</strong><div className="muted">1000+ сом которууларда SMS-код</div></div>
                        <label className="switch"><input type="checkbox" checked={user.two_factor} onChange={(e) => handleUpdateSec({ two_factor: e.target.checked })} /><span className="slider" /></label>
                      </div>
                      <div className="sec-row">
                        <div><strong>Ыкчам PIN кирүү</strong><div className="muted">4-сандуу код менен кулпу ачуу</div></div>
                        <label className="switch"><input type="checkbox" checked={user.pin_enabled} onChange={(e) => handleUpdateSec({ pin_enabled: e.target.checked })} /><span className="slider" /></label>
                      </div>
                      <div className="sec-row">
                        <div><strong>3D Secure</strong><div className="muted">Virtual Visa онлайн төлөм коргоосу</div></div>
                        <label className="switch"><input type="checkbox" checked={user.three_ds} onChange={(e) => handleUpdateSec({ three_ds: e.target.checked })} /><span className="slider" /></label>
                      </div>
                      <div className="sec-row column">
                        <div className="calc-label"><strong>Күнүмдүк которуу лимити</strong><strong className="positive">{fmtNum(user.daily_limit, 0)} сом</strong></div>
                        <input type="range" min="10000" max="500000" step="10000" value={user.daily_limit} onChange={(e) => handleUpdateSec({ daily_limit: Number(e.target.value) })} />
                      </div>
                    </div>

                    <div className="sec-actions-grid">
                      <button className="btn-secondary" onClick={() => setModal({ type: 'chgPwd' })}>🔑 Пароль өзгөртүү</button>
                      <button className="btn-secondary" onClick={() => setModal({ type: 'chgPin' })}>🔢 PIN өзгөртүү</button>
                      <button className="btn-secondary" onClick={handleLock}>🔒 Азыр кулпулоо</button>
                      <button className="btn-danger-outline" onClick={handleLogout}>🚪 Чыгуу</button>
                    </div>
                  </div>

                  <div className="panel-card">
                    <div className="panel-header">
                      <h2>Активдүү сессиялар</h2>
                      <button className="link-btn" onClick={async () => {
                        const res = await api('/api/sessions/clear', { method: 'POST' });
                        syncData(res);
                        notify('Башка сессиялар жабылды ✓');
                      }}>Башкаларын жабуу</button>
                    </div>
                    <div className="sessions-list">
                      {data.sessions.map((s) => (
                        <div className="session-item" key={s.token}>
                          <div><strong>{s.device}</strong><div className="muted">{s.last_active}</div></div>
                          {s.token === data.current_token && <span className="session-badge">Ушул түзмөк</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
          {/* ==================== FOUNDER BIOGRAPHY & BANK HISTORY ==================== */}
          {tab === 'bio' && <AuthorBioView user={user} />}

          <footer className="author-footer">
            © 2026 <strong>BizBank</strong> · Ош, Кыргызстан ·{' '}
            <button type="button" className="link-btn" onClick={() => goTab('bio')}>
              Жасап чыккан: <strong>Асан уулу Акжол</strong> (Өмүр баяны →)
            </button>
          </footer>
        </main>
      </div>

      {actionLoaderEl}

      {/* Floating 24/7 Support Chat Button */}
      <button className="support-fab" onClick={() => withLoader(() => setSupportOpen((v) => !v), 220)} title="24/7 Жардам чаты">
        💬
      </button>
      <SupportDrawer open={supportOpen} onClose={() => setSupportOpen(false)} faq={data.faq} />

      {/* Mobile Bottom Nav */}
      <nav className="bottom-nav">
        {[['home', '🏠', 'Башкы'], ['cards', '💎', 'Visa']].map(([id, ic, lb]) => (
          <button key={id} className={`bnav-item ${tab === id ? 'active' : ''}`} onClick={() => goTab(id)}>
            <span style={{ fontSize: '1.15rem' }}>{ic}</span><span>{lb}</span>
          </button>
        ))}
        <button className="bnav-qr" onClick={() => withLoader(() => setQrOpen(true), 260)}>📱</button>
        {[['bio', '📖', 'Өмүр баян'], ['profile', '👤', 'Профиль']].map(([id, ic, lb]) => (
          <button key={id} className={`bnav-item ${tab === id ? 'active' : ''}`} onClick={() => goTab(id)}>
            <span style={{ fontSize: '1.15rem' }}>{ic}</span><span>{lb}</span>
          </button>
        ))}
      </nav>

      {/* Notifications Popover */}
      {notifOpen && (
        <div className="notif-popover">
          <div className="notif-header">
            <strong>Билдирүүлөр</strong>
            <button className="link-btn" onClick={async () => {
              const res = await api('/api/notifications/read', { method: 'POST' });
              syncData(res);
            }}>Окулду</button>
          </div>
          <div className="notif-list">
            {data.notifications.map((n) => (
              <div className={`notif-item ${!n.is_read ? 'unread' : ''}`} key={n.id}>
                <strong>{n.title}</strong>
                <div>{n.description}</div>
                <span>{n.created_at}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Global Search */}
      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        data={data}
        onNavigate={setTab}
        onPayProvider={(p) => setModal({ type: 'pay', payload: { provider: p } })}
        onSelectContact={(c) => { setTab('transfers'); setTType('phone'); setTRec(c.phone); setTBank(c.bank); }}
        onSelectTx={(tx) => setReceipt({ tx, bonus: 0 })}
      />

      {/* QR Modal */}
      <QrModal open={qrOpen} onClose={() => setQrOpen(false)} user={user} onPayQr={handlePayQr} onCopy={() => copyText(`https://bizbank.kg/qr/${user.phone}`, 'QR шилтеме көчүрүлдү')} />

      {/* Receipt Modal */}
      {receipt && (
        <div className="modal-backdrop" onClick={() => setReceipt(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setReceipt(null)}>✕</button>
            <div className="receipt-box">
              <div className="receipt-icon">✓</div>
              <h2>{receipt.tx.tx_type === 'income' ? 'Каражат түштү' : 'Операция аткарылды'}</h2>
              <div style={{ fontSize: '1.85rem', fontWeight: 800 }}>
                {receipt.tx.tx_type === 'income' ? '+' : '−'}{fmtMoney(receipt.tx.amount, receipt.tx.currency)}
              </div>
              <div className="receipt-rows">
                <div className="receipt-row"><span className="muted">Аталышы</span><strong>{receipt.tx.title}</strong></div>
                <div className="receipt-row"><span className="muted">Категория</span><strong>{receipt.tx.category}</strong></div>
                <div className="receipt-row"><span className="muted">Убактысы</span><strong>{receipt.tx.created_at}</strong></div>
                {receipt.tx.meta && <div className="receipt-row"><span className="muted">Маалымат</span><strong>{receipt.tx.meta}</strong></div>}
                {receipt.bonus > 0 && <div className="receipt-row"><span className="muted">Кэшбэк</span><strong className="positive">+{receipt.bonus} ★</strong></div>}
              </div>
              <button className="btn-primary btn-lg" onClick={() => setReceipt(null)}>Даяр</button>
            </div>
          </div>
        </div>
      )}

      {/* Action Modals */}
      {modal && (
        <ActionModal
          modal={modal}
          onClose={() => setModal(null)}
          data={data}
          syncData={syncData}
          notify={notify}
          setReceipt={setReceipt}
          convCur={convCur}
          setConvCur={setConvCur}
          convAmt={convAmt}
          setConvAmt={setConvAmt}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function ActionModal({ modal, onClose, data, syncData, notify, setReceipt, convCur, setConvCur, convAmt, setConvAmt }) {
  const [val1, setVal1] = useState(modal.payload?.account || '');
  const [val2, setVal2] = useState(String(modal.payload?.amount || ''));
  const [val3, setVal3] = useState(modal.payload?.id || String(data.cards[0]?.id || ''));
  const [saveTpl, setSaveTpl] = useState(false);
  const [cardTheme, setCardTheme] = useState('theme-navy');
  const [cardCur, setCardCur] = useState('USD');
  const [goalIcon, setGoalIcon] = useState('🚗');
  const [merchant, setMerchant] = useState('Wildberries');

  const stop = (e) => e.stopPropagation();

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={stop}>
        <button className="modal-close" onClick={onClose}>✕</button>

        {/* Converter */}
        {modal.type === 'converter' && (
          <div className="stack-form">
            <h2>Валюта конвертер</h2>
            <div className="form-group">
              <label>Валюта</label>
              <select className="input-field" value={convCur} onChange={(e) => setConvCur(e.target.value)}>
                {data.exchange_rates.map((r) => <option key={r.code} value={r.code}>{r.flag} {r.code} — {r.name} ({r.sell})</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Сумма</label>
              <input type="number" className="input-field amount-big" value={convAmt} onChange={(e) => setConvAmt(e.target.value)} />
            </div>
            <div className="calc-result" style={{ margin: 0 }}>
              <div><span className="muted">Сомго эсептегенде</span><div className="result-big positive">{fmtNum((Number(convAmt) || 0) * (data.exchange_rates.find((r) => r.code === convCur)?.sell || 1), 2)} сом</div></div>
            </div>
          </div>
        )}

        {/* Top Up Card */}
        {modal.type === 'topup' && (
          <form className="stack-form" onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await api(`/api/cards/${val3}/topup`, { method: 'POST', body: JSON.stringify({ amount: Number(val2) || 5000 }) });
              syncData(res.data);
              onClose();
              setReceipt({ tx: res.receipt, bonus: 0 });
            } catch (err) { notify(err.message); }
          }}>
            <h2>Балансты толуктоо</h2>
            <div className="form-group">
              <label>Карта</label>
              <select className="input-field" value={val3} onChange={(e) => setVal3(e.target.value)}>
                {data.cards.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.currency})</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Сумма</label>
              <input type="number" className="input-field amount-big" value={val2} onChange={(e) => setVal2(e.target.value)} placeholder="5000" min="1" required />
            </div>
            <button type="submit" className="btn-primary btn-lg">Толуктоо (0%)</button>
          </form>
        )}

        {/* New Virtual Visa Card */}
        {modal.type === 'newCard' && (
          <form className="stack-form" onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await api('/api/cards', { method: 'POST', body: JSON.stringify({ name: val1 || 'Bizbank Virtual Visa', currency: cardCur, theme: cardTheme, network: 'VISA' }) });
              syncData(res);
              onClose();
              notify('Жаңы Virtual Visa ачылды! 💎');
            } catch (err) { notify(err.message); }
          }}>
            <h2>Жаңы Virtual Visa ачуу</h2>
            <p className="muted">Интернет сатып алууларга дароо иштейт — акысыз</p>
            <div className="form-group"><label>Картанын аты</label><input className="input-field" value={val1} onChange={(e) => setVal1(e.target.value)} placeholder="Bizbank Virtual Visa" /></div>
            <div className="form-row-2">
              <div className="form-group"><label>Валюта</label><select className="input-field" value={cardCur} onChange={(e) => setCardCur(e.target.value)}><option value="KGS">KGS (Сом)</option><option value="USD">USD ($)</option><option value="EUR">EUR (€)</option></select></div>
              <div className="form-group"><label>Түсү</label><select className="input-field" value={cardTheme} onChange={(e) => setCardTheme(e.target.value)}><option value="theme-emerald">Emerald</option><option value="theme-navy">Winter Navy</option><option value="theme-gold">Gold</option><option value="theme-slate">Obsidian</option></select></div>
            </div>
            <button type="submit" className="btn-primary btn-lg">Virtual Visa ачуу</button>
          </form>
        )}

        {/* Virtual Visa Online Purchase */}
        {modal.type === 'virtualPay' && (
          <form className="stack-form" onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await api(`/api/cards/${modal.payload.id}/virtual-purchase`, {
                method: 'POST',
                body: JSON.stringify({ merchant, amount: Number(val2) || 500, category: 'Онлайн соода' }),
              });
              syncData(res.data);
              onClose();
              setReceipt({ tx: res.receipt, bonus: res.bonus_earned });
            } catch (err) { notify(err.message); }
          }}>
            <h2>🛍️ Virtual Visa онлайн төлөм</h2>
            <p className="muted">{modal.payload.name} ({maskCard(modal.payload.card_number)}) · Баланс: <strong>{fmtMoney(modal.payload.balance, modal.payload.currency)}</strong></p>
            <div className="preset-amounts">
              {VIRTUAL_STORES.map((s) => (
                <button type="button" key={s.name} className="preset-chip" onClick={() => { setMerchant(s.name); setVal2(String(modal.payload.currency === 'USD' ? 12 : s.suggested)); }}>
                  {s.icon} {s.name}
                </button>
              ))}
            </div>
            <div className="form-group"><label>Дүкөн / сервис</label><input className="input-field" value={merchant} onChange={(e) => setMerchant(e.target.value)} required /></div>
            <div className="form-group"><label>Сумма ({modal.payload.currency})</label><input type="number" className="input-field amount-big" value={val2} onChange={(e) => setVal2(e.target.value)} placeholder="500" min="1" step="any" required /></div>
            <div className="fee-summary"><span>Virtual Visa кэшбэк</span><strong>3% ★</strong></div>
            <button type="submit" className="btn-primary btn-lg">Төлөөнү ырастоо</button>
          </form>
        )}

        {/* Pay Utility / Service Provider */}
        {modal.type === 'pay' && (
          <form className="stack-form" onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await api('/api/payments', {
                method: 'POST',
                body: JSON.stringify({ provider_id: modal.payload.provider.id, card_id: Number(val3), account_number: val1, amount: Number(val2), save_template: saveTpl }),
              });
              syncData(res.data);
              onClose();
              setReceipt({ tx: res.receipt, bonus: res.bonus_earned });
            } catch (err) { notify(err.message); }
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span className="st-icon" style={{ background: modal.payload.provider.bg }}>{modal.payload.provider.icon}</span>
              <div><h2>{modal.payload.provider.name}</h2><span className="muted">Комиссия 0% · +2% кэшбэк</span></div>
            </div>
            <div className="form-group"><label>Карта</label><select className="input-field" value={val3} onChange={(e) => setVal3(e.target.value)}>{data.cards.map((c) => <option key={c.id} value={c.id}>{c.name} — {fmtMoney(c.balance, c.currency)}</option>)}</select></div>
            <div className="form-group"><label>{modal.payload.provider.hint || 'Эсеп / телефон'}</label><input className="input-field" value={val1} onChange={(e) => setVal1(e.target.value)} required /></div>
            <div className="form-group"><label>Сумма (сом)</label><input type="number" className="input-field amount-big" value={val2} onChange={(e) => setVal2(e.target.value)} min="1" required /></div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.86rem' }}>
              <input type="checkbox" checked={saveTpl} onChange={(e) => setSaveTpl(e.target.checked)} />
              Шаблонго сактап коюу
            </label>
            <button type="submit" className="btn-primary btn-lg">Төлөө</button>
          </form>
        )}

        {/* New Savings Goal */}
        {modal.type === 'newGoal' && (
          <form className="stack-form" onSubmit={async (e) => {
            e.preventDefault();
            const res = await api('/api/goals', { method: 'POST', body: JSON.stringify({ title: val1, target_amount: Number(val2), icon: goalIcon }) });
            syncData(res); onClose(); notify('Жаңы максат түзүлдү! 🎯');
          }}>
            <h2>🎯 Жаңы максат (Копилка)</h2>
            <div className="preset-amounts">
              {['🚗', '🏠', '📱', '💻', '✈️', '🎓'].map((ic) => <button type="button" key={ic} className={`preset-chip ${goalIcon === ic ? 'active-chip' : ''}`} onClick={() => setGoalIcon(ic)}>{ic}</button>)}
            </div>
            <div className="form-group"><label>Максаттын аты</label><input className="input-field" value={val1} onChange={(e) => setVal1(e.target.value)} placeholder="Мисалы: Унаага алгачкы төлөм" required /></div>
            <div className="form-group"><label>Керектүү сумма (сом)</label><input type="number" className="input-field amount-big" value={val2} onChange={(e) => setVal2(e.target.value)} placeholder="100000" min="1000" required /></div>
            <button type="submit" className="btn-primary btn-lg">Максат түзүү</button>
          </form>
        )}

        {/* Top Up Goal */}
        {modal.type === 'topupGoal' && (
          <form className="stack-form" onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await api(`/api/goals/${modal.payload.id}/topup`, { method: 'POST', body: JSON.stringify({ card_id: Number(val3), amount: Number(val2) }) });
              syncData(res); onClose(); notify('Копилка толукталды! 🎉');
            } catch (err) { notify(err.message); }
          }}>
            <h2>{modal.payload.icon} {modal.payload.title}</h2>
            <div className="form-group"><label>Кайсы картадан</label><select className="input-field" value={val3} onChange={(e) => setVal3(e.target.value)}>{data.cards.map((c) => <option key={c.id} value={c.id}>{c.name} — {fmtMoney(c.balance, c.currency)}</option>)}</select></div>
            <div className="form-group"><label>Сумма (сом)</label><input type="number" className="input-field amount-big" value={val2} onChange={(e) => setVal2(e.target.value)} placeholder="2000" min="1" required /></div>
            <button type="submit" className="btn-primary btn-lg">Копилкага салуу</button>
          </form>
        )}

        {/* Change Password */}
        {modal.type === 'chgPwd' && (
          <form className="stack-form" onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await api('/api/security/password', { method: 'POST', body: JSON.stringify({ old_password: val1, new_password: val2 }) });
              onClose(); notify(res.message);
            } catch (err) { notify(err.message); }
          }}>
            <h2>🔑 Паролду өзгөртүү</h2>
            <div className="form-group"><label>Эски пароль</label><input type="password" className="input-field" value={val1} onChange={(e) => setVal1(e.target.value)} required /></div>
            <div className="form-group"><label>Жаңы пароль (кем дегенде 6 белги)</label><input type="password" className="input-field" value={val2} onChange={(e) => setVal2(e.target.value)} minLength={6} required /></div>
            <button type="submit" className="btn-primary btn-lg">Сактоо</button>
          </form>
        )}

        {/* Change PIN */}
        {modal.type === 'chgPin' && (
          <form className="stack-form" onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await api('/api/security/pin', { method: 'POST', body: JSON.stringify({ new_pin: val1 }) });
              onClose(); notify(res.message);
            } catch (err) { notify(err.message); }
          }}>
            <h2>🔢 PIN-кодду өзгөртүү</h2>
            <div className="form-group"><label>Жаңы 4-сандуу PIN</label><input type="password" inputMode="numeric" maxLength={4} className="input-field amount-big" style={{ textAlign: 'center', letterSpacing: '0.35em' }} value={val1} onChange={(e) => setVal1(e.target.value.replace(/\D/g, '').slice(0, 4))} required /></div>
            <button type="submit" className="btn-primary btn-lg">PIN сактоо</button>
          </form>
        )}

        {/* 2FA Prompt */}
        {modal.type === '2fa' && (
          <form className="stack-form" style={{ textAlign: 'center' }} onSubmit={(e) => {
            e.preventDefault();
            if (val1.trim() === modal.payload.code) {
              onClose();
              modal.payload.onConfirm();
            } else notify('SMS-код туура эмес');
          }}>
            <div style={{ fontSize: '2rem' }}>📲</div>
            <h2>SMS-код менен ырастоо</h2>
            <div className="sms-honest-note" style={{ textAlign: 'left' }}>
              ℹ️ Реалдуу телефонго SMS жөнөтүү үчүн SMS-шлюз (Nikita SMS / Twilio) туташкан эмес — ошондуктан демо код экранда көрсөтүлдү.
            </div>
            <div className="demo-sms-banner" style={{ textAlign: 'left' }}>
              <div>
                <div className="sms-banner-title">📩 Bizbank SMS</div>
                <div className="sms-banner-code">Код: <strong>{modal.payload.code}</strong></div>
              </div>
              <button type="button" className="btn-secondary sm" onClick={() => setVal1(modal.payload.code)}>Кодду коюу</button>
            </div>
            <input className="input-field amount-big" style={{ textAlign: 'center', letterSpacing: '0.3em' }} maxLength={4} value={val1} onChange={(e) => setVal1(e.target.value)} required />
            <button type="submit" className="btn-primary btn-lg">Ырастоо</button>
          </form>
        )}
      </div>
    </div>
  );
}
