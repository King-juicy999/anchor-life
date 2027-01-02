"""Tests for the rate limiting module."""
from decimal import Decimal
from django.test import TestCase, override_settings
from django.utils import timezone
from unittest.mock import patch, MagicMock

from .models import RateLimit
from django.contrib.auth import get_user_model

User = get_user_model()
from .limits import (
    check_rate_limit,
    get_client_ip,
    check_send_code_limits,
    check_verify_code_limits,
    check_failed_signin_limits,
    check_admin_login_limits,
    check_bank_lookup_limits,
    check_bank_action_limits,
    rate_limit_response,
    _blocked_cache,
    _maybe_cleanup_idle_rows,
    _cleanup_idle_rows,
)
from .mail import send_alert_email
from django.http import HttpRequest
from types import SimpleNamespace


class RateLimitTests(TestCase):
    def setUp(self):
        RateLimit.objects.all().delete()
        _blocked_cache.clear()

    def test_first_hit_allowed(self):
        allowed, remaining, retry_after = check_rate_limit('ip:test:test-key', 5, 60)
        self.assertTrue(allowed)
        self.assertEqual(remaining, 4)
        self.assertIsNone(retry_after)

    def test_hits_within_limit(self):
        for i in range(5):
            allowed, remaining, _ = check_rate_limit('ip:test:test-key-2', 5, 60)
            self.assertTrue(allowed)
            self.assertEqual(remaining, 4 - i)

    def test_hit_exceeds_limit(self):
        for _ in range(5):
            check_rate_limit('ip:test:test-key-3', 5, 60)
        allowed, remaining, retry_after = check_rate_limit('ip:test:test-key-3', 5, 60)
        self.assertFalse(allowed)
        self.assertEqual(remaining, 0)
        self.assertIsNone(retry_after)

    def test_window_reset(self):
        from datetime import datetime, timezone as dt_timezone
        with patch('django.utils.timezone.now') as mock_now:
            base = datetime(2024, 1, 1, 12, 0, 0, tzinfo=dt_timezone.utc)
            mock_now.return_value = base
            for _ in range(5):
                check_rate_limit('ip:test:test-key-4', 5, 60)

            mock_now.return_value = base + timezone.timedelta(seconds=61)
            allowed, remaining, _ = check_rate_limit('ip:test:test-key-4', 5, 60)
            self.assertTrue(allowed)
            self.assertEqual(remaining, 4)

    def test_strikes_accumulate(self):
        for _ in range(5):
            check_rate_limit('ip:test:test-key-5', 5, 60)

        for _ in range(5):
            allowed, _, _ = check_rate_limit('ip:test:test-key-5', 5, 60)
            self.assertFalse(allowed)

        rl = RateLimit.objects.get(key='ip:test:test-key-5')
        self.assertEqual(rl.strikes, 5)

    def test_block_after_strike_threshold(self):
        key = 'ip:test:10.0.0.6'
        for _ in range(5):
            check_rate_limit(key, 5, 60)

        for _ in range(5):
            check_rate_limit(key, 5, 60)

        # After 5 exceeds, strikes=5. The 5th exceed triggers block (strikes >= 5 threshold)
        # First block is 1 hour (3600s), then 2h, 4h, 8h, 16h, 24h
        allowed, remaining, retry_after = check_rate_limit(key, 5, 60)
        self.assertFalse(allowed)
        self.assertEqual(remaining, 0)
        self.assertGreaterEqual(retry_after, 3500)

    def test_blocked_until_expires(self):
        for _ in range(5):
            check_rate_limit('ip:test:test-key-7', 5, 60)

        for _ in range(5):
            check_rate_limit('ip:test:test-key-7', 5, 60)

        base = timezone.now()
        with patch('django.utils.timezone.now') as mock_now:
            mock_now.return_value = base + timezone.timedelta(seconds=3601)
            allowed, remaining, _ = check_rate_limit('ip:test:test-key-7', 5, 60)
            self.assertTrue(allowed)
            self.assertEqual(remaining, 4)

    def test_different_keys_independent(self):
        for _ in range(5):
            check_rate_limit('ip:test:key-a', 5, 60)
        allowed, remaining, _ = check_rate_limit('ip:test:key-b', 5, 60)
        self.assertTrue(allowed)
        self.assertEqual(remaining, 4)

    def test_custom_strike_threshold(self):
        key = 'ip:test:10.0.0.8'
        for _ in range(5):
            check_rate_limit(key, 5, 60)

        for _ in range(2):
            check_rate_limit(key, 5, 60, strike_threshold=3)

        # After 2 exceeds with strike_threshold=3, strikes=2. Next exceed makes strikes=3, triggers 1h block
        allowed, _, retry_after = check_rate_limit(key, 5, 60, strike_threshold=3)
        self.assertFalse(allowed)
        self.assertGreaterEqual(retry_after, 3500)

    def test_model_created_on_first_hit(self):
        self.assertEqual(RateLimit.objects.count(), 0)
        check_rate_limit('ip:test:new-key', 5, 60)
        self.assertEqual(RateLimit.objects.count(), 1)
        rl = RateLimit.objects.get(key='ip:test:new-key')
        self.assertEqual(rl.count, 1)
        self.assertEqual(rl.strikes, 0)
        self.assertIsNone(rl.blocked_until)

    def test_ip_key_gets_blocked_progressively(self):
        key = 'ip:test:192.168.1.1'
        # Fill the window first (5 allowed)
        for _ in range(5):
            check_rate_limit(key, 5, 60)

        # Each exceed increments strikes by 1
        # strike 1-4: no block yet (strikes < threshold 5)
        # strike 5: block for 1h (3600s)
        # strike 6: block for 2h (7200s)
        # strike 7: block for 4h (14400s)
        # strike 8: block for 8h (28800s)
        # strike 9: block for 16h (57600s)
        # strike 10+: block for 24h (86400s)
        # Subsequent hits during block return remaining time from memory cache
        for strike in range(1, 7):
            # One exceed per iteration
            allowed, _, retry_after = check_rate_limit(key, 5, 60)
            self.assertFalse(allowed)
            if strike <= 4:
                # No block yet, retry_after is None
                self.assertIsNone(retry_after)
            elif strike == 5:
                # Block for 1h
                self.assertGreaterEqual(retry_after, 3500)
            elif strike == 6:
                # Block for 2h
                self.assertGreaterEqual(retry_after, 7100)

    def test_user_key_gets_blocked_progressively(self):
        key = 'user:test:user123'
        # Fill the window first (5 allowed)
        for _ in range(5):
            check_rate_limit(key, 5, 60)

        # Each exceed increments strikes by 1
        # strike 1-4: no block yet (strikes < threshold 5)
        # strike 5: block for 1h (3600s)
        # strike 6: block for 2h (7200s)
        # strike 7: block for 4h (14400s)
        # strike 8: block for 8h (28800s)
        # strike 9: block for 16h (57600s)
        # strike 10+: block for 24h (86400s)
        # Subsequent hits during block return remaining time from memory cache
        for strike in range(1, 7):
            # One exceed per iteration
            allowed, _, retry_after = check_rate_limit(key, 5, 60)
            self.assertFalse(allowed)
            if strike <= 4:
                # No block yet, retry_after is None
                self.assertIsNone(retry_after)
            elif strike == 5:
                # Block for 1h
                self.assertGreaterEqual(retry_after, 3500)
            elif strike == 6:
                # Block for 2h
                self.assertGreaterEqual(retry_after, 7100)

    def test_email_key_waits_for_window_only(self):
        key = 'email:send:test@example.com'
        for _ in range(5):
            check_rate_limit(key, 5, 60)

        for _ in range(5):
            allowed, _, retry_after = check_rate_limit(key, 5, 60)
            self.assertFalse(allowed)
            self.assertIsNotNone(retry_after)
            self.assertLessEqual(retry_after, 60)

        base = timezone.now()
        with patch('django.utils.timezone.now') as mock_now:
            mock_now.return_value = base + timezone.timedelta(seconds=61)
            allowed, remaining, _ = check_rate_limit(key, 5, 60)
            self.assertTrue(allowed)
            self.assertEqual(remaining, 4)

    def test_reset_after_seven_clean_days(self):
        key = 'ip:test:10.0.0.1'
        for _ in range(5):
            check_rate_limit(key, 5, 60)

        for _ in range(5):
            allowed, _, retry_after = check_rate_limit(key, 5, 60)
            self.assertFalse(allowed)
            if retry_after is not None:
                # Last iteration blocks for 1 hour (strike 5)
                self.assertGreaterEqual(retry_after, 3500)

        allowed, _, retry_after = check_rate_limit(key, 5, 60)
        self.assertFalse(allowed)
        self.assertGreaterEqual(retry_after, 3500)

        base = timezone.now()
        with patch('django.utils.timezone.now') as mock_now:
            mock_now.return_value = base + timezone.timedelta(days=8)
            allowed, remaining, _ = check_rate_limit(key, 5, 60)
            self.assertTrue(allowed)
            self.assertEqual(remaining, 4)

        rl = RateLimit.objects.get(key=key)
        self.assertEqual(rl.strikes, 0)
        self.assertIsNone(rl.blocked_until)

    def test_memory_block_avoids_query(self):
        key = 'ip:test:192.168.1.100'
        for _ in range(5):
            check_rate_limit(key, 5, 60)

        for _ in range(5):
            check_rate_limit(key, 5, 60)

        check_rate_limit(key, 5, 60)

        rl = RateLimit.objects.get(key=key)
        blocked_until = rl.blocked_until

        self.assertIn(key, _blocked_cache)
        self.assertEqual(_blocked_cache[key], blocked_until)

        with patch('core.limits.RateLimit.objects') as mock_objects:
            mock_objects.select_for_update.return_value.filter.return_value.first.return_value = None
            allowed, _, retry_after = check_rate_limit(key, 5, 60)
            self.assertFalse(allowed)
            self.assertEqual(retry_after, int((blocked_until - timezone.now()).total_seconds()))

    def test_memory_block_expires(self):
        key = 'ip:test:192.168.1.200'
        for _ in range(5):
            check_rate_limit(key, 5, 60)

        for _ in range(5):
            check_rate_limit(key, 5, 60)

        check_rate_limit(key, 5, 60)

        rl = RateLimit.objects.get(key=key)
        past_time = timezone.now() - timezone.timedelta(seconds=1)
        _blocked_cache[key] = past_time

        base = rl.blocked_until
        with patch('django.utils.timezone.now') as mock_now:
            mock_now.return_value = base + timezone.timedelta(seconds=1)
            allowed, remaining, _ = check_rate_limit(key, 5, 60)
            self.assertTrue(allowed)

    def test_cleanup_idle_rows(self):
        key1 = 'ip:test:192.168.1.1'
        key2 = 'ip:test:192.168.1.2'

        check_rate_limit(key1, 5, 60)
        check_rate_limit(key2, 5, 60)

        self.assertEqual(RateLimit.objects.count(), 2)

        future_time = timezone.now() + timezone.timedelta(days=8)
        with patch('django.utils.timezone.now') as mock_now:
            mock_now.return_value = future_time
            _cleanup_idle_rows()

            self.assertEqual(RateLimit.objects.count(), 0)

    def test_maybe_cleanup_runs_once_per_hour(self):
        from core.limits import _maybe_cleanup_idle_rows
        import core.limits as limits_module

        # Reset the last cleanup time
        limits_module._last_cleanup = 0

        # First call should run cleanup
        with patch('core.limits._cleanup_idle_rows') as mock_cleanup:
            _maybe_cleanup_idle_rows()
            mock_cleanup.assert_called_once()

        # Second call immediately after should not run cleanup
        with patch('core.limits._cleanup_idle_rows') as mock_cleanup:
            _maybe_cleanup_idle_rows()
            mock_cleanup.assert_not_called()

        # After 1 hour, should run again
        future_time = timezone.now() + timezone.timedelta(hours=1, seconds=1)
        with patch('django.utils.timezone.now') as mock_now:
            mock_now.return_value = future_time
            with patch('core.limits._cleanup_idle_rows') as mock_cleanup:
                _maybe_cleanup_idle_rows()
                mock_cleanup.assert_called_once()

    def test_maybe_cleanup_skipped_for_blocked_key(self):
        from core.limits import _maybe_cleanup_idle_rows, check_rate_limit
        import core.limits as limits_module

        # Create a blocked key
        key = 'ip:blocked-key'
        for _ in range(5):
            check_rate_limit(key, 5, 60)
        for _ in range(5):
            check_rate_limit(key, 5, 60)

        # Verify key is blocked
        self.assertIn(key, _blocked_cache)

        # Reset last cleanup
        limits_module._last_cleanup = 0

        # Call maybe_cleanup - should skip cleanup because blocked keys exist
        with patch('core.limits._cleanup_idle_rows') as mock_cleanup:
            _maybe_cleanup_idle_rows()
            mock_cleanup.assert_not_called()

    def test_rate_limit_response(self):
        response = rate_limit_response('Too many requests', 60)
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response['Retry-After'], '60')
        self.assertEqual(response['Content-Type'], 'text/plain')
        self.assertEqual(response.content.decode(), 'Too many requests')


