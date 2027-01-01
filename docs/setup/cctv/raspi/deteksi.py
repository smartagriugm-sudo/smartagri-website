#!/usr/bin/env python3
"""smartagri CCTV: deteksi orang di setiap kamera, di Raspberry Pi penjembatan.

Membaca stream tiap kamera dari go2rtc (rtsp://127.0.0.1:8556/<kamera>, HD), membagi
gambar menjadi dua potong kiri dan kanan supaya orang yang jauh tetap cukup besar bagi
model, menjalankan YOLOX-nano (OpenCV DNN) sekitar sekali per detik per kamera, dan
menyajikan hasilnya di http://127.0.0.1:1986/status untuk gerbang
(cctv-gateway.mjs, GET /api/presence).

Riwayat: bila kamera punya token perangkat ERP (/etc/cctv-bridge/ingest-tokens, diisi
dengan "sudo cctv-kamera token <kamera>"), jumlah orang terbanyak tiap menit dikirim ke
ERP lewat POST /api/pf/ingest seperti sensor lain (supabase/pf-presence.sql). Bila
internet putus, kiriman diantre sampai dua hari dan dikirim ulang.

Privasi: hanya jumlah orang dan kotak posisinya. Tidak ada gambar yang disimpan atau
dikirim, tidak ada pengenalan wajah. Semua berjalan di Pi ini; tidak ada layanan luar.

Tanpa dependensi selain paket Debian python3-opencv dan python3-numpy.
Pengaturan lewat environment (lihat cctv-deteksi.service):
  DETEKSI_MODEL   path ONNX (default /opt/cctv-bridge/models/yolox_nano.onnx)
  DETEKSI_PORT    port status (default 1986)
  DETEKSI_SKOR    ambang keyakinan 0..1 (default 0.35)
  DETEKSI_JEDA    detik antar deteksi per kamera (default 1)
  DETEKSI_STREAM  hd atau sd: stream yang dideteksi (default hd)
  DETEKSI_POTONG  1 atau 2: gambar dibagi menjadi berapa potong (default 2)
  DETEKSI_PUTAR   kamera yang dipasang terbalik tanpa Flip Screen, dipisah koma
                  (mis. control_room): gambarnya diputar 180 derajat sebelum dideteksi
  INGEST_URL      default https://www.smart-agri.id/api/pf/ingest
  INGEST_TOKENS   default /etc/cctv-bridge/ingest-tokens (baris "<kamera>=<token>")
  GO2RTC_API      default http://127.0.0.1:1984
  GO2RTC_RTSP     default rtsp://127.0.0.1:8556
"""

import json
import os
import sys
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import cv2
import numpy as np

MODEL = os.environ.get("DETEKSI_MODEL", "/opt/cctv-bridge/models/yolox_nano.onnx")
PORT = int(os.environ.get("DETEKSI_PORT", "1986"))
SCORE = float(os.environ.get("DETEKSI_SKOR", "0.35"))
INTERVAL = float(os.environ.get("DETEKSI_JEDA", "1"))
STREAM = os.environ.get("DETEKSI_STREAM", "hd").strip().lower()
TILES = 2 if os.environ.get("DETEKSI_POTONG", "2").strip() == "2" else 1
ROTATE = {n.strip() for n in os.environ.get("DETEKSI_PUTAR", "").split(",") if n.strip()}
INGEST_URL = os.environ.get("INGEST_URL", "https://www.smart-agri.id/api/pf/ingest")
INGEST_TOKENS = os.environ.get("INGEST_TOKENS", "/etc/cctv-bridge/ingest-tokens")
GO2RTC_API = os.environ.get("GO2RTC_API", "http://127.0.0.1:1984")
GO2RTC_RTSP = os.environ.get("GO2RTC_RTSP", "rtsp://127.0.0.1:8556")

