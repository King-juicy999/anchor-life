from django.test import SimpleTestCase

from .consumers import position


class PoseTests(SimpleTestCase):
    def test_a_pose_is_passed_on_and_junk_is_not(self):
        pose = {'w': 1, 'h': 0, 'b': {'Spine': [0.2, 0], 'Evil': [1, 1]}, 'hands': [['R', [1, 2, 3]]], 'ball': None}
        self.assertEqual(position({'p': pose})['p']['b'], {'Spine': [0.2, 0]})
        for junk in ('hello', {'w': 1}, {**pose, 'ball': [1, 'x', 3]}):
            self.assertIsNone(position({'p': junk})['p'])
