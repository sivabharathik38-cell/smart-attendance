"""
smart_system_api.py — Smart Attendance Python Engine v3
=========================================================
NEW in v3:
  Green box + name label top-left for identified faces
  Red box + UNKNOWN label for unidentified faces
  Anti-spoofing: detects static photo/screen via texture + motion analysis
  Cheat alert: saves snapshot + POSTs alert to backend when spoof detected
  Flask API on port 5001

Usage:
    pip install flask flask-cors face_recognition opencv-python numpy requests pandas
    python smart_system_api.py
"""

from flask import Flask, jsonify, request
from flask_cors import CORS
import threading
import cv2
import numpy as np
import os
import requests as req
from datetime import datetime

app = Flask(__name__)
CORS(app)

# ── Shared state ───────────────────────────────────────────────────────────
state = {
    "status": "idle",
    "marked": [],
    "cheats": [],
    "count":  0,
    "thread": None,
}
state_lock = threading.Lock()

# ── Config ─────────────────────────────────────────────────────────────────
BACKEND_URL  = os.getenv("BACKEND_URL",      "http://localhost:8080")
KNOWN_DIR    = os.getenv("KNOWN_FACES_DIR",  "known_faces")
SNAP_DIR     = os.getenv("SNAPSHOT_DIR",     "snapshots")
TOLERANCE    = float(os.getenv("TOLERANCE",  "0.5"))
FRAME_RESIZE = float(os.getenv("FRAME_RESIZE", "0.5"))
HOLD_FRAMES  = int(os.getenv("HOLD_FRAMES",  "10"))
CAMERA_INDEX = int(os.getenv("CAMERA_INDEX", "0"))

# Anti-spoofing thresholds
LIVENESS_FRAMES   = 12    # frames needed to decide liveness
TEXTURE_THRESHOLD = 3.5   # Laplacian variance — printed photo is flat
MOTION_THRESHOLD  = 0.8   # mean pixel diff — static image shows near-zero

# BGR colours
GREEN  = (0, 210, 80)
RED    = (30, 30, 230)
ORANGE = (0, 140, 255)
CYAN   = (200, 200, 0)
WHITE  = (255, 255, 255)
DARK   = (20, 20, 20)

# ── Load known faces at startup ────────────────────────────────────────────
print("\n== Smart Attendance API v3 ==")
os.makedirs(SNAP_DIR, exist_ok=True)

known_encodings = []
known_names = []

try:
    import face_recognition as fr
    for fn in sorted(os.listdir(KNOWN_DIR)):
        if not fn.lower().endswith(('.jpg', '.jpeg', '.png', '.bmp')):
            continue
        path = os.path.join(KNOWN_DIR, fn)
        try:
            img = fr.load_image_file(path)
            encs = fr.face_encodings(img)
            if encs:
                known_encodings.append(encs[0])
                known_names.append(os.path.splitext(fn)[0].strip())
                print(f"  OK  {os.path.splitext(fn)[0].strip()}")
            else:
                print(f"  NO FACE  {fn}")
        except Exception as e:
            print(f"  ERROR  {fn}: {e}")
    print(f"\n  {len(known_encodings)} face(s) loaded\n")
except ImportError:
    print("  [WARNING] face_recognition not installed. Run: pip install face_recognition\n")


# ── Liveness / Anti-spoofing ───────────────────────────────────────────────

class LivenessTracker:
    """
    Collects texture sharpness + pixel motion over several frames.
    A printed photo / phone screen will have:
      - Low Laplacian variance (flat, low texture)
      - Near-zero motion between frames
    A live face will have natural micro-movements and higher texture.
    """
    def __init__(self):
        self.tex_scores    = []
        self.motion_scores = []
        self.frames        = 0
        self.passed        = False
        self.failed        = False

    def update(self, gray_face: np.ndarray, motion: float):
        if self.passed or self.failed:
            return
        if gray_face.size > 0:
            lap_var = float(cv2.Laplacian(gray_face, cv2.CV_64F).var())
            self.tex_scores.append(lap_var)
        self.motion_scores.append(motion)
        self.frames += 1

        if self.frames >= LIVENESS_FRAMES:
            avg_tex    = float(np.mean(self.tex_scores))   if self.tex_scores    else 0
            avg_motion = float(np.mean(self.motion_scores[1:])) if len(self.motion_scores) > 1 else 0

            # Spoof if EITHER texture is too flat OR motion is too still
            if avg_tex < TEXTURE_THRESHOLD or avg_motion < MOTION_THRESHOLD:
                self.failed = True
            else:
                self.passed = True

    @property
    def status(self) -> str:
        if self.passed:  return "live"
        if self.failed:  return "spoof"
        return "checking"

    @property
    def progress(self) -> float:
        return min(self.frames / LIVENESS_FRAMES, 1.0)


