import { initialsOf } from '../api';

export default function AuthorBioView({ user, onBack }) {
  const bioRows = [
    ['Толук аты-жөнү', 'Асан уулу Акжол'],
    ['Туулган жылы', '2006-жыл'],
    ['Туулган жери', 'Кичик-Алай (Ош облусу, Кыргызстан)'],
    ['Үй-бүлөсү', 'Үйдүн эң кичүүсү — 4 бир тууган (2 эжеси, 1 агасы бар)'],
    ['Колледж билими', '2024-жылы ОшТУнун Колледжине тапшырып, 2026-жылы окууну ийгиликтүү аяктаган'],
    ['Жогорку билими', 'Азыркы учурда ОшТУнун Жогорку окуу жайында сырттан окуп жатат'],
    ['Банктын аталышы', 'BizBank — заманбап санарип банк'],
    ['Ким негиздеген?', 'Асан уулу Акжол (2026-жыл)'],
    ['Түзүлгөн тилдер', 'Python (FastAPI + SQLite), React (Vite), HTML5, CSS3, JavaScript жана башка заманбап тилдер'],
    ['Түзүү максаты', 'Кыргызстандын элине пайда алып келе турган ыңгайлуу, коопсуз жана заманбап сайт жасоо'],
    ['Байланыш', '+996 777 268 153 · aasanuulu354@gmail.com'],
  ];

  const timeline = [
    { year: '2006', title: 'Кичик-Алайда төрөлгөн', desc: 'Үйдүн эң кичүүсү (2 эжеси, 1 агасы бар).' },
    { year: '2024', title: 'ОшТУнун Колледжине тапшырды', desc: 'IT жана заманбап технологиялар багытында билим алуу башталды.' },
    { year: '2026', title: 'Колледжди ийгиликтүү аяктады', desc: 'Окууну ийгиликтүү бүтүрүп, ОшТУнун Жогорку окуу жайына сырттан улантты.' },
    { year: '2026', title: 'BizBank түзүлдү', desc: 'Python, React жана башка тилдерде Кыргызстандын элине пайдалуу санарип банк платформасы ишке кирди.' },
  ];

  return (
    <div className="bio-page tab-view active">
      {onBack && (
        <button className="link-btn" style={{ marginBottom: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }} onClick={onBack}>
          ← Артка кайтуу
        </button>
      )}

      {/* Boz Uy Hero Banner */}
      <div className="bio-hero">
        <img src="/boz-uy-winter.jpg" alt="Кыргыздын улуттук боз үйү" className="bio-hero-img" />
        <div className="bio-hero-overlay" />
        <div className="bio-hero-content">
          {user?.avatar_url ? (
            <img src={user.avatar_url} alt="Асан уулу Акжол" className="bio-avatar avatar-img" />
          ) : (
            <div className="bio-avatar">{initialsOf('Асан уулу Акжол')}</div>
          )}
          <div>
            <span className="bio-badge">❄️ Банктын тарыхы &amp; Негиздөөчү</span>
            <h1>Сайтты түзгөн адамдын өмүр баяны</h1>
            <p className="bio-hero-sub">
              Асан уулу Акжол · 2006-жыл · Кичик-Алай · ОшТУ · BizBank негиздөөчүсү
            </p>
          </div>
        </div>
      </div>

      {/* Smooth Structured Table */}
      <div className="panel-card" style={{ marginTop: 20 }}>
        <div className="panel-header" style={{ marginBottom: 16 }}>
          <div>
            <h2>📋 Толук маалымат &amp; Банктын тарыхы</h2>
            <p className="muted">Ким ачты, эмне үчүн ачкан, билими жана колдонулган технологиялар</p>
          </div>
        </div>

        <div className="smooth-table-wrap">
          <table className="smooth-table">
            <thead>
              <tr>
                <th>Бөлүм</th>
                <th>Толук маалымат</th>
              </tr>
            </thead>
            <tbody>
              {bioRows.map(([label, value], i) => (
                <tr key={label} className={i % 2 === 1 ? 'alt' : ''}>
                  <td className="st-key">{label}</td>
                  <td className="st-val">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Story Card */}
      <div className="panel-card bio-story-card" style={{ marginTop: 20 }}>
        <h2>🏔️ Кыскача баян</h2>
        <p>
          <strong>Асан уулу Акжол</strong> 2006-жылы <strong>Кичик-Алайда</strong> туулган. Ал үйдүн эң кичүүсү —
          <strong> 4 бир тууган</strong> (2 эжеси, 1 агасы бар). Акжол <strong>2024-жылы ОшТУнун Колледжине</strong> тапшырып,
          <strong> 2026-жылы окууну ийгиликтүү аяктаган</strong>. Азыркы учурда <strong>ОшТУнун Жогорку окуу жайында сырттан</strong> окуп жатат.
        </p>
        <p style={{ marginTop: 10 }}>
          <strong>BizBank</strong> сайтын <strong>Python, React</strong> жана башка заманбап тилдердин жардамында түзгөн.
          Түзүү максаты — <strong>Кыргызстандын элине пайда алып келе турган</strong> ыңгайлуу, коопсуз жана заманбап санарип банк платформасын жасоо.
        </p>
      </div>

      {/* Timeline */}
      <div className="panel-card" style={{ marginTop: 20 }}>
        <h2 style={{ marginBottom: 16 }}>⏳ Өмүр жолу жана BizBank тарыхы</h2>
        <div className="bio-timeline">
          {timeline.map((item, idx) => (
            <div className="tl-item" key={idx}>
              <div className="tl-year">{item.year}</div>
              <div className="tl-dot" />
              <div className="tl-body">
                <strong>{item.title}</strong>
                <div className="muted">{item.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
