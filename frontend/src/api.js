const TOKEN_KEY = 'bizbank_token_py_v1';
const LAST_USER_KEY = 'bizbank_last_user_v1';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getLastUser() {
  try {
    return JSON.parse(localStorage.getItem(LAST_USER_KEY) || 'null');
  } catch {
    return null;
  }
}

export function setLastUser(user) {
  if (user) {
    localStorage.setItem(
      LAST_USER_KEY,
      JSON.stringify({
        phone: user.phone,
        full_name: user.full_name,
        pin_enabled: user.pin_enabled,
        avatar_url: user.avatar_url || '',
      })
    );
  } else localStorage.removeItem(LAST_USER_KEY);
}

export async function api(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || data.message || 'Серверде ката кетти');
  }
  return data;
}

export function fmtNum(n, decimals = 2) {
  return Number(n || 0)
    .toLocaleString('ru-RU', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    .replace(/\u00a0/g, ' ');
}

export function fmtMoney(amount, currency = 'KGS', hidden = false) {
  if (hidden) return '••••••';
  const num = Number(amount || 0);
  const dec = Math.abs(num % 1) < 0.001 ? 0 : 2;
  if (currency === 'USD') return `$${fmtNum(num, dec)}`;
  if (currency === 'EUR') return `€${fmtNum(num, dec)}`;
  return `${fmtNum(num, dec)} сом`;
}

export function maskCard(num = '') {
  const clean = String(num).replace(/\s/g, '');
  return `•••• ${clean.slice(-4) || '0000'}`;
}

export function initialsOf(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'BB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  if (parts.length >= 3 && /^(уулу|кызы)$/i.test(parts[1])) {
    return (parts[0][0] + parts[2][0]).toUpperCase();
  }
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function firstNameOf(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 3 && /^(уулу|кызы)$/i.test(parts[1])) return parts[2];
  return parts.length >= 2 ? parts[1] : parts[0] || 'Дос';
}
