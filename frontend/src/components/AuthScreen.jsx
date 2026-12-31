import { useEffect, useState } from 'react';
import { api, firstNameOf, getLastUser, initialsOf } from '../api';
import BiometricModal from './BiometricModal';
import BizBankLogo from './BizBankLogo';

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
    if (withLoader) withLoader(() => setMode(next), 300);
    else setMode(next);
  };

  // Login state
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loginErr, setLoginErr] = useState('');
  const [busy, setBusy] = useState(false);

  // Runaway login button state
  const [dodgePos, setDodgePos] = useState({ x: 0, y: 0 });
  const [dodgeHint, setDodgeHint] = useState('');

  const canLogin = phone.trim().length > 0 && password.trim().length > 0;

  useEffect(() => {
    if (canLogin) {
      setDodgePos({ x: 0, y: 0 });
      setDodgeHint('');
    }
  }, [canLogin]);

  const dodgeButton = (e) => {
    if (canLogin) return;
    if (e && e.preventDefault) e.preventDefault();

    const options = [
      { x: 94, y: 0 },
      { x: -94, y: 0 },
      { x: 82, y: 38 },
      { x: -82, y: 38 },
      { x: 0, y: 42 },
      { x: 64, y: -4 },
      { x: -64, y: -4 },
    ];
    const filtered = options.filter((o) => Math.hypot(o.x - dodgePos.x, o.y - dodgePos.y) > 45);
    const next = filtered[Math.floor(Math.random() * filtered.length)] || options[0];
    setDodgePos(next);

    if (!phone.trim() && !password.trim()) {
      setDodgeHint('Номер менен паролду жазыңыз');
    } else if (!password.trim()) {
      setDodgeHint('Паролду да жазыңыз');
    } else {
      setDodgeHint('Телефон номерин жазыңыз');
    }
  };

  // Register state
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPwd] = useState('');
  const [regPin, setRegPin] = useState('');
  const [regErr, setRegErr] = useState('');

  // Forgot password state
  const [forgotStep, setForgotStep] = useState(1);
  const [forgotPhone, setForgotPhone] = useState('');
  const [demoSmsCode, setDemoSmsCode] = useState('');
  const [forgotCode, setForgotCode] = useState('');
  const [forgotNewPwd, setForgotNewPwd] = useState('');
  const [forgotErr, setForgotErr] = useState('');

  // PIN unlock state
  const [pinBuf, setPinBuf] = useState('');
  const [pinErr, setPinErr] = useState('');
  const [pinShake, setPinShake] = useState(false);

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
      notify(`Кош келиңиз, ${firstNameOf(res.data.user.full_name)}!`);
    } catch (err) {
      setLoginErr(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleBiometricSuccess = async () => {
    setBusy(true);
    try {
      const res = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ phone: '+996 777 268 153', password: 'Bizbank2026' }),
      });
      onAuthSuccess(res.token, res.data);
      notify(`Кош келиңиз, ${firstNameOf(res.data.user.full_name)}!`);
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
          password: regPassword,
          pin: regPin,
        }),
      });
      onAuthSuccess(res.token, res.data);
      notify('Каттоо ийгиликтүү!');
    } catch (err) {
      setRegErr(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleForgotRequest = async (e) => {
    e.preventDefault();
    setForgotErr('');
    setBusy(true);
    try {
      const res = await api('/api/auth/forgot/request', {
        method: 'POST',
        body: JSON.stringify({ phone: forgotPhone }),
      });
      setDemoSmsCode(res.demo_code);
      setForgotStep(2);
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
      switchAuthMode('login');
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
    <div className="auth-screen-clean">
      {/* Full-bleed crisp snowy Osh background */}
      <img src="/osh-winter.jpg" alt="Ош шаары, Сулайман-Тоо" className="auth-bg-full" />
      <div className="auth-bg-shade" />

      {/* Minimal top bar controls */}
      <div className="auth-top-controls">
        <button className="icon-btn glass-btn" onClick={onToggleSnow} title={snow ? 'Карды өчүрүү' : 'Карды күйгүзүү'} aria-label="Кар">
          <span style={{ fontSize: '1.05rem', opacity: snow ? 1 : 0.45 }}>❄️</span>
        </button>
        <button className="icon-btn glass-btn" onClick={onToggleTheme} title="Тема" aria-label="Тема">
          {theme === 'dark' ? '☀️' : '🌙'}
        </button>
      </div>

      {/* Centered Pure Authentication & Authorization Card */}
      <div className="auth-center-wrap">
        <div className="auth-brand-header">
          <BizBankLogo size={54} />
          <div>
            <div className="auth-brand-name">BizBank</div>
            <div className="auth-brand-sub">Ош · Кыш 2026</div>
          </div>
        </div>

        <div className="auth-card">
          {(mode === 'login' || mode === 'register') && (
            <div className="auth-mode-tabs">
              <button
                type="button"
                className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
                id="tabLogin"
                onClick={() => { setLoginErr(''); switchAuthMode('login'); }}
              >
                Кирүү
              </button>
              <button
                type="button"
                className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
                id="tabRegister"
                onClick={() => { setRegErr(''); switchAuthMode('register'); }}
              >
                Катталуу
              </button>
            </div>
          )}

          {/* ========== LOGIN (Авторизация) ========== */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="auth-form" noValidate>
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
                    onClick={() => { setForgotPhone(phone); setForgotStep(1); setForgotErr(''); setDemoSmsCode(''); switchAuthMode('forgot'); }}
                  >
                    Паролду унуттуңузбу?
                  </button>
                </div>
                <div className="pwd-wrap">
                  <input
                    id="loginPassword"
                    type={showPwd ? 'text' : 'password'}
                    className="input-field"
                    placeholder="Пароль"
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
                  {busy ? 'Кирүүдө...' : canLogin ? 'Кирүү ✓' : 'Кирүү'}
                </button>
              </div>
              {dodgeHint && <div className="dodge-hint" id="dodgeHint">{dodgeHint}</div>}

              <div className="auth-divider"><span>же</span></div>

              <div className="bio-quick-row">
                <button type="button" className="bio-pill-btn" id="faceIdBtn" onClick={() => setBioType('face')}>
                  <span>😊</span> Face ID
                </button>
                <button type="button" className="bio-pill-btn" id="fingerBtn" onClick={() => setBioType('finger')}>
                  <span>👆</span> Бармак изи
                </button>
                <button type="button" className="bio-pill-btn" id="pinTabBtn" onClick={() => { setPinBuf(''); setPinErr(''); switchAuthMode('pin'); }}>
                  <span>🔢</span> PIN
                </button>
              </div>
            </form>
          )}

          {/* ========== REGISTER (Аутентификация / Катталуу) ========== */}
          {mode === 'register' && (
            <form onSubmit={handleRegister} className="auth-form">
              <div className="form-group">
                <label htmlFor="regName">Аты-жөнүңүз</label>
                <input id="regName" className="input-field" placeholder="Асан уулу Акжол" value={regName} onChange={(e) => setRegName(e.target.value)} required />
              </div>
              <div className="form-group">
                <label htmlFor="regPhone">Телефон номери</label>
                <input id="regPhone" type="tel" className="input-field" placeholder="+996 777 000 000" value={regPhone} onChange={(e) => setRegPhone(e.target.value)} required />
              </div>
              <div className="form-group">
                <label htmlFor="regPassword">Пароль</label>
                <input id="regPassword" type="password" className="input-field" placeholder="Кем дегенде 6 белги" value={regPassword} onChange={(e) => setRegPwd(e.target.value)} minLength={6} required />
              </div>
              <div className="form-group">
                <label htmlFor="regPin">PIN-код (4 сан)</label>
                <input id="regPin" type="password" inputMode="numeric" maxLength={4} className="input-field" placeholder="••••" value={regPin} onChange={(e) => setRegPin(e.target.value.replace(/\D/g, '').slice(0, 4))} required />
              </div>
              {regErr && <div className="auth-error">{regErr}</div>}
              <button type="submit" className="btn-primary btn-lg" disabled={busy}>
                {busy ? 'Катталууда...' : 'Катталуу'}
              </button>
            </form>
          )}

          {/* ========== FORGOT PASSWORD ========== */}
          {mode === 'forgot' && (
            <div className="auth-form">
              <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => { setDemoSmsCode(''); switchAuthMode('login'); }}>
                ← Артка
              </button>
              <h2 style={{ fontSize: '1.15rem' }}>Паролду калыбына келтирүү</h2>

              {forgotStep === 1 ? (
                <form onSubmit={handleForgotRequest} className="stack-form">
                  <div className="form-group">
                    <label htmlFor="forgotPhoneInput">Телефон номери</label>
                    <input id="forgotPhoneInput" type="tel" className="input-field" placeholder="+996 777 268 153" value={forgotPhone} onChange={(e) => setForgotPhone(e.target.value)} required />
                  </div>
                  {forgotErr && <div className="auth-error">{forgotErr}</div>}
                  <button type="submit" className="btn-primary btn-lg" disabled={busy}>Код алуу</button>
                </form>
              ) : (
                <form onSubmit={handleForgotReset} className="stack-form">
                  {demoSmsCode && (
                    <div className="demo-sms-banner" id="demoSmsBanner">
                      <div>
                        <div className="sms-banner-title">SMS код ({forgotPhone})</div>
                        <div className="sms-banner-code"><strong>{demoSmsCode}</strong></div>
                      </div>
                      <button type="button" className="btn-secondary sm" onClick={() => setForgotCode(demoSmsCode)}>
                        Коюу
                      </button>
                    </div>
                  )}
                  <div className="form-group">
                    <label htmlFor="forgotCodeInput">SMS-код</label>
                    <input id="forgotCodeInput" className="input-field" inputMode="numeric" maxLength={4} placeholder="••••" value={forgotCode} onChange={(e) => setForgotCode(e.target.value.replace(/\D/g, '').slice(0, 4))} required />
                  </div>
                  <div className="form-group">
                    <label htmlFor="forgotNewPwd">Жаңы пароль</label>
                    <input id="forgotNewPwd" type="password" className="input-field" minLength={6} placeholder="Кем дегенде 6 белги" value={forgotNewPwd} onChange={(e) => setForgotNewPwd(e.target.value)} required />
                  </div>
                  {forgotErr && <div className="auth-error">{forgotErr}</div>}
                  <button type="submit" className="btn-primary btn-lg" disabled={busy}>Сактоо</button>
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
              <div className="bio-quick-row" style={{ width: '100%', marginTop: 6, gridTemplateColumns: 'repeat(2, 1fr)' }}>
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

        <div className="auth-clean-footer">
          {onOpenBio && (
            <button type="button" id="openBioFromAuthBtn" onClick={onOpenBio}>
              📖 Өмүр баяны
            </button>
          )}
          <span>·</span>
          <span>© 2026 BizBank · Асан уулу Акжол</span>
        </div>
      </div>

      <BiometricModal
        type={bioType}
        open={Boolean(bioType)}
        onClose={() => setBioType(null)}
        onSuccess={() => {
          setBioType(null);
          handleBiometricSuccess();
        }}
      />
    </div>
  );
}
