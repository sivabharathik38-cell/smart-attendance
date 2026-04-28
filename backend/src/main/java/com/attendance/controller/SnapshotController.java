package com.attendance.controller;

import com.attendance.dto.AdminDtos.SnapshotResponse;
import com.attendance.dto.ApiResponse;
import com.attendance.service.SnapshotService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/snapshots")
@RequiredArgsConstructor
public class SnapshotController {

    private final SnapshotService snapshotService;

    @GetMapping
    @PreAuthorize("hasAnyRole('STAFF','ADMIN')")
    public ResponseEntity<ApiResponse<List<SnapshotResponse>>> list(
            @RequestParam(required = false) String name,
            @RequestParam(defaultValue = "0") int page) {
        return ResponseEntity.ok(
                ApiResponse.ok(snapshotService.list(name, page), "OK"));
    }

    @GetMapping("/{filename:.+}")
    @PreAuthorize("hasAnyRole('STAFF','ADMIN')")
    public ResponseEntity<byte[]> serve(@PathVariable String filename) {
        return snapshotService.serve(filename);
    }
}
