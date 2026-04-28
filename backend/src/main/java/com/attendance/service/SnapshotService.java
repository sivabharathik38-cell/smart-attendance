package com.attendance.service;

import com.attendance.dto.AdminDtos.SnapshotResponse;
import com.attendance.exception.ResourceNotFoundException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.*;
import java.util.Comparator;
import java.util.List;

@Service
public class SnapshotService {

    @Value("${app.snapshot.dir:./uploads/snapshots}")
    private String snapshotDir;

    public List<SnapshotResponse> list(String name, int page) {
        Path dir = Paths.get(snapshotDir);
        if (!Files.exists(dir)) return List.of();
        try {
            return Files.list(dir)
                    .filter(p -> p.toString().endsWith(".jpg"))
                    .filter(p -> name == null
                            || p.getFileName().toString().toLowerCase().contains(name.toLowerCase()))
                    .sorted(Comparator.reverseOrder())
                    .skip((long) page * 20)
                    .limit(20)
                    .map(p -> {
                        String fname = p.getFileName().toString();
                        String pName = fname.contains("_")
                                ? fname.substring(0, fname.lastIndexOf('_')) : fname;
                        return SnapshotResponse.builder()
                                .filename(fname)
                                .personName(pName)
                                .url("/api/snapshots/" + fname)
                                .build();
                    })
                    .toList();
        } catch (IOException e) {
            return List.of();
        }
    }

    public ResponseEntity<byte[]> serve(String filename) {
        Path file = Paths.get(snapshotDir).resolve(filename);
        if (!Files.exists(file))
            throw new ResourceNotFoundException("Snapshot not found: " + filename);
        try {
            byte[] bytes = Files.readAllBytes(file);
            return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).body(bytes);
        } catch (IOException e) {
            throw new RuntimeException("Could not read snapshot");
        }
    }
}
