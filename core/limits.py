"""Rate limiting for API endpoints."""
import os
import logging
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from django.http import HttpResponse

from .models import RateLimit
from .mail import send_alert_email

logger = logging.getLogger(__name__)

ALERT_KEY = 'rate-limit-alert'
ALERT_WINDOW = 3600

BLOCK_DURATIONS = [3600, 7200, 14400, 28800, 57600, 86400]
IDLE_CLEANUP_DAYS = 7
CLEANUP_DAYS = 7

_blocked_cache = {}


def get_client_ip(request):
    """
    Get the client IP from an HTTP request or WebSocket scope.

    When RENDER environment variable or setting is set, reads CF-Connecting-IP header.
    Otherwise reads the remote address.
    Never reads X-Forwarded-For.
    """
    render_env = os.environ.get("RENDER")
    render_setting = getattr(settings, "RENDER", False)
    if render_env or render_setting:
        cf_ip = request.META.get("HTTP_CF_CONNECTING_IP")
        if cf_ip:
            return cf_ip

    if hasattr(request, "scope"):
        client = request.scope.get("client") if isinstance(request.scope, dict) else getattr(request.scope, "client", None)
        if client:
            return client[0]

    return request.META.get("REMOTE_ADDR")


def _is_ip_or_user_key(key):
    return key.startswith('ip:') or key.startswith('user:')


def _is_email_key(key):
    return key.startswith('email:')


def _get_block_duration(strikes):
    if strikes <= len(BLOCK_DURATIONS):
        return BLOCK_DURATIONS[strikes - 1]
    return BLOCK_DURATIONS[-1]


def _cleanup_idle_rows():
    """Remove rows idle for 7 days without a cron job."""
    cutoff = timezone.now() - timedelta(days=CLEANUP_DAYS)
    RateLimit.objects.filter(last_hit__lt=cutoff).delete()


def _check_memory_block(key):
    """Check if key is blocked in memory cache."""
    if key in _blocked_cache:
        blocked_until = _blocked_cache[key]
        if timezone.now() < blocked_until:
            return int((blocked_until - timezone.now()).total_seconds())
        else:
            del _blocked_cache[key]
    return None


def _set_memory_block(key, blocked_until):
    """Set key as blocked in memory cache."""
    _blocked_cache[key] = blocked_until


def _clear_memory_block(key):
    """Clear key from memory cache."""
    _blocked_cache.pop(key, None)


def check_rate_limit(key, limit, window_seconds, strike_threshold=5):
    """
    Count a hit for a key against a limit and window.
    Returns (allowed: bool, remaining: int, retry_after: int | None).

    IP and user keys: blocked for 1, 2, 4, 8, 16, then 24 hours on repeated strikes,
    reset after 7 clean days. Email keys only wait for their window to end.
    A block covers only that action. Blocked keys kept in memory to avoid queries.
    """
    _cleanup_idle_rows()

    memory_retry = _check_memory_block(key)
    if memory_retry is not None:
        return False, 0, memory_retry

    now = timezone.now()
    window_start = now - timedelta(seconds=window_seconds)

    with transaction.atomic():
        rl = RateLimit.objects.select_for_update().filter(key=key).first()

        if rl is None:
            rl = RateLimit.objects.create(key=key, count=1, window_start=now)
            return True, limit - 1, None

        if rl.is_blocked:
            retry_after = int((rl.blocked_until - now).total_seconds())
            _set_memory_block(key, rl.blocked_until)
            return False, 0, retry_after

        if _is_ip_or_user_key(key):
            rl.reset_if_clean()

        if rl.window_start < window_start:
            rl.count = 1
            rl.window_start = now
        else:
            rl.count += 1

        rl.last_hit = now
        rl.save()

        if rl.count > limit:
            rl.strikes += 1
            rl.save()

            if _is_ip_or_user_key(key) and rl.strikes >= strike_threshold:
                block_seconds = _get_block_duration(rl.strikes)
                rl.blocked_until = now + timedelta(seconds=block_seconds)
                rl.save()
                _set_memory_block(key, rl.blocked_until)
                return False, 0, block_seconds

            if _is_email_key(key):
                retry_after = int((rl.window_start + timedelta(seconds=window_seconds) - now).total_seconds())
                return False, 0, max(retry_after, 1)

            return False, 0, None

        return True, limit - rl.count, None


def _send_alert_if_needed():
    """Send an alert email once per hour if the overall rate limit is exceeded."""
    now = timezone.now()
    window_start = now - timedelta(seconds=ALERT_WINDOW)

    with transaction.atomic():
        rl = RateLimit.objects.select_for_update().filter(key=ALERT_KEY).first()

        if rl is None:
            rl = RateLimit.objects.create(key=ALERT_KEY, count=1, window_start=now)
            send_alert_email(
                'Rate Limit Alert: Code sending limit exceeded',
                f'Overall code sending limit exceeded at {now.isoformat()}. '
                f'No codes will be sent until the limit resets.'
            )
            return

        if rl.window_start < window_start:
            rl.count = 1
            rl.window_start = now
            rl.save()
            send_alert_email(
                'Rate Limit Alert: Code sending limit exceeded',
                f'Overall code sending limit exceeded at {now.isoformat()}. '
                f'No codes will be sent until the limit resets.'
            )


