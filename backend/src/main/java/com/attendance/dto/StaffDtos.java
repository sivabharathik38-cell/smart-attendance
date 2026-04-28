package com.attendance.dto;

import jakarta.validation.constraints.*;
import lombok.*;

public class StaffDtos {

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class CreateStaffRequest {
        @Email @NotBlank
        private String email;
        @NotBlank @Size(min = 8)
        private String password;
        @NotBlank
        private String firstName;
        @NotBlank
        private String lastName;
        @NotBlank
        private String staffCode;
        private String phone;
        private Long   departmentId;
        private String designation;
    }

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class StaffResponse {
        private Long   id;
        private String staffCode;
        private String firstName;
        private String lastName;
        private String email;
        private String phone;
        private String departmentName;
        private String designation;
    }

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class StaffDashboard {
        private Long   staffId;
        private String fullName;
        private int    totalClasses;
        private int    pendingLeaves;
        private int    presentToday;
    }
}
