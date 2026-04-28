import cv2
import numpy as np
import face_recognition
import os
from datetime import datetime
import pandas as pd

TOLERANCE = 0.5
FRAME_RESIZE = 0.5
KNOWN_FACES_DIR = 'known_faces'
SNAPSHOT_DIR = 'snapshots'
attendance = {}
snapshots_taken = set()

if not os.path.exists(SNAPSHOT_DIR):
    os.makedirs(SNAPSHOT_DIR)

known_encodings = []
known_names = []

for filename in os.listdir(KNOWN_FACES_DIR):
    path = os.path.join(KNOWN_FACES_DIR, filename)
    image = face_recognition.load_image_file(path)
    encodings = face_recognition.face_encodings(image)

    if encodings:
        known_encodings.append(encodings[0])
        name = os.path.splitext(filename)[0].rstrip('0123456789')
        known_names.append(name)
    else:
        print(f"No face found in {filename}. Skipping...")

def mark_attendance(name):
    if name not in attendance:
        time_now = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        attendance[name] = time_now
        print(f"{name} marked at {time_now}")

def save_snapshot(name, frame, location):
    if name in snapshots_taken:
        return
    top, right, bottom, left = [int(v / FRAME_RESIZE) for v in location]
    face_image = frame[top:bottom, left:right]
    timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
    filename = f"{SNAPSHOT_DIR}/{name}_{timestamp}.jpg"
    cv2.imwrite(filename, face_image)
    snapshots_taken.add(name)
    print(f"Snapshot saved for {name}")

cap = cv2.VideoCapture(0)

while True:
    ret, frame = cap.read()
    if not ret:
        print("Error accessing webcam.")
        break

    small_frame = cv2.resize(frame, (0, 0), fx=FRAME_RESIZE, fy=FRAME_RESIZE)
    rgb_small_frame = cv2.cvtColor(small_frame, cv2.COLOR_BGR2RGB)

    face_locations = face_recognition.face_locations(rgb_small_frame)
    face_encodings = face_recognition.face_encodings(rgb_small_frame, face_locations)

    for encoding, location in zip(face_encodings, face_locations):
        distances = face_recognition.face_distance(known_encodings, encoding)

        name = "Unknown"
        if len(distances) > 0:
            best_match_index = np.argmin(distances)
            best_distance = distances[best_match_index]

            if best_distance < TOLERANCE:
                name = known_names[best_match_index]
                mark_attendance(name)
                save_snapshot(name, frame, location)

        top, right, bottom, left = [int(v / FRAME_RESIZE) for v in location]
        color = (0, 255, 0) if name != "Unknown" else (0, 0, 255)
        cv2.rectangle(frame, (left, top), (right, bottom), color, 2)
        cv2.putText(frame, name, (left, top - 10),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.9, color, 2)

    cv2.imshow("Smart Attendance System", frame)

    if cv2.waitKey(1) & 0xFF == ord('q'):
        break

cap.release()
cv2.destroyAllWindows()

df = pd.DataFrame(list(attendance.items()), columns=['Name', 'Time'])
df['Time'] = pd.to_datetime(df['Time'])

try:
    df.to_csv('attendance.csv', index=False)
    print("Attendance saved to attendance.csv")
except PermissionError:
    print("Could not write to attendance.csv. Make sure it's not open in Excel or another app.")
