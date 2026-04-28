package com.attendance.service;

import com.attendance.dto.AdminDtos.*;
import com.attendance.dto.ApiResponse;
import com.attendance.dto.AttendanceDtos.DashboardStats;
import com.attendance.entity.AuditLog;
import com.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final StudentRepository      studentRepo;
    private final StaffRepository        staffRepo;
    private final ClassSectionRepository classRepo;
    private final AttendanceRepository   attRepo;
    private final AuditLogRepository     auditRepo;

    public DashboardStats dashboardStats() {
        LocalDate today       = LocalDate.now();
        long totalStudents    = studentRepo.count();
        long totalStaff       = staffRepo.count();
        long totalClasses     = classRepo.count();
        long presentToday     = attRepo.countPresentToday(today);
        long absentToday      = Math.max(0, totalStudents - presentToday);
        double pct            = totalStudents > 0
                ? Math.round(presentToday * 1000.0 / totalStudents) / 10.0 : 0.0;

        LocalDate from = today.minusDays(14);
        Map<String, Integer> byDate = new LinkedHashMap<>();
        attRepo.countByDateRange(from, today).forEach(row ->
                byDate.put(row[0].toString(), ((Number) row[1]).intValue()));

        return DashboardStats.builder()
                .totalStudents((int) totalStudents)
                .totalStaff((int) totalStaff)
                .totalClasses((int) totalClasses)
                .presentToday((int) presentToday)
                .absentToday((int) absentToday)
                .todayAttendancePercentage(pct)
                .attendanceByDate(byDate)
                .lowAttendanceStudents(List.of())
                .build();
    }

    public ApiResponse<List<AuditLogResponse>> auditLogs(int page, int size) {
        Page<AuditLog> pg = auditRepo.findAllByOrderByCreatedAtDesc(PageRequest.of(page, size));
        List<AuditLogResponse> data = pg.getContent().stream()
                .map(l -> AuditLogResponse.builder()
                        .id(l.getId())
                        .action(l.getAction())
                        .entity(l.getEntity())
                        .entityId(l.getEntityId())
                        .details(l.getDetails())
                        .createdAt(l.getCreatedAt())
                        .build())
                .toList();
        return ApiResponse.<List<AuditLogResponse>>builder()
                .success(true).statusCode(200).message("OK").data(data).build();
    }

    public SystemSettingsDto getSettings() {
        return new SystemSettingsDto();
    }

    public SystemSettingsDto updateSettings(SystemSettingsDto s) {
        return s;
    }
}
