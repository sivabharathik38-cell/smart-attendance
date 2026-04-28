package com.attendance.dto;

import jakarta.validation.constraints.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

public class LeaveDtos {

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class LeaveRequestDto {
        @NotNull  private LocalDate fromDate;
        @NotNull  private LocalDate toDate;
        @NotBlank @Size(max = 500) private String reason;
    }

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class LeaveResponse {
        private Long          id;
        private String        studentName;
        private LocalDate     fromDate;
        private LocalDate     toDate;
        private String        reason;
        private String        status;
        private String        reviewedBy;
        private LocalDateTime reviewedAt;
        private LocalDateTime createdAt;
    }
}
