from rest_framework import serializers
from .models import Player, PLAYER_BACKGROUNDS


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