#!/usr/bin/env python3
"""smartagri CCTV: deteksi orang di setiap kamera, di Raspberry Pi penjembatan.

Membaca stream SD tiap kamera dari go2rtc (rtsp://127.0.0.1:8556/<kamera>_sd), menjalankan
YOLOX-nano (OpenCV DNN) sekitar dua kali per detik per kamera, dan menyajikan hasilnya di
http://127.0.0.1:1986/status untuk gerbang (cctv-gateway.mjs, GET /api/presence).

Privasi: hanya jumlah orang dan kotak posisinya. Tidak ada gambar yang disimpan atau
dikirim, tidak ada pengenalan wajah. Semua berjalan di Pi ini; tidak ada layanan luar.

Tanpa dependensi selain paket Debian python3-opencv dan python3-numpy.
Pengaturan lewat environment (lihat cctv-deteksi.service):
  DETEKSI_MODEL   path ONNX (default /opt/cctv-bridge/models/yolox_nano.onnx)
  DETEKSI_PORT    port status (default 1986)
  DETEKSI_SKOR    ambang keyakinan 0..1 (default 0.45)
  DETEKSI_JEDA    detik antar deteksi per kamera (default 0.5)
  GO2RTC_API      default http://127.0.0.1:1984
  GO2RTC_RTSP     default rtsp://127.0.0.1:8556
"""

import json
import os
import sys
import threading
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import cv2
import numpy as np

MODEL = os.environ.get("DETEKSI_MODEL", "/opt/cctv-bridge/models/yolox_nano.onnx")
PORT = int(os.environ.get("DETEKSI_PORT", "1986"))
SCORE = float(os.environ.get("DETEKSI_SKOR", "0.45"))
INTERVAL = float(os.environ.get("DETEKSI_JEDA", "0.5"))
GO2RTC_API = os.environ.get("GO2RTC_API", "http://127.0.0.1:1984")
GO2RTC_RTSP = os.environ.get("GO2RTC_RTSP", "rtsp://127.0.0.1:8556")

SIZE = 416            # masukan YOLOX-nano
NMS = 0.45
SMOOTH = 5            # jumlah orang = median 5 deteksi terakhir (menahan kedipan)
STALE_S = 10          # tanpa gambar baru selama ini: kamera dianggap offline
MIN_AREA = 0.0015     # kotak lebih kecil dari ini (bagian dari gambar) diabaikan


def log(*a):
    print(*a, flush=True)


# --------------------------------------------------------------------- model

class Detector:
    """YOLOX-nano lewat OpenCV DNN. Satu net, dipakai bergantian oleh semua kamera."""

    def __init__(self, path):
        self.net = cv2.dnn.readNetFromONNX(path)
        self.grids, self.strides = self._grids()

    @staticmethod
    def _grids():
        grids, strides = [], []
        for s in (8, 16, 32):
            n = SIZE // s
            xv, yv = np.meshgrid(np.arange(n), np.arange(n))
            grids.append(np.stack((xv, yv), 2).reshape(-1, 2))
            strides.append(np.full((n * n, 1), s))
        return np.concatenate(grids).astype(np.float32), np.concatenate(strides).astype(np.float32)

    def people(self, frame):
        """Kotak orang [x, y, w, h, skor], dinormalisasi 0..1 terhadap ukuran gambar."""
        h, w = frame.shape[:2]
        r = min(SIZE / h, SIZE / w)
        pad = np.full((SIZE, SIZE, 3), 114, dtype=np.uint8)
        pad[: int(h * r), : int(w * r)] = cv2.resize(frame, (int(w * r), int(h * r)), interpolation=cv2.INTER_LINEAR)
        # YOLOX (sejak 0.1.1rc0): BGR 0..255 tanpa normalisasi, CHW.
        blob = pad.transpose(2, 0, 1)[None].astype(np.float32)
        self.net.setInput(blob)
        out = self.net.forward()[0]

        xy = (out[:, :2] + self.grids) * self.strides
        wh = np.exp(out[:, 2:4]) * self.strides
        score = out[:, 4] * out[:, 5]          # objectness x kelas 0 (person)
        keep = score >= SCORE
        if not keep.any():
            return []
        xy, wh, score = xy[keep] / r, wh[keep] / r, score[keep]
        boxes = np.concatenate((xy - wh / 2, wh), 1)
        idx = cv2.dnn.NMSBoxes(boxes.tolist(), score.tolist(), SCORE, NMS)
        found = []
        for i in np.array(idx).flatten():
            x, y, bw, bh = (float(v) for v in boxes[i])   # float biasa: JSON tidak menerima float32 NumPy
            x0, y0 = max(0.0, x / w), max(0.0, y / h)
            x1, y1 = min(1.0, (x + bw) / w), min(1.0, (y + bh) / h)
            if (x1 - x0) * (y1 - y0) < MIN_AREA:
                continue
            found.append([round(x0, 4), round(y0, 4), round(x1 - x0, 4), round(y1 - y0, 4), round(float(score[i]), 2)])
        return found


# ------------------------------------------------------------------- kamera

