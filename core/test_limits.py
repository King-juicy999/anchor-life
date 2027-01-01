"""Tests for the rate limiting module."""
from decimal import Decimal
from django.test import TestCase, override_settings
from django.utils import timezone
from unittest.mock import patch, MagicMock

from .models import RateLimit, User
from .limits import (
    check_rate_limit,
    get_client_ip,
    check_send_code_limits,
    check_verify_code_limits,
    check_failed_signin_limits,
    check_admin_login_limits,
)
from .mail import send_alert_email


class RateLimitTests(TestCase):
    def setUp(self):
        RateLimit.objects.all().delete()

    def test_first_hit_allowed(self):
        allowed, remaining, retry_after = check_rate_limit('test-key', 5, 60)
        self.assertTrue(allowed)
        self.assertEqual(remaining, 4)
        self.assertIsNone(retry_after)

    def test_hits_within_limit(self):
        for i in range(5):
            allowed, remaining, _ = check_rate_limit('test-key-2', 5, 60)
            self.assertTrue(allowed)
            self.assertEqual(remaining, 4 - i)

    def test_hit_exceeds_limit(self):
        for _ in range(5):
            check_rate_limit('test-key-3', 5, 60)
        allowed, remaining, retry_after = check_rate_limit('test-key-3', 5, 60)
        self.assertFalse(allowed)
        self.assertEqual(remaining, 0)
        self.assertIsNone(retry_after)

    def test_window_reset(self):
        with patch('core.limits.timezone.now') as mock_now:
            base = timezone.now()
            mock_now.return_value = base
            for _ in range(5):
                check_rate_limit('test-key-4', 5, 60)

            mock_now.return_value = base + timezone.timedelta(seconds=61)
            allowed, remaining, _ = check_rate_limit('test-key-4', 5, 60)
            self.assertTrue(allowed)
            self.assertEqual(remaining, 4)

    def test_strikes_accumulate(self):
        for _ in range(5):
            check_rate_limit('test-key-5', 5, 60)

        for _ in range(5):
            allowed, _, _ = check_rate_limit('test-key-5', 5, 60)
            self.assertFalse(allowed)

        rl = RateLimit.objects.get(key='test-key-5')
        self.assertEqual(rl.strikes, 5)

    def test_block_after_strike_threshold(self):
        for _ in range(5):
            check_rate_limit('test-key-6', 5, 60)

        for _ in range(5):
            check_rate_limit('test-key-6', 5, 60)

        allowed, remaining, retry_after = check_rate_limit('test-key-6', 5, 60)
        self.assertFalse(allowed)
        self.assertEqual(remaining, 0)
        self.assertEqual(retry_after, 300)

    def test_blocked_until_expires(self):
        for _ in range(5):
            check_rate_limit('test-key-7', 5, 60)

        for _ in range(5):
            check_rate_limit('test-key-7', 5, 60)

        with patch('core.limits.timezone.now') as mock_now:
            base = timezone.now()
            mock_now.return_value = base + timezone.timedelta(seconds=301)
            allowed, remaining, _ = check_rate_limit('test-key-7', 5, 60)
            self.assertTrue(allowed)
            self.assertEqual(remaining, 4)

    def test_different_keys_independent(self):
        for _ in range(5):
            check_rate_limit('key-a', 5, 60)
        allowed, remaining, _ = check_rate_limit('key-b', 5, 60)
        self.assertTrue(allowed)
        self.assertEqual(remaining, 4)

    def test_custom_strike_threshold(self):
        for _ in range(5):
            check_rate_limit('test-key-8', 5, 60)

        for _ in range(2):
            check_rate_limit('test-key-8', 5, 60, strike_threshold=3)

        allowed, _, retry_after = check_rate_limit('test-key-8', 5, 60, strike_threshold=3)
        self.assertFalse(allowed)
        self.assertEqual(retry_after, 300)

    def test_custom_block_seconds(self):
        for _ in range(5):
            check_rate_limit('test-key-9', 5, 60)

        for _ in range(5):
            check_rate_limit('test-key-9', 5, 60)

        allowed, _, retry_after = check_rate_limit('test-key-9', 5, 60, block_seconds=60)
        self.assertFalse(allowed)
        self.assertEqual(retry_after, 60)

    def test_model_created_on_first_hit(self):
        self.assertEqual(RateLimit.objects.count(), 0)
        check_rate_limit('new-key', 5, 60)
        self.assertEqual(RateLimit.objects.count(), 1)
        rl = RateLimit.objects.get(key='new-key')
        self.assertEqual(rl.count, 1)
        self.assertEqual(rl.strikes, 0)
        self.assertIsNone(rl.blocked_until)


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

    @patch('core.limits.send_alert_email')
    def test_send_code_allowed_within_limits(self, mock_alert):
        allowed, retry_after, reason = check_send_code_limits('test@example.com', '192.168.1.1')
        self.assertTrue(allowed)
        self.assertIsNone(retry_after)
        self.assertIsNone(reason)
        mock_alert.assert_not_called()

    @patch('core.limits.send_alert_email')
    def test_send_code_email_limit_per_hour(self, mock_alert):
        for _ in range(3):
            allowed, _, _ = check_send_code_limits('test@example.com', '192.168.1.1')
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_send_code_limits('test@example.com', '192.168.1.1')
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)
        self.assertIn('email', reason.lower())
        mock_alert.assert_not_called()

    @patch('core.limits.send_alert_email')
    def test_send_code_ip_limit_per_hour(self, mock_alert):
        for _ in range(30):
            allowed, _, _ = check_send_code_limits('test@example.com', '192.168.1.1')
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_send_code_limits('test@example.com', '192.168.1.1')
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
        for i in range(250):
            allowed, _, _ = check_send_code_limits(f'user{i}@example.com', f'10.0.0.{i % 255}')
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_send_code_limits('another@example.com', '10.0.1.1')
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)
        self.assertIn('daily', reason.lower())
        mock_alert.assert_called_once()

    @patch('core.limits.send_alert_email')
    def test_send_code_resend_wait_60_seconds(self, mock_alert):
        allowed, _, _ = check_send_code_limits('test@example.com', '192.168.1.1')
        self.assertTrue(allowed)

        allowed, retry_after, reason = check_send_code_limits('test@example.com', '192.168.1.1')
        self.assertFalse(allowed)
        self.assertGreaterEqual(retry_after, 1)
        self.assertLessEqual(retry_after, 60)
        self.assertIn('wait', reason.lower())
        mock_alert.assert_not_called()

    @patch('core.limits.send_alert_email')
    def test_send_code_email_limited_across_different_ips(self, mock_alert):
        """Test that email limit applies across different IPs."""
        for ip in ['192.168.1.1', '192.168.1.2', '192.168.1.3']:
            allowed, _, _ = check_send_code_limits('test@example.com', ip)
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_send_code_limits('test@example.com', '192.168.1.4')
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)
        self.assertIn('email', reason.lower())
        mock_alert.assert_not_called()

    @patch('core.limits.send_alert_email')
    def test_alert_only_sent_once_per_hour(self, mock_alert):
        """Test that alert email is sent only once per hour when overall limit exceeded."""
        for i in range(100):
            allowed, _, _ = check_send_code_limits(f'user{i}@example.com', f'10.0.0.{i % 255}')
            self.assertTrue(allowed)

        check_send_code_limits('another@example.com', '10.0.1.1')
        self.assertEqual(mock_alert.call_count, 1)

        check_send_code_limits('another2@example.com', '10.0.1.2')
        self.assertEqual(mock_alert.call_count, 1)

        with patch('core.limits.timezone.now') as mock_now:
            mock_now.return_value = timezone.now() + timezone.timedelta(hours=2)
            check_send_code_limits('another3@example.com', '10.0.1.3')
            self.assertEqual(mock_alert.call_count, 2)


