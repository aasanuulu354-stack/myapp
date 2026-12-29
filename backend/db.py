import hashlib
import hmac
import json
import os
import random
import secrets
import sqlite3
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

DB_PATH = os.path.join(os.path.dirname(__file__), "bizbank.db")

EXCHANGE_RATES = [
    {"code": "USD", "flag": "🇺🇸", "name": "АКШ доллары", "buy": 86.70, "sell": 87.10},
    {"code": "EUR", "flag": "🇪🇺", "name": "Евро", "buy": 91.40, "sell": 92.20},
    {"code": "RUB", "flag": "🇷🇺", "name": "Орус рубли", "buy": 0.87, "sell": 0.90},
    {"code": "KZT", "flag": "🇰🇿", "name": "Казак тенгеси", "buy": 0.17, "sell": 0.19},
]

PROVIDERS = [
    {"id": "osh-electro", "name": "Ошэлектро", "cat": "utilities", "icon": "⚡", "bg": "#fef9c3", "fee": "0%", "hint": "Эсеп № (9 сан)"},
    {"id": "osh-water", "name": "Ошгорводоканал", "cat": "utilities", "icon": "💧", "bg": "#dbeafe", "fee": "0%", "hint": "Эсеп №"},
    {"id": "osh-gas", "name": "Ошгаз (Газпром)", "cat": "utilities", "icon": "🔥", "bg": "#ffedd5", "fee": "0%", "hint": "Эсеп №"},
    {"id": "osh-tazalyk", "name": "Ош-Тазалык", "cat": "utilities", "icon": "♻️", "bg": "#d1fae5", "fee": "0%", "hint": "Дарек / Эсеп №"},
    {"id": "sever-electro", "name": "Северэлектро", "cat": "utilities", "icon": "💡", "bg": "#fef3c7", "fee": "0%", "hint": "Эсеп №"},
    {"id": "bish-water", "name": "Бишкекводоканал", "cat": "utilities", "icon": "🚰", "bg": "#e0f2fe", "fee": "0%", "hint": "Эсеп №"},
    {"id": "o-mobile", "name": "O! Байланыш", "cat": "mobile", "icon": "📱", "bg": "#fce7f3", "fee": "0%", "hint": "+996 70X XXX XXX"},
    {"id": "beeline", "name": "Beeline KG", "cat": "mobile", "icon": "📶", "bg": "#fef3c7", "fee": "0%", "hint": "+996 77X XXX XXX"},
    {"id": "mega", "name": "MEGA", "cat": "mobile", "icon": "📞", "bg": "#dcfce7", "fee": "0%", "hint": "+996 55X XXX XXX"},
    {"id": "aknet", "name": "Aknet Интернет", "cat": "internet", "icon": "🌐", "bg": "#e0e7ff", "fee": "0%", "hint": "Келишим №"},
    {"id": "homeline", "name": "Homeline", "cat": "internet", "icon": "🏠", "bg": "#f3e8ff", "fee": "0%", "hint": "Логин / ID"},
    {"id": "megaline", "name": "Megaline", "cat": "internet", "icon": "🛰️", "bg": "#e0f2fe", "fee": "0%", "hint": "Келишим №"},
    {"id": "fines", "name": "Айып пул (Коопсуз шаар)", "cat": "gov", "icon": "🚦", "bg": "#fee2e2", "fee": "0%", "hint": "Протокол № же мам. номер"},
    {"id": "tax", "name": "Салык кызматы (ГНС)", "cat": "gov", "icon": "🏛️", "bg": "#e2e8f0", "fee": "0%", "hint": "ИНН / Төлөм коду"},
    {"id": "osago", "name": "ОСАГО камсыздандыруу", "cat": "gov", "icon": "🚗", "bg": "#dbeafe", "fee": "0%", "hint": "Мам. номер (01KG...)"},
    {"id": "edu", "name": "ОшМУ / Окуу акысы", "cat": "other", "icon": "🎓", "bg": "#fef3c7", "fee": "0%", "hint": "Студент ID / Келишим"},
    {"id": "travel", "name": "Авиабилет (BizTravel)", "cat": "other", "icon": "✈️", "bg": "#e0f2fe", "fee": "0%", "hint": "Брондоо коду"},
    {"id": "charity", "name": "Кайрымдуулук фонду", "cat": "other", "icon": "💚", "bg": "#dcfce7", "fee": "0%", "hint": "Аты-жөнү же аноним"},
]

