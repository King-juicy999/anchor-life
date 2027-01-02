from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework import status, permissions
from rest_framework.throttling import AnonRateThrottle
from rest_framework.authtoken.models import Token
from django.contrib.auth.models import User
from django.dispatch import receiver
from django.db.models.signals import post_save
from .models import Player, SportRule, Wallet
from .serializers import (
    PlayerSerializer, PlayerCreateSerializer, PlayerStateSerializer, PlayerSaveSerializer,
    RegisterSerializer, WalletSerializer
)
from .limits import check_rate_limit, get_client_ip, _maybe_cleanup_idle_rows
from decimal import Decimal


class RegisterThrottle(AnonRateThrottle):
    scope = 'register'


class LoginThrottle(AnonRateThrottle):
    scope = 'login'


class UserRateThrottle(AnonRateThrottle):
    """
    Rate throttle for authenticated users.
    Uses the user's ID as the key, limited to 120 per minute.
    """
    scope = 'user'


def apply_rate_limit(view_func):
    """
    Decorator that applies 120 per user per minute rate limiting
    using core/limits.py check_rate_limit function.
    """

    def _wrapped_view(request, *args, **kwargs):
        # If user is not authenticated, skip rate limiting
        if not request.user or not request.user.is_authenticated:
            return view_func(request, *args, **kwargs)

        # Get the user ID for the rate limit key
        user_id = str(request.user.id)

        # Check rate limit - 120 per minute
        allowed, remaining, retry_after = check_rate_limit(
            key=f'user:api:{user_id}',
            limit=120,
            window_seconds=60
        )

        if not allowed:
            from rest_framework.response import Response
            return Response(
                {'error': 'Rate limit exceeded. Maximum 120 requests per minute.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={'Retry-After': str(retry_after) if retry_after else ''}
            )

        _maybe_cleanup_idle_rows()
        return view_func(request, *args, **kwargs)

    return _wrapped_view


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
@throttle_classes([RegisterThrottle])
def register(request):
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
@throttle_classes([LoginThrottle])
def login(request):
    username = request.data.get('username')
    password = request.data.get('password')
    if not username or not password:
        return Response({'error': 'Username and password required'}, status=status.HTTP_400_BAD_REQUEST)
    try:
        user = User.objects.get(username=username)
        if user.check_password(password):
            token, _ = Token.objects.get_or_create(user=user)
            return Response({
                'token': token.key,
                'username': user.username,
                'wallet': WalletSerializer(user.wallet).data
            }, status=status.HTTP_200_OK)
        return Response({'error': 'Invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)
    except User.DoesNotExist:
        return Response({'error': 'Invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)


@api_view(['GET'])
@permission_classes([permissions.AllowAny])
@throttle_classes([LoginThrottle])
def verify(request):
    user = request.user if request.user.is_authenticated else None
    if user:
        from .serializers import WalletSerializer
        wallet = WalletSerializer(user.wallet).data
        return Response({
            'username': user.username,
            'wallet': wallet
        }, status=status.HTTP_200_OK)
    return Response({}, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
@throttle_classes([LoginThrottle])
def logout(request):
    token = Token.objects.filter(key=request.auth).delete()
    return Response(status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
@throttle_classes([UserRateThrottle])
@apply_rate_limit
def wallet_detail(request):
    wallet = request.user.wallet
    serializer = WalletSerializer(wallet)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([permissions.IsAdminUser])
@throttle_classes([UserRateThrottle])
@apply_rate_limit
def create_player(request):
    serializer = PlayerCreateSerializer(data=request.data)
    if serializer.is_valid():
        player = serializer.save()
        state_serializer = PlayerStateSerializer(player)
        return Response(state_serializer.data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([permissions.IsAdminUser])
@throttle_classes([UserRateThrottle])
@apply_rate_limit
def load_player(request, player_id):
    player = get_object_or_404(Player, pk=player_id)
    serializer = PlayerStateSerializer(player)
    return Response(serializer.data)


@api_view(['PUT'])
@permission_classes([permissions.IsAdminUser])
@throttle_classes([UserRateThrottle])
@apply_rate_limit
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
@throttle_classes([UserRateThrottle])
@apply_rate_limit
def list_players(request):
    players = Player.objects.all()
    serializer = PlayerSerializer(players, many=True)
    return Response(serializer.data)

@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def sport_rules(request):
    return Response(list(SportRule.objects.values('sport', 'title', 'text', 'in_game')))