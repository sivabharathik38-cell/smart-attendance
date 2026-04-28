"""
Smart Attendance System — Face Recognition Engine v3
=====================================================
NEW IN v3:
  ✅ Green box  = identified student  (name shown top-left of box)
  ✅ Red box    = Unknown face
  ✅ Orange box = SPOOF / photo / phone-screen detected
  ✅ Cyan box   = liveness checking in progress (progress bar)
  ✅ Anti-spoofing: texture sharpness + pixel-motion analysis
     → If someone shows a phone photo, attendance is NOT marked
     → Staff dashboard receives a cheat alert via /api/spoof-alert
  ✅ Snapshot of spoof attempt saved as SPOOF_Name_timestamp.jpg

QUICK START:
  pip install face_recognition opencv-python requests pandas
  python face_engine.py

ENV VARS (optional):
  BACKEND_URL      default http://localhost:8080
  CLASS_ID         default 1
  CAMERA_INDEX     default 0
  TOLERANCE        default 0.5   (lower = stricter matching)
  FRAME_RESIZE     default 0.5   (use 0.25 on slow machines)
  HOLD_FRAMES      default 10    (consecutive live frames before marking)
  LIVENESS_FRAMES  default 12    (frames needed for liveness decision)
  BLUR_THRESH      default 60    (Laplacian variance; below = too flat = spoof)
  MOTION_THRESH    default 1.5   (motion score; below = too still = spoof)
"""

import cv2
import numpy as np
import face_recognition
import os, sys, requests, threading
from datetime import datetime
from collections import deque
import pandas as pd

# ── Configuration ────────────────────────────────────────────────────────────
TOLERANCE       = float(os.getenv('TOLERANCE',       '0.5'))
FRAME_RESIZE    = float(os.getenv('FRAME_RESIZE',    '0.5'))
KNOWN_FACES_DIR = os.getenv('KNOWN_FACES_DIR',       'known_faces')
SNAPSHOT_DIR    = os.getenv('SNAPSHOT_DIR',          'snapshots')
CAMERA_INDEX    = int(os.getenv('CAMERA_INDEX',      '0'))
BACKEND_URL     = os.getenv('BACKEND_URL',           'http://localhost:8080')
CLASS_ID        = int(os.getenv('CLASS_ID',          '1'))
WINDOW_TITLE    = 'Smart Attendance System v3'
HOLD_FRAMES     = int(os.getenv('HOLD_FRAMES',       '10'))
LIVENESS_FRAMES = int(os.getenv('LIVENESS_FRAMES',   '12'))
BLUR_THRESH     = float(os.getenv('BLUR_THRESH',     '60'))
MOTION_THRESH   = float(os.getenv('MOTION_THRESH',   '1.5'))

# ── Colours BGR ──────────────────────────────────────────────────────────────
GREEN  = (0, 210,  80)   # Identified + live
RED    = (0,  50, 220)   # Unknown
ORANGE = (0, 140, 255)   # Spoof
CYAN   = (200,200,   0)  # Checking

os.makedirs(SNAPSHOT_DIR, exist_ok=True)

# ── State ────────────────────────────────────────────────────────────────────
attendance      = {}   # name -> timestamp
snapshots_taken = set()
spoof_alerted   = set()
backend_ok      = True
face_hold       = {}   # name -> frame count
liveness_buf    = {}   # name -> deque of (blur, motion)
liveness_state  = {}   # name -> 'checking'|'live'|'spoof'
prev_gray       = None

# ── Load known faces ─────────────────────────────────────────────────────────
print('\n== Smart Attendance System v3 ==')
print(f'Loading faces from: {KNOWN_FACES_DIR}/\n')
known_encodings, known_names = [], []

for fn in sorted(os.listdir(KNOWN_FACES_DIR)):
    if not fn.lower().endswith(('.jpg','.jpeg','.png','.bmp')):
        continue
    path = os.path.join(KNOWN_FACES_DIR, fn)
    try:
        img  = face_recognition.load_image_file(path)
        encs = face_recognition.face_encodings(img)
        if encs:
            known_encodings.append(encs[0])
            known_names.append(os.path.splitext(fn)[0].strip())
            print(f'  OK  {known_names[-1]}')
        else:
            print(f'  NO FACE  {fn}')
    except Exception as e:
        print(f'  ERROR  {fn}: {e}')

