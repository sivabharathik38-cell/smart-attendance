package com.attendance.controller;

import com.attendance.dto.ApiResponse;
import com.attendance.dto.LeaveDtos.*;
import com.attendance.service.LeaveService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/leave")
@RequiredArgsConstructor
public class LeaveController {

    private final LeaveService leaveService;

    @PostMapping
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<ApiResponse<LeaveResponse>> submit(
            @Valid @RequestBody LeaveRequestDto req) {
        return ResponseEntity.status(201)
                .body(ApiResponse.created(leaveService.submit(req), "Leave submitted"));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('STAFF','ADMIN')")
    public ResponseEntity<ApiResponse<List<LeaveResponse>>> list(
            @RequestParam(defaultValue = "PENDING") String status) {
        return ResponseEntity.ok(
                ApiResponse.ok(leaveService.list(status), "OK"));
    }

    @GetMapping("/me")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<ApiResponse<List<LeaveResponse>>> myRequests() {
        return ResponseEntity.ok(
                ApiResponse.ok(leaveService.myRequests(), "OK"));
    }

    @PatchMapping("/{id}/approve")
    @PreAuthorize("hasAnyRole('STAFF','ADMIN')")
    public ResponseEntity<ApiResponse<LeaveResponse>> approve(@PathVariable Long id) {
        return ResponseEntity.ok(
                ApiResponse.ok(leaveService.approve(id), "Leave approved"));
    }

    @PatchMapping("/{id}/reject")
    @PreAuthorize("hasAnyRole('STAFF','ADMIN')")
    public ResponseEntity<ApiResponse<LeaveResponse>> reject(
            @PathVariable Long id,
            @RequestParam(required = false) String reason) {
        return ResponseEntity.ok(
                ApiResponse.ok(leaveService.reject(id, reason), "Leave rejected"));
    }
}
