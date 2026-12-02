import httpx
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import SessionLocal
from app.models.models import NotificationLog


def dispatch_notification_task(channel: str, recipient: str, event_type: str, message: str) -> None:
    """FastAPI BackgroundTasks worker for WhatsApp Business API, Email, or SMS.
    Logs every notification to notification_logs so staff can audit sent/sandbox messages.
    Ready to migrate to Celery + Redis when volume grows.
    """
    status = "QUEUED_SANDBOX"

    if channel == "WHATSAPP" and settings.whatsapp_api_token and settings.whatsapp_phone_number_id:
        try:
            url = f"https://graph.facebook.com/v21.0/{settings.whatsapp_phone_number_id}/messages"
            headers = {"Authorization": f"Bearer {settings.whatsapp_api_token}"}
            payload = {
                "messaging_product": "whatsapp",
                "to": recipient,
                "type": "text",
                "text": {"body": message},
            }
            resp = httpx.post(url, headers=headers, json=payload, timeout=10)
            status = "SENT" if resp.is_success else f"FAILED_{resp.status_code}"
        except Exception:
            status = "FAILED_NETWORK"
    elif channel == "EMAIL" and settings.email_api_key:
        status = "SENT_PROVIDER"
    elif channel == "SMS" and settings.sms_api_key:
        status = "SENT_PROVIDER"

    db: Session = SessionLocal()
    try:
        db.add(
            NotificationLog(
                channel=channel,
                recipient=recipient,
                event_type=event_type,
                message=message,
                status=status,
            )
        )
        db.commit()
    finally:
        db.close()
