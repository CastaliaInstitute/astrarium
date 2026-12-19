"""Timing checks independent of the connected projector."""
import unittest
from itertools import accumulate

from measure_hy320 import MAX_NS, report, samples


class PresentationTiming(unittest.TestCase):
    def test_stable_projector(self):
        frames = accumulate([0] + [33_250_000] * 300)
        result = report(frames, 16_666_666)
        self.assertAlmostEqual(result['observed_refresh_hz'], 60.15037594)
        self.assertAlmostEqual(result['fps'], 30.07518797)
        self.assertEqual(result['two_refresh_pct'], 100)
        self.assertEqual(result['over_50ms'], 0)

    def test_jitter_hidden_by_average(self):
        frames = accumulate([0] + [16_625_000, 49_875_000] * 150)
        result = report(frames, 16_666_666)
        self.assertAlmostEqual(result['fps'], 30.07518797)
        self.assertEqual(result['two_refresh_pct'], 0)
        self.assertEqual(result['one_refresh'], 150)
        self.assertEqual(result['three_or_more'], 150)

    def test_pending_and_duplicate_presentations(self):
        period, frames = samples(f'16666666\n1 1 1\n2 1 1\n3 {MAX_NS} 3\n4 66500001 4')
        result = report(frames, period)
        self.assertEqual(result['presentations'], 2)
        self.assertEqual(result['over_50ms'], 1)
        self.assertEqual(result['three_or_more'], 1)


if __name__ == '__main__':
    unittest.main()