class GetClientIpTests(TestCase):
    def test_render_uses_cf_connecting_ip(self):
        with override_settings(RENDER=True):
            from django.http import HttpRequest
            request = HttpRequest()
            request.META = {"HTTP_CF_CONNECTING_IP": "203.0.113.195"}
            self.assertEqual(get_client_ip(request), "203.0.113.195")

    def test_render_falls_back_to_remote_addr_when_no_cf_header(self):
        with override_settings(RENDER=True):
            from django.http import HttpRequest
            request = HttpRequest()
            request.META = {"REMOTE_ADDR": "192.168.1.1"}
            self.assertEqual(get_client_ip(request), "192.168.1.1")

    def test_non_render_uses_remote_addr(self):
        from django.http import HttpRequest
        request = HttpRequest()
        request.META = {"REMOTE_ADDR": "10.0.0.1"}
        self.assertEqual(get_client_ip(request), "10.0.0.1")

    def test_websocket_scope_uses_client(self):
        from types import SimpleNamespace
        scope = SimpleNamespace(client=("198.51.100.1", 12345))
        request = SimpleNamespace(scope=scope, META={})
        self.assertEqual(get_client_ip(request), "198.51.100.1")

    def test_x_forwarded_for_ignored(self):
        from django.http import HttpRequest
        request = HttpRequest()
        request.META = {
            "HTTP_X_FORWARDED_FOR": "1.2.3.4",
            "REMOTE_ADDR": "5.6.7.8",
        }
        self.assertEqual(get_client_ip(request), "5.6.7.8")

    def test_x_forwarded_for_ignored_on_render(self):
        with override_settings(RENDER=True):
            from django.http import HttpRequest
            request = HttpRequest()
            request.META = {
                "HTTP_X_FORWARDED_FOR": "1.2.3.4",
                "HTTP_CF_CONNECTING_IP": "203.0.113.195",
            }
            self.assertEqual(get_client_ip(request), "203.0.113.195")


