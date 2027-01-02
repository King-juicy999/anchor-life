"""Rate limiting for bank, chat, lookup and sign in actions."""
import logging
import time
from datetime import timedelta

from django.conf import settings
from django.db import models, transaction
from django.utils import timezone

logger = logging.getLogger(__name__)


class RateLimit(models.Model):
    key = models.CharField(max_length=128, unique=True)
    count = models.PositiveIntegerField(default=0)
    window_start = models.DateTimeField(default=timezone.now)
    blocked_until = models.DateTimeField(null=True, blank=True)
    strikes = models.PositiveSmallIntegerField(default=0)

    class Meta:
        indexes = [
            models.Index(fields=['window_start']),
            models.Index(fields=['blocked_until']),
        ]

    def __str__(self):
        return f"{self.key}: {self.count}"

    def is_blocked(self):
        if self.blocked_until and timezone.now() < self.blocked_until:
            return True
        if self.blocked_until:
            self.blocked_until = None
            self.strikes = 0
            self.save(update_fields=['blocked_until', 'strikes'])
        return False


def _get_client_ip(request):
    """Read client IP from headers the host guarantees cannot be spoofed."""
    if hasattr(settings, 'RENDER_EXTERNAL_HOSTNAME') and settings.RENDER_EXTERNAL_HOSTNAME:
        cf_ip = request.META.get('HTTP_CF_CONNECTING_IP')
        if cf_ip:
            return cf_ip
    return request.META.get('REMOTE_ADDR', '127.0.0.1')


def _make_key(prefix, action, identifier):
    return f"{prefix}:{action}:{identifier}"


def _cleanup_idle_rows():
    """Remove rate limit rows older than 24 hours, but never clean blocked keys."""
    cutoff = timezone.now() - timedelta(hours=24)
    RateLimit.objects.filter(
        window_start__lt=cutoff,
        blocked_until__isnull=True
    ).delete()


def _maybe_run_cleanup():
    """Run cleanup at most once per hour."""
    last_cleanup = getattr(_maybe_run_cleanup, 'last_run', 0)
    now = time.time()
    if now - last_cleanup >= 3600:
        _maybe_run_cleanup.last_run = now
        _cleanup_idle_rows()


def check_send_code_limits(email, ip, request=None):
    """
    Sending verification codes:
    - 3 per email per hour
    - 30 per IP per hour
    - 100 per hour overall
    - 250 per day overall
    - 60 second resend wait per email
    """
    _maybe_run_cleanup()
    now = timezone.now()
    hour_ago = now - timedelta(hours=1)
    day_ago = now - timedelta(days=1)
    minute_ago = now - timedelta(minutes=1)

    with transaction.atomic():
        email_key = _make_key('email', 'send', email)
        ip_key = _make_key('ip', 'send', ip)
        overall_hour_key = _make_key('ip', 'send', 'overall-hour')
        overall_day_key = _make_key('ip', 'send', 'overall-day')
        resend_key = _make_key('email', 'resend', email)

        resend = RateLimit.objects.select_for_update().filter(key=resend_key).first()
        if resend and resend.window_start > minute_ago:
            return False, 'Wait 60 seconds before requesting another code'

        email_rl = RateLimit.objects.select_for_update().filter(key=email_key).first()
        if email_rl and email_rl.window_start > hour_ago and email_rl.count >= 3:
            return False, 'Too many codes sent to this email. Try again later.'

        ip_rl = RateLimit.objects.select_for_update().filter(key=ip_key).first()
        if ip_rl and ip_rl.window_start > hour_ago and ip_rl.count >= 30:
            return False, 'Too many codes sent from this IP. Try again later.'

        overall_hour = RateLimit.objects.select_for_update().filter(key=overall_hour_key).first()
        if overall_hour and overall_hour.window_start > hour_ago and overall_hour.count >= 100:
            return False, 'Overall hourly limit reached. Try again later.'

        overall_day = RateLimit.objects.select_for_update().filter(key=overall_day_key).first()
        if overall_day and overall_day.window_start > day_ago and overall_day.count >= 250:
            return False, 'Overall daily limit reached. Try again later.'

        for rl, window in [
            (email_rl, hour_ago),
            (ip_rl, hour_ago),
            (overall_hour, hour_ago),
            (overall_day, day_ago),
        ]:
            if rl:
                if rl.window_start <= window:
                    rl.window_start = now
                    rl.count = 1
                else:
                    rl.count += 1
                rl.save(update_fields=['window_start', 'count'])
            else:
                RateLimit.objects.create(key=rl.key if rl else None, window_start=now, count=1)

        RateLimit.objects.update_or_create(
            key=resend_key,
            defaults={'window_start': now, 'count': 1}
        )

    return True, ''


def check_verify_code_limits(email, ip):
    """
    Checking verification codes:
    - 10 per email per hour
    - 5 tries per code (handled by the code itself)
    """
    _maybe_run_cleanup()
    now = timezone.now()
    hour_ago = now - timedelta(hours=1)

    with transaction.atomic():
        email_key = _make_key('email', 'verify', email)
        email_rl = RateLimit.objects.select_for_update().filter(key=email_key).first()

        if email_rl and email_rl.window_start > hour_ago and email_rl.count >= 10:
            return False, 'Too many verification attempts. Try again later.'

        if email_rl:
            if email_rl.window_start <= hour_ago:
                email_rl.window_start = now
                email_rl.count = 1
            else:
                email_rl.count += 1
            email_rl.save(update_fields=['window_start', 'count'])
        else:
            RateLimit.objects.create(key=email_key, window_start=now, count=1)

    return True, ''


