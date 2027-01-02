from django.contrib import admin
from django.shortcuts import render

from .limits import check_admin_login_limits, forget_admin_login, get_client_ip, rate_limit_response


def game_view(request):
    return render(request, 'core/game.html')


def admin_login(request):
    posting, ip = request.method == 'POST', get_client_ip(request)
    if posting:
        allowed, retry_after, message = check_admin_login_limits(ip)
        if not allowed:
            return rate_limit_response(message, retry_after)
    response = admin.site.login(request)
    if posting and response.status_code == 302:
        forget_admin_login(ip)
    return response
