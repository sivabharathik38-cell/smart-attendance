package com.attendance.service;

import com.attendance.dto.ApiResponse;
import com.attendance.dto.StudentDtos.*;
import com.attendance.entity.Department;
import com.attendance.entity.Student;
import com.attendance.entity.User;
import com.attendance.exception.ConflictException;
import com.attendance.exception.ResourceNotFoundException;
import com.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.*;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class StudentService {

    private final StudentRepository    studentRepo;
    private final UserRepository       userRepo;
    private final DepartmentRepository deptRepo;
    private final GradeRepository      gradeRepo;

    @Value("${app.upload.dir:./uploads/known_faces}")
    private String uploadDir;

    @Value("${app.attendance.warning-threshold:75}")
    private double warningThreshold;

    public ApiResponse<List<StudentResponse>> list(int page, int size, String search, Long deptId) {
        Page<Student> pg = studentRepo.search(
                search, deptId, PageRequest.of(page, size, Sort.by("lastName")));
        List<StudentResponse> data = pg.getContent().stream().map(this::toDto).toList();
        return ApiResponse.<List<StudentResponse>>builder()
                .success(true).statusCode(200).message("OK").data(data)
                .pagination(Map.of(
                        "page", page,
                        "size", size,
                        "totalElements", pg.getTotalElements(),
                        "totalPages", pg.getTotalPages()))
                .build();
    }

    @Transactional
    public StudentResponse create(CreateStudentRequest req) {
        if (userRepo.existsByEmail(req.getEmail()))
            throw new ConflictException("Email already registered");
        if (studentRepo.existsByStudentCode(req.getStudentCode()))
            throw new ConflictException("Student code already exists");

        User user = User.builder()
                .email(req.getEmail())
                .passwordHash(new BCryptPasswordEncoder(12).encode(req.getPassword()))
                .role(User.Role.STUDENT)
                .build();
        userRepo.save(user);

        Department dept = req.getDepartmentId() != null
                ? deptRepo.findById(req.getDepartmentId()).orElse(null) : null;

        Student student = Student.builder()
                .user(user)
                .studentCode(req.getStudentCode())
                .firstName(req.getFirstName())
                .lastName(req.getLastName())
                .dateOfBirth(req.getDateOfBirth())
                .phone(req.getPhone())
                .department(dept)
                .enrollmentYear(req.getEnrollmentYear())
                .build();

        return toDto(studentRepo.save(student));
    }

    public StudentResponse getById(Long id) {
        return toDto(studentRepo.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + id)));
    }

    @Transactional
    public StudentResponse update(Long id, UpdateStudentRequest req) {
        Student s = studentRepo.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + id));
        if (req.getFirstName() != null) s.setFirstName(req.getFirstName());
        if (req.getLastName()  != null) s.setLastName(req.getLastName());
        if (req.getPhone()     != null) s.setPhone(req.getPhone());
        return toDto(studentRepo.save(s));
    }

    @Transactional
    public void toggleStatus(Long id, boolean active) {
        Student s = studentRepo.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + id));
        s.getUser().setIsActive(active);
        studentRepo.save(s);
    }

    public StudentDashboard myDashboard() {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        Student s = studentRepo.findByUserId(
                userRepo.findByEmail(email).orElseThrow().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Student profile not found"));

        Double avgPct = gradeRepo.avgPercentageByStudentId(s.getId());
        return StudentDashboard.builder()
                .studentId(s.getId())
                .fullName(s.getFullName())
                .attendancePercentage(avgPct != null ? Math.round(avgPct * 10) / 10.0 : 0)
                .gpa(calculateGpa(avgPct))
                .build();
    }

    public String uploadFaceImage(Long id, MultipartFile file) {
        Student s = studentRepo.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + id));
        try {
            Path dir    = Paths.get(uploadDir);
            Files.createDirectories(dir);
            String filename = s.getStudentCode() + ".jpg";
            Path   target   = dir.resolve(filename);
            Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
            s.setFaceImagePath(target.toString());
            studentRepo.save(s);
            return target.toString();
        } catch (IOException e) {
            throw new RuntimeException("Could not store face image: " + e.getMessage());
        }
    }

    private StudentResponse toDto(Student s) {
        return StudentResponse.builder()
                .id(s.getId())
                .studentCode(s.getStudentCode())
                .firstName(s.getFirstName())
                .lastName(s.getLastName())
                .email(s.getUser().getEmail())
                .phone(s.getPhone())
                .departmentName(s.getDepartment() != null ? s.getDepartment().getName() : null)
                .enrollmentYear(s.getEnrollmentYear())
                .isActive(s.getUser().getIsActive())
                .build();
    }

    private String calculateGpa(Double avgPct) {
        if (avgPct == null) return "N/A";
        if (avgPct >= 90) return "A+";
        if (avgPct >= 80) return "A";
        if (avgPct >= 70) return "B";
        if (avgPct >= 60) return "C";
        return "F";
    }
}
