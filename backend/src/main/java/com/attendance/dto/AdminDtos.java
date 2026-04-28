package com.attendance.dto;

import lombok.*;
import java.time.LocalDateTime;

public class AdminDtos {

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class AuditLogResponse {
        private Long          id;
        private String        action;
        private String        entity;
        private Long          entityId;
        private String        details;
        private LocalDateTime createdAt;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class SystemSettingsDto {
        private double  attendanceWarningThreshold = 75.0;
        private String  currentAcademicYear        = "2024-2025";
        private String  currentSemester            = "Spring 2025";
        private boolean emailNotificationsEnabled  = true;
    }

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class SnapshotResponse {
        private String filename;
        private String personName;
        private String url;
        private String capturedAt;
    }
}