print(f'\n  {len(known_encodings)} student(s) loaded')
if not known_encodings:
    print('[ERROR] No faces loaded!'); sys.exit(1)

print(f'  Backend : {BACKEND_URL}  |  Class {CLASS_ID}  |  Press Q to quit\n')


# ── Drawing helpers ───────────────────────────────────────────────────────────
def draw_label(frame, text, x, y, color):
    font = cv2.FONT_HERSHEY_SIMPLEX
    fs, th = 0.55, 1
    (tw, txh), _ = cv2.getTextSize(text, font, fs, th)
    pad = 4
    h_f, w_f = frame.shape[:2]
    x1 = max(0, x)
    y1 = max(0, y - txh - pad*2)
    x2 = min(w_f, x + tw + pad*2)
    y2 = min(h_f, y)
    cv2.rectangle(frame, (x1,y1), (x2,y2), color, cv2.FILLED)
    cv2.putText(frame, text, (x1+pad, y2-pad), font, fs, (255,255,255), th, cv2.LINE_AA)

def draw_corners(frame, x1, y1, x2, y2, color, s=16, t=3):
    for pts in [
        [(x1,y1+s),(x1,y1),(x1+s,y1)],
        [(x2-s,y1),(x2,y1),(x2,y1+s)],
        [(x1,y2-s),(x1,y2),(x1+s,y2)],
        [(x2-s,y2),(x2,y2),(x2,y2-s)],
    ]:
        cv2.polylines(frame,[np.array(pts,np.int32)],False,color,t,cv2.LINE_AA)


# ── Liveness ──────────────────────────────────────────────────────────────────
def check_liveness(name, gray_patch, motion_patch):
    blur   = cv2.Laplacian(gray_patch,  cv2.CV_64F).var() if gray_patch.size>0   else 0.0
    motion = float(np.mean(np.abs(motion_patch.astype(np.float32)))) if motion_patch.size>0 else 0.0

    if name not in liveness_buf:
        liveness_buf[name]   = deque(maxlen=LIVENESS_FRAMES)
        liveness_state[name] = 'checking'

    liveness_buf[name].append((blur, motion))

    if len(liveness_buf[name]) < LIVENESS_FRAMES:
        return 'checking'

    avg_blur   = np.mean([b for b,_ in liveness_buf[name]])
    avg_motion = np.mean([m for _,m in liveness_buf[name]])

    verdict = 'spoof' if (avg_blur < BLUR_THRESH or avg_motion < MOTION_THRESH) else 'live'
    liveness_state[name] = verdict
    return verdict


# ── Backend calls ─────────────────────────────────────────────────────────────
def post_attendance(name, ts):
    global backend_ok
    try:
        r = requests.post(f'{BACKEND_URL}/api/attendance/mark',
            json={'studentName':name,'classId':CLASS_ID,'markedAt':ts,'method':'FACE_RECOGNITION'},
            timeout=5)
        backend_ok = r.status_code in (200,201)
        print(f'  [DB] {"Saved" if backend_ok else "HTTP "+str(r.status_code)}: {name}')
    except requests.ConnectionError:
        if backend_ok: print('  [DB] Backend offline — CSV only')
        backend_ok = False
    except Exception as e:
        print(f'  [DB] Error: {e}')

def post_spoof(name, ts, snap):
    try:
        requests.post(f'{BACKEND_URL}/api/spoof-alert',
            json={'studentName':name,'classId':CLASS_ID,'detectedAt':ts,'snapshotPath':snap,'method':'ANTI_SPOOF'},
            timeout=5)
        print(f'  [SPOOF ALERT] Staff notified: {name}')
    except Exception as e:
        print(f'  [SPOOF ALERT] Backend error: {e}')

def mark_attendance(name):
    if name in attendance: return
    ts = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    attendance[name] = ts
    print(f'\n  MARKED PRESENT: {name}  at  {ts}')
    threading.Thread(target=post_attendance, args=(name,ts), daemon=True).start()

