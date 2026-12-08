from django.db import models

PLAYER_BACKGROUNDS = [
    ('nepo_baby', 'Nepo Baby', 500, {'charisma': 3, 'luck': 5}),
    ('lapo_baby', 'LAPO Baby', 1000, {'charisma': 4, 'luck': 6}),
    ('regular_student', 'Regular Student', 2000, {'charisma': 5, 'luck': 4}),
]


class Player(models.Model):
    name = models.CharField(max_length=100)
    background = models.CharField(max_length=50, choices=[(b[0], b[1]) for b in PLAYER_BACKGROUNDS])
    money = models.IntegerField(default=0)
    charisma = models.IntegerField(default=0)
    luck = models.IntegerField(default=0)
    position_x = models.IntegerField(default=0)
    position_y = models.IntegerField(default=0)
    current_scene = models.CharField(max_length=50, default='campus')
    school_day = models.IntegerField(default=8)
    cafeteria_restricted = models.BooleanField(default=False)
    phone_restricted = models.BooleanField(default=False)
    warnings = models.IntegerField(default=0)

    def __str__(self):
        return f"{self.name} ({self.background})"