# ── Drawing helpers ────────────────────────────────────────────────────────

def draw_box(frame, t, r, b, l, label, color, sub=None):
    """
    Draw bounding box with:
      - Coloured rectangle
      - White corner bracket marks
      - Filled label pill top-left above box
      - Optional small sub-label below box
    """
    h_f, w_f = frame.shape[:2]

    # Main rectangle
    cv2.rectangle(frame, (l, t), (r, b), color, 2)

    # Corner brackets
    cs, ct = 18, 3
    pts = [
        ((l, t+cs), (l, t),   (l+cs, t)),
        ((r-cs, t), (r, t),   (r, t+cs)),
        ((l, b-cs), (l, b),   (l+cs, b)),
        ((r-cs, b), (r, b),   (r, b-cs)),
    ]
    for p1, p2, p3 in pts:
        cv2.line(frame, p1, p2, WHITE, ct, cv2.LINE_AA)
        cv2.line(frame, p2, p3, WHITE, ct, cv2.LINE_AA)

    # Label pill — above box top-left
    font, fs, ft = cv2.FONT_HERSHEY_SIMPLEX, 0.58, 2
    (tw, th), bl = cv2.getTextSize(label, font, fs, ft)
    lx1 = l
    ly2 = max(th + 8, t)        # bottom of pill
    ly1 = ly2 - th - 8          # top of pill
    lx2 = l + tw + 10
    # Clamp to frame top
    if ly1 < 0:
        ly1 = t
        ly2 = t + th + 8

    cv2.rectangle(frame, (lx1, ly1), (lx2, ly2), color, cv2.FILLED)
    cv2.putText(frame, label, (lx1 + 5, ly2 - bl - 3), font, fs, WHITE, ft, cv2.LINE_AA)

    # Sub-label below box
    if sub:
        sf, sfs, sft = cv2.FONT_HERSHEY_SIMPLEX, 0.40, 1
        (sw, sh), _ = cv2.getTextSize(sub, sf, sfs, sft)
        sx, sy = l, min(b + sh + 8, h_f - 4)
        cv2.rectangle(frame, (sx - 2, sy - sh - 4), (sx + sw + 6, sy + 4), DARK, cv2.FILLED)
        cv2.putText(frame, sub, (sx + 2, sy), sf, sfs, (220, 220, 220), sft, cv2.LINE_AA)


def draw_progress_bar(frame, l, b, r, pct, color):
    by = b + 7
    bh = 6
    if by + bh >= frame.shape[0]:
        return
    cv2.rectangle(frame, (l, by), (r, by + bh), (50, 50, 50), cv2.FILLED)
    fx = int(l + (r - l) * min(pct, 1.0))
    cv2.rectangle(frame, (l, by), (fx, by + bh), color, cv2.FILLED)


def draw_statusbar(frame, class_id, attendance, total, backend_ok, cheat_cnt):
    h, w = frame.shape[:2]
    cv2.rectangle(frame, (0, h - 32), (w, h), DARK, cv2.FILLED)
    bar = (f"Present: {len(attendance)}/{total}  |  Class {class_id}  |  "
           f"{datetime.now().strftime('%H:%M:%S')}  |  Spoof alerts: {cheat_cnt}  |  Q=quit")
    cv2.putText(frame, bar, (8, h - 10), cv2.FONT_HERSHEY_SIMPLEX, 0.44,
                (170, 170, 170), 1, cv2.LINE_AA)
    db_col = GREEN if backend_ok else RED
    cv2.putText(frame, "DB OK" if backend_ok else "DB OFFLINE", (w - 110, h - 10),
                cv2.FONT_HERSHEY_SIMPLEX, 0.44, db_col, 1, cv2.LINE_AA)


# ── Engine ─────────────────────────────────────────────────────────────────

