"""Tests for rate limiting."""
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth.models import User
from django.test import TestCase, override_settings
from django.utils import timezone

from .limits import (
    RateLimit,
    check_send_code_limits,
    check_verify_code_limits,
    check_failed_signin_limits,
    check_admin_login_limits,
    check_bank_lookup_limits,
    check_chat_limits,
    _cleanup_idle_rows,
    _maybe_run_cleanup,
)


class RateLimitModelTests(TestCase):
    def test_is_blocked_returns_true_when_blocked(self):
        rl = RateLimit.objects.create(
            key='test',
            blocked_until=timezone.now() + timedelta(minutes=5)
        )
        self.assertTrue(rl.is_blocked())

    def test_is_blocked_returns_false_when_expired(self):
        rl = RateLimit.objects.create(
            key='test',
            blocked_until=timezone.now() - timedelta(minutes=5)
        )
        self.assertFalse(rl.is_blocked())
        rl.refresh_from_db()
        self.assertIsNone(rl.blocked_until)
        self.assertEqual(rl.strikes, 0)


class SendCodeLimitTests(TestCase):
    def setUp(self):
        RateLimit.objects.all().delete()

    def test_allows_first_request(self):
        ok, msg = check_send_code_limits('a@b.com', '1.2.3.4')
        self.assertTrue(ok)
        self.assertEqual(msg, '')

    def test_enforces_60_second_resend_wait(self):
        check_send_code_limits('a@b.com', '1.2.3.4')
        ok, msg = check_send_code_limits('a@b.com', '1.2.3.4')
        self.assertFalse(ok)
        self.assertIn('60 seconds', msg)

    def test_resend_wait_expires(self):
        check_send_code_limits('a@b.com', '1.2.3.4')
        with patch('django.utils.timezone.now') as mock_now:
            mock_now.return_value = timezone.now() + timedelta(seconds=61)
            ok, msg = check_send_code_limits('a@b.com', '1.2.3.4')
            self.assertTrue(ok)

    def test_limits_3_per_email_per_hour(self):
        for _ in range(3):
            ok, _ = check_send_code_limits('a@b.com', '1.2.3.4')
            self.assertTrue(ok)
        ok, msg = check_send_code_limits('a@b.com', '1.2.3.4')
        self.assertFalse(ok)
        self.assertIn('email', msg.lower())

    def test_limits_30_per_ip_per_hour(self):
        for i in range(30):
            ok, _ = check_send_code_limits(f'user{i}@test.com', '1.2.3.4')
            self.assertTrue(ok)
        ok, msg = check_send_code_limits('another@test.com', '1.2.3.4')
        self.assertFalse(ok)
        self.assertIn('ip', msg.lower())

    def test_limits_100_per_hour_overall(self):
        for i in range(100):
            ok, _ = check_send_code_limits(f'user{i}@test.com', f'10.0.0.{i % 255}')
            self.assertTrue(ok)
        ok, msg = check_send_code_limits('extra@test.com', '10.0.0.1')
        self.assertFalse(ok)
        self.assertIn('hourly', msg.lower())

    def test_limits_250_per_day_overall(self):
        for i in range(250):
            ok, _ = check_send_code_limits(f'user{i}@test.com', f'10.0.0.{i % 255}')
            self.assertTrue(ok)
        ok, msg = check_send_code_limits('extra@test.com', '10.0.0.1')
        self.assertFalse(ok)
        self.assertIn('daily', msg.lower())

    def test_email_limit_across_different_ips(self):
        for i in range(3):
            ok, _ = check_send_code_limits('a@b.com', f'10.0.0.{i}')
            self.assertTrue(ok)
        ok, msg = check_send_code_limits('a@b.com', '10.0.0.99')
        self.assertFalse(ok)
        self.assertIn('email', msg.lower())


class VerifyCodeLimitTests(TestCase):
    def setUp(self):
        RateLimit.objects.all().delete()

    def test_allows_first_request(self):
        ok, msg = check_verify_code_limits('a@b.com', '1.2.3.4')
        self.assertTrue(ok)
        self.assertEqual(msg, '')

    def test_limits_10_per_email_per_hour(self):
        for _ in range(10):
            ok, _ = check_verify_code_limits('a@b.com', '1.2.3.4')
            self.assertTrue(ok)
        ok, msg = check_verify_code_limits('a@b.com', '1.2.3.4')
        self.assertFalse(ok)
        self.assertIn('verification', msg.lower())


class FailedSigninLimitTests(TestCase):
    def setUp(self):
        RateLimit.objects.all().delete()

    def test_allows_first_failed_attempt(self):
        ok, msg = check_failed_signin_limits('a@b.com', '1.2.3.4')
        self.assertTrue(ok)

    def test_blocks_after_5_per_15_min_per_email(self):
        for _ in range(5):
            check_failed_signin_limits('a@b.com', '1.2.3.4')
        ok, msg = check_failed_signin_limits('a@b.com', '1.2.3.4')
        self.assertFalse(ok)
        self.assertIn('failed', msg.lower())

    def test_blocks_after_5_per_15_min_per_ip(self):
        for _ in range(5):
            check_failed_signin_limits('a@b.com', '1.2.3.4')
        ok, msg = check_failed_signin_limits('other@b.com', '1.2.3.4')
        self.assertFalse(ok)

    def test_limits_20_per_email_per_hour(self):
        for _ in range(20):
            ok, _ = check_failed_signin_limits(f'user{_}@test.com', '1.2.3.4')
            self.assertTrue(ok)
        ok, msg = check_failed_signin_limits('extra@test.com', '1.2.3.4')
        self.assertFalse(ok)
        self.assertIn('email', msg.lower())

    def test_limits_100_per_ip_per_hour(self):
        for _ in range(100):
            ok, _ = check_failed_signin_limits(f'user{_}@test.com', '1.2.3.4')
            self.assertTrue(ok)
        ok, msg = check_failed_signin_limits('extra@test.com', '1.2.3.4')
        self.assertFalse(ok)
        self.assertIn('ip', msg.lower())

    def test_strike_reset_after_15_minutes(self):
        for _ in range(5):
            check_failed_signin_limits('a@b.com', '1.2.3.4')
        with patch('django.utils.timezone.now') as mock_now:
            mock_now.return_value = timezone.now() + timedelta(minutes=16)
            ok, msg = check_failed_signin_limits('a@b.com', '1.2.3.4')
            self.assertTrue(ok)