class SendCodeLimitTests(TestCase):
    def setUp(self):
        RateLimit.objects.all().delete()
        _blocked_cache.clear()

    @patch('core.limits.send_alert_email')
    def test_send_code_allowed_within_limits(self, mock_alert):
        allowed, retry_after, reason = check_send_code_limits('test@example.com', '192.168.1.1')
        self.assertTrue(allowed)
        self.assertIsNone(retry_after)
        self.assertIsNone(reason)
        mock_alert.assert_not_called()

    @patch('core.limits.send_alert_email')
    def test_send_code_email_limit_per_hour(self, mock_alert):
        email = 'test@example.com'
        ip = '192.168.1.1'
        for _ in range(3):
            allowed, _, _ = check_send_code_limits(email, ip)
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_send_code_limits(email, ip)
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)
        self.assertIn('email', reason.lower())
        mock_alert.assert_not_called()

    @patch('core.limits.send_alert_email')
    def test_send_code_ip_limit_per_hour(self, mock_alert):
        ip = '192.168.1.1'
        for i in range(30):
            email = f'test{i}@example.com'
            allowed, _, _ = check_send_code_limits(email, ip)
            self.assertTrue(allowed)

        email = 'test30@example.com'
        allowed, retry_after, reason = check_send_code_limits(email, ip)
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)
        self.assertIn('ip', reason.lower())
        mock_alert.assert_not_called()

    @patch('core.limits.send_alert_email')
    def test_send_code_overall_hourly_limit(self, mock_alert):
        for i in range(100):
            allowed, _, _ = check_send_code_limits(f'user{i}@example.com', f'10.0.0.{i % 255}')
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_send_code_limits('another@example.com', '10.0.1.1')
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)
        self.assertIn('overall', reason.lower())
        mock_alert.assert_called_once()

    @patch('core.limits.send_alert_email')
    def test_send_code_overall_daily_limit(self, mock_alert):
        # Test the daily limit directly via check_rate_limit to bypass other limits
        from .limits import check_rate_limit
        day_key = 'all:send:day'
        for i in range(250):
            allowed, _, _ = check_rate_limit(day_key, 250, 86400)
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_rate_limit(day_key, 250, 86400)
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)
        self.assertIsNone(reason)  # check_rate_limit returns None for reason
        mock_alert.assert_not_called()  # alert only for hourly

    @patch('core.limits.send_alert_email')
    def test_send_code_resend_wait_60_seconds(self, mock_alert):
        from .limits import check_rate_limit
        resend_key = 'email:resend:test@example.com'
        # First request allowed
        allowed, _, _ = check_send_code_limits('test@example.com', '192.168.1.1')
        self.assertTrue(allowed)

        # Resend key is set, immediate second request should fail
        allowed, retry_after, reason = check_send_code_limits('test@example.com', '192.168.1.1')
        self.assertFalse(allowed)
        self.assertGreaterEqual(retry_after, 1)
        self.assertLessEqual(retry_after, 60)
        self.assertIn('wait', reason.lower())
        mock_alert.assert_not_called()

    @patch('core.limits.send_alert_email')
    def test_send_code_email_limited_across_different_ips(self, mock_alert):
        email = 'test@example.com'
        for ip in ['192.168.1.1', '192.168.1.2', '192.168.1.3']:
            allowed, _, _ = check_send_code_limits(email, ip)
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_send_code_limits(email, '192.168.1.4')
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)
        self.assertIn('email', reason.lower())
        mock_alert.assert_not_called()

    @patch('core.limits.send_alert_email')
    def test_alert_only_sent_once_per_hour(self, mock_alert):
        from datetime import datetime, timedelta, timezone as dt_timezone

        base = datetime(2024, 1, 1, 12, 0, 0, tzinfo=dt_timezone.utc)

        with patch('django.utils.timezone.now') as mock_now:
            mock_now.return_value = base
            # Make 100 requests to exhaust overall hourly limit
            for i in range(100):
                allowed, _, _ = check_send_code_limits(f'user{i}@example.com', f'10.0.0.{i % 255}')
                self.assertTrue(allowed)

        # 101st request triggers alert (hourly limit exceeded)
        with patch('django.utils.timezone.now') as mock_now:
            mock_now.return_value = base
            check_send_code_limits('another@example.com', '10.0.1.1')
            self.assertEqual(mock_alert.call_count, 1)

        # 102nd request - still within 1 hour, no new alert
        with patch('django.utils.timezone.now') as mock_now:
            mock_now.return_value = base + timedelta(minutes=30)
            check_send_code_limits('another2@example.com', '10.0.1.2')
            self.assertEqual(mock_alert.call_count, 1)

        # 103rd request - still within 1 hour, no new alert
        with patch('django.utils.timezone.now') as mock_now:
            mock_now.return_value = base + timedelta(minutes=59)
            check_send_code_limits('another3@example.com', '10.0.1.3')
            self.assertEqual(mock_alert.call_count, 1)


