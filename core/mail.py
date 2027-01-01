"""Email utilities for sending alerts and notifications."""
import logging
from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


def send_alert_email(subject, message):
    """
    Send an alert email to the configured ALERT_EMAIL address.

    Args:
        subject: Email subject line
        message: Email body text
    """
    alert_email = getattr(settings, 'ALERT_EMAIL', None)
    if not alert_email:
        logger.warning('ALERT_EMAIL not configured, skipping alert')
        return

    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[alert_email],
            fail_silently=False,
        )
    except Exception as e:
        logger.error(f'Failed to send alert email: {e}')