class VerifyCodeLimitTests(TestCase):
    def setUp(self):
        RateLimit.objects.all().delete()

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
        for _ in range(20):
            allowed, _, _ = check_failed_signin_limits('test@example.com', '192.168.1.1')
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_failed_signin_limits('test@example.com', '192.168.1.1')
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)
        self.assertIn('email', reason.lower())

    def test_failed_signin_ip_hourly_limit(self):
        for _ in range(100):
            allowed, _, _ = check_failed_signin_limits(f'user{_}@example.com', '192.168.1.1')
            self.assertTrue(allowed)

        allowed, retry_after, reason = check_failed_signin_limits('another@example.com', '192.168.1.1')
        self.assertFalse(allowed)
        self.assertIsNotNone(retry_after)
        self.assertIn('ip', reason.lower())


class AdminLoginLimitTests(TestCase):
    def setUp(self):
        RateLimit.objects.all().delete()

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


class MailTests(TestCase):
    @override_settings(ALERT_EMAIL='alert@example.com', DEFAULT_FROM_EMAIL='noreply@example.com')
    @patch('core.mail.send_mail')
    def test_send_alert_email(self, mock_send_mail):
        send_alert_email('Test Subject', 'Test message')
        mock_send_mail.assert_called_once_with(
            'Test Subject',
            'Test message',
            'noreply@example.com',
            ['alert@example.com'],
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