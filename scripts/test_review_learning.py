import unittest
from review_learning import RUBRIC, evaluate, fingerprint, render


class LearningTests(unittest.TestCase):
    def setUp(self):
        self.plan = {'id':'a','opening':'Where is the shadow?'}
        self.review = dict(fingerprint=fingerprint(self.plan), marks=dict.fromkeys(RUBRIC, 4),
                           goal='goal', evidence='evidence', revision='revision', probe='probe')
        self.reviews = {'a': self.review}

    def test_changed_plan_loses_score(self):
        self.assertEqual(evaluate(self.plan,self.reviews)['score'],100)
        self.plan['opening'] = 'Where is the toy?'
        row = evaluate(self.plan,self.reviews)
        self.assertEqual(row['status'],'Changed')
        self.assertNotIn('score',row)
        self.assertNotIn('Average',render([row]))

    def test_exclusions(self):
        for plan,status in [({},'Unreviewed'),({'status':'Hold for review'},'Held for review'),
                            ({'music':{'release':'Return to the place cue.'}},'Shared template')]:
            self.assertEqual(evaluate(plan,{})['status'],status)

    def test_bad_rating(self):
        self.review['marks']['Music'] = 5
        with self.assertRaises(ValueError):
            evaluate(self.plan,self.reviews)
