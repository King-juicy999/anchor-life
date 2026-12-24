import os

from django.core.asgi import get_asgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'game.settings')
django_app = get_asgi_application()

# These need Django to be set up first
from channels.routing import ProtocolTypeRouter, URLRouter
from channels.security.websocket import OriginValidator
from django.conf import settings

from core.routing import websocket_urlpatterns

application = ProtocolTypeRouter({
    'http': django_app,
    'websocket': OriginValidator(URLRouter(websocket_urlpatterns), settings.ALLOWED_ORIGINS),
})
