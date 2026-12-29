import { useEffect, useState } from 'react';
import { api, firstNameOf, getLastUser, initialsOf } from '../api';
import BiometricModal from './BiometricModal';

export default function AuthScreen({
  initialMode = 'login',
  onAuthSuccess,
  theme,
  onToggleTheme,
  snow,
  onToggleSnow,
  notify,
  withLoader,
  onOpenBio,
}) {
  const lastUser = getLastUser() || {
    phone: '+996 777 268 153',
    full_name: 'Асан уулу Акжол',
    pin_enabled: true,
    avatar_url: '',
  };
  const [mode, setMode] = useState(initialMode === 'pin' ? 'pin' : 'login');
  const [bioType, setBioType] = useState(null); // 'face' | 'finger' | null
  const switchAuthMode = (next) => {
    if (withLoader) withLoader(() => setMode(next), 320);
    else setMode(next);
  };

  // Login state
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loginErr, setLoginErr] = useState('');
  const [busy, setBusy] = useState(false);

  // Runaway login button state!
  const [dodgePos, setDodgePos] = useState({ x: 0, y: 0 });
  const [dodgeCount, setDodgeCount] = useState(0);
  const [dodgeHint, setDodgeHint] = useState('');

  const canLogin = phone.trim().length > 0 && password.trim().length > 0;

  // Snap back cleanly when both fields are filled
  useEffect(() => {
    if (canLogin) {
      setDodgePos({ x: 0, y: 0 });
      setDodgeHint('');
    }
  }, [canLogin]);

  const dodgeButton = (e) => {
    if (canLogin) return;
    if (e && e.preventDefault) e.preventDefault();

    // Pick a noticeable jump different from current position inside bounded arena
    const options = [
      { x: 108, y: 0 },
      { x: -108, y: 0 },
      { x: 96, y: 42 },
      { x: -96, y: 42 },
      { x: 0, y: 46 },
      { x: 76, y: -6 },
      { x: -76, y: -6 },
    ];
    const filtered = options.filter((o) => Math.hypot(o.x - dodgePos.x, o.y - dodgePos.y) > 50);
    const next = filtered[Math.floor(Math.random() * filtered.length)] || options[0];
    setDodgePos(next);
    setDodgeCount((c) => c + 1);

    if (!phone.trim() && !password.trim()) {
      setDodgeHint('Алдымен номер менен паролду жазыңыз! ❄️');
    } else if (!password.trim()) {
      setDodgeHint('Паролду да жазыңыз — ошондо кнопка токтоп калат! 🔒');
    } else {
      setDodgeHint('Телефон номериңизди да жазыңыз! 📱');
    }
  };

  // Register state
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regCity, setRegCity] = useState('Ош ш.');
  const [regPwd, setRegPwd] = useState('');
  const [regPin, setRegPin] = useState('');
  const [regErr, setRegErr] = useState('');

  // Forgot password state
  const [forgotStep, setForgotStep] = useState(1); // 1: request, 2: reset
  const [forgotPhone, setForgotPhone] = useState('');
  const [demoSmsCode, setDemoSmsCode] = useState('');
  const [forgotCode, setForgotCode] = useState('');
  const [forgotNewPwd, setForgotNewPwd] = useState('');
  const [forgotMsg, setForgotMsg] = useState('');
  const [forgotErr, setForgotErr] = useState('');

  // PIN unlock state
  const [pinBuf, setPinBuf] = useState('');
  const [pinErr, setPinErr] = useState('');
  const [pinShake, setPinShake] = useState(false);

  const pwdScore = (() => {
    let s = 0;
    if (regPwd.length >= 6) s++;
    if (regPwd.length >= 10) s++;
    if (/[A-ZА-Я]/.test(regPwd)) s++;
    if (/\d/.test(regPwd)) s++;
    if (/[^A-Za-zА-Яа-я0-9]/.test(regPwd)) s++;
    return Math.min(s, 4);
  })();

  const strengthMeta = [
    { w: '0%', c: 'transparent', t: 'Паролдун коопсуздугу' },
    { w: '25%', c: '#ef4444', t: 'Алсыз пароль' },
    { w: '50%', c: '#f59e0b', t: 'Орточо пароль' },
    { w: '75%', c: '#10b981', t: 'Жакшы пароль' },
    { w: '100%', c: '#059669', t: 'Абдан күчтүү пароль ✓' },
  ][pwdScore];

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!canLogin) {
      dodgeButton(e);
      return;
    }
    setLoginErr('');
    setBusy(true);
    try {
      const res = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ phone, password }),
      });
      onAuthSuccess(res.token, res.data);
      notify(`Кош келиңиз, ${firstNameOf(res.data.user.full_name)}! ❄️`);
    } catch (err) {
      setLoginErr(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDemoLogin = async () => {
    setPhone('+996 777 268 153');
    setPassword('Bizbank2026');
    setLoginErr('');
    setBusy(true);
    try {
      const res = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ phone: '+996 777 268 153', password: 'Bizbank2026' }),
      });
      onAuthSuccess(res.token, res.data);
      notify('Кош келиңиз, Акжол! (Ош демо) 🏔️');
    } catch (err) {
      setLoginErr(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setRegErr('');
    setBusy(true);
    try {
      const res = await api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          full_name: regName,
          phone: regPhone,
          email: regEmail,
          city: regCity,
          password: regPwd,
          pin: regPin,
        }),
      });
      onAuthSuccess(res.token, res.data);
      notify('Каттоо ийгиликтүү! Virtual Visa картаңызга 15 000 сом 🎉');
    } catch (err) {
      setRegErr(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleForgotRequest = async (e) => {
    e.preventDefault();
    setForgotErr('');
    setForgotMsg('');
    setBusy(true);
    try {
      const res = await api('/api/auth/forgot/request', {
        method: 'POST',
        body: JSON.stringify({ phone: forgotPhone }),
      });
      setDemoSmsCode(res.demo_code);
      setForgotStep(2);
      setForgotMsg(`Демо SMS-код экранда жогоруда көрсөтүлдү: ${res.demo_code}`);
    } catch (err) {
      setForgotErr(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleForgotReset = async (e) => {
    e.preventDefault();
    setForgotErr('');
    setBusy(true);
    try {
      const res = await api('/api/auth/forgot/reset', {
        method: 'POST',
        body: JSON.stringify({ phone: forgotPhone, code: forgotCode, new_password: forgotNewPwd }),
      });
      notify(res.message);
      setPhone(forgotPhone);
      setPassword(forgotNewPwd);
      setForgotStep(1);
      setDemoSmsCode('');
      setForgotCode('');
      setForgotNewPwd('');
      setMode('login');
    } catch (err) {
      setForgotErr(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handlePinDigit = async (digit) => {
    if (pinBuf.length >= 4 || !lastUser) return;
    const next = pinBuf + digit;
    setPinBuf(next);
    setPinErr('');
    if (next.length === 4) {
      try {
        const res = await api('/api/auth/pin-login', {
          method: 'POST',
          body: JSON.stringify({ phone: lastUser.phone, pin: next }),
        });
        onAuthSuccess(res.token, res.data);
      } catch (err) {
        setPinErr(err.message);
        setPinShake(true);
        setTimeout(() => {
          setPinShake(false);
          setPinBuf('');
        }, 420);
      }
    }
  };

  return (
    <div className="auth-screen">
      {/* Left: Snowy Osh / Sulaiman-Too Photo Showcase */}
      <div className="auth-showcase">
        <img src="/osh-winter.jpg" alt="Ош шаары, Сулайман-Тоо — кышкы көрүнүш" className="osh-bg-img" />
        <div className="osh-bg-overlay" />

        <div className="showcase-top">
          <div className="brand">
            <div className="brand-logo">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <text x="11" y="18" fontFamily="Manrope, Inter, Arial, sans-serif" fontSize="18" fontWeight="800" textAnchor="middle" fill="white">B</text>
                <circle cx="19" cy="6" r="2.3" fill="#F5B700" />
              </svg>
            </div>
            <div className="brand-text">
              <span className="brand-name" style={{ color: '#fff' }}>Bizbank</span>
              <span className="brand-tag" style={{ color: 'rgba(255,255,255,.8)' }}>Python + React · Санарип банк</span>
            </div>
          </div>

          <div className="osh-location-pill">
            <span>❄️</span> Ош · Сулайман-Тоо · Кыш 2026
          </div>
        </div>

        <div className="showcase-body">
          <h1>
            Оштун кышында —<br />
            <span>жылуу</span> жана коопсуз<br />
            банкинг.
          </h1>
          <p className="showcase-desc">
            Virtual Visa карталар, 0% которуулар, QR төлөмдөр, Ошэлектро &amp; коммуналка, 16% «Жаңы жылдык» депозит жана 24/7 коргоо.
          </p>
        </div>

        <div className="showcase-metrics">
          <div><strong>0%</strong><span>Bizbank которуу</span></div>
          <div><strong>16%</strong><span>Кышкы депозит</span></div>
          <div><strong>5%</strong><span>QR кэшбэк</span></div>
          <div><strong>PBKDF2</strong><span>Коопсуздук</span></div>
        </div>
        <div className="author-badge-showcase">Жасап чыккан: <strong>Асан уулу Акжол</strong></div>
      </div>

      {/* Right: Auth Card */}
      <div className="auth-panel">
        <div className="auth-top-controls">
          <button className="icon-btn" onClick={onToggleSnow} title={snow ? 'Карды өчүрүү' : 'Карды күйгүзүү'} aria-label="Кар">
            <span style={{ fontSize: '1.05rem', opacity: snow ? 1 : 0.45 }}>❄️</span>
          </button>
          <button className="icon-btn" onClick={onToggleTheme} title="Теманы алмаштыруу" aria-label="Тема">
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
        </div>

        <div className="auth-card">
          {(mode === 'login' || mode === 'register') && (
            <div className="auth-mode-tabs">
              <button className={`auth-tab ${mode === 'login' ? 'active' : ''}`} id="tabLogin" onClick={() => { setMode('login'); setLoginErr(''); }}>
                Кирүү
              </button>
              <button className={`auth-tab ${mode === 'register' ? 'active' : ''}`} id="tabRegister" onClick={() => { setMode('register'); setRegErr(''); }}>
                Катталуу
              </button>
            </div>
          )}

          {/* ========== LOGIN ========== */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="auth-form" noValidate>
              <div>
                <h2>Кош келиңиз! ❄️</h2>
                <p className="muted">Телефон номериңиз жана паролуңуз менен кириңиз</p>
              </div>

              <div className="form-group">
                <label htmlFor="loginPhone">Телефон номери</label>
                <input
                  id="loginPhone"
                  type="tel"
                  className="input-field"
                  placeholder="+996 777 268 153"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="username"
                />
              </div>

              <div className="form-group">
                <div className="label-row">
                  <label htmlFor="loginPassword">Пароль</label>
                  <button
                    type="button"
                    className="link-btn sm"
                    id="forgotPasswordBtn"
                    onClick={() => { setForgotPhone(phone); setForgotStep(1); setForgotErr(''); setForgotMsg(''); setDemoSmsCode(''); setMode('forgot'); }}
                  >
                    Паролду унуттуңузбу?
                  </button>
                </div>
                <div className="pwd-wrap">
                  <input
                    id="loginPassword"
                    type={showPwd ? 'text' : 'password'}
                    className="input-field"
                    placeholder="Паролуңузду жазыңыз"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                  />
                  <button type="button" className="pwd-eye" onClick={() => setShowPwd((v) => !v)} aria-label="Паролду көрсөтүү">
                    {showPwd ? '🙈' : '👁'}
                  </button>
                </div>
              </div>

              {loginErr && <div className="auth-error">{loginErr}</div>}

              {/* Runaway Button Arena */}
              <div className={`runaway-arena ${!canLogin ? 'active' : ''}`}>
                <button
                  type="submit"
                  id="loginSubmitBtn"
                  disabled={busy}
                  className={`btn-primary runaway-btn ${canLogin ? 'ready' : 'evasive'}`}
                  style={{
                    transform: canLogin ? 'translate(0px, 0px)' : `translate(${dodgePos.x}px, ${dodgePos.y}px)`,
                  }}
                  onMouseEnter={dodgeButton}
                  onClick={(e) => {
                    if (!canLogin) dodgeButton(e);
                  }}
                >
                  {busy ? 'Кирип жатат...' : canLogin ? 'Кирүү ✓' : 'Кирүү'}
                </button>
              </div>
              {dodgeHint && (
                <div className="dodge-hint" id="dodgeHint">
                  {dodgeHint} {dodgeCount >= 3 ? '😉' : ''}
                </div>
              )}

              <div className="bio-quick-row">
                <button type="button" className="bio-pill-btn" id="faceIdBtn" onClick={() => setBioType('face')}>
                  <span>😊</span> Face ID
                </button>
                <button type="button" className="bio-pill-btn" id="fingerBtn" onClick={() => setBioType('finger')}>
                  <span>👆</span> Бармак изи
                </button>
                <button type="button" className="bio-pill-btn" id="pinTabBtn" onClick={() => { setPinBuf(''); setPinErr(''); switchAuthMode('pin'); }}>
                  <span>🔢</span> PIN-код
                </button>
              </div>

              <div className="auth-divider"><span>же</span></div>
              <button type="button" className="btn-secondary btn-lg" id="demoLoginBtn" onClick={handleDemoLogin} disabled={busy}>
                Демо аккаунт менен көрүү (Акжол)
              </button>
              <p className="auth-footnote">
                Демо: <strong>+996 777 268 153</strong> · пароль: <strong>Bizbank2026</strong> · PIN: <strong>1234</strong>
              </p>
            </form>
          )}

          {/* ========== REGISTER ========== */}
          {mode === 'register' && (
            <form onSubmit={handleRegister} className="auth-form">
              <div>
                <h2>Жаңы аккаунт ачуу</h2>
                <p className="muted">Белекке 15 000 сом + Virtual Visa карта 🎉</p>
              </div>
              <div className="form-group">
                <label htmlFor="regName">Толук аты-жөнүңүз</label>
                <input id="regName" className="input-field" placeholder="Мисалы: Асан Уулу Бекзат" value={regName} onChange={(e) => setRegName(e.target.value)} required />
              </div>
              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor="regPhone">Телефон номери</label>
                  <input id="regPhone" type="tel" className="input-field" placeholder="+996 700 123 456" value={regPhone} onChange={(e) => setRegPhone(e.target.value)} required />
                </div>
                <div className="form-group">
                  <label htmlFor="regCity">Шаар</label>
                  <select id="regCity" className="input-field" value={regCity} onChange={(e) => setRegCity(e.target.value)}>
                    <option>Ош ш.</option>
                    <option>Бишкек ш.</option>
                    <option>Жалал-Абад ш.</option>
                    <option>Каракол ш.</option>
                    <option>Баткен ш.</option>
                    <option>Нарын ш.</option>
                    <option>Талас ш.</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="regEmail">Email (милдеттүү эмес)</label>
                <input id="regEmail" type="email" className="input-field" placeholder="example@mail.kg" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="regPassword">Пароль (кем дегенде 6 белги)</label>
                <input id="regPassword" type="password" className="input-field" placeholder="Күчтүү пароль" value={regPwd} onChange={(e) => setRegPwd(e.target.value)} minLength={6} required />
                <div className="pwd-strength">
                  <div className="pwd-strength-bar" style={{ width: strengthMeta.w, background: strengthMeta.c }} />
                </div>
                <span className="pwd-strength-text">{strengthMeta.t}</span>
              </div>
              <div className="form-group">
                <label htmlFor="regPin">4-сандуу PIN-код</label>
                <input id="regPin" type="password" inputMode="numeric" maxLength={4} className="input-field" placeholder="••••" value={regPin} onChange={(e) => setRegPin(e.target.value.replace(/\D/g, '').slice(0, 4))} required />
              </div>
              {regErr && <div className="auth-error">{regErr}</div>}
              <button type="submit" className="btn-primary btn-lg" disabled={busy}>
                {busy ? 'Катталууда...' : 'Катталуу жана кирүү'}
              </button>
            </form>
          )}

          {/* ========== FORGOT PASSWORD ========== */}
          {mode === 'forgot' && (
            <div className="auth-form">
              <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => { setDemoSmsCode(''); setMode('login'); }}>
                ← Кирүүгө кайтуу
              </button>
              <div>
                <h2>Паролду калыбына келтирүү</h2>
                <p className="muted">
                  {forgotStep === 1
                    ? 'Катталган телефон номериңизди жазыңыз (демо SMS-код экранда пайда болот)'
                    : 'Экрандагы SMS-кодду жазып, жаңы пароль коюңуз'}
                </p>
              </div>

              <div className="sms-honest-note">
                ℹ️ <strong>SMS тууралуу:</strong> бул демо сайтта реалдуу SMS-шлюз (Nikita SMS / Twilio) туташкан эмес, ошондуктан телефонго SMS барбайт — ырастоо коду түз <strong>ушул экранда</strong> көрсөтүлөт.
              </div>

              {forgotStep === 1 ? (
                <form onSubmit={handleForgotRequest} className="stack-form">
                  <div className="form-group">
                    <label htmlFor="forgotPhoneInput">Телефон номери</label>
                    <input id="forgotPhoneInput" type="tel" className="input-field" placeholder="+996 777 268 153" value={forgotPhone} onChange={(e) => setForgotPhone(e.target.value)} required />
                  </div>
                  {forgotErr && <div className="auth-error">{forgotErr}</div>}
                  <button type="submit" className="btn-primary btn-lg" disabled={busy}>Демо SMS-код алуу</button>
                </form>
              ) : (
                <form onSubmit={handleForgotReset} className="stack-form">
                  {demoSmsCode && (
                    <div className="demo-sms-banner" id="demoSmsBanner">
                      <div>
                        <div className="sms-banner-title">📩 Bizbank SMS ({forgotPhone})</div>
                        <div className="sms-banner-code">Сиздин код: <strong>{demoSmsCode}</strong></div>
                      </div>
                      <button type="button" className="btn-secondary sm" onClick={() => setForgotCode(demoSmsCode)}>
                        Кодду коюу
                      </button>
                    </div>
                  )}
                  <div className="form-group">
                    <label htmlFor="forgotCodeInput">SMS-код (4 сан)</label>
                    <input id="forgotCodeInput" className="input-field" inputMode="numeric" maxLength={4} placeholder={demoSmsCode || '••••'} value={forgotCode} onChange={(e) => setForgotCode(e.target.value.replace(/\D/g, '').slice(0, 4))} required />
                  </div>
                  <div className="form-group">
                    <label htmlFor="forgotNewPwd">Жаңы пароль</label>
                    <input id="forgotNewPwd" type="password" className="input-field" minLength={6} placeholder="Кем дегенде 6 белги" value={forgotNewPwd} onChange={(e) => setForgotNewPwd(e.target.value)} required />
                  </div>
                  {forgotErr && <div className="auth-error">{forgotErr}</div>}
                  <button type="submit" className="btn-primary btn-lg" disabled={busy}>Паролду жаңыртуу</button>
                </form>
              )}
            </div>
          )}

          {/* ========== PIN UNLOCK ========== */}
          {mode === 'pin' && lastUser && (
            <div className="pin-box">
              <div className="pin-user-chip">
                {lastUser.avatar_url ? (
                  <img src={lastUser.avatar_url} alt={lastUser.full_name} className="avatar lg avatar-img" />
                ) : (
                  <div className="avatar lg">{initialsOf(lastUser.full_name)}</div>
                )}
                <div>
                  <strong>{lastUser.full_name}</strong>
                  <div className="muted">{lastUser.phone}</div>
                </div>
              </div>
              <h2 style={{ marginTop: 6 }}>PIN-кодду киргизиңиз</h2>
              <div className={`pin-dots ${pinShake ? 'shake' : ''}`}>
                {[0, 1, 2, 3].map((i) => <span key={i} className={i < pinBuf.length ? 'filled' : ''} />)}
              </div>
              {pinErr && <div className="auth-error" style={{ width: '100%' }}>{pinErr}</div>}
              <div className="pin-pad">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                  <button key={d} type="button" onClick={() => handlePinDigit(d)}>{d}</button>
                ))}
                <button type="button" className="pin-action" onClick={() => switchAuthMode('login')}>Пароль</button>
                <button type="button" onClick={() => handlePinDigit('0')}>0</button>
                <button type="button" className="pin-action" onClick={() => setPinBuf((b) => b.slice(0, -1))}>⌫</button>
              </div>
              <div className="bio-quick-row" style={{ width: '100%', marginTop: 6 }}>
                <button type="button" className="bio-pill-btn" onClick={() => setBioType('face')}>
                  <span>😊</span> Face ID
                </button>
                <button type="button" className="bio-pill-btn" onClick={() => setBioType('finger')}>
                  <span>👆</span> Бармак изи
                </button>
              </div>
            </div>
          )}
        </div>

        {onOpenBio && (
          <button type="button" className="auth-bio-link" id="openBioFromAuthBtn" onClick={onOpenBio}>
            📖 Сайтты түзгөн адамдын өмүр баяны &amp; Банктын тарыхы →
          </button>
        )}

        <div className="author-credit-auth">
          © 2026 BizBank · Жасап чыккан: <strong>Асан уулу Акжол</strong>
        </div>
      </div>

      <BiometricModal
        type={bioType}
        open={Boolean(bioType)}
        onClose={() => setBioType(null)}
        onSuccess={() => {
          setBioType(null);
          handleDemoLogin();
        }}
      />
    </div>
  );
}
