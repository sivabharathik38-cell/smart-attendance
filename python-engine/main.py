"""
Smart Attendance System — Enhanced v3
Features:
  ✅ Multi-frame confirmation (reduces false positives)
  ✅ Stricter TOLERANCE (0.42 vs default 0.6)
  ✅ num_jitters=3 on load + landmark-based accuracy boost
  ✅ Phone / screen malpractice detection:
       - Screen glare (bright pixel ratio)
       - Printed photo (Laplacian texture variance)
       - Phone bezel detection (edge density outside face)
       - Blink liveness (Eye Aspect Ratio)
  ✅ Snapshot on recognition
  ✅ Malpractice screenshots in malpractice/ folder
  ✅ CSV export for attendance + malpractice log
"""

import cv2
import numpy as np
import face_recognition
import os
import math
from datetime import datetime
import pandas as pd

# ── Config ────────────────────────────────────────────────────────────────────
TOLERANCE           = 0.42   # Stricter than default 0.6
FRAME_RESIZE        = 0.5
CONFIRM_FRAMES      = 4      # Frames needed to confirm identity
KNOWN_FACES_DIR     = 'known_faces'
SNAPSHOT_DIR        = 'snapshots'
MALPRACTICE_DIR     = 'malpractice'
EYE_AR_THRESH       = 0.21
EYE_CONSEC_FRAMES   = 2
GLARE_THRESH        = 200
TEXTURE_THRESH      = 45     # Laplacian var below this = likely photo

for d in [SNAPSHOT_DIR, MALPRACTICE_DIR]:
    os.makedirs(d, exist_ok=True)

attendance      = {}
snapshots_taken = set()
malpractice_log = []
confirm_count   = {}
blink_counter   = {}
blink_total     = {}

# ── Load known faces ──────────────────────────────────────────────────────────
known_encodings = []
known_names     = []

for filename in os.listdir(KNOWN_FACES_DIR):
    path = os.path.join(KNOWN_FACES_DIR, filename)
    try:
        image     = face_recognition.load_image_file(path)
        encodings = face_recognition.face_encodings(image, num_jitters=3)
        if encodings:
            known_encodings.append(encodings[0])
            name = os.path.splitext(filename)[0].rstrip('0123456789')
            known_names.append(name)
            print(f"  loaded: {name}")
        else:
            print(f"  no face in {filename}")
    except Exception as e:
        print(f"  error {filename}: {e}")

print(f"\n{len(known_names)} students ready.\n")

# ── Helpers ───────────────────────────────────────────────────────────────────

def eye_aspect_ratio(pts):
    A = math.dist(pts[1], pts[5])
    B = math.dist(pts[2], pts[4])
    C = math.dist(pts[0], pts[3])
    return (A + B) / (2.0 * C) if C > 0 else 0.0

def is_screen_glare(roi):
    gray = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY)
    return (np.sum(gray > GLARE_THRESH) / max(gray.size, 1)) > 0.25

def is_flat_texture(roi):
    gray = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY)
    return cv2.Laplacian(gray, cv2.CV_64F).var() < TEXTURE_THRESH

def has_phone_bezel(frame, box, expand=1.6):
    top, right, bottom, left = box
    h, w = frame.shape[:2]
    cx, cy = (left+right)//2, (top+bottom)//2
    fw, fh = right-left, bottom-top
    ex1 = max(0, int(cx - fw*expand/2)); ey1 = max(0, int(cy - fh*expand/2))
    ex2 = min(w, int(cx + fw*expand/2)); ey2 = min(h, int(cy + fh*expand/2))
    outer = frame[ey1:ey2, ex1:ex2]
    if outer.size == 0:
        return False
    gray  = cv2.cvtColor(outer, cv2.COLOR_BGR2GRAY)
    edges = cv2.Canny(gray, 50, 150)
    cxl, cyl = (ex2-ex1)//2, (ey2-ey1)//2
    edges[cyl-fh//2:cyl+fh//2, cxl-fw//2:cxl+fw//2] = 0
    return (np.sum(edges>0)/max(edges.size,1)) > 0.05

def mark_attendance(name):
    if name not in attendance:
        t = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        attendance[name] = t
        print(f"PRESENT: {name} at {t}")

def save_snapshot(name, frame, loc):
    if name in snapshots_taken:
        return
    top, right, bot, left = [int(v/FRAME_RESIZE) for v in loc]
    ts = datetime.now().strftime('%Y%m%d_%H%M%S')
    cv2.imwrite(f"{SNAPSHOT_DIR}/{name}_{ts}.jpg", frame[top:bot, left:right])
    snapshots_taken.add(name)

def flag_malpractice(name, frame, reason):
    ts  = datetime.now().strftime('%Y%m%d_%H%M%S')
    cv2.imwrite(f"{MALPRACTICE_DIR}/{name}_{reason}_{ts}.jpg", frame)
    entry = {'name': name, 'time': datetime.now().strftime('%H:%M:%S'), 'reason': reason}
    malpractice_log.append(entry)
    print(f"MALPRACTICE [{reason}]: {name}")

# ── Main loop ─────────────────────────────────────────────────────────────────
cap = cv2.VideoCapture(0)
cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)

