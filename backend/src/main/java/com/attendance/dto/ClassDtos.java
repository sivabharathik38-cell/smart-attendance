package com.attendance.dto;

import jakarta.validation.constraints.*;
import lombok.*;

public class ClassDtos {

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class CreateClassRequest {
        @NotNull  private Long   courseId;
        @NotNull  private Long   staffId;
        @NotBlank private String section;
        @NotBlank private String academicYear;
        @NotBlank private String semester;
    }

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ClassResponse {
        private Long   id;
        private String courseName;
        private String courseCode;
        private String staffName;
        private String section;
        private String academicYear;
        private String semester;
        private int    enrolledStudents;
    }
}