def run_engine(class_id: int, date: str):
    with state_lock:
        state.update({"status": "running", "marked": [], "cheats": [], "count": 0})

    print(f"[ENGINE] Starting — Class {class_id}  Date {date}")

    if not known_encodings:
        print("[ENGINE] No faces loaded — aborting")
        with state_lock:
            state["status"] = "error"
        return

    cap = cv2.VideoCapture(CAMERA_INDEX)
    if not cap.isOpened():
        print(f"[ENGINE] Cannot open camera {CAMERA_INDEX}")
        with state_lock:
            state["status"] = "error"
        return

    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
    WIN = "Smart Attendance — Press Q to stop"

    attendance    = {}   # name -> timestamp
    hold_counter  = {}   # name -> consecutive live frames
    trackers      = {}   # name -> LivenessTracker
    snapped       = set()
    spoof_warned  = set()
    prev_gray     = None
    frame_num     = 0
    backend_ok    = True
    cheat_cnt     = 0

    while True:
        with state_lock:
            if state["status"] == "stopped":
                break

        ret, frame = cap.read()
        if not ret:
            print("[ENGINE] Camera read failed")
            break

        frame_num += 1

        # Full-frame motion score for liveness
        curr_gray  = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        motion_val = float(cv2.absdiff(prev_gray, curr_gray).mean()) if prev_gray is not None else 999.0
        prev_gray  = curr_gray.copy()

        # Show every frame, but only run recognition on even frames
        if frame_num % 2 != 0:
            cv2.imshow(WIN, frame)
            if cv2.waitKey(1) & 0xFF in (ord('q'), ord('Q'), 27):
                break
            try:
                if cv2.getWindowProperty(WIN, cv2.WND_PROP_VISIBLE) < 1:
                    break
            except Exception:
                break
            continue

        # ── Recognise ──────────────────────────────────────────────────
        small = cv2.resize(frame, (0, 0), fx=FRAME_RESIZE, fy=FRAME_RESIZE)
        rgb   = cv2.cvtColor(small, cv2.COLOR_BGR2RGB)
        locs  = fr.face_locations(rgb, model='hog')
        encs  = fr.face_encodings(rgb, locs)

        seen = set()

        for enc, loc in zip(encs, locs):
            t2 = int(loc[0] / FRAME_RESIZE)
            r2 = int(loc[1] / FRAME_RESIZE)
            b2 = int(loc[2] / FRAME_RESIZE)
            l2 = int(loc[3] / FRAME_RESIZE)

            # Identity
            name = "UNKNOWN"
            conf = 0.0
            if known_encodings:
                dists    = fr.face_distance(known_encodings, enc)
                best_idx = int(np.argmin(dists))
                best_d   = float(dists[best_idx])
                if best_d < TOLERANCE:
                    name = known_names[best_idx]
                    conf = round((1.0 - best_d) * 100, 1)

            seen.add(name)

            # ── UNKNOWN face — red box ──────────────────────────────
            if name == "UNKNOWN":
                draw_box(frame, t2, r2, b2, l2, "UNKNOWN", RED, "Not in database")
                continue

            # ── Liveness check ──────────────────────────────────────
            if name not in trackers:
                trackers[name] = LivenessTracker()

            # Crop face for texture analysis
            fh, fw = frame.shape[:2]
            pad = 8
            fc  = frame[max(0,t2-pad):min(fh,b2+pad), max(0,l2-pad):min(fw,r2+pad)]
            gf  = cv2.cvtColor(fc, cv2.COLOR_BGR2GRAY) if fc.size > 0 else np.zeros((10,10), np.uint8)
            trackers[name].update(gf, motion_val)
            status = trackers[name].status

            # ── SPOOF detected — orange box + alert ────────────────
            if status == "spoof":
                draw_box(frame, t2, r2, b2, l2,
                         f"{name} [SPOOF]", ORANGE,
                         "PHOTO/SCREEN DETECTED - NOT LIVE")
                if name not in spoof_warned:
                    spoof_warned.add(name)
                    cheat_cnt += 1
                    ts = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
                    print(f"[SPOOF] CHEAT: {name} at {ts}")
                    with state_lock:
                        state["cheats"].append({"name": name, "time": ts})
                    _save_snapshot(f"SPOOF_{name}", frame, loc)
                    threading.Thread(target=_post_cheat_alert,
                                     args=(name, class_id, ts), daemon=True).start()

            # ── Checking liveness — cyan box ────────────────────────
            elif status == "checking":
                pct = trackers[name].progress
                draw_box(frame, t2, r2, b2, l2,
                         f"{name}  {conf:.0f}%", CYAN,
                         "Checking liveness...")
                draw_progress_bar(frame, l2, b2, r2, pct, CYAN)
                hold_counter[name] = 0   # reset hold while checking

            # ── LIVE confirmed — green box ──────────────────────────
            else:
                if name in attendance:
                    draw_box(frame, t2, r2, b2, l2,
                             f"{name}  {conf:.0f}%", GREEN, "PRESENT")
                else:
                    hold_counter[name] = hold_counter.get(name, 0) + 1
                    pct_h = hold_counter[name] / HOLD_FRAMES
                    draw_box(frame, t2, r2, b2, l2,
                             f"{name}  {conf:.0f}%", GREEN,
                             f"Marking... {int(pct_h*100)}%")
                    draw_progress_bar(frame, l2, b2, r2, pct_h, GREEN)

                    if hold_counter[name] >= HOLD_FRAMES:
                        ts = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
                        attendance[name] = ts
                        print(f"[ENGINE] MARKED: {name} at {ts}")
                        with state_lock:
                            state["marked"].append(name)
                            state["count"] += 1
                        threading.Thread(target=_post_to_backend,
                                         args=(name, class_id, ts), daemon=True).start()
                        if name not in snapped:
                            snapped.add(name)
                            _save_snapshot(name, frame, loc)

        # Reset counters for disappeared faces
        for nm in list(hold_counter):
            if nm not in seen:
                hold_counter[nm] = 0
        for nm in list(trackers):
            if nm not in seen and not trackers[nm].passed and not trackers[nm].failed:
                trackers[nm] = LivenessTracker()

        draw_statusbar(frame, class_id, attendance, len(known_names), backend_ok, cheat_cnt)

        cv2.imshow(WIN, frame)
        if cv2.waitKey(1) & 0xFF in (ord('q'), ord('Q'), 27):
            break
        try:
            if cv2.getWindowProperty(WIN, cv2.WND_PROP_VISIBLE) < 1:
                break
        except Exception:
            break

    cap.release()
    cv2.destroyAllWindows()
    print(f"[ENGINE] Done. Present: {len(attendance)}/{len(known_names)}  Spoofs: {cheat_cnt}")
    with state_lock:
        if state["status"] != "stopped":
            state["status"] = "done"


