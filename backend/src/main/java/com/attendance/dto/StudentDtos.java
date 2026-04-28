package com.attendance.dto;

import jakarta.validation.constraints.*;
import lombok.*;
import java.time.LocalDate;

public class StudentDtos {

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class CreateStudentRequest {
        @Email @NotBlank
        private String email;
        @NotBlank @Size(min = 8)
        private String password;
        @NotBlank
        private String firstName;
        @NotBlank
        private String lastName;
        @NotBlank
        private String studentCode;
        private LocalDate dateOfBirth;
        private String    phone;
        private Long      departmentId;
        private Integer   enrollmentYear;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class UpdateStudentRequest {
        private String firstName;
        private String lastName;
        private String phone;
    }

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class StudentResponse {
        private Long    id;
        private String  studentCode;
        private String  firstName;
        private String  lastName;
        private String  email;
        private String  phone;
        private String  departmentName;
        private Integer enrollmentYear;
        private Boolean isActive;
        private Double  attendancePercentage;
    }

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class StudentDashboard {
        private Long   studentId;
        private String fullName;
        private double attendancePercentage;
        private String gpa;
        private int    presentCount;
        private int    totalClasses;
    }
}
