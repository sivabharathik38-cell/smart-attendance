# Smart Attendance System — Complete Guide

## Quick Start (Windows)

### Option A: One-Click Start
```
Double-click: start.bat
```

### Option B: Manual (3 terminals)

**Terminal 1 — Database (run once)**
```cmd
mysql -u root -p < database\schema.sql
```

**Terminal 2 — Backend**
```cmd
cd backend
mvn spring-boot:run
```
Wait for: `Started SmartAttendanceApplication`

**Terminal 3 — Frontend**
```cmd
cd frontend
npm install
npm run dev
```
Open: http://localhost:5173

---

## Login Credentials

| Role    | Email                     | Password     |
|---------|---------------------------|--------------|
| Admin   | admin@attendance.edu      | Admin@123    |
| Staff   | staff1@attendance.edu     | Staff@123    |
| Student | alice@attendance.edu      | Student@123  |
| Student | bob@attendance.edu        | Student@123  |
| Student | charlie@attendance.edu    | Student@123  |

---

## Face Recognition — How It Works

### Student Side (Browser)
1. Login as Student → **My Attendance**
2. Click **Start Camera**
3. Allow camera when browser asks
4. Look at camera — green box appears on face
5. Hold still for 3 seconds → **Auto-marked!**
6. Notification: ✅ Attendance Marked!

### Staff Side (Live Dashboard)
1. Login as Staff → **Attendance**
2. Toggle **Live Mode ON** (top right)
3. Table refreshes every 4 seconds
4. Green toast pops when student is marked
5. "Recent Arrivals" panel shows live entries

---

## Python Face Engine (Optional — Classroom Kiosk)

Only needed if you want a shared classroom camera instead of individual student cameras.

```cmd
cd python-engine
pip install face_recognition opencv-python requests pandas
python face_engine.py
```

**Adding student photos:**
- Put photo in `python-engine/known_faces/`
- Name file exactly as student full name: `Alice Johnson.jpg`
- Restart face_engine.py

---

## Requirements

| Tool      | Version | Download                          |
|-----------|---------|-----------------------------------|
| Java      | 17+     | https://adoptium.net              |
| Maven     | 3.8+    | https://maven.apache.org          |
| Node.js   | 18+     | https://nodejs.org                |
| MySQL     | 8.0+    | https://dev.mysql.com/downloads   |
| Python    | 3.9+    | https://python.org (optional)     |

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| Black screen after camera allow | Refresh page, try Chrome/Edge |
| 500 error on attendance mark | Make sure backend is running on port 8080 |
| Student name not found | Name must match exactly as registered in Admin panel |
| Camera permission denied | Click camera icon in browser address bar → Allow |
| Backend won't start | Check MySQL is running, correct password in application.properties |
| npm not found | Install Node.js from nodejs.org |
| mvn not found | Install Maven or use `mvnw spring-boot:run` |

---

## File Structure

```
smart-attendance/
├── start.bat                    ← Windows one-click launcher
├── database/
│   └── schema.sql               ← Run once to create DB
├── backend/                     ← Spring Boot REST API (Java 17)
│   └── src/main/resources/
│       └── application.properties  ← DB config here
├── frontend/                    ← React + TypeScript UI
│   └── src/
│       └── App.tsx              ← All UI components
└── python-engine/               ← Optional classroom kiosk
    ├── face_engine.py
    └── known_faces/             ← Student photos here
```
