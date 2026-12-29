import { useState } from 'react';
import { api } from '../api';

export default function SupportDrawer({ open, onClose, faq = [] }) {
  const [messages, setMessages] = useState([
    { from: 'bot', text: 'Салам! Мен Bizbank 24/7 жардамчысы. Ош филиалы, Virtual Visa, депозит же которуу боюнча сурооңузду жазыңыз! ❄️', time: 'Азыр' },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  if (!open) return null;

  const sendMsg = async (text) => {
    const clean = text.trim();
    if (!clean) return;
    setMessages((m) => [...m, { from: 'user', text: clean, time: 'Азыр' }]);
    setInput('');
    setSending(true);
    try {
      const res = await api('/api/support/chat', { method: 'POST', body: JSON.stringify({ message: clean }) });
      setMessages((m) => [...m, { from: 'bot', text: res.reply, time: res.time }]);
    } catch {
      setMessages((m) => [...m, { from: 'bot', text: 'Байланыш үзүлдү. Кыска номер: 9999.', time: 'Азыр' }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="support-drawer">
      <div className="support-head">
        <div>
          <strong>💬 Bizbank Жардам 24/7</strong>
          <div className="muted" style={{ color: 'rgba(255,255,255,.78)', fontSize: '0.75rem' }}>Ош филиалы · Кыска номер 9999</div>
        </div>
        <button className="support-close" onClick={onClose}>✕</button>
      </div>

      <div className="support-messages">
        {messages.map((m, idx) => (
          <div key={idx} className={`chat-bubble ${m.from}`}>
            <div>{m.text}</div>
          </div>
        ))}
        <div className="support-chips">
          {faq.slice(0, 3).map((f) => (
            <button key={f.q} className="faq-chip" onClick={() => sendMsg(f.q)}>{f.q}</button>
          ))}
        </div>
      </div>

      <form
        className="support-form"
        onSubmit={(e) => {
          e.preventDefault();
          sendMsg(input);
        }}
      >
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Сурооңузду жазыңыз..." disabled={sending} />
        <button type="submit" className="btn-primary" style={{ padding: '10px 14px' }}>➤</button>
      </form>
    </div>
  );
}
