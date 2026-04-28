package com.attendance.controller;

import com.attendance.dto.AdminDtos.*;
import com.attendance.dto.ApiResponse;
import com.attendance.dto.AttendanceDtos.DashboardStats;
import com.attendance.service.AdminService;
import com.attendance.service.ReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final AdminService  adminService;
    private final ReportService reportService;

    @GetMapping("/dashboard")
    public ResponseEntity<ApiResponse<DashboardStats>> dashboard() {
        return ResponseEntity.ok(
                ApiResponse.ok(adminService.dashboardStats(), "OK"));
    }

    @GetMapping("/audit-logs")
    public ResponseEntity<ApiResponse<List<AuditLogResponse>>> auditLogs(
            @RequestParam(defaultValue = "0")  int page,
            @RequestParam(defaultValue = "50") int size) {
        return ResponseEntity.ok(adminService.auditLogs(page, size));
    }

    @GetMapping("/settings")
    public ResponseEntity<ApiResponse<SystemSettingsDto>> settings() {
        return ResponseEntity.ok(
                ApiResponse.ok(adminService.getSettings(), "OK"));
    }

    @PutMapping("/settings")
    public ResponseEntity<ApiResponse<SystemSettingsDto>> updateSettings(
            @RequestBody SystemSettingsDto settings) {
        return ResponseEntity.ok(
                ApiResponse.ok(adminService.updateSettings(settings), "Settings updated"));
    }

    @GetMapping("/reports/attendance")
    public ResponseEntity<byte[]> exportAttendance(
            @RequestParam Long classId,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "xlsx") String format) {
        return reportService.attendanceReport(classId, from, to, format);
    }
}
