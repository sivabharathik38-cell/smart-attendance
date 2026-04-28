package com.attendance.service;

import com.attendance.dto.ClassDtos.*;
import com.attendance.entity.*;
import com.attendance.exception.ResourceNotFoundException;
import com.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ClassService {

    private final ClassSectionRepository classRepo;
    private final CourseRepository       courseRepo;
    private final StaffRepository        staffRepo;
    private final StudentRepository      studentRepo;

    public List<ClassResponse> list(Long staffId, Long courseId) {
        List<ClassSection> sections;
        if (staffId != null && courseId != null)
            sections = classRepo.findByStaffIdAndCourseId(staffId, courseId);
        else if (staffId  != null) sections = classRepo.findByStaffId(staffId);
        else if (courseId != null) sections = classRepo.findByCourseId(courseId);
        else                       sections = classRepo.findAll();
        return sections.stream().map(this::toDto).toList();
    }

    @Transactional
    public ClassResponse create(CreateClassRequest req) {
        Course course = courseRepo.findById(req.getCourseId())
                .orElseThrow(() -> new ResourceNotFoundException("Course not found"));
        Staff  staff  = staffRepo.findById(req.getStaffId())
                .orElseThrow(() -> new ResourceNotFoundException("Staff not found"));

        ClassSection cls = ClassSection.builder()
                .course(course).staff(staff)
                .section(req.getSection())
                .academicYear(req.getAcademicYear())
                .semester(req.getSemester())
                .build();
        return toDto(classRepo.save(cls));
    }

    @Transactional
    public void enrollStudents(Long classId, List<Long> studentIds) {
        ClassSection cls = classRepo.findById(classId)
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));
        studentIds.forEach(sid -> {
            Student s = studentRepo.findById(sid)
                    .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + sid));
            if (!cls.getStudents().contains(s)) cls.getStudents().add(s);
        });
        classRepo.save(cls);
    }

    @Transactional
    public void unenroll(Long classId, Long studentId) {
        ClassSection cls = classRepo.findById(classId)
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));
        cls.getStudents().removeIf(s -> s.getId().equals(studentId));
        classRepo.save(cls);
    }

    private ClassResponse toDto(ClassSection c) {
        return ClassResponse.builder()
                .id(c.getId())
                .courseName(c.getCourse().getName())
                .courseCode(c.getCourse().getCode())
                .staffName(c.getStaff().getFirstName() + " " + c.getStaff().getLastName())
                .section(c.getSection())
                .academicYear(c.getAcademicYear())
                .semester(c.getSemester())
                .enrolledStudents(c.getStudents().size())
                .build();
    }
}