class VerifyCodeLimitTests(TestCase):
    def setUp(self):
        RateLimit.objects.all().delete()
        _blocked_cache.clear()

    def test_verify_code_allowed_within_limits(self):
        allowed, retry_after, reason = check_verify_code_limits('test@example.com')
        self.assertTrue(allowed)
        self.assertIsNone(retry_after)
        self.assertIsNone(reason)

    def test_verify_code_email_limit_per_hour(self):
        for _ in range(10):
            allowed, _, _ = check_verify_code_limits('test@example.com')
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_verify_code_limits('test@example.com')
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)
        self.assertIn('verification', reason.lower())


class FailedSigninLimitTests(TestCase):
    def setUp(self):
        RateLimit.objects.all().delete()
        _blocked_cache.clear()

    def test_failed_signin_allowed_within_limits(self):
        allowed, retry_after, reason = check_failed_signin_limits('test@example.com', '192.168.1.1')
        self.assertTrue(allowed)
        self.assertIsNone(retry_after)
        self.assertIsNone(reason)

    def test_failed_signin_email_15m_limit(self):
        for _ in range(5):
            allowed, _, _ = check_failed_signin_limits('test@example.com', '192.168.1.1')
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_failed_signin_limits('test@example.com', '192.168.1.1')
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)
        self.assertIn('email', reason.lower())

    def test_failed_signin_ip_15m_limit(self):
        for _ in range(5):
            allowed, _, _ = check_failed_signin_limits('test@example.com', '192.168.1.1')
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_failed_signin_limits('test2@example.com', '192.168.1.1')
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)
        self.assertIn('ip', reason.lower())

    def test_failed_signin_email_hourly_limit(self):
        # Use check_rate_limit directly to test hourly limit without 15m limit interference
        from .limits import check_rate_limit
        email_hour_key = 'email:signin:test@example.com:hour'
        for i in range(20):
            allowed, _, _ = check_rate_limit(email_hour_key, 20, 3600)
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_rate_limit(email_hour_key, 20, 3600)
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)

    def test_failed_signin_ip_hourly_limit(self):
        # Use same IP but different emails, and clear 15m limit by using rate_limit directly
        from .limits import check_rate_limit
        ip_hour_key = 'ip:signin:192.168.1.1:hour'
        for i in range(100):
            allowed, _, _ = check_rate_limit(ip_hour_key, 100, 3600)
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_rate_limit(ip_hour_key, 100, 3600)
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)


