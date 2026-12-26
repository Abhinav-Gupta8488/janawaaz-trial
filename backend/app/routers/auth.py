from datetime import datetime, timedelta, timezone
import secrets
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..config import get_settings
from ..database import get_db
from ..models import OtpSession, User
from ..schemas import AuthOut, RequestOtpIn, RequestOtpOut, UserOut, VerifyOtpIn
from ..security import create_access_token, get_current_user, hash_otp, normalize_phone

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/request-otp", response_model=RequestOtpOut)
def request_otp(payload: RequestOtpIn, db: Session = Depends(get_db)):
    settings = get_settings()
    phone = normalize_phone(payload.phone)
    otp = settings.DEMO_OTP if settings.DEMO_MODE else f"{secrets.randbelow(900000) + 100000}"

    session = OtpSession(
        phone=phone,
        otp_hash=hash_otp(phone, otp),
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=10),
    )
    db.add(session)
    db.commit()

    return RequestOtpOut(
        message="OTP generated successfully." if not settings.DEMO_MODE else "Demo OTP ready.",
        phone=phone,
        demo_mode=settings.DEMO_MODE,
        demo_otp_hint=settings.DEMO_OTP if settings.DEMO_MODE else None,
    )


@router.post("/verify-otp", response_model=AuthOut)
def verify_otp(payload: VerifyOtpIn, db: Session = Depends(get_db)):
    settings = get_settings()
    phone = normalize_phone(payload.phone)
    otp = payload.otp.strip()

    if settings.DEMO_MODE and otp == settings.DEMO_OTP:
        # Seamless demo login without blocking on an expired OTP row
        pass
    else:
        session = (
            db.query(OtpSession)
            .filter(OtpSession.phone == phone, OtpSession.verified.is_(False))
            .order_by(OtpSession.created_at.desc())
            .first()
        )
        if not session:
            raise HTTPException(status_code=400, detail="Please request an OTP first.")
        exp = session.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp < datetime.now(timezone.utc):
            raise HTTPException(status_code=400, detail="OTP expired. Request a new one.")
        if session.attempts >= 5:
            raise HTTPException(status_code=429, detail="Too many failed attempts. Request a new OTP.")
        session.attempts += 1
        if session.otp_hash != hash_otp(phone, otp):
            db.commit()
            raise HTTPException(status_code=400, detail="Incorrect OTP.")
        session.verified = True

    user = db.query(User).filter(User.phone == phone).first()
    if not user:
        user = User(
            phone=phone,
            name=(payload.name or "").strip() or f"Citizen {phone[-4:]}",
            role="citizen",
            preferred_lang=payload.preferred_lang or "hi",
        )
        db.add(user)
    else:
        if payload.name and payload.name.strip():
            user.name = payload.name.strip()
        if payload.preferred_lang:
            user.preferred_lang = payload.preferred_lang

    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.role)
    return AuthOut(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def get_me(user: User = Depends(get_current_user)):
    return UserOut.model_validate(user)
