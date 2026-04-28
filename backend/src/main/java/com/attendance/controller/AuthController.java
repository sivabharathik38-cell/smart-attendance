package com.attendance.controller;

import com.attendance.dto.ApiResponse;
import com.attendance.dto.AuthDtos.ChangePasswordRequest;
import com.attendance.dto.AuthDtos.LoginRequest;
import com.attendance.dto.AuthDtos.LoginResponse;
import com.attendance.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<LoginResponse>> login(
            @Valid @RequestBody LoginRequest req) {
        return ResponseEntity.ok(
                ApiResponse.ok(authService.login(req), "Login successful"));
    }

    @PostMapping("/password/change")
    public ResponseEntity<ApiResponse<Void>> changePassword(
            @Valid @RequestBody ChangePasswordRequest req) {
        authService.changePassword(req);
        return ResponseEntity.ok(ApiResponse.ok(null, "Password changed successfully"));
    }
}