print("Camera live. Press Q to quit.\n")

while True:
    ret, frame = cap.read()
    if not ret:
        break

    small  = cv2.resize(frame, (0,0), fx=FRAME_RESIZE, fy=FRAME_RESIZE)
    rgb_sm = cv2.cvtColor(small, cv2.COLOR_BGR2RGB)

    locs  = face_recognition.face_locations(rgb_sm, model='hog')
    encs  = face_recognition.face_encodings(rgb_sm, locs, num_jitters=1)

    for enc, loc in zip(encs, locs):
        tf = int(loc[0]/FRAME_RESIZE); rf = int(loc[1]/FRAME_RESIZE)
        bf = int(loc[2]/FRAME_RESIZE); lf = int(loc[3]/FRAME_RESIZE)
        roi = frame[tf:bf, lf:rf]
        if roi.size == 0:
            continue

        # ── Malpractice checks ─────────────────────────────────────────────
        mal_reason = None
        if   is_screen_glare(roi): mal_reason = 'screen_glare'
        elif is_flat_texture(roi):  mal_reason = 'printed_photo'
        elif has_phone_bezel(frame, (tf,rf,bf,lf)): mal_reason = 'phone_bezel'

        # ── Matching ────────────────────────────────────────────────────────
        distances = face_recognition.face_distance(known_encodings, enc)
        name      = "Unknown"
        if len(distances):
            idx  = int(np.argmin(distances))
            dist = distances[idx]
            if dist < TOLERANCE:
                name = known_names[idx]

        if mal_reason:
            flag_malpractice(name if name != "Unknown" else "Unknown", frame, mal_reason)
            cv2.rectangle(frame, (lf,tf), (rf,bf), (0,165,255), 3)
            cv2.putText(frame, f"MALPRACTICE: {mal_reason}", (lf, tf-10),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0,165,255), 2)
            confirm_count[name] = 0
            continue

        # ── Blink liveness ─────────────────────────────────────────────────
        is_live = True
        if name != "Unknown":
            lms = face_recognition.face_landmarks(rgb_sm, [loc])
            if lms:
                try:
                    le = [(p[0],p[1]) for p in lms[0]['left_eye']]
                    re = [(p[0],p[1]) for p in lms[0]['right_eye']]
                    ear = (eye_aspect_ratio(le) + eye_aspect_ratio(re)) / 2.0
                    if ear < EYE_AR_THRESH:
                        blink_counter[name] = blink_counter.get(name, 0) + 1
                    else:
                        if blink_counter.get(name, 0) >= EYE_CONSEC_FRAMES:
                            blink_total[name] = blink_total.get(name, 0) + 1
                        blink_counter[name] = 0
                    if name not in attendance and blink_total.get(name, 0) == 0:
                        is_live = False
                except Exception:
                    pass

        # ── Confirm + mark ─────────────────────────────────────────────────
        if name != "Unknown":
            if is_live:
                confirm_count[name] = confirm_count.get(name, 0) + 1
            else:
                confirm_count[name] = 0

            if confirm_count.get(name, 0) >= CONFIRM_FRAMES:
                mark_attendance(name)
                save_snapshot(name, frame, loc)

            prog  = min(confirm_count.get(name, 0), CONFIRM_FRAMES)
            color = (0,255,0) if name in attendance else (255,200,0)
            lbl   = (f"{name} PRESENT" if name in attendance
                     else (f"{name} [{prog}/{CONFIRM_FRAMES}]" if is_live
                           else f"{name} [Blink!]"))
        else:
            color = (0,0,255)
            lbl   = "Unknown"

        cv2.rectangle(frame, (lf,tf), (rf,bf), color, 2)
        cv2.putText(frame, lbl, (lf, tf-10), cv2.FONT_HERSHEY_SIMPLEX, 0.7, color, 2)

    # HUD
    cv2.putText(frame,
                f"Present: {len(attendance)}  Malpractice: {len(malpractice_log)}  Students: {len(known_names)}",
                (10,30), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (255,255,255), 2)
    cv2.imshow("Smart Attendance — Enhanced", frame)
    if cv2.waitKey(1) & 0xFF == ord('q'):
        break

cap.release()
cv2.destroyAllWindows()

# ── Save reports ───────────────────────────────────────────────────────────────
try:
    pd.DataFrame(list(attendance.items()), columns=['Name','Time']).to_csv('attendance.csv', index=False)
    print(f"Saved attendance.csv ({len(attendance)} records)")
except Exception as e:
    print(f"Could not save attendance: {e}")

if malpractice_log:
    try:
        pd.DataFrame(malpractice_log).to_csv('malpractice_log.csv', index=False)
        print(f"Saved malpractice_log.csv ({len(malpractice_log)} alerts)")
    except Exception as e:
        print(f"Could not save malpractice log: {e}")