SIZE = 416            # masukan YOLOX-nano
NMS = 0.45
OVERLAP = 0.12        # dua potong saling tumpang 12% lebar, agar orang di tengah tidak terbelah
SEAM_EDGE = 0.01      # kotak sejauh ini (bagian lebar gambar) dari tepi potong dianggap terpotong
SEAM_HEIGHT = 0.5     # dua potongan satu orang: tinggi keduanya saling tumpang minimal segini
SEAM_INSIDE = 0.7     # kotak terpotong yang sebagian besar di dalam kotak utuh sebelah: orang yang sama
WINDOW = 5            # deteksi terakhir yang diingat per kamera
NEED = 2              # jumlah orang = angka yang tercapai minimal 2 kali dari 5 deteksi terakhir
STALE_S = 10          # tanpa gambar baru selama ini: kamera dianggap offline
MIN_AREA = 0.0004     # kotak lebih kecil dari ini (bagian dari gambar) diabaikan
SEND_EVERY_S = 30     # seberapa sering antrean riwayat dikirim
QUEUE_MAX = 2880      # menit per kamera yang disimpan selama internet putus (dua hari)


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

    def raw(self, img):
        """Kotak orang di satu gambar: (array [x, y, w, h] dalam piksel gambar itu, skor)."""
        h, w = img.shape[:2]
        r = min(SIZE / h, SIZE / w)
        pad = np.full((SIZE, SIZE, 3), 114, dtype=np.uint8)
        pad[: int(h * r), : int(w * r)] = cv2.resize(img, (int(w * r), int(h * r)), interpolation=cv2.INTER_AREA)
        # YOLOX (sejak 0.1.1rc0): BGR 0..255 tanpa normalisasi, CHW.
        self.net.setInput(pad.transpose(2, 0, 1)[None].astype(np.float32))
        out = self.net.forward()[0]
        xy = (out[:, :2] + self.grids) * self.strides
        wh = np.exp(out[:, 2:4]) * self.strides
        score = out[:, 4] * out[:, 5]          # objectness x kelas 0 (person)
        keep = score >= SCORE
        xy, wh = xy[keep] / r, wh[keep] / r
        return np.concatenate((xy - wh / 2, wh), 1), score[keep]

    def people(self, frame, tiles=TILES, rotate=False):
        """Kotak orang [x, y, w, h, skor], dinormalisasi 0..1 terhadap gambar seperti di video."""
        if rotate:
            frame = cv2.rotate(frame, cv2.ROTATE_180)
        h, w = frame.shape[:2]
        parts = []
        for x0, x1 in tile_spans(w, tiles):
            b, s = self.raw(np.ascontiguousarray(frame[:, x0:x1]))
            b[:, 0] += x0
            parts.append((b, s, x0, x1))
        boxes, scores = join_tiles(parts, w)
        return finish(boxes, scores, w, h, rotate)


def tile_spans(w, tiles):
    """Rentang kolom [x0, x1) tiap potong; dua potong saling tumpang OVERLAP."""
    if tiles < 2:
        return [(0, w)]
    half = int(round(w * (0.5 + OVERLAP / 2)))
    return [(0, half), (w - half, w)]


def _span_overlap(a0, a1, b0, b1):
    return max(0.0, min(a1, b1) - max(a0, b0))


def join_tiles(parts, w):
    """Satukan hasil dua potong. Orang yang dekat ke kamera bisa lebih lebar dari satu
    potong: potong kiri lalu melihat separuh badannya terpotong di tepi kanannya, potong
    kanan separuh lainnya terpotong di tepi kirinya. NMS tidak menyatukan keduanya karena
    bentuknya terlalu berbeda, jadi satu orang terhitung dua. Di sini pasangan seperti itu
    (keduanya menyentuh sambungan, saling tumpang, dan setinggi kurang lebih sama)
    digabung menjadi satu kotak. Kotak terpotong yang hampir seluruhnya berada di dalam
    kotak utuh dari potong sebelah juga dibuang: itu orang yang sama.

    parts: [(kotak [x, y, w, h] dalam piksel gambar penuh, skor, x0 potong, x1 potong)].
    Mengembalikan (kotak, skor) gabungan, belum melewati NMS."""
    empty = (np.zeros((0, 4), np.float32), np.zeros((0,), np.float32))
    if not parts:
        return empty
    if len(parts) < 2:
        return parts[0][0], parts[0][1]
    (lb, ls, _, lx1), (rb, rs, rx0, _) = parts
    edge = SEAM_EDGE * w
    l_cut = {i for i in range(len(lb)) if lb[i, 0] + lb[i, 2] >= lx1 - edge}
    r_cut = {j for j in range(len(rb)) if rb[j, 0] <= rx0 + edge}

    pairs = []
    for i in l_cut:
        lx0, ly0, lw, lh = (float(v) for v in lb[i])
        for j in r_cut:
            bx0, by0, bw, bh = (float(v) for v in rb[j])
            if _span_overlap(lx0, lx0 + lw, bx0, bx0 + bw) <= 0:
                continue
            inter = _span_overlap(ly0, ly0 + lh, by0, by0 + bh)
            union = max(ly0 + lh, by0 + bh) - min(ly0, by0)
            if union > 0 and inter / union >= SEAM_HEIGHT:
                pairs.append((inter / union, i, j))
    used_l, used_r, merged_b, merged_s = set(), set(), [], []
    for _, i, j in sorted(pairs, reverse=True):
        if i in used_l or j in used_r:
            continue
        used_l.add(i)
        used_r.add(j)
        x0 = min(lb[i, 0], rb[j, 0])
        y0 = min(lb[i, 1], rb[j, 1])
        x1 = max(lb[i, 0] + lb[i, 2], rb[j, 0] + rb[j, 2])
        y1 = max(lb[i, 1] + lb[i, 3], rb[j, 1] + rb[j, 3])
        merged_b.append([x0, y0, x1 - x0, y1 - y0])
        merged_s.append(max(ls[i], rs[j]))

    def inside_other(box, others, skip):
        """Bagian kotak ini yang berada di dalam salah satu kotak utuh potong sebelah."""
        x, y, bw, bh = (float(v) for v in box)
        area = bw * bh
        if area <= 0:
            return 0.0
        best = 0.0
        for k, o in enumerate(others):
            if k in skip:
                continue
            ox, oy, ow, oh = (float(v) for v in o)
            best = max(best, _span_overlap(x, x + bw, ox, ox + ow) * _span_overlap(y, y + bh, oy, oy + oh) / area)
        return best

    keep_l = [i for i in range(len(lb)) if i not in used_l and not (i in l_cut and inside_other(lb[i], rb, r_cut) >= SEAM_INSIDE)]
    keep_r = [j for j in range(len(rb)) if j not in used_r and not (j in r_cut and inside_other(rb[j], lb, l_cut) >= SEAM_INSIDE)]
    boxes = [lb[i] for i in keep_l] + [rb[j] for j in keep_r] + merged_b
    scores = [ls[i] for i in keep_l] + [rs[j] for j in keep_r] + merged_s
    if not boxes:
        return empty
    return np.asarray(boxes, np.float32).reshape(-1, 4), np.asarray(scores, np.float32)