class Camera(threading.Thread):
    """Membaca stream SD satu kamera terus-menerus dan menyimpan gambar terbaru saja."""

    def __init__(self, name):
        super().__init__(daemon=True, name=f"cam-{name}")
        self.name_ = name
        self.url = f"{GO2RTC_RTSP}/{name}_sd"
        self.lock = threading.Lock()
        self.frame = None
        self.frame_at = 0.0
        self.size = None
        self.stopped = False
        # hasil deteksi
        self.counts = []
        self.boxes = []
        self.detected_at = 0.0
        self.last_seen = None      # epoch ms terakhir ada orang

    def run(self):
        while not self.stopped:
            cap = cv2.VideoCapture(self.url, cv2.CAP_FFMPEG)
            if not cap.isOpened():
                time.sleep(5)
                continue
            log(f"{self.name_}: stream terbuka")
            taken = 0.0
            while not self.stopped and cap.grab():
                now = time.monotonic()
                if now - taken < INTERVAL * 0.8:
                    continue       # grab tetap jalan agar gambar tidak tertinggal
                ok, frame = cap.retrieve()
                if ok:
                    taken = now
                    with self.lock:
                        self.frame, self.frame_at = frame, now
                        self.size = [int(frame.shape[1]), int(frame.shape[0])]
            cap.release()
            if not self.stopped:
                log(f"{self.name_}: stream terputus, mencoba lagi")
                time.sleep(3)

    def take(self, since):
        with self.lock:
            if self.frame is None or self.frame_at <= since:
                return None, 0.0
            return self.frame, self.frame_at

    def online(self):
        return self.frame_at > 0 and time.monotonic() - self.frame_at < STALE_S

    def record(self, boxes):
        self.boxes = boxes
        self.counts = (self.counts + [len(boxes)])[-SMOOTH:]
        self.detected_at = time.time()
        if self.people():
            self.last_seen = int(self.detected_at * 1000)

    def people(self):
        if not self.counts:
            return 0
        return sorted(self.counts)[len(self.counts) // 2]

    def status(self):
        on = self.online()
        return {
            "online": on,
            "people": self.people() if on else None,
            "boxes": self.boxes if on else [],
            "size": self.size,
            "updated": int(self.detected_at * 1000) if self.detected_at else None,
            "lastSeen": self.last_seen,
        }


CAMS = {}
CAMS_LOCK = threading.Lock()


def stream_names():
    """Nama kamera dari go2rtc (hanya kunci /api/streams; isinya memuat password, tidak dibaca)."""
    with urllib.request.urlopen(f"{GO2RTC_API}/api/streams", timeout=5) as r:
        names = json.load(r).keys()
    return sorted(n for n in names if not n.endswith("_sd") and f"{n}_sd" in names)


def watch_streams():
    while True:
        try:
            names = set(stream_names())
            with CAMS_LOCK:
                for n in names - CAMS.keys():
                    CAMS[n] = Camera(n)
                    CAMS[n].start()
                    log(f"kamera baru: {n}")
                for n in CAMS.keys() - names:
                    CAMS.pop(n).stopped = True
                    log(f"kamera dihapus: {n}")
        except Exception as e:  # go2rtc belum siap
            log(f"daftar kamera belum terbaca: {e}")
            time.sleep(5)
            continue
        time.sleep(60)


def detect_loop(det):
    done = {}
    while True:
        busy = False
        with CAMS_LOCK:
            cams = list(CAMS.values())
        for cam in cams:
            since = done.get(cam.name_, 0.0)
            if time.monotonic() - since < INTERVAL:
                continue
            frame, at = cam.take(since)
            if frame is None:
                continue
            try:
                cam.record(det.people(frame))
            except Exception as e:
                log(f"{cam.name_}: deteksi gagal: {e}")
            done[cam.name_] = at
            busy = True
        if not busy:
            time.sleep(0.05)


# --------------------------------------------------------------------- HTTP

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/status":
            with CAMS_LOCK:
                cams = {n: c.status() for n, c in CAMS.items()}
            body = {"ok": True, "model": "yolox_nano", "at": int(time.time() * 1000), "cameras": cams}
        elif self.path == "/health":
            body = {"ok": True}
        else:
            self.send_error(404)
            return
        data = json.dumps(body).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *a):
        pass


def main():
    if not os.path.exists(MODEL):
        sys.exit(f"model tidak ada: {MODEL} (jalankan install.sh lagi)")
    cv2.setNumThreads(2)   # sisakan CPU untuk go2rtc dan gerbang
    det = Detector(MODEL)
    t0 = time.monotonic()
    det.people(np.zeros((360, 640, 3), np.uint8))
    log(f"model {os.path.basename(MODEL)} siap, satu deteksi {1000 * (time.monotonic() - t0):.0f} ms, OpenCV {cv2.__version__}")
    if "--cek" in sys.argv:
        return

    threading.Thread(target=watch_streams, daemon=True).start()
    threading.Thread(target=detect_loop, args=(det,), daemon=True).start()
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    log(f"status di http://127.0.0.1:{PORT}/status")
    server.serve_forever()


if __name__ == "__main__":
    main()
