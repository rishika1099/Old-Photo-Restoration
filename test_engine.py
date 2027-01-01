import unittest
import cv2
import numpy as np
from engine import process, CONTROLS, resize


class Pipeline(unittest.TestCase):
    def test_sample(self):
        img = resize(cv2.imread("sample.jpg"))
        out, info, extra = process(img, *[row[3] for row in CONTROLS])
        assert out.std() > img.std() and not info.startswith("0.00%")

    def test_extremes(self):
        for index in [1, 2]:
            img = np.full((80, 100, 3), 90, np.uint8)
            out, info, _ = process(img, *[row[index] for row in CONTROLS])
            self.assertEqual(out.dtype, np.uint8)
            self.assertGreater(out.size, 0)
