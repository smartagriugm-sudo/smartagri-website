#!/usr/bin/env python3
"""Tes penggabungan dua potong gambar di deteksi.py (tanpa model, tanpa kamera).

Jalankan di Pi, atau di komputer mana pun yang punya python3-opencv dan python3-numpy:
    python3 test_deteksi.py
"""

import unittest

import numpy as np

import deteksi as d

W, H = 1920, 1080
(L0, L1), (R0, R1) = d.tile_spans(W, 2)   # (0, 1075) dan (845, 1920)


def part(boxes, x0, x1):
    b = np.asarray(boxes, np.float32).reshape(-1, 4)
    return b, np.full((len(b),), 0.8, np.float32), x0, x1


def count(left, right):
    boxes, scores = d.join_tiles([part(left, L0, L1), part(right, R0, R1)], W)
    return d.finish(boxes, scores, W, H, False)


class JoinTiles(unittest.TestCase):
    def test_close_person_across_seam_is_one(self):
        # Angka dari kamera grow room, 9 Des 2026: satu orang memenuhi gambar.
        left = [[0.0094 * W, 0.002 * H, 0.5521 * W, 0.98 * H]]
        right = [[0.4402 * W, 0.0, 0.1943 * W, 0.9828 * H]]
        found = count(left, right)
        self.assertEqual(len(found), 1)
        x, y, bw, bh, _ = found[0]
        self.assertAlmostEqual(x, 0.0094, places=3)
        self.assertAlmostEqual(x + bw, 0.6345, places=3)

    def test_control_room_sample_is_one(self):
        left = [[0.0246 * W, 0.132 * H, 0.536 * W, 0.8534 * H]]
        right = [[0.4422 * W, 0.006 * H, 0.4025 * W, 0.9719 * H]]
        self.assertEqual(len(count(left, right)), 1)

    def test_two_people_apart_stay_two(self):
        left = [[200, 300, 150, 500]]
        right = [[1500, 280, 160, 520]]
        self.assertEqual(len(count(left, right)), 2)

    def test_different_heights_at_seam_stay_two(self):
        # Orang tinggi terpotong di tepi kanan potong kiri, anak kecil di awal potong kanan.
        left = [[700, 0, L1 - 700, 1000]]
        right = [[R0, 700, 100, 300]]
        self.assertEqual(len(count(left, right)), 2)

    def test_cut_half_inside_whole_box_is_dropped(self):
        # Potong kanan melihat orangnya utuh di daerah tumpang; potong kiri hanya sebagian.
        left = [[960, 110, L1 - 960, 590]]
        right = [[900, 100, 150, 600]]
        self.assertEqual(len(count(left, right)), 1)

    def test_far_people_untouched(self):
        left = [[100, 500, 40, 90], [600, 520, 35, 85]]
        right = [[1300, 510, 38, 88]]
        self.assertEqual(len(count(left, right)), 3)

    def test_one_tile_passes_through(self):
        b, s, _, _ = part([[10, 10, 100, 200]], 0, W)
        boxes, scores = d.join_tiles([(b, s, 0, W)], W)
        self.assertEqual(len(boxes), 1)
        self.assertEqual(len(scores), 1)

    def test_nothing_found(self):
        boxes, scores = d.join_tiles([part([], L0, L1), part([], R0, R1)], W)
        self.assertEqual(d.finish(boxes, scores, W, H, False), [])


if __name__ == "__main__":
    unittest.main(verbosity=2)
