from decimal import Decimal
from rest_framework import serializers
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from .models import Player, PLAYER_BACKGROUNDS, Wallet, Transaction
from .wallet import BACKGROUND_ALLOCATION, choose_background


class PlayerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Player
        fields = '__all__'


class PlayerCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=100)
    background = serializers.ChoiceField(choices=[(b[0], b[1]) for b in PLAYER_BACKGROUNDS])

    def create(self, validated_data):
        bg_key = validated_data['background']
        bg_data = next((b for b in PLAYER_BACKGROUNDS if b[0] == bg_key), None)

        player = Player.objects.create(
            name=validated_data['name'],
            background=bg_key,
            money=bg_data[2] if bg_data else 0,
            charisma=bg_data[3].get('charisma', 0) if bg_data else 0,
            luck=bg_data[3].get('luck', 0) if bg_data else 0,
        )
        return player


class PlayerStateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Player
        fields = ['id', 'name', 'money', 'position_x', 'position_y',
                  'current_scene', 'school_day', 'cafeteria_restricted',
                  'phone_restricted', 'warnings', 'background']


class PlayerSaveSerializer(serializers.ModelSerializer):
    class Meta:
        model = Player
        fields = ['id', 'name', 'money', 'position_x', 'position_y',
                  'current_scene', 'school_day', 'cafeteria_restricted',
                  'phone_restricted', 'warnings']


class RegisterSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['username', 'password']
        extra_kwargs = {'password': {'write_only': True}}

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        bg_key = choose_background()
        user = User.objects.create_user(
            username=validated_data['username'],
            password=validated_data['password']
        )
        Wallet.objects.create(user=user)
        allocation = BACKGROUND_ALLOCATION.get(bg_key, BACKGROUND_ALLOCATION['regular'])
        for coin_type, amount in allocation.items():
            setattr(user.wallet, f'{coin_type}_balance', Decimal(str(amount)))
        user.wallet.save()
        user.wallet.transactions.create(
            coin_type='free',
            amount=Decimal(str(allocation.get('free', 0))),
            debit=0,
            credit=Decimal(str(allocation.get('free', 0)))
        )
        return user


class WalletSerializer(serializers.ModelSerializer):
    total_balance = serializers.SerializerMethodField()

    class Meta:
        model = Wallet
        fields = ['free_balance', 'earned_balance', 'bought_balance', 'total_balance']

    def get_total_balance(self, obj):
        return obj.total_balance()


class TransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Transaction
        fields = ['coin_type', 'amount', 'debit', 'credit', 'created_at']


class WalletDetailSerializer(serializers.ModelSerializer):
    free_balance = serializers.DecimalField(max_digits=15, decimal_places=2, read_only=True)
    earned_balance = serializers.DecimalField(max_digits=15, decimal_places=2, read_only=True)
    bought_balance = serializers.DecimalField(max_digits=15, decimal_places=2, read_only=True)

    class Meta:
        model = Wallet
        fields = ['free_balance', 'earned_balance', 'bought_balance']