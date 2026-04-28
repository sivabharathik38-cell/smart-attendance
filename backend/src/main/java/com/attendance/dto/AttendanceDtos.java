package com.attendance.dto;

import jakarta.validation.constraints.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public class AttendanceDtos {

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class MarkAttendanceRequest {
        private String  studentName;
        private Integer classId;
        private String  markedAt;
        private String  method;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class ManualAttendanceRequest {
        @NotNull private Long      studentId;
        @NotNull private Long      classId;
        private LocalDate  date;
        private String     status;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class BulkAttendanceRequest {
        @NotNull  private Long classId;
        @NotNull  private LocalDate date;
        @NotEmpty private List<Entry> entries;

        @Getter @Setter @NoArgsConstructor @AllArgsConstructor
        public static class Entry {
            @NotNull private Long   studentId;
            @NotNull private String status;
        }
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class UpdateAttendanceRequest {
        @NotBlank private String status;
    }

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class AttendanceResponse {
        private Long          id;
        private Long          studentId;
        private String        studentName;
        private String        studentCode;
        private LocalDate     attendanceDate;
        private String        status;
        private String        method;
        private LocalDateTime markedAt;
    }

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class AttendanceSummary {
        private Long   studentId;
        private String studentName;
        private int    totalClasses;
        private int    presentCount;
        private int    absentCount;
        private int    lateCount;
        private double attendancePercentage;
        private boolean belowThreshold;
    }

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class DashboardStats {
        private int    totalStudents;
        private int    totalStaff;
        private int    totalClasses;
        private int    presentToday;
        private int    absentToday;
        private double todayAttendancePercentage;
        private Map<String, Integer> attendanceByDate;
        private List<AttendanceSummary> lowAttendanceStudents;
    }
}