def finish(boxes, scores, w, h, rotate):
    """NMS untuk seluruh gambar (menyatukan orang yang terlihat di dua potong), lalu
    normalisasi 0..1. Bila gambar diputar untuk deteksi, kotak dikembalikan ke posisi
    di video yang ditonton (yang tidak diputar)."""
    if len(scores) == 0:
        return []
    idx = cv2.dnn.NMSBoxes(boxes.tolist(), scores.tolist(), SCORE, NMS)
    found = []
    for i in np.array(idx).flatten():
        x, y, bw, bh = (float(v) for v in boxes[i])   # float biasa: JSON tidak menerima float32 NumPy
        x0, y0 = max(0.0, x / w), max(0.0, y / h)
        x1, y1 = min(1.0, (x + bw) / w), min(1.0, (y + bh) / h)
        if (x1 - x0) * (y1 - y0) < MIN_AREA:
            continue
        if rotate:
            x0, y0, x1, y1 = 1.0 - x1, 1.0 - y1, 1.0 - x0, 1.0 - y0
        found.append([round(x0, 4), round(y0, 4), round(x1 - x0, 4), round(y1 - y0, 4), round(float(scores[i]), 2)])
    return found


def steady_count(counts):
    """Angka orang yang tercapai minimal NEED kali dalam deteksi terakhir.
    Orang jauh yang terdeteksi 2 dari 5 kali tetap terhitung; satu deteksi keliru tidak."""
    if len(counts) < NEED:
        return counts[-1] if counts else 0
    return sorted(counts, reverse=True)[NEED - 1]


# ------------------------------------------------------------------- kamera

