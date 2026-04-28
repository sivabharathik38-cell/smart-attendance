package com.attendance.service;

import com.attendance.dto.LeaveDtos.*;
import com.attendance.entity.*;
import com.attendance.exception.ResourceNotFoundException;
import com.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class LeaveService {

    private final LeaveRequestRepository leaveRepo;
    private final StudentRepository      studentRepo;
    private final StaffRepository        staffRepo;
    private final UserRepository         userRepo;

    @Transactional
    public LeaveResponse submit(LeaveRequestDto req) {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        Student s = studentRepo.findByUserId(
                userRepo.findByEmail(email).orElseThrow().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Student profile not found"));

        LeaveRequest lr = LeaveRequest.builder()
                .student(s)
                .fromDate(req.getFromDate())
                .toDate(req.getToDate())
                .reason(req.getReason())
                .build();
        return toDto(leaveRepo.save(lr));
    }

    public List<LeaveResponse> list(String status) {
        LeaveRequest.LeaveStatus st = LeaveRequest.LeaveStatus.valueOf(status.toUpperCase());
        return leaveRepo.findByStatus(st).stream().map(this::toDto).toList();
    }

    public List<LeaveResponse> myRequests() {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        Student s = studentRepo.findByUserId(
                userRepo.findByEmail(email).orElseThrow().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Student profile not found"));
        return leaveRepo.findByStudentIdOrderByCreatedAtDesc(s.getId())
                .stream().map(this::toDto).toList();
    }

    @Transactional
    public LeaveResponse approve(Long id) {
        LeaveRequest lr = findOrThrow(id);
        lr.setStatus(LeaveRequest.LeaveStatus.APPROVED);
        lr.setReviewedAt(LocalDateTime.now());
        lr.setReviewedBy(currentStaff());
        return toDto(leaveRepo.save(lr));
    }

    @Transactional
    public LeaveResponse reject(Long id, String reason) {
        LeaveRequest lr = findOrThrow(id);
        lr.setStatus(LeaveRequest.LeaveStatus.REJECTED);
        lr.setReviewedAt(LocalDateTime.now());
        lr.setReviewedBy(currentStaff());
        return toDto(leaveRepo.save(lr));
    }

    private LeaveRequest findOrThrow(Long id) {
        return leaveRepo.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Leave request not found: " + id));
    }

    private Staff currentStaff() {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        return staffRepo.findByUserId(
                userRepo.findByEmail(email).orElseThrow().getId()).orElse(null);
    }

    private LeaveResponse toDto(LeaveRequest lr) {
        return LeaveResponse.builder()
                .id(lr.getId())
                .studentName(lr.getStudent().getFullName())
                .fromDate(lr.getFromDate())
                .toDate(lr.getToDate())
                .reason(lr.getReason())
                .status(lr.getStatus().name())
                .reviewedBy(lr.getReviewedBy() != null
                        ? lr.getReviewedBy().getFirstName() + " " + lr.getReviewedBy().getLastName()
                        : null)
                .reviewedAt(lr.getReviewedAt())
                .createdAt(lr.getCreatedAt())
                .build();
    }
}