def check_failed_signin_limits(email, ip):
    """
    Failed sign ins only:
    - 5 per email and IP per 15 minutes (strike based, blocks on 5)
    - 20 per email per hour
    - 100 per IP per hour
    """
    _maybe_run_cleanup()
    now = timezone.now()
    fifteen_min_ago = now - timedelta(minutes=15)
    hour_ago = now - timedelta(hours=1)

    with transaction.atomic():
        email_strike_key = _make_key('email', 'signin-strike', email)
        ip_strike_key = _make_key('ip', 'signin-strike', ip)
        email_hour_key = _make_key('email', 'signin', email)
        ip_hour_key = _make_key('ip', 'signin', ip)

        for strike_key in (email_strike_key, ip_strike_key):
            rl = RateLimit.objects.select_for_update().filter(key=strike_key).first()
            if rl:
                if rl.is_blocked():
                    return False, 'Too many failed attempts. Try again later.'
                if rl.window_start <= fifteen_min_ago:
                    rl.window_start = now
                    rl.count = 1
                    rl.strikes = 0
                else:
                    rl.count += 1
                    if rl.count >= 5:
                        rl.strikes += 1
                        rl.blocked_until = now + timedelta(minutes=15)
                rl.save(update_fields=['window_start', 'count', 'strikes', 'blocked_until'])
            else:
                RateLimit.objects.create(key=strike_key, window_start=now, count=1)

        email_hour = RateLimit.objects.select_for_update().filter(key=email_hour_key).first()
        if email_hour and email_hour.window_start > hour_ago and email_hour.count >= 20:
            return False, 'Too many sign in attempts for this email. Try again later.'

        ip_hour = RateLimit.objects.select_for_update().filter(key=ip_hour_key).first()
        if ip_hour and ip_hour.window_start > hour_ago and ip_hour.count >= 100:
            return False, 'Too many sign in attempts from this IP. Try again later.'

        for rl, window in [(email_hour, hour_ago), (ip_hour, hour_ago)]:
            if rl:
                if rl.window_start <= window:
                    rl.window_start = now
                    rl.count = 1
                else:
                    rl.count += 1
                rl.save(update_fields=['window_start', 'count'])
            else:
                RateLimit.objects.create(key=rl.key, window_start=now, count=1)

    return True, ''


def check_admin_login_limits(ip):
    """
    Django admin login:
    - 5 per IP per 15 minutes
    """
    _maybe_run_cleanup()
    now = timezone.now()
    fifteen_min_ago = now - timedelta(minutes=15)

    with transaction.atomic():
        key = _make_key('ip', 'admin', ip)
        rl = RateLimit.objects.select_for_update().filter(key=key).first()

        if rl:
            if rl.is_blocked():
                return False, 'Too many admin login attempts. Try again later.'
            if rl.window_start <= fifteen_min_ago:
                rl.window_start = now
                rl.count = 1
            else:
                rl.count += 1
                if rl.count >= 5:
                    rl.blocked_until = now + timedelta(minutes=15)
            rl.save(update_fields=['window_start', 'count', 'blocked_until'])
        else:
            RateLimit.objects.create(key=key, window_start=now, count=1)

    return True, ''


def check_bank_lookup_limits(email, ip):
    """
    Bank account lookups:
    - 5 per minute per email
    - 30 per day per email
    """
    _maybe_run_cleanup()
    now = timezone.now()
    minute_ago = now - timedelta(minutes=1)
    day_ago = now - timedelta(days=1)

    with transaction.atomic():
        email_min_key = _make_key('email', 'lookup', email)
        email_day_key = _make_key('email', 'lookup-day', email)

        email_min = RateLimit.objects.select_for_update().filter(key=email_min_key).first()
        if email_min and email_min.window_start > minute_ago and email_min.count >= 5:
            return False, 'Too many lookups. Wait a moment.'

        email_day = RateLimit.objects.select_for_update().filter(key=email_day_key).first()
        if email_day and email_day.window_start > day_ago and email_day.count >= 30:
            return False, 'Daily lookup limit reached. Try again tomorrow.'

        for rl, window in [(email_min, minute_ago), (email_day, day_ago)]:
            if rl:
                if rl.window_start <= window:
                    rl.window_start = now
                    rl.count = 1
                else:
                    rl.count += 1
                rl.save(update_fields=['window_start', 'count'])
            else:
                RateLimit.objects.create(key=rl.key, window_start=now, count=1)

    return True, ''


def check_chat_limits(user_id, ip):
    """
    Chat messages:
    - 30 per minute per user
    - 100 per minute per IP
    """
    _maybe_run_cleanup()
    now = timezone.now()
    minute_ago = now - timedelta(minutes=1)

    with transaction.atomic():
        user_key = _make_key('user', 'chat', str(user_id))
        ip_key = _make_key('ip', 'chat', ip)

        user_rl = RateLimit.objects.select_for_update().filter(key=user_key).first()
        if user_rl and user_rl.window_start > minute_ago and user_rl.count >= 30:
            return False, 'Slow down. Too many messages.'

        ip_rl = RateLimit.objects.select_for_update().filter(key=ip_key).first()
        if ip_rl and ip_rl.window_start > minute_ago and ip_rl.count >= 100:
            return False, 'Too many messages from this IP.'

        for rl, window in [(user_rl, minute_ago), (ip_rl, minute_ago)]:
            if rl:
                if rl.window_start <= window:
                    rl.window_start = now
                    rl.count = 1
                else:
                    rl.count += 1
                rl.save(update_fields=['window_start', 'count'])
            else:
                RateLimit.objects.create(key=rl.key, window_start=now, count=1)

    return True, ''