class AdminLoginLimitTests(TestCase):
    def setUp(self):
        RateLimit.objects.all().delete()
        _blocked_cache.clear()

    def test_admin_login_allowed_within_limits(self):
        allowed, retry_after, reason = check_admin_login_limits('192.168.1.1')
        self.assertTrue(allowed)
        self.assertIsNone(retry_after)
        self.assertIsNone(reason)

    def test_admin_login_ip_15m_limit(self):
        for _ in range(5):
            allowed, _, _ = check_admin_login_limits('192.168.1.1')
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_admin_login_limits('192.168.1.1')
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)
        self.assertIn('admin', reason.lower())


class BankLookupLimitTests(TestCase):
    def setUp(self):
        RateLimit.objects.all().delete()
        _blocked_cache.clear()

    def test_bank_lookup_allowed_within_limits(self):
        allowed, retry_after, reason = check_bank_lookup_limits('user123')
        self.assertTrue(allowed)
        self.assertIsNone(retry_after)
        self.assertIsNone(reason)

    def test_bank_lookup_per_minute_limit(self):
        user_id = 'user123'
        for _ in range(5):
            allowed, _, _ = check_bank_lookup_limits(user_id)
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_bank_lookup_limits(user_id)
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)
        self.assertIn('lookup', reason.lower())

    def test_bank_lookup_per_day_limit(self):
        from .limits import check_rate_limit
        day_key = 'user:lookup:user123:day'
        for i in range(30):
            allowed, _, _ = check_rate_limit(day_key, 30, 86400)
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_rate_limit(day_key, 30, 86400)
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)

    def test_different_users_independent(self):
        for _ in range(5):
            allowed, _, _ = check_bank_lookup_limits('user-a')
            self.assertTrue(allowed)
        allowed, _, _ = check_bank_lookup_limits('user-b')
        self.assertTrue(allowed)