def check_send_code_limits(email, ip):
    """
    Check all rate limits for sending a verification code.

    Limits:
    - 3 per email per hour
    - 30 per IP per hour
    - 100 per hour overall
    - 250 per day overall
    - 60 second resend wait per email

    Returns (allowed: bool, retry_after: int | None, reason: str | None).
    If not allowed due to overall limits, sends alert email once per hour.
    """
    now = timezone.now()

    email_hour_key = f'email:{email}:hour'
    ip_hour_key = f'ip:{ip}:hour'
    overall_hour_key = 'send-code:overall:hour'
    overall_day_key = 'send-code:overall:day'
    resend_key = f'email:resend:{email}'

    with transaction.atomic():
        resend_rl = RateLimit.objects.select_for_update().filter(key=resend_key).first()
        if resend_rl and resend_rl.window_start > now - timedelta(seconds=60):
            retry_after = int((resend_rl.window_start + timedelta(seconds=60) - now).total_seconds())
            return False, retry_after, 'Please wait before requesting another code'

    allowed, remaining, retry_after = check_rate_limit(email_hour_key, 3, 3600)
    if not allowed:
        return False, retry_after or 3600, 'Too many codes sent to this email. Try again later.'

    allowed, remaining, retry_after = check_rate_limit(ip_hour_key, 30, 3600)
    if not allowed:
        return False, retry_after or 3600, 'Too many codes sent from this IP. Try again later.'

    allowed, remaining, retry_after = check_rate_limit(overall_hour_key, 100, 3600)
    if not allowed:
        _send_alert_if_needed()
        return False, retry_after or 3600, 'Too many codes sent overall. Try again later.'

    allowed, remaining, retry_after = check_rate_limit(overall_day_key, 250, 86400)
    if not allowed:
        _send_alert_if_needed()
        return False, retry_after or 86400, 'Daily code limit reached. Try again tomorrow.'

    with transaction.atomic():
        RateLimit.objects.select_for_update().filter(key=resend_key).delete()
        RateLimit.objects.create(key=resend_key, count=1, window_start=now)

    return True, None, None


def check_verify_code_limits(email):
    """
    Check rate limits for verifying a code.

    Limits:
    - 10 per email per hour
    - 5 tries per code (enforced separately)

    Returns (allowed: bool, retry_after: int | None, reason: str | None).
    """
    email_hour_key = f'email:{email}:hour'

    allowed, remaining, retry_after = check_rate_limit(email_hour_key, 10, 3600)
    if not allowed:
        return False, retry_after or 3600, 'Too many verification attempts. Try again later.'

    return True, None, None


def check_failed_signin_limits(email, ip):
    """
    Check rate limits for failed sign in attempts.

    Limits:
    - 5 per email and IP per 15 minutes
    - 20 per email per hour
    - 100 per IP per hour

    Returns (allowed: bool, retry_after: int | None, reason: str | None).
    """
    email_15m_key = f'email:{email}:15m'
    ip_15m_key = f'ip:{ip}:15m'
    email_hour_key = f'email:{email}:hour'
    ip_hour_key = f'ip:{ip}:hour'

    allowed, remaining, retry_after = check_rate_limit(email_15m_key, 5, 900, strike_threshold=3)
    if not allowed:
        return False, retry_after or 900, 'Too many failed attempts for this email. Try again later.'

    allowed, remaining, retry_after = check_rate_limit(ip_15m_key, 5, 900, strike_threshold=3)
    if not allowed:
        return False, retry_after or 900, 'Too many failed attempts from this IP. Try again later.'

    allowed, remaining, retry_after = check_rate_limit(email_hour_key, 20, 3600)
    if not allowed:
        return False, retry_after or 3600, 'Too many failed attempts for this email. Try again later.'

    allowed, remaining, retry_after = check_rate_limit(ip_hour_key, 100, 3600)
    if not allowed:
        return False, retry_after or 3600, 'Too many failed attempts from this IP. Try again later.'

    return True, None, None


def check_admin_login_limits(ip):
    """
    Check rate limits for Django admin login attempts.

    Limits:
    - 5 per IP per 15 minutes

    Returns (allowed: bool, retry_after: int | None, reason: str | None).
    """
    ip_15m_key = f'ip:{ip}:15m'

    allowed, remaining, retry_after = check_rate_limit(ip_15m_key, 5, 900, strike_threshold=3)
    if not allowed:
        return False, retry_after or 900, 'Too many admin login attempts. Try again later.'

    return True, None, None


def rate_limit_response(message, retry_after):
    """
    Return a 429 response with Retry-After header and a plain message.
    """
    response = HttpResponse(message, status=429)
    response['Retry-After'] = str(retry_after)
    response['Content-Type'] = 'text/plain'
    return response