class AdminLoginLimitTests(TestCase):
    def setUp(self):
        RateLimit.objects.all().delete()

    def test_allows_first_attempt(self):
        ok, msg = check_admin_login_limits('1.2.3.4')
        self.assertTrue(ok)

    def test_blocks_after_5_per_15_min(self):
        for _ in range(5):
            check_admin_login_limits('1.2.3.4')
        ok, msg = check_admin_login_limits('1.2.3.4')
        self.assertFalse(ok)
        self.assertIn('admin', msg.lower())

    def test_allows_after_15_minutes(self):
        for _ in range(5):
            check_admin_login_limits('1.2.3.4')
        with patch('django.utils.timezone.now') as mock_now:
            mock_now.return_value = timezone.now() + timedelta(minutes=16)
            ok, msg = check_admin_login_limits('1.2.3.4')
            self.assertTrue(ok)


class BankLookupLimitTests(TestCase):
    def setUp(self):
        RateLimit.objects.all().delete()

    def test_allows_first_lookup(self):
        ok, msg = check_bank_lookup_limits('a@b.com', '1.2.3.4')
        self.assertTrue(ok)

    def test_limits_5_per_minute_per_email(self):
        for _ in range(5):
            ok, _ = check_bank_lookup_limits('a@b.com', '1.2.3.4')
            self.assertTrue(ok)
        ok, msg = check_bank_lookup_limits('a@b.com', '1.2.3.4')
        self.assertFalse(ok)
        self.assertIn('lookup', msg.lower())

    def test_limits_30_per_day_per_email(self):
        for _ in range(30):
            ok, _ = check_bank_lookup_limits(f'user{_}@test.com', '1.2.3.4')
            self.assertTrue(ok)
        ok, msg = check_bank_lookup_limits('extra@test.com', '1.2.3.4')
        self.assertFalse(ok)
        self.assertIn('daily', msg.lower())

    def test_minute_window_resets(self):
        for _ in range(5):
            check_bank_lookup_limits('a@b.com', '1.2.3.4')
        with patch('django.utils.timezone.now') as mock_now:
            mock_now.return_value = timezone.now() + timedelta(seconds=61)
            ok, msg = check_bank_lookup_limits('a@b.com', '1.2.3.4')
            self.assertTrue(ok)


class ChatLimitTests(TestCase):
    def setUp(self):
        RateLimit.objects.all().delete()

    def test_allows_first_message(self):
        ok, msg = check_chat_limits(1, '1.2.3.4')
        self.assertTrue(ok)

    def test_limits_30_per_minute_per_user(self):
        for _ in range(30):
            ok, _ = check_chat_limits(1, '1.2.3.4')
            self.assertTrue(ok)
        ok, msg = check_chat_limits(1, '1.2.3.4')
        self.assertFalse(ok)
        self.assertIn('slow', msg.lower())

    def test_limits_100_per_minute_per_ip(self):
        for i in range(100):
            ok, _ = check_chat_limits(i + 100, '1.2.3.4')
            self.assertTrue(ok)
        ok, msg = check_chat_limits(200, '1.2.3.4')
        self.assertFalse(ok)
        self.assertIn('ip', msg.lower())


class CleanupTests(TestCase):
    def test_cleanup_removes_old_rows(self):
        old_time = timezone.now() - timedelta(hours=25)
        RateLimit.objects.create(key='old1', window_start=old_time, count=1)
        RateLimit.objects.create(key='old2', window_start=old_time, count=1)
        RateLimit.objects.create(key='new', window_start=timezone.now(), count=1)
        _cleanup_idle_rows()
        self.assertEqual(RateLimit.objects.count(), 1)
        self.assertTrue(RateLimit.objects.filter(key='new').exists())

    def test_cleanup_keeps_blocked_rows(self):
        old_time = timezone.now() - timedelta(hours=25)
        blocked = RateLimit.objects.create(
            key='blocked',
            window_start=old_time,
            count=1,
            blocked_until=timezone.now() + timedelta(minutes=5)
        )
        RateLimit.objects.create(key='new', window_start=timezone.now(), count=1)
        _cleanup_idle_rows()
        self.assertEqual(RateLimit.objects.count(), 2)
        self.assertTrue(RateLimit.objects.filter(key='blocked').exists())

    def test_cleanup_runs_once_per_hour(self):
        RateLimit.objects.all().delete()
        old_time = timezone.now() - timedelta(hours=25)
        RateLimit.objects.create(key='old', window_start=old_time, count=1)

        with patch('time.time', return_value=1000):
            _maybe_run_cleanup()
        self.assertEqual(RateLimit.objects.count(), 0)

        RateLimit.objects.create(key='old2', window_start=old_time, count=1)
        with patch('time.time', return_value=1001):
            _maybe_run_cleanup()
        self.assertEqual(RateLimit.objects.count(), 1)

        with patch('time.time', return_value=4600):
            _maybe_run_cleanup()
        self.assertEqual(RateLimit.objects.count(), 0)