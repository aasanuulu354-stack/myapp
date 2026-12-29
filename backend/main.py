import os
import random
import secrets
from datetime import datetime, timedelta
from typing import Optional

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from db import (
    EXCHANGE_RATES,
    PROVIDERS,
    get_bootstrap_payload,
    get_conn,
    hash_secret,
    init_db,
    normalize_phone,
    now_str,
    rand_card_number,
    verify_secret,
)

app = FastAPI(title="Bizbank API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

init_db()

DIST_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend", "dist"))


# ==================== Models ====================
class RegisterReq(BaseModel):
    full_name: str
    phone: str
    email: str = ""
    city: str = "Ош ш."
    password: str = Field(..., min_length=6)
    pin: str = Field(..., min_length=4, max_length=4)


class LoginReq(BaseModel):
    phone: str
    password: str
    device: str = "Веб-браузер · Кыргызстан"


class PinLoginReq(BaseModel):
    phone: str
    pin: str
    device: str = "Веб-браузер (PIN) · Кыргызстан"


class ForgotReq(BaseModel):
    phone: str


class ResetReq(BaseModel):
    phone: str
    code: str
    new_password: str = Field(..., min_length=6)


class ProfileReq(BaseModel):
    full_name: str
    email: str = ""
    birth_date: str = ""
    city: str = "Ош ш."
    address: str = ""
    inn: str = ""
    passport_id: str = ""
    avatar_url: Optional[str] = None


class SecurityReq(BaseModel):
    two_factor: Optional[bool] = None
    pin_enabled: Optional[bool] = None
    three_ds: Optional[bool] = None
    daily_limit: Optional[int] = None
    hide_balance: Optional[bool] = None


class ChangePwdReq(BaseModel):
    old_password: str
    new_password: str = Field(..., min_length=6)


class ChangePinReq(BaseModel):
    new_pin: str = Field(..., min_length=4, max_length=4)


class NewCardReq(BaseModel):
    name: str = "Bizbank Virtual Visa"
    currency: str = "KGS"
    theme: str = "theme-emerald"
    network: str = "VISA"


class CardPatchReq(BaseModel):
    frozen: Optional[bool] = None
    online_enabled: Optional[bool] = None
    monthly_limit: Optional[int] = None


class AmountReq(BaseModel):
    amount: float = Field(..., gt=0)


class VirtualPurchaseReq(BaseModel):
    merchant: str
    amount: float = Field(..., gt=0)
    category: str = "Онлайн соода"


class TransferReq(BaseModel):
    transfer_type: str  # phone | card | own
    from_card_id: int
    to_card_id: Optional[int] = None
    recipient: str = ""
    bank: str = "Bizbank"
    amount: float = Field(..., gt=0)
    comment: str = ""


class PaymentReq(BaseModel):
    provider_id: str
    card_id: int
    account_number: str
    amount: float = Field(..., gt=0)
    save_template: bool = False


class QrPayReq(BaseModel):
    card_id: int
    merchant: str = "Globus Ош (QR)"
    amount: float = Field(..., gt=0)


class GoalReq(BaseModel):
    title: str
    target_amount: float = Field(..., gt=0)
    icon: str = "🎯"
    deadline: str = ""


class GoalTopupReq(BaseModel):
    card_id: int
    amount: float = Field(..., gt=0)


class ProductReq(BaseModel):
    kind: str  # deposit | loan
    title: str
    principal: float = Field(..., gt=0)
    months: int = Field(..., ge=3, le=36)
    card_id: Optional[int] = None


class SupportReq(BaseModel):
    message: str


# ==================== Auth Dependency ====================
def get_current_user(authorization: Optional[str] = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Кирүү талап кылынат")
    token = authorization.replace("Bearer ", "", 1).strip()
    with get_conn() as conn:
        sess = conn.execute("SELECT user_id FROM sessions WHERE token = ?", (token,)).fetchone()
        if not sess:
            raise HTTPException(status_code=401, detail="Сессия жараксыз же бүттү")
        user = conn.execute("SELECT * FROM users WHERE id = ?", (sess["user_id"],)).fetchone()
        if not user:
            raise HTTPException(status_code=401, detail="Колдонуучу табылган жок")
        conn.execute("UPDATE sessions SET last_active = ? WHERE token = ?", (now_str(), token))
        conn.commit()
        return dict(user), token


def rate_for(code: str) -> dict:
    for r in EXCHANGE_RATES:
        if r["code"] == code:
            return r
    return {"code": "KGS", "buy": 1.0, "sell": 1.0}


def convert_amount(amount: float, from_cur: str, to_cur: str) -> float:
    if from_cur == to_cur:
        return amount
    # convert to KGS first
    kgs = amount if from_cur == "KGS" else amount * rate_for(from_cur)["buy"]
    if to_cur == "KGS":
        return round(kgs, 2)
    return round(kgs / rate_for(to_cur)["sell"], 2)


# ==================== Auth Endpoints ====================
@app.get("/api/health")
def health():
    return {"status": "ok", "bank": "Bizbank", "time": now_str()}


@app.post("/api/auth/register")
def register(req: RegisterReq):
    phone_key = normalize_phone(req.phone)
    if len(phone_key) < 9:
        raise HTTPException(status_code=400, detail="Телефон номерин туура жазыңыз")
    if not req.pin.isdigit() or len(req.pin) != 4:
        raise HTTPException(status_code=400, detail="PIN-код так 4 сандан турушу керек")
    if not req.full_name.strip():
        raise HTTPException(status_code=400, detail="Аты-жөнүңүздү жазыңыз")

    with get_conn() as conn:
        if conn.execute("SELECT id FROM users WHERE phone_key = ?", (phone_key,)).fetchone():
            raise HTTPException(status_code=400, detail="Бул телефон номери мурун эле катталган")

        salt = secrets.token_hex(16)
        pwd_hash = hash_secret(req.password, salt)
        pin_hash = hash_secret(req.pin, salt)
        iban = f"KG{random.randint(10,99)}BIZB00100{random.randint(1000000,9999999)}"
        created = now_str()

        uid = conn.execute(
            """INSERT INTO users (phone_key, phone, full_name, email, city, iban, salt, password_hash, pin_hash, bonus, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (phone_key, req.phone.strip(), req.full_name.strip(), req.email.strip(), req.city.strip() or "Ош ш.", iban, salt, pwd_hash, pin_hash, 500, created),
        ).lastrowid

        # Welcome Virtual Visa + USD Virtual Visa
        c1 = conn.execute(
            """INSERT INTO cards (user_id, name, currency, balance, card_number, exp, cvv, network, card_type, theme, badge, monthly_limit)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (uid, "Bizbank Virtual Visa", "KGS", 15000.0, rand_card_number("4169"), "12/30", str(random.randint(100, 999)), "VISA", "virtual", "theme-emerald", "Virtual Visa", 150000),
        ).lastrowid
        conn.execute(
            """INSERT INTO cards (user_id, name, currency, balance, card_number, exp, cvv, network, card_type, theme, badge, monthly_limit)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (uid, "Virtual Visa USD", "USD", 0.0, rand_card_number("4276"), "12/30", str(random.randint(100, 999)), "VISA", "virtual", "theme-gold", "USD Virtual", 5000),
        )
        conn.execute(
            """INSERT INTO transactions (user_id, card_id, title, category, tx_type, amount, currency, icon, bg, meta, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (uid, c1, "Саламдашуу белеги — Bizbank", "Киреше", "income", 15000, "KGS", "🎁", "#dcfce7", "Жаңы кардар бонусу", created),
        )
        conn.execute(
            "INSERT INTO notifications (user_id, title, description, is_read, created_at) VALUES (?, ?, ?, 0, ?)",
            (uid, "Bizbank-ка кош келиңиз!", "Virtual Visa картаңызга 15 000 сом жана 500 бонус белек берилди.", created),
        )

        token = secrets.token_urlsafe(32)
        conn.execute(
            "INSERT INTO sessions (token, user_id, device, created_at, last_active) VALUES (?, ?, ?, ?, ?)",
            (token, uid, "Веб-браузер · Кыргызстан", created, created),
        )
        conn.commit()
        user_row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        return {"token": token, "data": get_bootstrap_payload(conn, user_row)}


@app.post("/api/auth/login")
def login(req: LoginReq):
    phone_key = normalize_phone(req.phone)
    with get_conn() as conn:
        user = conn.execute("SELECT * FROM users WHERE phone_key = ?", (phone_key,)).fetchone()
        if not user or not verify_secret(req.password, user["salt"], user["password_hash"]):
            raise HTTPException(status_code=401, detail="Телефон номери же пароль туура эмес")
        token = secrets.token_urlsafe(32)
        ts = now_str()
        conn.execute(
            "INSERT INTO sessions (token, user_id, device, created_at, last_active) VALUES (?, ?, ?, ?, ?)",
            (token, user["id"], req.device, ts, ts),
        )
        conn.commit()
        return {"token": token, "data": get_bootstrap_payload(conn, user)}


@app.post("/api/auth/pin-login")
def pin_login(req: PinLoginReq):
    phone_key = normalize_phone(req.phone)
    with get_conn() as conn:
        user = conn.execute("SELECT * FROM users WHERE phone_key = ?", (phone_key,)).fetchone()
        if not user or not verify_secret(req.pin, user["salt"], user["pin_hash"]):
            raise HTTPException(status_code=401, detail="PIN-код туура эмес")
        token = secrets.token_urlsafe(32)
        ts = now_str()
        conn.execute(
            "INSERT INTO sessions (token, user_id, device, created_at, last_active) VALUES (?, ?, ?, ?, ?)",
            (token, user["id"], req.device, ts, ts),
        )
        conn.commit()
        return {"token": token, "data": get_bootstrap_payload(conn, user)}


@app.post("/api/auth/forgot/request")
def forgot_request(req: ForgotReq):
    phone_key = normalize_phone(req.phone)
    with get_conn() as conn:
        user = conn.execute("SELECT id, phone FROM users WHERE phone_key = ?", (phone_key,)).fetchone()
        if not user:
            raise HTTPException(status_code=404, detail="Бул телефон номери базадан табылган жок")
        code = str(random.randint(1000, 9999))
        expires = (datetime.now() + timedelta(minutes=10)).isoformat()
        conn.execute(
            "INSERT OR REPLACE INTO reset_codes (phone_key, code, expires_at) VALUES (?, ?, ?)",
            (phone_key, code, expires),
        )
        conn.commit()
        return {"message": "Демо SMS-код экранда көрсөтүлдү (реалдуу SMS үчүн SMS-шлюз туташтыруу керек)", "demo_code": code, "phone": user["phone"]}


@app.post("/api/auth/forgot/reset")
def forgot_reset(req: ResetReq):
    phone_key = normalize_phone(req.phone)
    with get_conn() as conn:
        rec = conn.execute("SELECT * FROM reset_codes WHERE phone_key = ?", (phone_key,)).fetchone()
        if not rec or rec["code"] != req.code.strip():
            raise HTTPException(status_code=400, detail="SMS-код туура эмес")
        if datetime.fromisoformat(rec["expires_at"]) < datetime.now():
            raise HTTPException(status_code=400, detail="SMS-коддун мөөнөтү бүттү")
        user = conn.execute("SELECT * FROM users WHERE phone_key = ?", (phone_key,)).fetchone()
        if not user:
            raise HTTPException(status_code=404, detail="Колдонуучу табылган жок")
        new_hash = hash_secret(req.new_password, user["salt"])
        conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (new_hash, user["id"]))
        conn.execute("DELETE FROM reset_codes WHERE phone_key = ?", (phone_key,))
        conn.execute(
            "INSERT INTO notifications (user_id, title, description, is_read, created_at) VALUES (?, ?, ?, 0, ?)",
            (user["id"], "Пароль жаңыртылды", "Сиздин паролуңуз SMS-код аркылуу ийгиликтүү өзгөртүлдү.", now_str()),
        )
        conn.commit()
        return {"message": "Пароль ийгиликтүү өзгөртүлдү! Эми жаңы пароль менен кириңиз."}


@app.post("/api/auth/logout")
def logout(auth=Depends(get_current_user)):
    _, token = auth
    with get_conn() as conn:
        conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
        conn.commit()
    return {"ok": True}


# ==================== Bootstrap & Profile ====================
@app.get("/api/bootstrap")
def bootstrap(auth=Depends(get_current_user)):
    user, token = auth
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        payload = get_bootstrap_payload(conn, row)
        payload["current_token"] = token
        return payload


@app.put("/api/profile")
def update_profile(req: ProfileReq, auth=Depends(get_current_user)):
    user, _ = auth
    with get_conn() as conn:
        if req.avatar_url is not None:
            conn.execute(
                """UPDATE users SET full_name=?, email=?, birth_date=?, city=?, address=?, inn=?, passport_id=?, avatar_url=?
                   WHERE id=?""",
                (req.full_name.strip(), req.email.strip(), req.birth_date.strip(), req.city.strip(), req.address.strip(), req.inn.strip(), req.passport_id.strip(), req.avatar_url, user["id"]),
            )
        else:
            conn.execute(
                """UPDATE users SET full_name=?, email=?, birth_date=?, city=?, address=?, inn=?, passport_id=?
                   WHERE id=?""",
                (req.full_name.strip(), req.email.strip(), req.birth_date.strip(), req.city.strip(), req.address.strip(), req.inn.strip(), req.passport_id.strip(), user["id"]),
            )
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return get_bootstrap_payload(conn, row)


@app.put("/api/security")
def update_security(req: SecurityReq, auth=Depends(get_current_user)):
    user, _ = auth
    with get_conn() as conn:
        if req.two_factor is not None:
            conn.execute("UPDATE users SET two_factor=? WHERE id=?", (int(req.two_factor), user["id"]))
        if req.pin_enabled is not None:
            conn.execute("UPDATE users SET pin_enabled=? WHERE id=?", (int(req.pin_enabled), user["id"]))
        if req.three_ds is not None:
            conn.execute("UPDATE users SET three_ds=? WHERE id=?", (int(req.three_ds), user["id"]))
        if req.daily_limit is not None:
            conn.execute("UPDATE users SET daily_limit=? WHERE id=?", (max(10000, min(1000000, req.daily_limit)), user["id"]))
        if req.hide_balance is not None:
            conn.execute("UPDATE users SET hide_balance=? WHERE id=?", (int(req.hide_balance), user["id"]))
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return get_bootstrap_payload(conn, row)


@app.post("/api/security/password")
def change_password(req: ChangePwdReq, auth=Depends(get_current_user)):
    user, _ = auth
    if not verify_secret(req.old_password, user["salt"], user["password_hash"]):
        raise HTTPException(status_code=400, detail="Эски пароль туура эмес")
    with get_conn() as conn:
        conn.execute("UPDATE users SET password_hash=? WHERE id=?", (hash_secret(req.new_password, user["salt"]), user["id"]))
        conn.commit()
    return {"ok": True, "message": "Пароль ийгиликтүү жаңыртылды"}


@app.post("/api/security/pin")
def change_pin(req: ChangePinReq, auth=Depends(get_current_user)):
    user, _ = auth
    if not req.new_pin.isdigit():
        raise HTTPException(status_code=400, detail="PIN-код 4 сандан турушу керек")
    with get_conn() as conn:
        conn.execute("UPDATE users SET pin_hash=? WHERE id=?", (hash_secret(req.new_pin, user["salt"]), user["id"]))
        conn.commit()
    return {"ok": True, "message": "PIN-код жаңыртылды"}


@app.post("/api/sessions/clear")
def clear_sessions(auth=Depends(get_current_user)):
    user, token = auth
    with get_conn() as conn:
        conn.execute("DELETE FROM sessions WHERE user_id = ? AND token != ?", (user["id"], token))
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return get_bootstrap_payload(conn, row)


# ==================== Cards & Virtual Visa ====================
@app.post("/api/cards")
def create_card(req: NewCardReq, auth=Depends(get_current_user)):
    user, _ = auth
    prefix = "4276" if req.currency == "USD" else ("4532" if req.currency == "EUR" else "4169")
    if req.network == "ELKART":
        prefix = "9417"
    with get_conn() as conn:
        conn.execute(
            """INSERT INTO cards (user_id, name, currency, balance, card_number, exp, cvv, network, card_type, theme, badge, monthly_limit)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'virtual', ?, ?, ?)""",
            (user["id"], req.name.strip() or "Bizbank Virtual Visa", req.currency, 0.0, rand_card_number(prefix), "12/30", str(random.randint(100, 999)), req.network, req.theme, "Virtual Visa" if req.network == "VISA" else "Virtual", 100000 if req.currency == "KGS" else 3000),
        )
        conn.execute(
            "INSERT INTO notifications (user_id, title, description, is_read, created_at) VALUES (?, ?, ?, 0, ?)",
            (user["id"], "Жаңы Virtual Visa ачылды", f"{req.name} ({req.currency}) иштөөгө даяр.", now_str()),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return get_bootstrap_payload(conn, row)


@app.patch("/api/cards/{card_id}")
def patch_card(card_id: int, req: CardPatchReq, auth=Depends(get_current_user)):
    user, _ = auth
    with get_conn() as conn:
        card = conn.execute("SELECT * FROM cards WHERE id = ? AND user_id = ?", (card_id, user["id"])).fetchone()
        if not card:
            raise HTTPException(status_code=404, detail="Карта табылган жок")
        if req.frozen is not None:
            conn.execute("UPDATE cards SET frozen=? WHERE id=?", (int(req.frozen), card_id))
        if req.online_enabled is not None:
            conn.execute("UPDATE cards SET online_enabled=? WHERE id=?", (int(req.online_enabled), card_id))
        if req.monthly_limit is not None:
            conn.execute("UPDATE cards SET monthly_limit=? WHERE id=?", (max(1000, req.monthly_limit), card_id))
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return get_bootstrap_payload(conn, row)


@app.post("/api/cards/{card_id}/topup")
def topup_card(card_id: int, req: AmountReq, auth=Depends(get_current_user)):
    user, _ = auth
    with get_conn() as conn:
        card = conn.execute("SELECT * FROM cards WHERE id = ? AND user_id = ?", (card_id, user["id"])).fetchone()
        if not card:
            raise HTTPException(status_code=404, detail="Карта табылган жок")
        conn.execute("UPDATE cards SET balance = balance + ? WHERE id = ?", (req.amount, card_id))
        tx_id = conn.execute(
            """INSERT INTO transactions (user_id, card_id, title, category, tx_type, amount, currency, icon, bg, meta, created_at)
               VALUES (?, ?, ?, 'Киреше', 'income', ?, ?, '⬇️', '#dcfce7', '0% комиссия', ?)""",
            (user["id"], card_id, f"Толуктоо — {card['name']}", req.amount, card["currency"], now_str()),
        ).lastrowid
        conn.commit()
        tx = dict(conn.execute("SELECT * FROM transactions WHERE id = ?", (tx_id,)).fetchone())
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return {"receipt": tx, "data": get_bootstrap_payload(conn, row)}


@app.post("/api/cards/{card_id}/virtual-purchase")
def virtual_purchase(card_id: int, req: VirtualPurchaseReq, auth=Depends(get_current_user)):
    user, _ = auth
    with get_conn() as conn:
        card = conn.execute("SELECT * FROM cards WHERE id = ? AND user_id = ?", (card_id, user["id"])).fetchone()
        if not card:
            raise HTTPException(status_code=404, detail="Карта табылган жок")
        if card["frozen"]:
            raise HTTPException(status_code=400, detail="Карта тоңдурулган! Алдымен ачыңыз.")
        if not card["online_enabled"]:
            raise HTTPException(status_code=400, detail="Интернет төлөмдөр өчүрүлгөн.")
        if req.amount > card["monthly_limit"]:
            raise HTTPException(status_code=400, detail="Картанын айлык лимитинен ашып кетти.")
        if card["balance"] < req.amount:
            raise HTTPException(status_code=400, detail="Картада каражат жетишсиз.")

        conn.execute("UPDATE cards SET balance = balance - ? WHERE id = ?", (req.amount, card_id))
        bonus_kgs = req.amount if card["currency"] == "KGS" else req.amount * 86.7
        earned = max(1, round(bonus_kgs * 0.03))
        conn.execute("UPDATE users SET bonus = bonus + ? WHERE id = ?", (earned, user["id"]))
        tx_id = conn.execute(
            """INSERT INTO transactions (user_id, card_id, title, category, tx_type, amount, currency, icon, bg, meta, created_at)
               VALUES (?, ?, ?, ?, 'expense', ?, ?, '🛍️', '#dbeafe', ?, ?)""",
            (user["id"], card_id, f"{req.merchant} ({card['name']})", req.category, req.amount, card["currency"], f"Visa Online · +{earned} ★ кэшбэк", now_str()),
        ).lastrowid
        conn.execute(
            "INSERT INTO notifications (user_id, title, description, is_read, created_at) VALUES (?, ?, ?, 0, ?)",
            (user["id"], f"Онлайн төлөм: {req.merchant}", f"Virtual Visa аркылуу төлөндү · +{earned} ★ кэшбэк", now_str()),
        )
        conn.commit()
        tx = dict(conn.execute("SELECT * FROM transactions WHERE id = ?", (tx_id,)).fetchone())
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return {"receipt": tx, "bonus_earned": earned, "data": get_bootstrap_payload(conn, row)}


# ==================== Transfers, Payments, QR ====================
@app.post("/api/transfers")
def create_transfer(req: TransferReq, auth=Depends(get_current_user)):
    user, _ = auth
    with get_conn() as conn:
        from_card = conn.execute("SELECT * FROM cards WHERE id = ? AND user_id = ?", (req.from_card_id, user["id"])).fetchone()
        if not from_card:
            raise HTTPException(status_code=404, detail="Карта табылган жок")
        if from_card["frozen"]:
            raise HTTPException(status_code=400, detail="Бул карта тоңдурулган")
        if from_card["currency"] == "KGS" and req.amount > user["daily_limit"]:
            raise HTTPException(status_code=400, detail=f"Күнүмдүк лимиттен ашып кетти ({user['daily_limit']} сом)")

        fee = 0.0
        if req.transfer_type != "own" and req.bank != "Bizbank":
            fee = round(req.amount * 0.005, 2)
        if from_card["balance"] < req.amount + fee:
            raise HTTPException(status_code=400, detail="Картада каражат жетишсиз")

        if req.transfer_type == "own":
            to_card = conn.execute("SELECT * FROM cards WHERE id = ? AND user_id = ?", (req.to_card_id, user["id"])).fetchone()
            if not to_card or to_card["id"] == from_card["id"]:
                raise HTTPException(status_code=400, detail="Башка эсепти тандаңыз")
            credited = convert_amount(req.amount, from_card["currency"], to_card["currency"])
            conn.execute("UPDATE cards SET balance = balance - ? WHERE id = ?", (req.amount, from_card["id"]))
            conn.execute("UPDATE cards SET balance = balance + ? WHERE id = ?", (credited, to_card["id"]))
            title = f"{from_card['name']} → {to_card['name']}"
            meta = f"Конвертация: +{credited} {to_card['currency']}"
        else:
            if not req.recipient.strip():
                raise HTTPException(status_code=400, detail="Алуучуну көрсөтүңүз")
            conn.execute("UPDATE cards SET balance = balance - ? WHERE id = ?", (req.amount + fee, from_card["id"]))
            title = f"{req.recipient.strip()} ({req.bank})"
            meta = req.comment.strip() or (f"Комиссия: {fee}" if fee > 0 else "Bizbank 0% комиссия")

        tx_id = conn.execute(
            """INSERT INTO transactions (user_id, card_id, title, category, tx_type, amount, currency, icon, bg, meta, created_at)
               VALUES (?, ?, ?, 'Которуу', 'expense', ?, ?, '↗️', '#e0e7ff', ?, ?)""",
            (user["id"], from_card["id"], title, req.amount + fee, from_card["currency"], meta, now_str()),
        ).lastrowid
        conn.execute(
            "INSERT INTO notifications (user_id, title, description, is_read, created_at) VALUES (?, ?, ?, 0, ?)",
            (user["id"], "Которуу аткарылды", f"{title} · −{req.amount + fee} {from_card['currency']}", now_str()),
        )
        conn.commit()
        tx = dict(conn.execute("SELECT * FROM transactions WHERE id = ?", (tx_id,)).fetchone())
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return {"receipt": tx, "data": get_bootstrap_payload(conn, row)}


@app.post("/api/payments")
def pay_service(req: PaymentReq, auth=Depends(get_current_user)):
    user, _ = auth
    prov = next((p for p in PROVIDERS if p["id"] == req.provider_id), None)
    if not prov:
        raise HTTPException(status_code=404, detail="Кызмат табылган жок")
    with get_conn() as conn:
        card = conn.execute("SELECT * FROM cards WHERE id = ? AND user_id = ?", (req.card_id, user["id"])).fetchone()
        if not card or card["frozen"]:
            raise HTTPException(status_code=400, detail="Жарактуу карта тандаңыз")
        cost = convert_amount(req.amount, "KGS", card["currency"])
        if card["balance"] < cost:
            raise HTTPException(status_code=400, detail="Картада каражат жетишсиз")

        conn.execute("UPDATE cards SET balance = balance - ? WHERE id = ?", (cost, card["id"]))
        earned = max(1, round(req.amount * 0.02))
        conn.execute("UPDATE users SET bonus = bonus + ? WHERE id = ?", (earned, user["id"]))
        tx_id = conn.execute(
            """INSERT INTO transactions (user_id, card_id, title, category, tx_type, amount, currency, icon, bg, meta, created_at)
               VALUES (?, ?, ?, 'Төлөм', 'expense', ?, ?, ?, ?, ?, ?)""",
            (user["id"], card["id"], f"{prov['name']} ({req.account_number.strip()})", cost, card["currency"], prov["icon"], prov["bg"], f"Комиссия 0% · +{earned} ★", now_str()),
        ).lastrowid
        if req.save_template:
            conn.execute(
                "INSERT INTO templates (user_id, provider_id, title, account_number, amount) VALUES (?, ?, ?, ?, ?)",
                (user["id"], prov["id"], f"{prov['name']} — {req.account_number.strip()}", req.account_number.strip(), req.amount),
            )
        conn.commit()
        tx = dict(conn.execute("SELECT * FROM transactions WHERE id = ?", (tx_id,)).fetchone())
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return {"receipt": tx, "bonus_earned": earned, "data": get_bootstrap_payload(conn, row)}


@app.delete("/api/templates/{tpl_id}")
def delete_template(tpl_id: int, auth=Depends(get_current_user)):
    user, _ = auth
    with get_conn() as conn:
        conn.execute("DELETE FROM templates WHERE id = ? AND user_id = ?", (tpl_id, user["id"]))
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return get_bootstrap_payload(conn, row)


@app.post("/api/qr-pay")
def qr_pay(req: QrPayReq, auth=Depends(get_current_user)):
    user, _ = auth
    with get_conn() as conn:
        card = conn.execute("SELECT * FROM cards WHERE id = ? AND user_id = ?", (req.card_id, user["id"])).fetchone()
        if not card or card["frozen"]:
            raise HTTPException(status_code=400, detail="Жарактуу карта тандаңыз")
        cost = convert_amount(req.amount, "KGS", card["currency"])
        if card["balance"] < cost:
            raise HTTPException(status_code=400, detail="Картада каражат жетишсиз")
        conn.execute("UPDATE cards SET balance = balance - ? WHERE id = ?", (cost, card["id"]))
        earned = max(1, round(req.amount * 0.05))
        conn.execute("UPDATE users SET bonus = bonus + ? WHERE id = ?", (earned, user["id"]))
        tx_id = conn.execute(
            """INSERT INTO transactions (user_id, card_id, title, category, tx_type, amount, currency, icon, bg, meta, created_at)
               VALUES (?, ?, ?, 'QR төлөм', 'expense', ?, ?, '☕', '#ffedd5', ?, ?)""",
            (user["id"], card["id"], req.merchant, cost, card["currency"], f"5% кэшбэк (+{earned} ★)", now_str()),
        ).lastrowid
        conn.commit()
        tx = dict(conn.execute("SELECT * FROM transactions WHERE id = ?", (tx_id,)).fetchone())
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return {"receipt": tx, "bonus_earned": earned, "data": get_bootstrap_payload(conn, row)}


# ==================== Goals, Deposits, Loans, Bonus ====================
@app.post("/api/goals")
def create_goal(req: GoalReq, auth=Depends(get_current_user)):
    user, _ = auth
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO goals (user_id, title, target_amount, saved_amount, icon, deadline) VALUES (?, ?, ?, 0, ?, ?)",
            (user["id"], req.title.strip(), req.target_amount, req.icon, req.deadline),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return get_bootstrap_payload(conn, row)


@app.post("/api/goals/{goal_id}/topup")
def topup_goal(goal_id: int, req: GoalTopupReq, auth=Depends(get_current_user)):
    user, _ = auth
    with get_conn() as conn:
        goal = conn.execute("SELECT * FROM goals WHERE id = ? AND user_id = ?", (goal_id, user["id"])).fetchone()
        card = conn.execute("SELECT * FROM cards WHERE id = ? AND user_id = ?", (req.card_id, user["id"])).fetchone()
        if not goal or not card:
            raise HTTPException(status_code=404, detail="Максат же карта табылган жок")
        cost = convert_amount(req.amount, "KGS", card["currency"])
        if card["balance"] < cost:
            raise HTTPException(status_code=400, detail="Картада каражат жетишсиз")
        conn.execute("UPDATE cards SET balance = balance - ? WHERE id = ?", (cost, card["id"]))
        conn.execute("UPDATE goals SET saved_amount = saved_amount + ? WHERE id = ?", (req.amount, goal_id))
        conn.execute(
            """INSERT INTO transactions (user_id, card_id, title, category, tx_type, amount, currency, icon, bg, meta, created_at)
               VALUES (?, ?, ?, 'Копилка', 'expense', ?, ?, ?, '#e3f8ef', 'Максатты толуктоо', ?)""",
            (user["id"], card["id"], f"Копилка: {goal['title']}", cost, card["currency"], goal["icon"], now_str()),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return get_bootstrap_payload(conn, row)


@app.post("/api/products")
def create_product(req: ProductReq, auth=Depends(get_current_user)):
    user, _ = auth
    with get_conn() as conn:
        kgs_card = conn.execute(
            "SELECT * FROM cards WHERE id = ? AND user_id = ?" if req.card_id else "SELECT * FROM cards WHERE user_id = ? AND currency = 'KGS' ORDER BY id ASC LIMIT 1",
            (req.card_id, user["id"]) if req.card_id else (user["id"],),
        ).fetchone()
        if not kgs_card:
            raise HTTPException(status_code=400, detail="Сом картасын тандаңыз")

        if req.kind == "deposit":
            if kgs_card["balance"] < req.principal:
                raise HTTPException(status_code=400, detail="Депозит ачуу үчүн картада каражат жетишсиз")
            rate = 16.0 if req.months >= 12 else 13.5
            profit = round(req.principal * (rate / 100) * (req.months / 12))
            conn.execute("UPDATE cards SET balance = balance - ? WHERE id = ?", (req.principal, kgs_card["id"]))
            conn.execute(
                """INSERT INTO products (user_id, kind, title, principal, rate, months, monthly_payment, expected_profit, status, created_at)
                   VALUES (?, 'deposit', ?, ?, ?, ?, 0, ?, 'Активдүү', ?)""",
                (user["id"], req.title, req.principal, rate, req.months, profit, now_str()),
            )
            conn.execute(
                """INSERT INTO transactions (user_id, card_id, title, category, tx_type, amount, currency, icon, bg, meta, created_at)
                   VALUES (?, ?, ?, 'Депозит', 'expense', ?, 'KGS', '📈', '#dcfce7', ?, ?)""",
                (user["id"], kgs_card["id"], f"Депозит: {req.title}", req.principal, f"{rate}% жылдык · {req.months} ай", now_str()),
            )
        else:
            rate = 21.9
            r = (rate / 100) / 12
            monthly = round((req.principal * r) / (1 - (1 + r) ** (-req.months)))
            conn.execute("UPDATE cards SET balance = balance + ? WHERE id = ?", (req.principal, kgs_card["id"]))
            conn.execute(
                """INSERT INTO products (user_id, kind, title, principal, rate, months, monthly_payment, expected_profit, status, created_at)
                   VALUES (?, 'loan', ?, ?, ?, ?, ?, 0, 'Жактырылды', ?)""",
                (user["id"], req.title, req.principal, rate, req.months, monthly, now_str()),
            )
            conn.execute(
                """INSERT INTO transactions (user_id, card_id, title, category, tx_type, amount, currency, icon, bg, meta, created_at)
                   VALUES (?, ?, ?, 'Кредит', 'income', ?, 'KGS', '💰', '#fef3c7', ?, ?)""",
                (user["id"], kgs_card["id"], f"Онлайн кредит түштү", req.principal, f"{monthly} сом/ай · {req.months} ай", now_str()),
            )
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return get_bootstrap_payload(conn, row)


@app.post("/api/bonus/redeem")
def redeem_bonus(auth=Depends(get_current_user)):
    user, _ = auth
    if user["bonus"] <= 0:
        raise HTTPException(status_code=400, detail="Алмаштырууга бонус жок")
    amt = user["bonus"]
    with get_conn() as conn:
        kgs_card = conn.execute("SELECT * FROM cards WHERE user_id = ? AND currency = 'KGS' ORDER BY id ASC LIMIT 1", (user["id"],)).fetchone()
        if kgs_card:
            conn.execute("UPDATE cards SET balance = balance + ? WHERE id = ?", (amt, kgs_card["id"]))
        conn.execute("UPDATE users SET bonus = 0 WHERE id = ?", (user["id"],))
        tx_id = conn.execute(
            """INSERT INTO transactions (user_id, card_id, title, category, tx_type, amount, currency, icon, bg, meta, created_at)
               VALUES (?, ?, 'BizBonus алмаштыруу', 'Киреше', 'income', ?, 'KGS', '★', '#ecfdf5', '1 бонус = 1 сом', ?)""",
            (user["id"], kgs_card["id"] if kgs_card else None, amt, now_str()),
        ).lastrowid
        conn.commit()
        tx = dict(conn.execute("SELECT * FROM transactions WHERE id = ?", (tx_id,)).fetchone())
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return {"receipt": tx, "data": get_bootstrap_payload(conn, row)}


@app.post("/api/notifications/read")
def read_notifs(auth=Depends(get_current_user)):
    user, _ = auth
    with get_conn() as conn:
        conn.execute("UPDATE notifications SET is_read = 1 WHERE user_id = ?", (user["id"],))
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return get_bootstrap_payload(conn, row)


@app.post("/api/support/chat")
def support_chat(req: SupportReq):
    msg = req.message.lower()
    if any(w in msg for w in ["виза", "visa", "карта", "virtual", "виртуал"]):
        reply = "Virtual Visa картаңыз «Карталар» бөлүмүндө. Андан толук 16 сан, CVV көрүп, лимит коюп, онлайн төлөм сыноосун өткөрсөңүз болот."
    elif any(w in msg for w in ["пароль", "пин", "pin", "код", "унут"]):
        reply = "Паролуңузду унутсаңыз, кирүү экранынан «Паролду унуттуңузбу?» баскычын басыңыз — SMS-код менен дароо калыбына келтиресиз."
    elif any(w in msg for w in ["кредит", "насыя", "заем"]):
        reply = "«Кызматтар» бөлүмүндө онлайн кредитти эсептеп, бир басуу менен картаңызга түшүрө аласыз (21.9% жылдык)."
    elif any(w in msg for w in ["депозит", "пайыз", "копилка"]):
        reply = "Бизде «Жаңы жылдык» депозит 16% жылдык чен менен иштейт! Ошондой эле максат коюп «Копилкага» акча топтосоңуз болот."
    elif any(w in msg for w in ["ош", "дарек", "офис", "байланыш"]):
        reply = "Bizbank башкы кеңсеси (Ош филиалы): Ош ш., Курманжан Датка көч., 142. Телефон: 9999 (24/7 акысыз)."
    elif any(w in msg for w in ["курс", "доллар", "usd", "валюта"]):
        reply = "Учурдагы курс: USD сатып алуу 86.70 сом / сатуу 87.10 сом. EUR — 91.40 / 92.20. «Которуулар» → «Өз эсептериме» аркылуу дароо алмаштырсаңыз болот."
    else:
        reply = "Рахмат! Bizbank 24/7 колдоо кызматы сизге жардам берүүгө даяр. Сурооңуз боюнча оператор жакында байланышат же төмөнкү даяр суроолорду тандап көрүңүз. (Кыска номер: 9999)"
    return {"reply": reply, "time": now_str()}


# ==================== Serve Built React Frontend ====================
if os.path.isdir(os.path.join(DIST_DIR, "assets")):
    app.mount("/assets", StaticFiles(directory=os.path.join(DIST_DIR, "assets")), name="assets")


@app.get("/{full_path:path}")
def serve_spa(full_path: str):
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="API endpoint not found")
    candidate = os.path.join(DIST_DIR, full_path)
    if full_path and os.path.isfile(candidate):
        return FileResponse(candidate)
    index_file = os.path.join(DIST_DIR, "index.html")
    if os.path.isfile(index_file):
        return FileResponse(index_file)
    return {"message": "React frontend is not built yet. Run npm run build in frontend/"}
