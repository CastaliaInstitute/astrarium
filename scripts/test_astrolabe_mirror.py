import unittest, threading
from types import SimpleNamespace
from unittest.mock import patch
from astrolabe_mirror import Mirrors

class TestMirrors(unittest.TestCase):
    def test_state_only(self):
        m = Mirrors()
        devices = SimpleNamespace(lock=threading.Lock(),rows={'12345678abcd':dict(port='one')})
        with patch('astrolabe_mirror.time.monotonic') as clock:
            clock.return_value = 100
            m.report('one', 7, 'Conductor',dict(room='private',instruments={'speed':20}),{'lat':30,'lon':10})
            board, = m.snapshot(devices)['boards']
            self.assertEqual(board['id'],'abcd')
            self.assertEqual(board['page'],'Globe')
            self.assertEqual(board['instruments']['speed'],20)
            self.assertNotIn('room',board)
            clock.return_value += 6
            self.assertEqual(m.snapshot(devices)['boards'],[])

if __name__ == '__main__':
    unittest.main()
