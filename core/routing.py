from django.urls import re_path
from . import consumers

websocket_urlpatterns = [
    re_path(r'ws/world/(?P<player_id>\w+)/$', consumers.WorldConsumer.as_asgi()),
    re_path(r'ws/trade/(?P<player_id>\w+)/$', consumers.TradeConsumer.as_asgi()),
]