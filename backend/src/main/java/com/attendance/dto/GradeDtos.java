package com.attendance.dto;

import jakarta.validation.constraints.*;
import lombok.*;
import java.time.LocalDateTime;
import java.util.List;

public class GradeDtos {

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class CreateGradeRequest {
        @NotNull private Long   classId;
        @NotNull private Long   studentId;
        @NotBlank private String assessmentName;
        @NotNull @Min(0) private Double marksObtained;
        @NotNull @Min(1) private Double maxMarks;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class UpdateGradeRequest {
        private Double marksObtained;
        private Double maxMarks;
    }

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class GradeResponse {
        private Long          id;
        private String        assessmentName;
        private Double        marksObtained;
        private Double        maxMarks;
        private String        gradeLetter;
        private Double        percentage;
        private LocalDateTime submittedAt;
    }

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class GradeSummary {
        private Long   studentId;
        private double averagePercentage;
        private String gradeLetter;
        private int    totalAssessments;
        private List<GradeResponse> grades;
    }
}
