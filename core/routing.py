from django.urls import path

from . import consumers

websocket_urlpatterns = [
    path('ws/world/', consumers.CampusConsumer.as_asgi()),
]