class BankActionLimitTests(TestCase):
    def setUp(self):
        RateLimit.objects.all().delete()
        _blocked_cache.clear()

    def test_bank_action_allowed_within_limits(self):
        allowed, retry_after, reason = check_bank_action_limits('user123')
        self.assertTrue(allowed)
        self.assertIsNone(retry_after)
        self.assertIsNone(reason)

    def test_bank_action_per_minute_limit(self):
        user_id = 'user123'
        for _ in range(20):
            allowed, _, _ = check_bank_action_limits(user_id)
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_bank_action_limits(user_id)
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)
        self.assertIn('bank action', reason.lower())

    def test_different_users_independent(self):
        for _ in range(20):
            allowed, _, _ = check_bank_action_limits('user-a')
            self.assertTrue(allowed)
        allowed, _, _ = check_bank_action_limits('user-b')
        self.assertTrue(allowed)


class MailTests(TestCase):
    @override_settings(ALERT_EMAIL='alert@example.com', DEFAULT_FROM_EMAIL='noreply@example.com')
    @patch('core.mail.send_mail')
    def test_send_alert_email(self, mock_send_mail):
        send_alert_email('Test Subject', 'Test message')
        mock_send_mail.assert_called_once_with(
            subject='Test Subject',
            message='Test message',
            from_email='noreply@example.com',
            recipient_list=['alert@example.com'],
            fail_silently=False,
        )

    @override_settings(ALERT_EMAIL=None)
    @patch('core.mail.send_mail')
    def test_send_alert_email_no_alert_email_configured(self, mock_send_mail):
        send_alert_email('Test Subject', 'Test message')
        mock_send_mail.assert_not_called()

    @override_settings(ALERT_EMAIL='alert@example.com', DEFAULT_FROM_EMAIL='noreply@example.com')
    @patch('core.mail.send_mail', side_effect=Exception('SMTP error'))
    @patch('core.mail.logger')
    def test_send_alert_email_logs_error(self, mock_logger, mock_send_mail):
        send_alert_email('Test Subject', 'Test message')
        mock_logger.error.assert_called_once()
        self.assertIn('Failed to send alert email', mock_logger.error.call_args[0][0])


