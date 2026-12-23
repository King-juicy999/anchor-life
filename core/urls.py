from django.urls import path
from . import api_views

urlpatterns = [
    path('sports/rules/', api_views.sport_rules, name='sport-rules'),
    path('players/', api_views.create_player, name='create-player'),
    path('players/<int:player_id>/', api_views.load_player, name='load-player'),
    path('players/<int:player_id>/save/', api_views.save_player, name='save-player'),
    path('players/list/', api_views.list_players, name='list-players'),
]