# Python Face Engine

## How it works
1. Loads student photos from `known_faces/` (filename = student full name, e.g. `Alice Johnson.jpg`)
2. Opens webcam and processes frames
3. Detects faces using HOG model (fast, CPU-friendly)
4. Matches against loaded encodings (tolerance 0.5 = ~50% confidence)
5. After face is stable for ~8 frames, POSTs to backend and saves snapshot

## Setup
```bash
pip install face_recognition opencv-python requests pandas
# On some systems you may need cmake + dlib first:
# pip install cmake dlib
python face_engine.py
```

## Adding students
Just add a photo file named exactly as the student's full name:
```
known_faces/
  Alice Johnson.jpg
  Bob Smith.png
```
Restart face_engine.py to reload.

## Environment variables
| Variable       | Default                  | Description                    |
|----------------|--------------------------|--------------------------------|
| BACKEND_URL    | http://localhost:8080    | Spring Boot backend URL        |
| CLASS_ID       | 1                        | Class to mark attendance for   |
| CAMERA_INDEX   | 0                        | Camera index (try 1 if 0 fails)|
| TOLERANCE      | 0.5                      | Face match threshold           |
| FRAME_RESIZE   | 0.5                      | Scale factor for speed         |
| HOLD_FRAMES    | 8                        | Consecutive frames before mark |

## Troubleshooting
- **No camera**: Try `CAMERA_INDEX=1 python face_engine.py`
- **Slow performance**: Set `FRAME_RESIZE=0.25`
- **False positives**: Lower `TOLERANCE=0.4`
- **Backend offline**: Attendance still saves to `attendance.csv`
