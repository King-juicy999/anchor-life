import logging

from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


def send_alert_email(subject, message):
    if not settings.ALERT_EMAIL:
        logger.warning('ALERT_EMAIL is not set, so no alert was sent')
        return
    try:
        send_mail(subject, message, settings.DEFAULT_FROM_EMAIL, [settings.ALERT_EMAIL])
    except Exception:
        logger.exception('The alert email could not be sent')
