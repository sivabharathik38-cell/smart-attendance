# Smart Attendance System — Setup Guide

## Quick Start (Windows)

1. Make sure MySQL, Java 17, Node.js 18, and Python 3.7 are installed
2. Run MySQL setup (one time only):
   ```
   mysql -u root -p < database\schema.sql
   ```
3. Double-click **start.bat** — opens backend, frontend, and browser automatically

---

## Step-by-Step

### 1. MySQL Setup (one time only)
```sql
-- Run in MySQL as root:
CREATE DATABASE IF NOT EXISTS smart_attendance CHARACTER SET utf8mb4;
CREATE USER IF NOT EXISTS 'attendance_user'@'localhost' IDENTIFIED BY 'attendance_pass';
GRANT ALL PRIVILEGES ON smart_attendance.* TO 'attendance_user'@'localhost';
FLUSH PRIVILEGES;
```

### 2. Backend
```bash
cd backend
mvn spring-boot:run
# Runs on http://localhost:8080
# Creates all tables + demo data automatically
```

### 3. Frontend
```bash
cd frontend
npm install
npm run dev
# Opens on http://localhost:5173
```

### 4. Face Recognition Engine (Teacher's Computer)
```bash
cd python-engine
python face_engine.py
```

Add student photos to `python-engine/known_faces/`:
- Filename = student's full name exactly as in database
- Example: `Alice Johnson.jpg`

---

## Login Credentials

| Role    | Email                    | Password    |
|---------|--------------------------|-------------|
| Admin   | admin@attendance.edu     | Admin@123   |
| Staff   | staff1@attendance.edu    | Staff@123   |
| Student | alice@attendance.edu     | Student@123 |
| Student | bob@attendance.edu       | Student@123 |
| Student | charlie@attendance.edu   | Student@123 |

---

## How It Works

### Student Marks Their Own Attendance (Website Camera)
1. Student logs in → Attendance page
2. Click **Start Camera** → webcam opens in browser
3. Click **Mark My Attendance** → saves to MySQL instantly
4. Green ✅ banner appears with name, time, date
5. Staff dashboard updates immediately

### Teacher's Face Engine (Auto-Recognition)
1. Run `python face_engine.py` in python-engine folder
2. Webcam opens → recognises students by photo matching
3. When recognised → green box + name on screen
4. Automatically saves to MySQL
5. Student page and staff dashboard update within 5 seconds

### Staff Live Feed
- Go to **Mark Attendance** → enable **Live Mode** toggle
- Polls every 4 seconds — when student marks attendance:
  - Row highlights green
  - Toast notification: "Alice Johnson marked Present"
  - Shows: Name | Status | Method | Time

### Any MySQL Data → Auto Shows on Website
- Add/edit students in MySQL → appears on Admin Students page
- Add attendance record in MySQL → shows on Student page
- Everything refreshes automatically

---

## If Something Doesn't Work

**Backend won't start** → Check MySQL is running first

**Login fails** → Make sure backend is on port 8080:
  `curl http://localhost:8080/api/health`

**Camera won't open** → Allow camera in browser (click the camera icon in address bar)

**Face not recognised** → Photo filename must exactly match student name in DB

**Attendance not showing** → Check backend is running (face engine says "Saved to MySQL")