def save_snap(name, frame, loc, prefix=''):
    key = prefix+name
    if key in snapshots_taken: return None
    t,r,b,l = [int(v/FRAME_RESIZE) for v in loc]
    h,w = frame.shape[:2]
    face = frame[max(0,t):min(h,b), max(0,l):min(w,r)]
    if face.size==0: return None
    ts = datetime.now().strftime('%Y%m%d_%H%M%S')
    path = os.path.join(SNAPSHOT_DIR, f'{prefix}{name}_{ts}.jpg')
    cv2.imwrite(path, face)
    snapshots_taken.add(key)
    print(f'  [SNAP] {path}')
    return path


# ── Webcam ────────────────────────────────────────────────────────────────────
cap = cv2.VideoCapture(CAMERA_INDEX)
if not cap.isOpened():
    print(f'[ERROR] Cannot open camera {CAMERA_INDEX}'); sys.exit(1)
cap.set(cv2.CAP_PROP_FRAME_WIDTH,  640)
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
frame_num = 0


# ── Main loop ─────────────────────────────────────────────────────────────────
while True:
    ret, frame = cap.read()
    if not ret:
        print('[ERROR] Camera read failed'); break

    frame_num += 1
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    motion_frame = cv2.absdiff(gray, prev_gray) if prev_gray is not None else np.zeros_like(gray)
    prev_gray = gray.copy()

    # Show every frame but only process every 2nd
    if frame_num % 2 != 0:
        cv2.imshow(WINDOW_TITLE, frame)
        key = cv2.waitKey(1) & 0xFF
        if key in (ord('q'), ord('Q'), 27): break
        try:
            if cv2.getWindowProperty(WINDOW_TITLE, cv2.WND_PROP_VISIBLE) < 1: break
        except: break
        continue

    small = cv2.resize(frame, (0,0), fx=FRAME_RESIZE, fy=FRAME_RESIZE)
    rgb   = cv2.cvtColor(small, cv2.COLOR_BGR2RGB)
    locs  = face_recognition.face_locations(rgb, model='hog')
    encs  = face_recognition.face_encodings(rgb, locs)

    detected = set()

    for enc, loc in zip(encs, locs):
        # ── Identity ──────────────────────────────────────────────────────────
        name, conf = 'Unknown', 0.0
        if known_encodings:
            dists    = face_recognition.face_distance(known_encodings, enc)
            best     = int(np.argmin(dists))
            best_d   = float(dists[best])
            if best_d < TOLERANCE:
                name = known_names[best]
                conf = round((1.0 - best_d)*100, 1)
        detected.add(name)

        # ── Full-frame box coords ─────────────────────────────────────────────
        t2,r2,b2,l2 = [int(v/FRAME_RESIZE) for v in loc]

        # ── Liveness (identified faces only) ──────────────────────────────────
        verdict = 'unchecked'
        if name != 'Unknown':
            fh,fw = frame.shape[:2]
            gp = gray[max(0,t2):min(fh,b2), max(0,l2):min(fw,r2)]
            mp = motion_frame[max(0,t2):min(fh,b2), max(0,l2):min(fw,r2)]
            verdict = check_liveness(name, gp, mp)

        # ── Colour + label ────────────────────────────────────────────────────
        if name == 'Unknown':
            color = RED;    label = 'UNKNOWN'
        elif verdict == 'spoof':
            color = ORANGE; label = f'SPOOF DETECTED: {name}'
        elif verdict == 'checking':
            color = CYAN;   label = f'{name}  {conf}%  (verifying...)'
        else:  # live
            color = GREEN
            label = f'{name}  {conf}%' + ('  PRESENT' if name in attendance else '')

        # ── Draw box + corners + label at top-left ────────────────────────────
        cv2.rectangle(frame, (l2,t2), (r2,b2), color, 2)
        draw_corners(frame, l2, t2, r2, b2, color)
        draw_label(frame, label, l2, t2, color)   # <-- top-left of box

        # ── Progress bar during liveness check ────────────────────────────────
        if name != 'Unknown' and verdict == 'checking':
            pct = min(len(liveness_buf.get(name,[])) / LIVENESS_FRAMES, 1.0)
            bx1, by, bx2 = l2, b2+6, r2
            cv2.rectangle(frame, (bx1,by), (bx2,by+6), (40,40,40), cv2.FILLED)
            cv2.rectangle(frame, (bx1,by), (int(bx1+(bx2-bx1)*pct),by+6), CYAN, cv2.FILLED)

        # ── SPOOF action ──────────────────────────────────────────────────────
        if name != 'Unknown' and verdict == 'spoof' and name not in spoof_alerted:
            spoof_alerted.add(name)
            ts_now = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            snap   = save_snap(name, frame, loc, prefix='SPOOF_')
            print(f'\n  SPOOF DETECTED: {name} at {ts_now} — attendance NOT marked')
            threading.Thread(target=post_spoof, args=(name,ts_now,snap or ''), daemon=True).start()
            # Reset for possible re-check
            liveness_buf.pop(name, None)
            liveness_state.pop(name, None)

        # ── Mark attendance (live only) ────────────────────────────────────────
        if name != 'Unknown' and verdict == 'live' and name not in attendance:
            face_hold[name] = face_hold.get(name, 0) + 1
            if face_hold[name] >= HOLD_FRAMES:
                mark_attendance(name)
                save_snap(name, frame, loc)
                liveness_buf.pop(name, None)
                liveness_state.pop(name, None)

    # Reset hold for disappeared faces
    for nm in list(face_hold):
        if nm not in detected:
            face_hold[nm] = 0

    # ── Status bar ────────────────────────────────────────────────────────────
    h_f, w_f = frame.shape[:2]
    db_c = GREEN if backend_ok else RED
    db_t = 'DB OK' if backend_ok else 'OFFLINE'
    bar  = (f'Present: {len(attendance)}/{len(known_names)}  |  '
            f'Class {CLASS_ID}  |  {datetime.now().strftime("%H:%M:%S")}  |  '
            f'Spoofs: {len(spoof_alerted)}  |  Q=quit')
    cv2.rectangle(frame, (0,h_f-30), (w_f,h_f), (15,15,15), cv2.FILLED)
    cv2.putText(frame, bar, (8,h_f-9), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (180,180,180), 1)
    cv2.putText(frame, db_t, (w_f-90,h_f-9), cv2.FONT_HERSHEY_SIMPLEX, 0.45, db_c, 1)

    # ── Legend (top-right) ────────────────────────────────────────────────────
    lx, ly = w_f - 148, 10
    for c, txt in [(GREEN,'Identified'),(RED,'Unknown'),(CYAN,'Checking'),(ORANGE,'Spoof')]:
        cv2.rectangle(frame, (lx,ly), (lx+12,ly+12), c, cv2.FILLED)
        cv2.putText(frame, txt, (lx+16,ly+10), cv2.FONT_HERSHEY_SIMPLEX, 0.38, (220,220,220), 1)
        ly += 17

    cv2.imshow(WINDOW_TITLE, frame)
    key = cv2.waitKey(1) & 0xFF
    if key in (ord('q'), ord('Q'), 27): break
    try:
        if cv2.getWindowProperty(WINDOW_TITLE, cv2.WND_PROP_VISIBLE) < 1: break
    except: break

# ── Shutdown ──────────────────────────────────────────────────────────────────
cap.release()
cv2.destroyAllWindows()
print(f'\nSession ended.  Present: {len(attendance)}/{len(known_names)}  Spoofs: {len(spoof_alerted)}')

if attendance:
    df = pd.DataFrame(list(attendance.items()), columns=['Name','Time'])
    ts_str = datetime.now().strftime('%Y%m%d_%H%M%S')
    for p in [os.path.join(SNAPSHOT_DIR, f'attendance_{ts_str}.csv'), 'attendance.csv']:
        try: df.to_csv(p, index=False); print(f'CSV saved: {p}')
        except Exception as e: print(f'CSV save failed: {e}')
print()
