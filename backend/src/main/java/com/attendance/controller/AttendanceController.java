package com.attendance.controller;

import com.attendance.dto.ApiResponse;
import com.attendance.dto.AttendanceDtos.*;
import com.attendance.repository.StudentRepository;
import com.attendance.service.AttendanceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/attendance")
@RequiredArgsConstructor
public class AttendanceController {

    private final AttendanceService attendanceService;
    private final StudentRepository studentRepository;

    /** Python face engine posts here — no JWT required */
    @PostMapping("/mark")
    public ResponseEntity<ApiResponse<AttendanceResponse>> markByEngine(
            @RequestBody MarkAttendanceRequest req) {
        return ResponseEntity.status(201)
                .body(ApiResponse.created(attendanceService.markByEngine(req), "Attendance recorded"));
    }

    @PostMapping("/manual")
    @PreAuthorize("hasAnyRole('STAFF','ADMIN')")
    public ResponseEntity<ApiResponse<AttendanceResponse>> markManual(
            @Valid @RequestBody ManualAttendanceRequest req) {
        return ResponseEntity.status(201)
                .body(ApiResponse.created(attendanceService.markManual(req), "Attendance recorded"));
    }

    @PostMapping("/bulk")
    @PreAuthorize("hasAnyRole('STAFF','ADMIN')")
    public ResponseEntity<ApiResponse<List<AttendanceResponse>>> bulkMark(
            @Valid @RequestBody BulkAttendanceRequest req) {
        return ResponseEntity.status(201)
                .body(ApiResponse.created(attendanceService.bulkMark(req), "Bulk attendance saved"));
    }

    /**
     * GET /api/attendance
     * STAFF/ADMIN: free filter by classId, studentId, date
     * STUDENT:     always scoped to their own student record
     */
    @GetMapping
    @PreAuthorize("hasAnyRole('STAFF','ADMIN','STUDENT')")
    public ResponseEntity<ApiResponse<List<AttendanceResponse>>> list(
            @RequestParam(required = false) Long classId,
            @RequestParam(required = false) Long studentId,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(defaultValue = "0")   int page,
            @RequestParam(defaultValue = "200") int size,
            Authentication auth) {

        boolean isStudent = auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_STUDENT"));

        if (isStudent) {
            String email = auth.getName();
            Long sid = studentRepository.findAll().stream()
                    .filter(s -> s.getUser() != null
                              && email.equalsIgnoreCase(s.getUser().getEmail()))
                    .findFirst()
                    .map(s -> s.getId())
                    .orElse(studentId);
            return ResponseEntity.ok(attendanceService.list(classId, sid, date, page, size));
        }

        return ResponseEntity.ok(attendanceService.list(classId, studentId, date, page, size));
    }

    @GetMapping("/summary")
    @PreAuthorize("hasAnyRole('STAFF','ADMIN')")
    public ResponseEntity<ApiResponse<List<AttendanceSummary>>> summary(
            @RequestParam Long classId,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(
                ApiResponse.ok(attendanceService.summary(classId, from, to), "OK"));
    }

    @GetMapping("/warnings")
    @PreAuthorize("hasAnyRole('STAFF','ADMIN')")
    public ResponseEntity<ApiResponse<List<AttendanceSummary>>> warnings(
            @RequestParam Long classId) {
        return ResponseEntity.ok(
                ApiResponse.ok(attendanceService.belowThreshold(classId), "OK"));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('STAFF','ADMIN')")
    public ResponseEntity<ApiResponse<AttendanceResponse>> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateAttendanceRequest req) {
        return ResponseEntity.ok(
                ApiResponse.ok(attendanceService.update(id, req), "Updated"));
    }
}
