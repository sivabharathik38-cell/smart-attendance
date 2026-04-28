package com.attendance.service;

import com.attendance.dto.ApiResponse;
import com.attendance.dto.StaffDtos.*;
import com.attendance.entity.*;
import com.attendance.exception.ConflictException;
import com.attendance.exception.ResourceNotFoundException;
import com.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class StaffService {

    private final StaffRepository        staffRepo;
    private final UserRepository         userRepo;
    private final DepartmentRepository   deptRepo;
    private final LeaveRequestRepository leaveRepo;
    private final ClassSectionRepository classRepo;
    private final PasswordEncoder        passwordEncoder;

    public ApiResponse<List<StaffResponse>> list(int page, int size) {
        Page<Staff> pg = staffRepo.findAll(PageRequest.of(page, size, Sort.by("lastName")));
        return ApiResponse.<List<StaffResponse>>builder()
                .success(true).statusCode(200).message("OK")
                .data(pg.getContent().stream().map(this::toDto).toList())
                .build();
    }

    @Transactional
    public StaffResponse create(CreateStaffRequest req) {
        if (userRepo.existsByEmail(req.getEmail()))
            throw new ConflictException("Email already registered");
        if (staffRepo.existsByStaffCode(req.getStaffCode()))
            throw new ConflictException("Staff code already exists");

        User user = User.builder()
                .email(req.getEmail())
                .passwordHash(passwordEncoder.encode(req.getPassword()))
                .role(User.Role.STAFF)
                .build();
        userRepo.save(user);

        Department dept = req.getDepartmentId() != null
                ? deptRepo.findById(req.getDepartmentId()).orElse(null) : null;

        Staff staff = Staff.builder()
                .user(user)
                .staffCode(req.getStaffCode())
                .firstName(req.getFirstName())
                .lastName(req.getLastName())
                .phone(req.getPhone())
                .department(dept)
                .designation(req.getDesignation())
                .build();
        return toDto(staffRepo.save(staff));
    }

    public StaffResponse getById(Long id) {
        return toDto(staffRepo.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Staff not found: " + id)));
    }

    public StaffDashboard myDashboard() {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        Staff s = staffRepo.findByUserId(
                userRepo.findByEmail(email).orElseThrow().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Staff profile not found"));

        int classes      = classRepo.findByStaffId(s.getId()).size();
        int pendingLeave = leaveRepo.findByStatus(LeaveRequest.LeaveStatus.PENDING).size();

        return StaffDashboard.builder()
                .staffId(s.getId())
                .fullName(s.getFirstName() + " " + s.getLastName())
                .totalClasses(classes)
                .pendingLeaves(pendingLeave)
                .build();
    }

    private StaffResponse toDto(Staff s) {
        return StaffResponse.builder()
                .id(s.getId())
                .staffCode(s.getStaffCode())
                .firstName(s.getFirstName())
                .lastName(s.getLastName())
                .email(s.getUser().getEmail())
                .phone(s.getPhone())
                .departmentName(s.getDepartment() != null ? s.getDepartment().getName() : null)
                .designation(s.getDesignation())
                .build();
    }
}
