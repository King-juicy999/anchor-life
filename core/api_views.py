from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status, permissions
from rest_framework.authtoken.models import Token
from django.contrib.auth.models import User
from django.dispatch import receiver
from django.db.models.signals import post_save
from .models import Player, SportRule, Wallet
from .serializers import (
    PlayerSerializer, PlayerCreateSerializer, PlayerStateSerializer, PlayerSaveSerializer,
    RegisterSerializer, WalletSerializer
)
from .limits import (
    check_failed_signin_limits, check_register_limits, forget_signin, get_client_ip, rate_limit_response
)
from decimal import Decimal


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def register(request):
    allowed, retry_after, message = check_register_limits(get_client_ip(request))
    if not allowed:
        return rate_limit_response(message, retry_after)
    serializer = RegisterSerializer(data=request.data)
    if serializer.is_valid():
        user = serializer.save()
        token, _ = Token.objects.get_or_create(user=user)
        return Response({
            'token': token.key,
            'username': user.username,
            'wallet': WalletSerializer(user.wallet).data
        }, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def login(request):
    username = request.data.get('username')
    password = request.data.get('password')
    if not username or not password:
        return Response({'error': 'Username and password required'}, status=status.HTTP_400_BAD_REQUEST)
    username, password = str(username), str(password)
    ip = get_client_ip(request)
    allowed, retry_after, message = check_failed_signin_limits(username, ip)
    if not allowed:
        return rate_limit_response(message, retry_after)
    try:
        user = User.objects.get(username=username)
        if user.check_password(password):
            forget_signin(username, ip)
            token, _ = Token.objects.get_or_create(user=user)
            return Response({
                'token': token.key,
                'username': user.username,
                'wallet': WalletSerializer(user.wallet).data
            }, status=status.HTTP_200_OK)
        return Response({'error': 'Invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)
    except User.DoesNotExist:
        return Response({'error': 'Invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def logout(request):
    token = Token.objects.filter(key=request.auth).delete()
    return Response(status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def wallet_detail(request):
    wallet = request.user.wallet
    serializer = WalletSerializer(wallet)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([permissions.IsAdminUser])
def create_player(request):
    serializer = PlayerCreateSerializer(data=request.data)
    if serializer.is_valid():
        player = serializer.save()
        state_serializer = PlayerStateSerializer(player)
        return Response(state_serializer.data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([permissions.IsAdminUser])
def load_player(request, player_id):
    player = get_object_or_404(Player, pk=player_id)
    serializer = PlayerStateSerializer(player)
    return Response(serializer.data)


@api_view(['PUT'])
@permission_classes([permissions.IsAdminUser])
def save_player(request, player_id):
    player = get_object_or_404(Player, pk=player_id)
    serializer = PlayerSaveSerializer(player, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        state_serializer = PlayerStateSerializer(player)
        return Response(state_serializer.data)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([permissions.IsAdminUser])
def list_players(request):
    players = Player.objects.all()
    serializer = PlayerSerializer(players, many=True)
    return Response(serializer.data)

@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def sport_rules(request):
    return Response(list(SportRule.objects.values('sport', 'title', 'text', 'in_game')))