FAVORITE_CONTACTS = [
    {"name": "Айгерим", "phone": "+996 555 214 890", "bank": "Bizbank", "initials": "АБ", "color": "#009d65"},
    {"name": "Тимур", "phone": "+996 700 842 119", "bank": "MBANK", "initials": "ТК", "color": "#0284c7"},
    {"name": "Нурлан", "phone": "+996 772 309 441", "bank": "Bizbank", "initials": "НМ", "color": "#d97706"},
    {"name": "Апама", "phone": "+996 501 664 205", "bank": "Bizbank", "initials": "АА", "color": "#be185d"},
    {"name": "Данияр", "phone": "+996 558 910 332", "bank": "O!Dengi", "initials": "ДТ", "color": "#475569"},
]

FAQ_ITEMS = [
    {"q": "Виртуалдык Visa картаны кантип иштетем?", "a": "«Карталар» бөлүмүнө кирип, «Жаңы Virtual Visa» баскычын басыңыз. Реквизиттерди көрүү, CVV көчүрүү, онлайн лимит коюу жана «Онлайн төлөм сыноо» аркылуу дароо колдоно аласыз."},
    {"q": "Паролумду унутсам эмне кылам?", "a": "Кирүү барагында «Паролду унуттуңузбу?» баскычын басып, телефон номериңизди жазыңыз. SMS-кодду ырастап, жаңы пароль коё аласыз."},
    {"q": "Bizbank ичинде которуу акысызбы?", "a": "Ооба! Bizbank кардарларынын ортосунда жана өз эсептериңиздин арасында бардык которуулар 0% комиссия менен заматта аткарылат."},
    {"q": "Депозит жана Копилка кандай айырмаланат?", "a": "«Жаңы жылдык» депозит 16% жылдык киреше берет (MBank үлгүсүндө). Ал эми «Максат / Копилка» сизге белгилүү бир максатка (телефон, унаа, саякат) оңой акча топтоого жардам берет."},
]


def normalize_phone(phone: str) -> str:
    return "".join(ch for ch in str(phone or "") if ch.isdigit())


