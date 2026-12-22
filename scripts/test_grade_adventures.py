import unittest
from grade_adventures import grade


class AdventureTests(unittest.TestCase):
    def test_empty_and_hold(self):
        self.assertEqual(grade({})['score'], 0)
        self.assertIsNone(grade({'status':'Hold for review'})['score'])

    def test_cue_alignment(self):
        plan = dict(opening='Pip needs a faster pace.', music=dict(
            scene='Pip must cross the bridge.', kind='pace', release='Walk faster with Pip.'))
        aligned = grade(plan)
        plan['music']['kind'] = 'register'
        self.assertGreater(aligned['score'], grade(plan)['score'])

    def test_template_and_duplicate_answers(self):
        result = grade(dict(music=dict(scene='Jo introduces a listening turn before play.',
                                       match='Bell', other='bell ')))
        self.assertEqual(result['status'], 'Shared template')
        self.assertFalse(result['checks']['Listening'][2])

    def test_second_listen(self):
        plan = dict(music=dict(kind='pace', scene='Find the beat.'))
        before = grade(plan)
        plan['retry'] = 'Listen for the beat again.'
        self.assertGreater(grade(plan)['score'], before['score'])
