package com.attendance.controller;

import com.attendance.dto.ApiResponse;
import com.attendance.dto.ClassDtos.*;
import com.attendance.service.ClassService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/classes")
@RequiredArgsConstructor
public class ClassController {

    private final ClassService classService;

    @GetMapping
    @PreAuthorize("hasAnyRole('STAFF','ADMIN')")
    public ResponseEntity<ApiResponse<List<ClassResponse>>> list(
            @RequestParam(required = false) Long staffId,
            @RequestParam(required = false) Long courseId) {
        return ResponseEntity.ok(
                ApiResponse.ok(classService.list(staffId, courseId), "OK"));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<ClassResponse>> create(
            @Valid @RequestBody CreateClassRequest req) {
        return ResponseEntity.status(201)
                .body(ApiResponse.created(classService.create(req), "Class created"));
    }

    @PostMapping("/{id}/enroll")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> enroll(
            @PathVariable Long id,
            @RequestBody List<Long> studentIds) {
        classService.enrollStudents(id, studentIds);
        return ResponseEntity.ok(ApiResponse.ok(null, "Students enrolled"));
    }

    @DeleteMapping("/{id}/enroll/{studentId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> unenroll(
            @PathVariable Long id,
            @PathVariable Long studentId) {
        classService.unenroll(id, studentId);
        return ResponseEntity.ok(ApiResponse.ok(null, "Student removed"));
    }
}