def hash_secret(secret: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac("sha256", secret.encode("utf-8"), salt.encode("utf-8"), 120_000).hex()


def verify_secret(secret: str, salt: str, stored_hash: str) -> bool:
    return hmac.compare_digest(hash_secret(secret, salt), stored_hash)


def now_str() -> str:
    return datetime.now().strftime("%d.%m.%Y %H:%M")


def rand_card_number(prefix: str = "4169") -> str:
    return f"{prefix} {random.randint(1000,9999)} {random.randint(1000,9999)} {random.randint(1000,9999)}"


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db() -> None:
    with get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                phone_key TEXT UNIQUE NOT NULL,
                phone TEXT NOT NULL,
                full_name TEXT NOT NULL,
                email TEXT DEFAULT '',
                birth_date TEXT DEFAULT '',
                city TEXT DEFAULT 'Ош ш.',
                address TEXT DEFAULT '',
                inn TEXT DEFAULT '',
                passport_id TEXT DEFAULT '',
                iban TEXT NOT NULL,
                tariff TEXT DEFAULT 'Bizbank Plus',
                avatar_color TEXT DEFAULT '#009d65',
                salt TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                pin_hash TEXT NOT NULL,
                bonus INTEGER DEFAULT 500,
                two_factor INTEGER DEFAULT 0,
                pin_enabled INTEGER DEFAULT 1,
                three_ds INTEGER DEFAULT 1,
                daily_limit INTEGER DEFAULT 150000,
                hide_balance INTEGER DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                device TEXT NOT NULL,
                created_at TEXT NOT NULL,
                last_active TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS reset_codes (
                phone_key TEXT PRIMARY KEY,
                code TEXT NOT NULL,
                expires_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS cards (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                currency TEXT NOT NULL,
                balance REAL NOT NULL DEFAULT 0,
                card_number TEXT NOT NULL,
                exp TEXT NOT NULL,
                cvv TEXT NOT NULL,
                network TEXT NOT NULL DEFAULT 'VISA',
                card_type TEXT NOT NULL DEFAULT 'virtual',
                theme TEXT NOT NULL DEFAULT 'theme-emerald',
                frozen INTEGER NOT NULL DEFAULT 0,
                online_enabled INTEGER NOT NULL DEFAULT 1,
                monthly_limit INTEGER NOT NULL DEFAULT 100000,
                badge TEXT NOT NULL DEFAULT 'Virtual Visa',
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS transactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                card_id INTEGER,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                tx_type TEXT NOT NULL,
                amount REAL NOT NULL,
                currency TEXT NOT NULL DEFAULT 'KGS',
                icon TEXT NOT NULL DEFAULT '💳',
                bg TEXT NOT NULL DEFAULT '#e2e8f0',
                meta TEXT DEFAULT '',
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS notifications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                is_read INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS goals (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                target_amount REAL NOT NULL,
                saved_amount REAL NOT NULL DEFAULT 0,
                icon TEXT NOT NULL DEFAULT '🎯',
                deadline TEXT DEFAULT '',
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS templates (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                provider_id TEXT NOT NULL,
                title TEXT NOT NULL,
                account_number TEXT NOT NULL,
                amount REAL NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS products (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                kind TEXT NOT NULL,
                title TEXT NOT NULL,
                principal REAL NOT NULL,
                rate REAL NOT NULL,
                months INTEGER NOT NULL,
                monthly_payment REAL DEFAULT 0,
                expected_profit REAL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'Активдүү',
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            """
        )
        # Safe migration for existing databases
        cols = [r[1] for r in conn.execute("PRAGMA table_info(users)").fetchall()]
        if "avatar_url" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN avatar_url TEXT DEFAULT ''")
            conn.commit()
        seed_demo_user(conn)


def seed_demo_user(conn: sqlite3.Connection) -> None:
    demo_key = normalize_phone("+996 777 268 153")
    row = conn.execute("SELECT id FROM users WHERE phone_key = ?", (demo_key,)).fetchone()
    if row:
        return

    salt = secrets.token_hex(16)
    pwd_hash = hash_secret("Bizbank2026", salt)
    pin_hash = hash_secret("1234", salt)
    cur = conn.execute(
        """
        INSERT INTO users (
            phone_key, phone, full_name, email, birth_date, city, address,
            inn, passport_id, iban, tariff, avatar_color, avatar_url, salt, password_hash,
            pin_hash, bonus, two_factor, pin_enabled, three_ds, daily_limit, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            demo_key,
            "+996 777 268 153",
            "Асан уулу Акжол",
            "aasanuulu354@gmail.com",
            "2006-01-01",
            "Кичик-Алай / Ош ш.",
            "Кичик-Алай · Ош ш.",
            "20101200600482",
            "ID 2489105",
            "KG48BIZB001000268153",
            "Bizbank Plus · Кыш 2026",
            "#009d65",
            "",
            salt,
            pwd_hash,
            pin_hash,
            1480,
            0,
            1,
            1,
            200000,
            "29.12.2026 09:00",
        ),
    )
    uid = cur.lastrowid

    c1 = conn.execute(
        """INSERT INTO cards (user_id, name, currency, balance, card_number, exp, cvv, network, card_type, theme, badge, monthly_limit)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (uid, "Bizbank Virtual Visa", "KGS", 124850.40, "4169 5820 3411 7742", "09/29", "418", "VISA", "virtual", "theme-emerald", "Virtual Visa", 200000),
    ).lastrowid
    c2 = conn.execute(
        """INSERT INTO cards (user_id, name, currency, balance, card_number, exp, cvv, network, card_type, theme, badge, monthly_limit)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (uid, "Bizbank Элкарт", "KGS", 32400.00, "9417 2005 8832 1094", "04/28", "729", "ELKART", "physical", "theme-slate", "Айлык", 150000),
    ).lastrowid
    conn.execute(
        """INSERT INTO cards (user_id, name, currency, balance, card_number, exp, cvv, network, card_type, theme, badge, monthly_limit)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (uid, "Virtual Visa USD", "USD", 420.50, "4276 8810 2294 5108", "12/29", "903", "VISA", "virtual", "theme-gold", "USD Virtual", 5000),
    )

    txs = [
        (uid, c1, "Айлык маяна — ОсОО OshTech", "Киреше", "income", 85000, "KGS", "💼", "#dcfce7", "Негизги айлык", "29.12.2026 10:15"),
        (uid, c1, "Globus Ош (QR төлөм)", "Дүкөн", "expense", 1240, "KGS", "🛒", "#fef3c7", "5% кэшбэк (+62 ★)", "28.12.2026 19:38"),
        (uid, c1, "Айгерим Б. (Которуу)", "Которуу", "expense", 4500, "KGS", "↗️", "#e0e7ff", "Bizbank 0% комиссия", "28.12.2026 14:22"),
        (uid, c2, "Ошэлектро", "Коммуналка", "expense", 1680, "KGS", "⚡", "#fef9c3", "Эсеп: 441009281", "27.12.2026 18:10"),
        (uid, c1, "Bishkek Park Coffee", "Кафе", "expense", 640, "KGS", "☕", "#ffedd5", "Virtual Visa", "27.12.2026 09:45"),
        (uid, c2, "O! Байланыш", "Байланыш", "expense", 495, "KGS", "📱", "#fce7f3", "+996 700 884 001", "25.12.2026 12:03"),
        (uid, c1, "Кэшбэк бонус — Декабрь", "Киреше", "income", 380, "KGS", "★", "#ecfdf5", "BizBonus", "24.12.2026 21:00"),
    ]
    conn.executemany(
        """INSERT INTO transactions (user_id, card_id, title, category, tx_type, amount, currency, icon, bg, meta, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        txs,
    )

    conn.executemany(
        "INSERT INTO notifications (user_id, title, description, is_read, created_at) VALUES (?, ?, ?, ?, ?)",
        [
            (uid, "❄️ Кышкы акция: 16% депозит!", "«Жаңы жылдык» депозит ачып, жылдык 16% киреше алыңыз.", 0, "Бүгүн, 09:00"),
            (uid, "Айлык маяна түштү", "+85 000,00 сом · Bizbank Virtual Visa", 0, "Бүгүн, 10:15"),
            (uid, "5% кэшбэк кошулду", "+62 ★ · Globus Ош (QR төлөм)", 1, "Кечээ, 19:40"),
        ],
    )

    conn.executemany(
        "INSERT INTO goals (user_id, title, target_amount, saved_amount, icon, deadline) VALUES (?, ?, ?, ?, ?, ?)",
        [
            (uid, "Кышкы эс алуу / Саякат", 60000, 24500, "🏔️", "2027-02-15"),
            (uid, "Жаңы ноутбук", 95000, 48000, "💻", "2027-05-01"),
        ],
    )

    conn.executemany(
        "INSERT INTO templates (user_id, provider_id, title, account_number, amount) VALUES (?, ?, ?, ?, ?)",
        [
            (uid, "osh-electro", "Үйдүн жарыгы (Ош)", "441009281", 1500),
            (uid, "o-mobile", "Өзүмдүн номерим O!", "+996 700 884 001", 495),
        ],
    )

    conn.execute(
        """INSERT INTO products (user_id, kind, title, principal, rate, months, monthly_payment, expected_profit, status, created_at)
           VALUES (?, 'deposit', 'Жаңы жылдык депозит', 100000, 16.0, 12, 0, 16000, 'Активдүү', '01.12.2026 11:20')""",
        (uid,),
    )
    conn.commit()


def user_public_dict(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "phone": row["phone"],
        "full_name": row["full_name"],
        "email": row["email"] or "",
        "birth_date": row["birth_date"] or "",
        "city": row["city"] or "Ош ш.",
        "address": row["address"] or "",
        "inn": row["inn"] or "",
        "passport_id": row["passport_id"] or "",
        "iban": row["iban"],
        "tariff": row["tariff"],
        "avatar_color": row["avatar_color"],
        "avatar_url": row["avatar_url"] or "",
        "bonus": row["bonus"],
        "two_factor": bool(row["two_factor"]),
        "pin_enabled": bool(row["pin_enabled"]),
        "three_ds": bool(row["three_ds"]),
        "daily_limit": row["daily_limit"],
        "hide_balance": bool(row["hide_balance"]),
        "created_at": row["created_at"],
    }


def get_bootstrap_payload(conn: sqlite3.Connection, user_row: sqlite3.Row) -> Dict[str, Any]:
    uid = user_row["id"]
    cards = [dict(r) for r in conn.execute("SELECT * FROM cards WHERE user_id = ? ORDER BY id ASC", (uid,)).fetchall()]
    for c in cards:
        c["frozen"] = bool(c["frozen"])
        c["online_enabled"] = bool(c["online_enabled"])
    txs = [dict(r) for r in conn.execute("SELECT * FROM transactions WHERE user_id = ? ORDER BY id DESC LIMIT 100", (uid,)).fetchall()]
    notifs = [dict(r) for r in conn.execute("SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30", (uid,)).fetchall()]
    for n in notifs:
        n["is_read"] = bool(n["is_read"])
    sessions = [dict(r) for r in conn.execute("SELECT token, device, created_at, last_active FROM sessions WHERE user_id = ? ORDER BY created_at DESC", (uid,)).fetchall()]
    goals = [dict(r) for r in conn.execute("SELECT * FROM goals WHERE user_id = ? ORDER BY id ASC", (uid,)).fetchall()]
    templates = [dict(r) for r in conn.execute("SELECT * FROM templates WHERE user_id = ? ORDER BY id ASC", (uid,)).fetchall()]
    products = [dict(r) for r in conn.execute("SELECT * FROM products WHERE user_id = ? ORDER BY id DESC", (uid,)).fetchall()]

    return {
        "user": user_public_dict(user_row),
        "cards": cards,
        "transactions": txs,
        "notifications": notifs,
        "sessions": sessions,
        "goals": goals,
        "templates": templates,
        "products": products,
        "exchange_rates": EXCHANGE_RATES,
        "providers": PROVIDERS,
        "favorites": FAVORITE_CONTACTS,
        "faq": FAQ_ITEMS,
    }
