package com.attendance.controller;

import com.attendance.dto.ApiResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Receives anti-spoofing alerts from the Python face engine.
 * Stores them in memory so the Staff dashboard can poll /api/spoof-alert/list.
 * No JWT required on POST (Python engine calls this directly).
 */
@Slf4j
@RestController
@RequestMapping("/api/spoof-alert")
@CrossOrigin(origins = "*")
public class SpoofAlertController {

    // In-memory store — cleared on app restart (good enough for a session)
    private final List<Map<String, String>> alerts = new CopyOnWriteArrayList<>();

    /** Python engine posts here when a spoof is detected */
    @PostMapping
    public ResponseEntity<ApiResponse<String>> receive(@RequestBody Map<String, String> body) {
        String name     = body.getOrDefault("studentName",  "Unknown");
        String classId  = body.getOrDefault("classId",      "?");
        String time     = body.getOrDefault("detectedAt",   LocalDateTime.now().toString());
        String snapshot = body.getOrDefault("snapshotPath", "");

        Map<String, String> alert = Map.of(
            "name",     name,
            "classId",  classId,
            "time",     time,
            "snapshot", snapshot
        );
        alerts.add(alert);

        log.warn("SPOOF ALERT: student='{}' class={} at={} snap={}", name, classId, time, snapshot);
        return ResponseEntity.ok(ApiResponse.ok("Alert recorded", "OK"));
    }

    /** Staff dashboard polls this to show live cheat alerts */
    @GetMapping("/list")
    public ResponseEntity<ApiResponse<List<Map<String, String>>>> list(
            @RequestParam(defaultValue = "0") int sinceIndex) {
        List<Map<String, String>> slice = sinceIndex < alerts.size()
            ? new ArrayList<>(alerts.subList(sinceIndex, alerts.size()))
            : new ArrayList<>();
        return ResponseEntity.ok(ApiResponse.ok(slice, "OK"));
    }

    /** Clear all alerts (optional admin action) */
    @DeleteMapping("/clear")
    public ResponseEntity<ApiResponse<String>> clear() {
        alerts.clear();
        return ResponseEntity.ok(ApiResponse.ok("Cleared", "OK"));
    }
}
