import { fmtMoney, maskCard } from '../api';

export default function BankCard({ card, revealed = false, hiddenBalance = false, onClick }) {
  return (
    <div
      className={`bank-card ${card.theme} ${card.frozen ? 'frozen' : ''}`}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onClick?.()}
    >
      <div className="bc-shine" aria-hidden="true" />
      <div className="bc-top">
        <span className="bc-title">{card.name}</span>
        <span className="bc-badge">{card.frozen ? 'ТОҢДУРУЛГАН' : card.badge}</span>
      </div>

      <div className="bc-chip-row">
        <span className="bc-chip" aria-hidden="true" />
        <span className="bc-wave" aria-hidden="true">)))</span>
      </div>

      <div className="bc-balance">{fmtMoney(card.balance, card.currency, hiddenBalance)}</div>

      <div className="bc-bottom">
        <span className="bc-num">{revealed ? card.card_number : maskCard(card.card_number)}</span>
        <span className="bc-network">{card.network}</span>
      </div>
    </div>
  );
}