class Camera(threading.Thread):
    """Membaca stream satu kamera terus-menerus dan menyimpan gambar terbaru saja."""

    def __init__(self, name):
        super().__init__(daemon=True, name=f"cam-{name}")
        self.name_ = name
        self.url = f"{GO2RTC_RTSP}/{name}" + ("" if STREAM == "hd" else "_sd")
        self.rotate = name in ROTATE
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
        self.look_ms = None
        # riwayat: jumlah terbanyak di menit berjalan, dan menit yang belum terkirim
        self.minute = None
        self.minute_peak = 0
        self.queue = []            # [(epoch menit, jumlah orang)]
        self.sent = {"state": "no_token", "at": None}

    def run(self):
        while not self.stopped:
            cap = cv2.VideoCapture(self.url, cv2.CAP_FFMPEG)
            if not cap.isOpened():
                time.sleep(5)
                continue
            log(f"{self.name_}: stream {STREAM} terbuka" + (" (diputar 180 derajat untuk deteksi)" if self.rotate else ""))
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

    def record(self, boxes, ms):
        self.boxes = boxes
        self.counts = (self.counts + [len(boxes)])[-WINDOW:]
        self.detected_at = time.time()
        self.look_ms = round(ms)
        now_people = self.people()
        if now_people:
            self.last_seen = int(self.detected_at * 1000)
        minute = int(self.detected_at // 60)
        with self.lock:
            if self.minute is not None and minute != self.minute:
                self.queue = (self.queue + [(self.minute, self.minute_peak)])[-QUEUE_MAX:]
                self.minute_peak = 0
            self.minute = minute
            self.minute_peak = max(self.minute_peak, now_people)

    def pending(self, limit):
        with self.lock:
            return list(self.queue[:limit])

    def drop(self, n):
        with self.lock:
            self.queue = self.queue[n:]

    def people(self):
        return steady_count(self.counts)

    def status(self):
        on = self.online()
        return {
            "online": on,
            "people": self.people() if on else None,
            "boxes": self.boxes if on else [],
            "size": self.size,
            "updated": int(self.detected_at * 1000) if self.detected_at else None,
            "lastSeen": self.last_seen,
            "lookMs": self.look_ms,
            "history": {**self.sent, "pending": len(self.queue)},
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


# ------------------------------------------------------------------ riwayat

def read_tokens():
    """Token perangkat ERP per kamera. File boleh tidak ada: riwayat lalu tidak dikirim."""
    tokens = {}
    try:
        with open(INGEST_TOKENS, encoding="utf8") as f:
            for line in f:
                name, sep, token = line.strip().partition("=")
                if sep and name and token and not name.startswith("#"):
                    tokens[name.strip()] = token.strip()
    except FileNotFoundError:
        pass
    except Exception as e:
        log(f"token riwayat tidak terbaca: {e}")
    return tokens


def post_readings(token, readings):
    """Kirim ke ERP. Mengembalikan status HTTP, atau 0 bila internet tidak tersambung."""
    data = json.dumps({"readings": readings}).encode()
    req = urllib.request.Request(INGEST_URL, data=data, method="POST", headers={
        "Content-Type": "application/json", "Authorization": f"Bearer {token}", "User-Agent": "smartagri-cctv-bridge"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code
    except Exception:
        return 0


def send_loop():
    refused = set()
    while True:
        time.sleep(SEND_EVERY_S)
        tokens = read_tokens()
        with CAMS_LOCK:
            cams = list(CAMS.values())
        for cam in cams:
            token = tokens.get(cam.name_)
            if not token:
                cam.sent = {"state": "no_token", "at": None}
                cam.drop(len(cam.queue))   # tanpa token tidak ada yang perlu diantre
                continue
            if (cam.name_, token) in refused:
                continue                     # token ditolak: tunggu token baru
            if cam.sent["state"] == "no_token":
                cam.sent = {"state": "waiting", "at": None}   # token ada, menit pertama belum terkirim
            batch = cam.pending(1000)
            if not batch:
                continue
            readings = [{"metric": "orang", "value": n, "ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(m * 60))} for m, n in batch]
            status = post_readings(token, readings)
            if status == 200:
                cam.drop(len(batch))
                cam.sent = {"state": "ok", "at": int(time.time() * 1000)}
            elif status == 401:
                refused.add((cam.name_, token))
                cam.sent = {"state": "token_refused", "at": cam.sent.get("at")}
                log(f"{cam.name_}: token riwayat ditolak ERP; buat token baru di /erp/perangkat lalu: sudo cctv-kamera token {cam.name_}")
            elif status in (400, 413):
                cam.drop(len(batch))         # mengirim ulang tidak akan mengubah hasilnya
                cam.sent = {"state": "rejected", "at": cam.sent.get("at")}
                log(f"{cam.name_}: kiriman riwayat ditolak ({status}), dibuang")
            else:
                cam.sent = {"state": "retrying", "at": cam.sent.get("at")}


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
            t0 = time.monotonic()
            try:
                cam.record(det.people(frame, rotate=cam.rotate), 1000 * (time.monotonic() - t0))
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
            body = {"ok": True, "model": "yolox_nano", "stream": STREAM, "tiles": TILES, "at": int(time.time() * 1000), "cameras": cams}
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
    det.people(np.zeros((1080, 1920, 3), np.uint8))
    log(f"model {os.path.basename(MODEL)} siap, satu pengamatan ({TILES} potong) {1000 * (time.monotonic() - t0):.0f} ms, OpenCV {cv2.__version__}")
    if "--cek" in sys.argv:
        return
    log(f"stream {STREAM}, {TILES} potong, skor >= {SCORE}, jeda {INTERVAL} s" + (f", diputar: {', '.join(sorted(ROTATE))}" if ROTATE else ""))

    threading.Thread(target=watch_streams, daemon=True).start()
    threading.Thread(target=detect_loop, args=(det,), daemon=True).start()
    threading.Thread(target=send_loop, daemon=True).start()
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    log(f"status di http://127.0.0.1:{PORT}/status")
    server.serve_forever()


if __name__ == "__main__":
    main()
