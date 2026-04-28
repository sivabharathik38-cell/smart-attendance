-- ============================================================
--  Smart Attendance System - Complete MySQL Setup Script
--  Run this ONCE before starting the backend
--
--  Usage (Windows CMD):
--    mysql -u root -p < database\schema.sql
--
--  Or open MySQL Workbench, paste this file, click Execute.
-- ============================================================

-- 1. Create database and user
CREATE DATABASE IF NOT EXISTS smart_attendance
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'attendance_user'@'localhost'
  IDENTIFIED BY 'attendance_pass';

GRANT ALL PRIVILEGES ON smart_attendance.* TO 'attendance_user'@'localhost';
FLUSH PRIVILEGES;

USE smart_attendance;

-- 2. Drop existing tables (safe re-run)
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS grades;
DROP TABLE IF EXISTS attendance;
DROP TABLE IF EXISTS leave_requests;
DROP TABLE IF EXISTS class_students;
DROP TABLE IF EXISTS classes;
DROP TABLE IF EXISTS courses;
DROP TABLE IF EXISTS staff;
DROP TABLE IF EXISTS students;
DROP TABLE IF EXISTS departments;
DROP TABLE IF EXISTS system_settings;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- 3. Create tables

CREATE TABLE users (
  id            BIGINT       NOT NULL AUTO_INCREMENT,
  email         VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(20)  NOT NULL COMMENT 'ADMIN | STAFF | STUDENT',
  is_active     TINYINT(1)   NOT NULL DEFAULT 1,
  created_at    DATETIME,
  updated_at    DATETIME,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE departments (
  id         BIGINT       NOT NULL AUTO_INCREMENT,
  name       VARCHAR(100) NOT NULL,
  code       VARCHAR(20)  NOT NULL UNIQUE,
  created_at DATETIME,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE staff (
  id            BIGINT      NOT NULL AUTO_INCREMENT,
  user_id       BIGINT      NOT NULL UNIQUE,
  staff_code    VARCHAR(20) NOT NULL UNIQUE,
  first_name    VARCHAR(60) NOT NULL,
  last_name     VARCHAR(60) NOT NULL,
  phone         VARCHAR(20),
  department_id BIGINT,
  designation   VARCHAR(80),
  created_at    DATETIME,
  PRIMARY KEY (id),
  FOREIGN KEY (user_id)       REFERENCES users(id)       ON DELETE CASCADE,
  FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE students (
  id              BIGINT      NOT NULL AUTO_INCREMENT,
  user_id         BIGINT      NOT NULL UNIQUE,
  student_code    VARCHAR(20) NOT NULL UNIQUE,
  first_name      VARCHAR(60) NOT NULL,
  last_name       VARCHAR(60) NOT NULL,
  date_of_birth   DATE,
  phone           VARCHAR(20),
  department_id   BIGINT,
  enrollment_year INT,
  face_image_path VARCHAR(255),
  created_at      DATETIME,
  updated_at      DATETIME,
  PRIMARY KEY (id),
  FOREIGN KEY (user_id)       REFERENCES users(id)       ON DELETE CASCADE,
  FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE courses (
  id            BIGINT       NOT NULL AUTO_INCREMENT,
  code          VARCHAR(20)  NOT NULL UNIQUE,
  name          VARCHAR(120) NOT NULL,
  credits       INT,
  department_id BIGINT,
  PRIMARY KEY (id),
  FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE classes (
  id            BIGINT      NOT NULL AUTO_INCREMENT,
  course_id     BIGINT      NOT NULL,
  staff_id      BIGINT      NOT NULL,
  section       VARCHAR(10),
  academic_year VARCHAR(10),
  semester      VARCHAR(20),
  PRIMARY KEY (id),
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
  FOREIGN KEY (staff_id)  REFERENCES staff(id)   ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE class_students (
  class_id   BIGINT NOT NULL,
  student_id BIGINT NOT NULL,
  PRIMARY KEY (class_id, student_id),
  FOREIGN KEY (class_id)   REFERENCES classes(id)  ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE attendance (
  id              BIGINT      NOT NULL AUTO_INCREMENT,
  class_id        BIGINT      NOT NULL,
  student_id      BIGINT      NOT NULL,
  attendance_date DATE        NOT NULL,
  status          VARCHAR(10) NOT NULL DEFAULT 'PRESENT' COMMENT 'PRESENT|ABSENT|LATE|EXCUSED',
  method          VARCHAR(20)          DEFAULT 'MANUAL'  COMMENT 'MANUAL|FACE_RECOGNITION|QR_SCAN|BIOMETRIC',
  marked_at       DATETIME,
  created_at      DATETIME,
  PRIMARY KEY (id),
  UNIQUE KEY uq_class_student_date (class_id, student_id, attendance_date),
  FOREIGN KEY (class_id)   REFERENCES classes(id)  ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE grades (
  id              BIGINT       NOT NULL AUTO_INCREMENT,
  class_id        BIGINT       NOT NULL,
  student_id      BIGINT       NOT NULL,
  assessment_name VARCHAR(100),
  marks_obtained  DOUBLE       NOT NULL,
  max_marks       DOUBLE       NOT NULL,
  grade_letter    VARCHAR(2),
  submitted_at    DATETIME,
  PRIMARY KEY (id),
  FOREIGN KEY (class_id)   REFERENCES classes(id)  ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE leave_requests (
  id          BIGINT      NOT NULL AUTO_INCREMENT,
  student_id  BIGINT      NOT NULL,
  from_date   DATE        NOT NULL,
  to_date     DATE        NOT NULL,
  reason      TEXT,
  status      VARCHAR(15) NOT NULL DEFAULT 'PENDING' COMMENT 'PENDING|APPROVED|REJECTED',
  reviewed_by BIGINT,
  reviewed_at DATETIME,
  created_at  DATETIME,
  PRIMARY KEY (id),
  FOREIGN KEY (student_id)  REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (reviewed_by) REFERENCES staff(id)    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE audit_logs (
  id         BIGINT      NOT NULL AUTO_INCREMENT,
  user_id    BIGINT,
  action     VARCHAR(50),
  entity     VARCHAR(50),
  entity_id  BIGINT,
  details    TEXT,
  created_at DATETIME,
  PRIMARY KEY (id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE system_settings (
  setting_key   VARCHAR(80)  NOT NULL,
  setting_value VARCHAR(255),
  description   VARCHAR(255),
  PRIMARY KEY (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Seed Data
-- NOTE: Password hashes below are BCrypt.
-- The Spring Boot backend will auto-regenerate correct hashes on first run.
-- All demo passwords: Admin@123 / Staff@123 / Student@123

INSERT INTO users (email, password_hash, role, is_active, created_at, updated_at) VALUES
('admin@attendance.edu',         '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LPVKdXmz0GG', 'ADMIN',   1, NOW(), NOW()),
('staff1@attendance.edu',        '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LPVKdXmz0GG', 'STAFF',   1, NOW(), NOW()),
('staff2@attendance.edu',        '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LPVKdXmz0GG', 'STAFF',   1, NOW(), NOW()),
('alice@attendance.edu',         '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LPVKdXmz0GG', 'STUDENT', 1, NOW(), NOW()),
('bob@attendance.edu',           '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LPVKdXmz0GG', 'STUDENT', 1, NOW(), NOW()),
('charlie@attendance.edu',       '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LPVKdXmz0GG', 'STUDENT', 1, NOW(), NOW()),
('aaasha@attendance.edu',        '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LPVKdXmz0GG', 'STUDENT', 1, NOW(), NOW()),
('poornadharshini@attendance.edu','$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LPVKdXmz0GG','STUDENT',1, NOW(), NOW()),
('sathiyapriya@attendance.edu',  '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LPVKdXmz0GG', 'STUDENT', 1, NOW(), NOW()),
('thanusha@attendance.edu',      '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LPVKdXmz0GG', 'STUDENT', 1, NOW(), NOW()),
('theekshitha@attendance.edu',   '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LPVKdXmz0GG', 'STUDENT', 1, NOW(), NOW()),
('yogitha@attendance.edu',       '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LPVKdXmz0GG', 'STUDENT', 1, NOW(), NOW()),
('sivabharathi@attendance.edu',  '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LPVKdXmz0GG', 'STUDENT', 1, NOW(), NOW());

INSERT INTO departments (name, code, created_at) VALUES
('Computer Science',        'CS', NOW()),
('Electronics & Comm.',     'EC', NOW()),
('Mechanical Engineering',  'ME', NOW()),
('Business Administration', 'BA', NOW());

-- staff (user_id 2=staff1, 3=staff2  |  department_id 1=CS)
INSERT INTO staff (user_id, staff_code, first_name, last_name, department_id, designation, created_at) VALUES
(2, 'STF001', 'Rajesh', 'Kumar',  1, 'Assistant Professor', NOW()),
(3, 'STF002', 'Priya',  'Sharma', 1, 'Lecturer',            NOW());

-- students (user_id 4-13)
INSERT INTO students (user_id, student_code, first_name, last_name, department_id, enrollment_year, created_at, updated_at) VALUES
(4,  'STU2024001', 'Alice',           'Johnson', 1, 2024, NOW(), NOW()),
(5,  'STU2024002', 'Bob',             'Smith',   1, 2024, NOW(), NOW()),
(6,  'STU2024003', 'Charlie',         'Brown',   1, 2024, NOW(), NOW()),
(7,  'STU2024004', 'Aaasha',          'carmel',  1, 2024, NOW(), NOW()),
(8,  'STU2024005', 'Poornadharshini', '',        1, 2024, NOW(), NOW()),
(9,  'STU2024006', 'Sathiya',         'Priya',   1, 2024, NOW(), NOW()),
(10, 'STU2024007', 'Thanusha',        'Muthu',   1, 2024, NOW(), NOW()),
(11, 'STU2024008', 'Theekshitha',     '',        1, 2024, NOW(), NOW()),
(12, 'STU2024009', 'Yogitha',         '',        1, 2024, NOW(), NOW()),
(13, 'STU2024010', 'sivabharathi',    '',        1, 2024, NOW(), NOW());

INSERT INTO courses (code, name, credits, department_id) VALUES
('CS301', 'Data Structures & Algorithms', 4, 1),
('CS302', 'Database Management Systems',  4, 1),
('CS303', 'Web Technologies',             3, 1);

-- classes (course_id 1-3, staff_id 1=Rajesh, 2=Priya)
INSERT INTO classes (course_id, staff_id, section, academic_year, semester) VALUES
(1, 1, 'A', '2024-2025', 'Spring 2025'),
(2, 1, 'A', '2024-2025', 'Spring 2025'),
(3, 2, 'A', '2024-2025', 'Spring 2025');

-- Enroll all students in all 3 classes
INSERT INTO class_students (class_id, student_id)
SELECT c.id, s.id FROM classes c CROSS JOIN students s;

INSERT INTO system_settings (setting_key, setting_value, description) VALUES
('attendance_threshold',     '75',          'Minimum attendance % required'),
('academic_year',            '2024-2025',   'Current academic year'),
('semester',                 'Spring 2025', 'Current semester'),
('face_recognition_enabled', 'true',        'Enable browser face recognition'),
('auto_mark_hold_seconds',   '3',           'Seconds face must be stable before auto-mark');

-- Sample past attendance records
INSERT INTO attendance (class_id, student_id, attendance_date, status, method, marked_at, created_at) VALUES
(1,1,DATE_SUB(CURDATE(),INTERVAL 7 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,1,DATE_SUB(CURDATE(),INTERVAL 6 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,1,DATE_SUB(CURDATE(),INTERVAL 5 DAY),'ABSENT', 'MANUAL',          NOW(),NOW()),
(1,1,DATE_SUB(CURDATE(),INTERVAL 4 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,1,DATE_SUB(CURDATE(),INTERVAL 3 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,1,DATE_SUB(CURDATE(),INTERVAL 2 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,1,DATE_SUB(CURDATE(),INTERVAL 1 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,2,DATE_SUB(CURDATE(),INTERVAL 7 DAY),'PRESENT','MANUAL',          NOW(),NOW()),
(1,2,DATE_SUB(CURDATE(),INTERVAL 6 DAY),'ABSENT', 'MANUAL',          NOW(),NOW()),
(1,2,DATE_SUB(CURDATE(),INTERVAL 5 DAY),'ABSENT', 'MANUAL',          NOW(),NOW()),
(1,2,DATE_SUB(CURDATE(),INTERVAL 4 DAY),'PRESENT','MANUAL',          NOW(),NOW()),
(1,2,DATE_SUB(CURDATE(),INTERVAL 3 DAY),'PRESENT','MANUAL',          NOW(),NOW()),
(1,2,DATE_SUB(CURDATE(),INTERVAL 2 DAY),'ABSENT', 'MANUAL',          NOW(),NOW()),
(1,2,DATE_SUB(CURDATE(),INTERVAL 1 DAY),'PRESENT','MANUAL',          NOW(),NOW()),
(1,3,DATE_SUB(CURDATE(),INTERVAL 7 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,3,DATE_SUB(CURDATE(),INTERVAL 6 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,3,DATE_SUB(CURDATE(),INTERVAL 5 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,3,DATE_SUB(CURDATE(),INTERVAL 4 DAY),'LATE',   'MANUAL',          NOW(),NOW()),
(1,3,DATE_SUB(CURDATE(),INTERVAL 3 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,3,DATE_SUB(CURDATE(),INTERVAL 2 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,3,DATE_SUB(CURDATE(),INTERVAL 1 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,4,DATE_SUB(CURDATE(),INTERVAL 6 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,4,DATE_SUB(CURDATE(),INTERVAL 5 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,4,DATE_SUB(CURDATE(),INTERVAL 4 DAY),'ABSENT', 'MANUAL',          NOW(),NOW()),
(1,4,DATE_SUB(CURDATE(),INTERVAL 3 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,4,DATE_SUB(CURDATE(),INTERVAL 2 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,4,DATE_SUB(CURDATE(),INTERVAL 1 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,5,DATE_SUB(CURDATE(),INTERVAL 6 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,5,DATE_SUB(CURDATE(),INTERVAL 5 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,5,DATE_SUB(CURDATE(),INTERVAL 4 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,5,DATE_SUB(CURDATE(),INTERVAL 3 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,5,DATE_SUB(CURDATE(),INTERVAL 2 DAY),'ABSENT', 'MANUAL',          NOW(),NOW()),
(1,5,DATE_SUB(CURDATE(),INTERVAL 1 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,6,DATE_SUB(CURDATE(),INTERVAL 6 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,6,DATE_SUB(CURDATE(),INTERVAL 5 DAY),'ABSENT', 'MANUAL',          NOW(),NOW()),
(1,6,DATE_SUB(CURDATE(),INTERVAL 4 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,6,DATE_SUB(CURDATE(),INTERVAL 3 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,6,DATE_SUB(CURDATE(),INTERVAL 2 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,6,DATE_SUB(CURDATE(),INTERVAL 1 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,7,DATE_SUB(CURDATE(),INTERVAL 6 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,7,DATE_SUB(CURDATE(),INTERVAL 5 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,7,DATE_SUB(CURDATE(),INTERVAL 4 DAY),'ABSENT', 'MANUAL',          NOW(),NOW()),
(1,7,DATE_SUB(CURDATE(),INTERVAL 3 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,7,DATE_SUB(CURDATE(),INTERVAL 2 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,7,DATE_SUB(CURDATE(),INTERVAL 1 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,8,DATE_SUB(CURDATE(),INTERVAL 5 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,8,DATE_SUB(CURDATE(),INTERVAL 4 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,8,DATE_SUB(CURDATE(),INTERVAL 3 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,8,DATE_SUB(CURDATE(),INTERVAL 2 DAY),'ABSENT', 'MANUAL',          NOW(),NOW()),
(1,8,DATE_SUB(CURDATE(),INTERVAL 1 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,9,DATE_SUB(CURDATE(),INTERVAL 5 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,9,DATE_SUB(CURDATE(),INTERVAL 4 DAY),'ABSENT', 'MANUAL',          NOW(),NOW()),
(1,9,DATE_SUB(CURDATE(),INTERVAL 3 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,9,DATE_SUB(CURDATE(),INTERVAL 2 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW()),
(1,9,DATE_SUB(CURDATE(),INTERVAL 1 DAY),'PRESENT','FACE_RECOGNITION',NOW(),NOW());

-- Sample grades
INSERT INTO grades (class_id, student_id, assessment_name, marks_obtained, max_marks, grade_letter, submitted_at) VALUES
(1,1,'Mid-Term Exam', 85,100,'A', NOW()),
(1,1,'Assignment 1',  92,100,'A+',NOW()),
(1,1,'Lab Test 1',    78,100,'B+',NOW()),
(1,2,'Mid-Term Exam', 72,100,'B', NOW()),
(1,2,'Assignment 1',  68,100,'C+',NOW()),
(1,3,'Mid-Term Exam', 90,100,'A+',NOW()),
(1,3,'Assignment 1',  88,100,'A', NOW()),
(1,4,'Mid-Term Exam', 76,100,'B+',NOW()),
(1,4,'Assignment 1',  80,100,'A', NOW()),
(1,5,'Mid-Term Exam', 91,100,'A+',NOW()),
(1,6,'Mid-Term Exam', 83,100,'A', NOW()),
(1,7,'Mid-Term Exam', 79,100,'B+',NOW()),
(1,8,'Mid-Term Exam', 74,100,'B', NOW()),
(1,9,'Mid-Term Exam', 88,100,'A', NOW());

-- 5. Final summary
SELECT '=============================' AS '';
SELECT '  DATABASE SETUP COMPLETE!  ' AS '';
SELECT '=============================' AS '';
SELECT '' AS '';

SELECT tbl AS 'Table', cnt AS 'Records' FROM (
  SELECT 'users'       AS tbl, COUNT(*) AS cnt FROM users       UNION ALL
  SELECT 'departments',        COUNT(*)         FROM departments UNION ALL
  SELECT 'staff',              COUNT(*)         FROM staff       UNION ALL
  SELECT 'students',           COUNT(*)         FROM students    UNION ALL
  SELECT 'courses',            COUNT(*)         FROM courses     UNION ALL
  SELECT 'classes',            COUNT(*)         FROM classes     UNION ALL
  SELECT 'class_students',     COUNT(*)         FROM class_students UNION ALL
  SELECT 'attendance',         COUNT(*)         FROM attendance  UNION ALL
  SELECT 'grades',             COUNT(*)         FROM grades
) AS summary;

SELECT '' AS '';
SELECT '--- LOGIN CREDENTIALS ---' AS '';
SELECT email AS 'Email', role AS 'Role',
  CASE role
    WHEN 'ADMIN'   THEN 'Admin@123'
    WHEN 'STAFF'   THEN 'Staff@123'
    WHEN 'STUDENT' THEN 'Student@123'
  END AS 'Password'
FROM users ORDER BY role, email;

-- ─────────────────────────────────────────────────────────────────────────────
-- TIMETABLE TABLE — matches the uploaded timetable image
-- Periods 1-7, Days 1-5, with time slots and subject/staff info
-- ─────────────────────────────────────────────────────────────────────────────

DROP TABLE IF EXISTS timetable;
CREATE TABLE timetable (
  id          BIGINT       NOT NULL AUTO_INCREMENT,
  day_number  TINYINT      NOT NULL COMMENT '1=Mon 2=Tue 3=Wed 4=Thu 5=Fri',
  day_name    VARCHAR(10)  NOT NULL,
  period      TINYINT      NOT NULL COMMENT '1-7',
  time_start  VARCHAR(12)  NOT NULL,
  time_end    VARCHAR(12)  NOT NULL,
  subject_code VARCHAR(20) DEFAULT NULL,
  subject_name VARCHAR(100) DEFAULT NULL,
  staff_code  VARCHAR(10)  DEFAULT NULL,
  is_break    TINYINT(1)   DEFAULT 0 COMMENT '1 if this slot is a break',
  break_label VARCHAR(30)  DEFAULT NULL,
  created_at  DATETIME     DEFAULT NOW(),
  PRIMARY KEY (id),
  KEY idx_day_period (day_number, period)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Time slot definitions (same for all days)
-- Period 1: 9.00 – 9.50
-- Period 2: 9.51 – 10.35
-- Break:    10.36 – 10.55
-- Period 3: 10.56 – 11.40
-- Period 4: 11.41 – 12.25
-- Lunch:    12.26 – 1.00
-- Period 5: 1.01  – 1.45
-- Period 6: 1.46  – 2.30
-- Period 7: 2.31  – 3.15

INSERT INTO timetable
  (day_number, day_name, period, time_start, time_end, subject_code, subject_name, staff_code, is_break, break_label)
VALUES
-- ── DAY 1 (Monday) ──────────────────────────────────────────────────────────
(1,'Monday',1, '9:00 AM', '9:50 AM',  NULL,          'Mini Project',          'SSJ',  0, NULL),
(1,'Monday',2, '9:51 AM', '10:35 AM', NULL,           NULL,                    NULL,  0, NULL),
(1,'Monday',0, '10:36 AM','10:55 AM', NULL,            NULL,                   NULL,  1, 'BREAK'),
(1,'Monday',3, '10:56 AM','11:40 AM', '23CS601-CCS',  'Computer Communication Systems','AAP',0,NULL),
(1,'Monday',4, '11:41 AM','12:25 PM', '23PIT02-AD',   'Application Development','SSJ', 0, NULL),
(1,'Monday',0, '12:26 PM','1:00 PM',  NULL,            NULL,                   NULL,  1, 'LUNCH BREAK'),
(1,'Monday',5, '1:01 PM', '1:45 PM',  'LIBRARY',       'Library',             'AAP',  0, NULL),
(1,'Monday',6, '1:46 PM', '2:30 PM',  '23CS903-ESIOT','Embedded Systems & IoT','SMV',  0, NULL),
(1,'Monday',7, '2:31 PM', '3:15 PM',  '23CS602-IP',   'Image Processing',     'BMD',  0, NULL),

-- ── DAY 2 (Tuesday) ─────────────────────────────────────────────────────────
(2,'Tuesday',1,'9:00 AM', '9:50 AM',  '23CS602-IP',   'Image Processing',     'BMD',  0, NULL),
(2,'Tuesday',2,'9:51 AM', '10:35 AM', NULL,             NULL,                  NULL,  0, NULL),
(2,'Tuesday',0,'10:36 AM','10:55 AM', NULL,              NULL,                 NULL,  1, 'BREAK'),
(2,'Tuesday',3,'10:56 AM','11:40 AM', '23OHS02-PRW',  'Professional Writing', 'AMS',  0, NULL),
(2,'Tuesday',4,'11:41 AM','12:25 PM', '23PIT02-AD',   'Application Development','SSJ',0, NULL),
(2,'Tuesday',0,'12:26 PM','1:00 PM',  NULL,              NULL,                 NULL,  1, 'LUNCH BREAK'),
(2,'Tuesday',5,'1:01 PM', '1:45 PM',  '23CS601-CCS',  'Computer Communication Systems','AAP',0,NULL),
(2,'Tuesday',6,'1:46 PM', '2:30 PM',  '23PIT04-UIUX', 'UI/UX Design',        'MAI',  0, NULL),
(2,'Tuesday',7,'2:31 PM', '3:15 PM',  '23CS903-ESIOT','Embedded Systems & IoT','SMV', 0, NULL),

-- ── DAY 3 (Wednesday) ───────────────────────────────────────────────────────
(3,'Wednesday',1,'9:00 AM','9:50 AM', '23CS601-CCS',  'Computer Communication Systems','AAP',0,NULL),
(3,'Wednesday',2,'9:51 AM','10:35 AM','23OHS02-PRW',  'Professional Writing', 'AMS',  0, NULL),
(3,'Wednesday',0,'10:36 AM','10:55 AM',NULL,             NULL,                 NULL,  1, 'BREAK'),
(3,'Wednesday',3,'10:56 AM','11:40 AM','23PIT04-UIUX','UI/UX Design',         'MAI',  0, NULL),
(3,'Wednesday',4,'11:41 AM','12:25 PM',NULL,             NULL,                 NULL,  0, NULL),
(3,'Wednesday',0,'12:26 PM','1:00 PM', NULL,              NULL,                NULL,  1, 'LUNCH BREAK'),
(3,'Wednesday',5,'1:01 PM','1:45 PM',  '23PIT02-AD',  'Application Development','SSJ',0,NULL),
(3,'Wednesday',6,'1:46 PM','2:30 PM',  '23CS602-IP',  'Image Processing',     'BMD',  0, NULL),
(3,'Wednesday',7,'2:31 PM','3:15 PM',  '23PIT04-UIUX','UI/UX Design',         'MAI',  0, NULL),

-- ── DAY 4 (Thursday) ────────────────────────────────────────────────────────
(4,'Thursday',1,'9:00 AM','9:50 AM',  NULL,            'Mini Project',         'AJA',  0, NULL),
(4,'Thursday',2,'9:51 AM','10:35 AM', NULL,              NULL,                  NULL,  0, NULL),
(4,'Thursday',0,'10:36 AM','10:55 AM',NULL,               NULL,                 NULL,  1, 'BREAK'),
(4,'Thursday',3,'10:56 AM','11:40 AM','23CS602-IP',    'Image Processing',     'BMD',  0, NULL),
(4,'Thursday',4,'11:41 AM','12:25 PM','23OHS02-PRW',   'Professional Writing', 'AMS',  0, NULL),
(4,'Thursday',0,'12:26 PM','1:00 PM', NULL,               NULL,                NULL,  1, 'LUNCH BREAK'),
(4,'Thursday',5,'1:01 PM','1:45 PM',  '23CS601-CCS',   'Computer Communication Systems','AAP',0,NULL),
(4,'Thursday',6,'1:46 PM','2:30 PM',  '23PIT04-UIUX',  'UI/UX Design',       'MAI',  0, NULL),
(4,'Thursday',7,'2:31 PM','3:15 PM',  '23CS903-ESIOT', 'Embedded Systems & IoT','SMV',0, NULL),

-- ── DAY 5 (Friday) ──────────────────────────────────────────────────────────
(5,'Friday',1,'9:00 AM','9:50 AM',    '23PIT02-AD',    'Application Development','SSJ',0,NULL),
(5,'Friday',2,'9:51 AM','10:35 AM',   NULL,              NULL,                  NULL,  0, NULL),
(5,'Friday',0,'10:36 AM','10:55 AM',  NULL,               NULL,                 NULL,  1, 'BREAK'),
(5,'Friday',3,'10:56 AM','11:40 AM',  'CT',             'Competitive Training', 'PMP',  0, NULL),
(5,'Friday',4,'11:41 AM','12:25 PM',  '23CS601-CCS',   'Computer Communication Systems','AAP',0,NULL),
(5,'Friday',0,'12:26 PM','1:00 PM',   NULL,               NULL,                NULL,  1, 'LUNCH BREAK'),
(5,'Friday',5,'1:01 PM','1:45 PM',    '23CS903-ESIOT', 'Embedded Systems & IoT','SMV',0,NULL),
(5,'Friday',6,'1:46 PM','2:30 PM',    NULL,               NULL,                NULL,  0, NULL),
(5,'Friday',7,'2:31 PM','3:15 PM',    NULL,               'MENTOR MEETING',   'RJP,AAP',0,NULL);

