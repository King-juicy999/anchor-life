from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from .models import Player, SportRule
from .serializers import PlayerSerializer, PlayerCreateSerializer, PlayerStateSerializer, PlayerSaveSerializer


@api_view(['POST'])
def create_player(request):
    serializer = PlayerCreateSerializer(data=request.data)
    if serializer.is_valid():
        player = serializer.save()
        state_serializer = PlayerStateSerializer(player)
        return Response(state_serializer.data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
def load_player(request, player_id):
    player = get_object_or_404(Player, pk=player_id)
    serializer = PlayerStateSerializer(player)
    return Response(serializer.data)


@api_view(['PUT'])
def save_player(request, player_id):
    player = get_object_or_404(Player, pk=player_id)
    serializer = PlayerSaveSerializer(player, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        state_serializer = PlayerStateSerializer(player)
        return Response(state_serializer.data)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
def list_players(request):
    players = Player.objects.all()
    serializer = PlayerSerializer(players, many=True)
    return Response(serializer.data)

@api_view(['GET'])
def sport_rules(request):
    """The rules of the campus sports, in order."""
    return Response(list(SportRule.objects.values('sport', 'title', 'text', 'in_game')))
