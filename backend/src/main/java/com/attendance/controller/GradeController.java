package com.attendance.controller;

import com.attendance.dto.ApiResponse;
import com.attendance.dto.GradeDtos.*;
import com.attendance.service.GradeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/grades")
@RequiredArgsConstructor
public class GradeController {

    private final GradeService gradeService;

    @PostMapping
    @PreAuthorize("hasAnyRole('STAFF','ADMIN')")
    public ResponseEntity<ApiResponse<GradeResponse>> create(
            @Valid @RequestBody CreateGradeRequest req) {
        return ResponseEntity.status(201)
                .body(ApiResponse.created(gradeService.create(req), "Grade saved"));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('STAFF','ADMIN','STUDENT')")
    public ResponseEntity<ApiResponse<List<GradeResponse>>> list(
            @RequestParam(required = false) Long classId,
            @RequestParam(required = false) Long studentId) {
        return ResponseEntity.ok(
                ApiResponse.ok(gradeService.list(classId, studentId), "OK"));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('STAFF','ADMIN')")
    public ResponseEntity<ApiResponse<GradeResponse>> update(
            @PathVariable Long id,
            @RequestBody UpdateGradeRequest req) {
        return ResponseEntity.ok(
                ApiResponse.ok(gradeService.update(id, req), "Updated"));
    }

    @GetMapping("/student/{studentId}/summary")
    @PreAuthorize("hasAnyRole('STAFF','ADMIN','STUDENT')")
    public ResponseEntity<ApiResponse<GradeSummary>> summary(
            @PathVariable Long studentId) {
        return ResponseEntity.ok(
                ApiResponse.ok(gradeService.summary(studentId), "OK"));
    }
}
