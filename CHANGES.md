# Smart Attendance — Changes & New Features

## 🎯 Summary of Changes

### 1. Face Recognition — Enhanced Accuracy (python-engine/main.py)
- **Stricter TOLERANCE** → 0.42 (was 0.6) — fewer false matches
- **num_jitters=3** on face loading → more accurate encodings
- **Multi-frame confirmation** — face must be recognized in 4 consecutive frames before being marked (prevents single-frame false positives)
- **Blink liveness detection** → uses Eye Aspect Ratio (EAR); student must blink at least once before being marked (proves they are live, not a photo)

### 2. Phone / Malpractice Detection (python-engine/main.py)
Three independent checks, any of which flags an alert:
| Check | How it works |
|-------|-------------|
| **Screen glare** | Detects >25% very bright pixels in face ROI → phone screen reflection |
| **Printed photo** | Laplacian variance < 45 → too smooth for a real face texture |
| **Phone bezel** | High edge density around (but outside) the face region → device frame |

When flagged:
- Orange bounding box drawn on screen
- Screenshot saved to `malpractice/` folder with timestamp & reason in filename
- Malpractice log saved to `malpractice_log.csv` at session end
- Alert shown in Staff dashboard with reason label (SCREEN GLARE / PRINTED PHOTO / PHONE BEZEL)

### 3. Staff — Assignment Management (/staff/assignments)
- Post assignments with title, subject, due date, description, optional file attachment
- All students see posted assignments immediately
- View submission count per assignment
- Review student submissions inline
- Give grade + feedback per submission
- Delete assignments

### 4. Student — Assignment Submission (/student/assignments)
- See all assignments from all staff
- Due-date countdown badge (e.g. "DUE IN 3d")
- Submit assignments with file upload + note to teacher
- View teacher feedback and grade once graded
- "Due Soon" alert banner on dashboard for assignments within 3 days

### 5. Dashboard Improvements
**Staff Dashboard:**
- New stat cards: "Assignments Out" and "Ungraded Submissions"
- Recent assignments preview with submission counts
- Quick action to Assignments page

**Student Dashboard:**
- "Due Soon" warning banner with direct submit button
- Pending assignments stat card
- Latest assignments preview on dashboard

