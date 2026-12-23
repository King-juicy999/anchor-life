import json
from pathlib import Path

from django.db import migrations, models

RULES = Path(__file__).resolve().parent.parent / 'static' / 'core' / 'data' / 'sportsRules.json'


def load_rules(apps, schema_editor):
    SportRule = apps.get_model('core', 'SportRule')
    rules = json.loads(RULES.read_text(encoding='utf-8'))
    SportRule.objects.bulk_create(SportRule(order=i, **rule) for i, rule in enumerate(rules))


class Migration(migrations.Migration):

    dependencies = [('core', '0002_item_inventory_inventoryitem_inventory_items_trade')]

    operations = [
        migrations.CreateModel(
            name='SportRule',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('sport', models.CharField(max_length=20)),
                ('order', models.PositiveIntegerField()),
                ('title', models.CharField(max_length=100)),
                ('text', models.TextField()),
                ('in_game', models.BooleanField(default=True)),
            ],
            options={'ordering': ['sport', 'order']},
        ),
        migrations.RunPython(load_rules, migrations.RunPython.noop),
    ]
