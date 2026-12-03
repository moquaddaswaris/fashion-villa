import smtplib
from email.message import EmailMessage
import httpx
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import SessionLocal
from app.models.models import NotificationLog


def dispatch_email_task(
    recipient_email: str | None,
    event_type: str,
    subject: str,
    body: str,
) -> None:
    """FastAPI BackgroundTasks worker for transactional Email notifications only.
    Uses SMTP (TLS) when SMTP_HOST + SMTP_USER are configured, or EMAIL_API_KEY (Resend),
    and always logs delivery status to notification_logs.
    """
    target = (recipient_email or "").strip()
    if not target:
        return

    status = "LOGGED_DEV"

    if settings.smtp_host and settings.smtp_user and settings.smtp_password:
        try:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = settings.smtp_from or settings.smtp_user
            msg["To"] = target
            msg.set_content(body)

            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=12) as server:
                if settings.smtp_use_tls:
                    server.starttls()
                server.login(settings.smtp_user, settings.smtp_password)
                server.send_message(msg)
            status = "SENT_SMTP"
        except Exception:
            status = "FAILED_SMTP"
    elif settings.email_api_key:
        try:
            resp = httpx.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {settings.email_api_key}"},
                json={
                    "from": settings.smtp_from or "Fashion Villa <onboarding@resend.dev>",
                    "to": [target],
                    "subject": subject,
                    "text": body,
                },
                timeout=10,
            )
            status = "SENT_API" if resp.is_success else f"FAILED_{resp.status_code}"
        except Exception:
            status = "FAILED_NETWORK"

    db: Session = SessionLocal()
    try:
        db.add(
            NotificationLog(
                channel="EMAIL",
                recipient=target,
                event_type=event_type,
                message=f"[{subject}] {body}",
                status=status,
            )
        )
        db.commit()
    finally:
        db.close()