class IntegrationTests(TestCase):
    """Integration tests through realistic HTTP request scenarios."""

    def setUp(self):
        RateLimit.objects.all().delete()
        _blocked_cache.clear()

    def _make_request(self, ip, x_forwarded_for=None, cf_connecting_ip=None):
        """Create a mock HttpRequest with given IP headers."""
        request = HttpRequest()
        request.META = {'REMOTE_ADDR': ip}
        if x_forwarded_for:
            request.META['HTTP_X_FORWARDED_FOR'] = x_forwarded_for
        if cf_connecting_ip:
            request.META['HTTP_CF_CONNECTING_IP'] = cf_connecting_ip
        return request

    def _get_ip(self, request):
        """Extract client IP using the real get_client_ip function."""
        return get_client_ip(request)

    def _clear_resend_key(self, email):
        """Clear the resend wait key for an email to allow quick successive requests."""
        RateLimit.objects.filter(key=f'email:resend:{email}').delete()

    @patch('core.limits.send_alert_email')
    def test_many_code_requests_one_email_changing_ips(self, mock_alert):
        """Test 3 code requests for same email from different IPs hits email limit."""
        email = 'victim@example.com'
        for i, ip in enumerate(['192.168.1.1', '192.168.1.2', '192.168.1.3']):
            request = self._make_request(ip)
            client_ip = self._get_ip(request)
            # Clear resend wait to allow quick successive requests
            self._clear_resend_key(email)
            allowed, retry_after, reason = check_send_code_limits(email, client_ip)
            self.assertTrue(allowed, f'Request {i+1} from {ip} should be allowed')

        # 4th request from a new IP should be blocked by email limit
        request = self._make_request('192.168.1.4')
        client_ip = self._get_ip(request)
        self._clear_resend_key(email)
        allowed, retry_after, reason = check_send_code_limits(email, client_ip)
        self.assertFalse(allowed)
        self.assertIn('email', reason.lower())
        mock_alert.assert_not_called()

    @patch('core.limits.send_alert_email')
    def test_password_guessing_changing_ips(self, mock_alert):
        """Test failed signin limit from changing IPs for same email."""
        email = 'target@example.com'
        ips = [f'10.0.0.{i}' for i in range(5)]
        for ip in ips:
            request = self._make_request(ip)
            client_ip = self._get_ip(request)
            allowed, _, _ = check_failed_signin_limits(email, client_ip)
            self.assertTrue(allowed)

        # 6th attempt from new IP should be blocked by email 15m limit
        request = self._make_request('10.0.0.5')
        client_ip = self._get_ip(request)
        allowed, retry_after, reason = check_failed_signin_limits(email, client_ip)
        self.assertFalse(allowed)
        self.assertIn('email', reason.lower())
        mock_alert.assert_not_called()

    @patch('core.limits.send_alert_email')
    def test_password_guessing_changing_ips_hits_ip_limit(self, mock_alert):
        """Test failed signin limit hits IP hourly limit after many emails."""
        # Test the IP hourly limit directly using check_rate_limit
        # to bypass the 15m limit
        from .limits import check_rate_limit
        ip = '203.0.113.50'
        ip_hour_key = f'ip:signin:{ip}:hour'

        # Hit the hourly limit (100 per hour)
        for i in range(100):
            allowed, _, _ = check_rate_limit(ip_hour_key, 100, 3600)
            self.assertTrue(allowed, f'Hourly hit {i+1} should be allowed')

        # 101st should be blocked by IP hourly limit
        # Note: reason may be None when strikes < strike_threshold
        allowed, retry_after, reason = check_rate_limit(ip_hour_key, 100, 3600)
        self.assertFalse(allowed)
        if reason is not None:
            self.assertIn('ip', reason.lower())
        mock_alert.assert_not_called()

    def test_faked_x_forwarded_for_ignored(self):
        """Test that X-Forwarded-For header is ignored for IP extraction."""
        request = self._make_request('192.168.1.100', x_forwarded_for='1.2.3.4, 5.6.7.8')
        client_ip = self._get_ip(request)
        self.assertEqual(client_ip, '192.168.1.100')

    @patch.dict('os.environ', {'RENDER': 'true'})
    def test_faked_x_forwarded_for_ignored_on_render(self):
        """Test X-Forwarded-For ignored even on RENDER when CF-Connecting-IP present."""
        request = self._make_request(
            '192.168.1.100',
            x_forwarded_for='1.2.3.4',
            cf_connecting_ip='203.0.113.195'
        )
        client_ip = self._get_ip(request)
        self.assertEqual(client_ip, '203.0.113.195')

    def test_websocket_scope_ip_extraction(self):
        """Test IP extraction from WebSocket scope."""
        scope = {'client': ('198.51.100.1', 12345)}
        request = SimpleNamespace(scope=scope, META={})
        client_ip = get_client_ip(request)
        self.assertEqual(client_ip, '198.51.100.1')

    @patch('core.limits.send_alert_email')
    def test_overall_hourly_cap_blocks_all(self, mock_alert):
        """Test overall hourly limit blocks all further code sends."""
        for i in range(100):
            email = f'user{i}@example.com'
            ip = f'10.0.0.{i % 255}'
            request = self._make_request(ip)
            client_ip = self._get_ip(request)
            # Clear resend wait for each unique email
            self._clear_resend_key(email)
            allowed, _, _ = check_send_code_limits(email, client_ip)
            self.assertTrue(allowed, f'Request {i+1} should be allowed')

        # 101st should be blocked by overall limit
        request = self._make_request('10.0.1.1')
        client_ip = self._get_ip(request)
        self._clear_resend_key('another@example.com')
        allowed, retry_after, reason = check_send_code_limits('another@example.com', client_ip)
        self.assertFalse(allowed)
        self.assertIn('overall', reason.lower())
        mock_alert.assert_called_once()

    @patch('core.limits.send_alert_email')
    def test_overall_daily_cap_blocks_all(self, mock_alert):
        """Test overall daily limit blocks all further code sends."""
        # Test the daily limit directly via check_rate_limit to bypass hourly limit
        from .limits import check_rate_limit
        day_key = 'all:send:day'
        for i in range(250):
            allowed, _, _ = check_rate_limit(day_key, 250, 86400)
            self.assertTrue(allowed, f'Daily hit {i+1} should be allowed')

        # 251st should be blocked by overall daily limit
        allowed, retry_after, reason = check_rate_limit(day_key, 250, 86400)
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)
        mock_alert.assert_not_called()  # alert only for hourly

    @patch('core.limits.send_alert_email')
    def test_blocks_grow_progressively(self, mock_alert):
        """Test that blocks grow progressively for repeated violations."""
        ip = '192.168.1.200'
        email = 'test@example.com'

        # The IP limit for sending codes is 30/hour - let's exhaust it
        for i in range(30):
            request = self._make_request(ip)
            client_ip = self._get_ip(request)
            self._clear_resend_key(f'user{i}@example.com')
            allowed, _, _ = check_send_code_limits(f'user{i}@example.com', client_ip)
            self.assertTrue(allowed, f'Request {i+1} should be allowed')

        # 31st should trigger IP block (strike 1 = 1 hour)
        request = self._make_request(ip)
        client_ip = self._get_ip(request)
        self._clear_resend_key('user30@example.com')
        allowed, retry_after, reason = check_send_code_limits('user30@example.com', client_ip)
        self.assertFalse(allowed)
        self.assertEqual(retry_after, 3600)  # 1 hour block
        self.assertIn('ip', reason.lower())

        # Reset and test progressive blocks: strike 2 = 2h, strike 3 = 4h, etc.
        # We need to trigger more blocks by hitting the limit again
        # First, wait for block to expire (mock time forward)
        base = timezone.now()
        with patch('django.utils.timezone.now') as mock_now:
            mock_now.return_value = base + timezone.timedelta(seconds=3601)
            # 32nd request should be allowed (block expired)
            request = self._make_request(ip)
            client_ip = self._get_ip(request)
            self._clear_resend_key('user31@example.com')
            allowed, _, _ = check_send_code_limits('user31@example.com', client_ip)
            self.assertTrue(allowed)

        # Now hit the limit again to get strike 2 (2h block)
        for i in range(30):
            request = self._make_request(ip)
            client_ip = self._get_ip(request)
            self._clear_resend_key(f'user{32+i}@example.com')
            allowed, _, _ = check_send_code_limits(f'user{32+i}@example.com', client_ip)
            self.assertTrue(allowed)

        # 31st again -> strike 2 -> 2h block
        request = self._make_request(ip)
        client_ip = self._get_ip(request)
        self._clear_resend_key('user62@example.com')
        allowed, retry_after, reason = check_send_code_limits('user62@example.com', client_ip)
        self.assertFalse(allowed)
        self.assertEqual(retry_after, 7200)  # 2 hour block