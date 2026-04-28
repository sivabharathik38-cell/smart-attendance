# Smart Attendance — Python Engine Setup

## What Changed

The camera is now controlled by **staff only** — students no longer need a camera.

**Flow:**
1. Staff logs in → goes to **Mark Attendance**
2. Clicks **🎥 Run Smart Attendance** button
3. Python webcam opens on the **staff machine**
4. Faces are recognized automatically → attendance marked with timestamp
5. Staff live table updates every 4 seconds showing who was marked
6. Students see a ✅ notification on their dashboard automatically

---

## Setup (one time)

```bash
cd python-engine/
pip install flask flask-cors face_recognition opencv-python numpy requests pandas
```

---

## Run (every class session)

```bash
cd python-engine/
python smart_system_api.py
```

This starts an API on **http://localhost:5001**

The staff dashboard "Run Smart Attendance" button calls this API.
You can also press **Q** in the webcam window to stop.

---

## How the button works

| Step | What happens |
|------|-------------|
| Staff clicks **🎥 Run Smart Attendance** | Frontend calls `POST http://localhost:5001/run` |
| Python opens the webcam | OpenCV + face_recognition scans for known faces |
| Face held for 8 frames | Student marked PRESENT + timestamp posted to Spring Boot backend |
| Frontend polls `/status` every 2s | Log panel shows each recognized name in real time |
| Staff live table | Auto-refreshes every 4 seconds — newly marked rows flash green |
| Student dashboard | Shows ✅ "You're marked Present today!" notification within 8 seconds |
| Staff clicks **⏹ Stop Camera** | Calls `POST http://localhost:5001/stop` — webcam closes |

---

## Endpoints

| Method | URL | Description |
|--------|-----|-------------|
| POST | `/run` | Start session `{ classId, date }` |
| POST | `/stop` | Stop session |
| GET | `/status` | `{ status, marked[], count }` |
| GET | `/health` | `{ ok, faces_loaded }` |

---

## Add student faces

Put one clear photo per student in `known_faces/`:
- File name = student's exact name, e.g. `Sivabharathi.jpg`
- Supports `.jpg`, `.jpeg`, `.png`, `.bmp`
- The name in the file is matched to the `studentName` field in the backend

---

## Troubleshooting

**Button shows error "Python API not reachable"**
→ Make sure `smart_system_api.py` is running on port 5001

**Camera not opening**
→ Check `CAMERA_INDEX` env var (default 0). Try `CAMERA_INDEX=1 python smart_system_api.py`

**Face not recognized**
→ Lower TOLERANCE: `TOLERANCE=0.45 python smart_system_api.py`

**Backend not saving**
→ Make sure Spring Boot is running on port 8080