# ── Backend helpers ────────────────────────────────────────────────────────

def _post_to_backend(name, class_id, ts):
    try:
        r = req.post(f"{BACKEND_URL}/api/attendance/mark",
                     json={"studentName": name, "classId": class_id,
                           "markedAt": ts, "method": "FACE_RECOGNITION"}, timeout=5)
        print(f"[DB] {'OK' if r.status_code in (200,201) else r.status_code}: {name}")
    except req.ConnectionError:
        print(f"[DB] Offline — {name} not saved")
    except Exception as e:
        print(f"[DB] Error: {e}")


def _post_cheat_alert(name, class_id, ts):
    try:
        req.post(f"{BACKEND_URL}/api/attendance/spoof-alert",
                 json={"studentName": name, "classId": class_id,
                       "detectedAt": ts, "reason": "Photo/screen detected"}, timeout=5)
        print(f"[DB] Spoof alert sent: {name}")
    except Exception:
        pass   # Optional endpoint — ignore if not implemented


def _save_snapshot(name, frame, loc):
    try:
        t, r, b, l = [int(v / FRAME_RESIZE) for v in loc]
        h, w = frame.shape[:2]
        fc = frame[max(0,t):min(h,b), max(0,l):min(w,r)]
        if fc.size == 0:
            return
        ts   = datetime.now().strftime('%Y%m%d_%H%M%S')
        path = os.path.join(SNAP_DIR, f"{name}_{ts}.jpg")
        cv2.imwrite(path, fc)
        print(f"[SNAP] {path}")
    except Exception as e:
        print(f"[SNAP] {e}")


# ── Flask API ──────────────────────────────────────────────────────────────

@app.route("/run", methods=["POST"])
def run_route():
    with state_lock:
        if state["status"] == "running":
            return jsonify({"ok": False, "msg": "Already running"}), 409
    data     = request.get_json(silent=True) or {}
    class_id = int(data.get("classId", 1))
    date     = data.get("date", datetime.now().strftime('%Y-%m-%d'))
    t = threading.Thread(target=run_engine, args=(class_id, date), daemon=True)
    with state_lock:
        state["thread"] = t
    t.start()
    return jsonify({"ok": True, "msg": f"Started — Class {class_id} on {date}"})


@app.route("/stop", methods=["POST"])
def stop_route():
    with state_lock:
        state["status"] = "stopped"
    return jsonify({"ok": True})


@app.route("/status")
def status_route():
    with state_lock:
        return jsonify({"status": state["status"], "marked": list(state["marked"]),
                        "cheats": list(state["cheats"]), "count": state["count"]})


@app.route("/health")
def health():
    return jsonify({"ok": True, "faces_loaded": len(known_encodings)})


if __name__ == "__main__":
    print("Smart Attendance API v3 running on http://localhost:5001\n")
    app.run(host="0.0.0.0", port=5001, debug=False)
