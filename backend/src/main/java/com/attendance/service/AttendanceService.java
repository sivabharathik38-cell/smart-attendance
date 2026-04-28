package com.attendance.service;

import com.attendance.dto.ApiResponse;
import com.attendance.dto.AttendanceDtos.*;
import com.attendance.entity.*;
import com.attendance.exception.ResourceNotFoundException;
import com.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class AttendanceService {

    private final AttendanceRepository   attRepo;
    private final StudentRepository      studentRepo;
    private final ClassSectionRepository classRepo;

    @Value("${app.attendance.warning-threshold:75}")
    private double warningThreshold;

    /**
     * Called by browser face recognition & Python engine — no auth required.
     * Matches student by full name (case-insensitive, flexible).
     * If class not found, uses first available class.
     */
    @Transactional
    public AttendanceResponse markByEngine(MarkAttendanceRequest req) {
        String rawName = req.getStudentName() != null ? req.getStudentName().trim() : "";
        log.info("Face engine mark request: name='{}' classId={}", rawName, req.getClassId());

        // ── Find student by full name (flexible matching) ──────────────
        Optional<Student> studentOpt = findStudentByName(rawName);

        if (studentOpt.isEmpty()) {
            log.warn("No student matched for name: '{}'", rawName);
            throw new ResourceNotFoundException(
                "Student not found: '" + rawName + "'. " +
                "Make sure the student is registered in the system. " +
                "Expected format: 'FirstName LastName'"
            );
        }

        Student student = studentOpt.get();
        log.info("Matched student: {} (ID {})", student.getFullName(), student.getId());

        // ── Find class — use provided classId or first enrolled class ──
        ClassSection cls = findClass(req.getClassId(), student);

        // ── Check if already marked today ──────────────────────────────
        LocalDate today = LocalDate.now();
        boolean alreadyMarked = attRepo.existsByClassSectionIdAndStudentIdAndAttendanceDate(
                cls.getId(), student.getId(), today);

        if (alreadyMarked) {
            log.info("Already marked today: {} in class {}", student.getFullName(), cls.getId());
            return attRepo.findByClassSectionIdAndAttendanceDate(cls.getId(), today)
                    .stream()
                    .filter(a -> a.getStudent().getId().equals(student.getId()))
                    .findFirst()
                    .map(this::toDto)
                    .orElseGet(() -> buildPresentDto(student, cls, today));
        }

        // ── Mark present ───────────────────────────────────────────────
        Attendance att = Attendance.builder()
                .classSection(cls)
                .student(student)
                .attendanceDate(today)
                .status(Attendance.Status.PRESENT)
                .method(Attendance.Method.FACE_RECOGNITION)
                .markedAt(LocalDateTime.now())
                .build();

        Attendance saved = attRepo.save(att);
        log.info("Attendance marked: {} present in class {} on {}", student.getFullName(), cls.getId(), today);
        return toDto(saved);
    }

    // ── Name matching: try several strategies ──────────────────────────────
    private Optional<Student> findStudentByName(String rawName) {
        if (rawName.isEmpty()) return Optional.empty();
        List<Student> all = studentRepo.findAll();

        // 1. Exact full name match (case-insensitive)
        Optional<Student> match = all.stream()
                .filter(s -> s.getFullName().equalsIgnoreCase(rawName))
                .findFirst();
        if (match.isPresent()) return match;

        // 2. firstName + lastName split
        String[] parts = rawName.split("\\s+", 2);
        if (parts.length == 2) {
            match = all.stream()
                    .filter(s -> s.getFirstName().equalsIgnoreCase(parts[0])
                              && s.getLastName().equalsIgnoreCase(parts[1]))
                    .findFirst();
            if (match.isPresent()) return match;
        }

        // 3. First name only match
        match = all.stream()
                .filter(s -> s.getFirstName().equalsIgnoreCase(parts[0]))
                .findFirst();
        if (match.isPresent()) return match;

        // 4. Contains match (partial name)
        match = all.stream()
                .filter(s -> s.getFullName().toLowerCase().contains(rawName.toLowerCase())
                          || rawName.toLowerCase().contains(s.getFirstName().toLowerCase()))
                .findFirst();
        return match;
    }

    // ── Find class: by ID, or first class student is enrolled in ──────────
    private ClassSection findClass(Integer classIdInt, Student student) {
        if (classIdInt != null) {
            try {
                return classRepo.findById(classIdInt.longValue())
                        .orElseGet(() -> findFirstClassForStudent(student));
            } catch (Exception e) {
                log.warn("Class {} not found, using student's first class", classIdInt);
            }
        }
        return findFirstClassForStudent(student);
    }

    private ClassSection findFirstClassForStudent(Student student) {
        // Try student's enrolled classes first
        List<ClassSection> all = classRepo.findAll();
        return all.stream()
                .filter(c -> c.getStudents().contains(student))
                .findFirst()
                .orElseGet(() -> {
                    // Fallback: first class in DB
                    return all.stream().findFirst()
                            .orElseThrow(() -> new ResourceNotFoundException(
                                "No class sections found. Please create a class first."));
                });
    }

    private AttendanceResponse buildPresentDto(Student s, ClassSection c, LocalDate date) {
        return AttendanceResponse.builder()
                .studentId(s.getId()).studentName(s.getFullName())
                .studentCode(s.getStudentCode()).attendanceDate(date)
                .status("PRESENT").method("FACE_RECOGNITION")
                .markedAt(LocalDateTime.now()).build();
    }

    @Transactional
    public AttendanceResponse markManual(ManualAttendanceRequest req) {
        Student student = studentRepo.findById(req.getStudentId())
                .orElseThrow(() -> new ResourceNotFoundException("Student not found"));
        ClassSection cls = classRepo.findById(req.getClassId())
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));

        LocalDate date = req.getDate() != null ? req.getDate() : LocalDate.now();
        Attendance.Status status = Attendance.Status.valueOf(
                req.getStatus() != null ? req.getStatus().toUpperCase() : "PRESENT");

        Attendance att = Attendance.builder()
                .classSection(cls).student(student)
                .attendanceDate(date).status(status)
                .method(Attendance.Method.MANUAL)
                .markedAt(LocalDateTime.now()).build();

        return toDto(attRepo.save(att));
    }

    @Transactional
    public List<AttendanceResponse> bulkMark(BulkAttendanceRequest req) {
        ClassSection cls = classRepo.findById(req.getClassId())
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));

        return req.getEntries().stream().map(entry -> {
            Student student = studentRepo.findById(entry.getStudentId())
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Student not found: " + entry.getStudentId()));
            Attendance att = Attendance.builder()
                    .classSection(cls).student(student)
                    .attendanceDate(req.getDate())
                    .status(Attendance.Status.valueOf(entry.getStatus().toUpperCase()))
                    .method(Attendance.Method.MANUAL)
                    .markedAt(LocalDateTime.now()).build();
            return toDto(attRepo.save(att));
        }).toList();
    }

    public ApiResponse<List<AttendanceResponse>> list(
            Long classId, Long studentId, LocalDate date, int page, int size) {
        Page<Attendance> pg = attRepo.query(classId, studentId, date,
                PageRequest.of(page, size, Sort.by("attendanceDate").descending()));
        return ApiResponse.<List<AttendanceResponse>>builder()
                .success(true).statusCode(200).message("OK")
                .data(pg.getContent().stream().map(this::toDto).toList())
                .pagination(Map.of(
                        "page", page, "size", size,
                        "totalElements", pg.getTotalElements(),
                        "totalPages", pg.getTotalPages()))
                .build();
    }

    public List<AttendanceSummary> summary(Long classId, LocalDate from, LocalDate to) {
        ClassSection cls = classRepo.findById(classId)
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));

        return cls.getStudents().stream().map(student -> {
            long total   = attRepo.countTotal(student.getId(), classId);
            long present = attRepo.countPresent(student.getId(), classId);
            long absent  = total - present;
            double pct   = total > 0 ? Math.round(present * 1000.0 / total) / 10.0 : 0.0;
            return AttendanceSummary.builder()
                    .studentId(student.getId())
                    .studentName(student.getFullName())
                    .totalClasses((int) total)
                    .presentCount((int) present)
                    .absentCount((int) absent)
                    .attendancePercentage(pct)
                    .belowThreshold(pct < warningThreshold)
                    .build();
        }).toList();
    }

    public List<AttendanceSummary> belowThreshold(Long classId) {
        return summary(classId, null, null).stream()
                .filter(AttendanceSummary::isBelowThreshold)
                .toList();
    }

    @Transactional
    public AttendanceResponse update(Long id, UpdateAttendanceRequest req) {
        Attendance att = attRepo.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Attendance record not found: " + id));
        att.setStatus(Attendance.Status.valueOf(req.getStatus().toUpperCase()));
        return toDto(attRepo.save(att));
    }

    private AttendanceResponse toDto(Attendance a) {
        return AttendanceResponse.builder()
                .id(a.getId())
                .studentId(a.getStudent().getId())
                .studentName(a.getStudent().getFullName())
                .studentCode(a.getStudent().getStudentCode())
                .attendanceDate(a.getAttendanceDate())
                .status(a.getStatus().name())
                .method(a.getMethod().name())
                .markedAt(a.getMarkedAt())
                .build();
    }
}
