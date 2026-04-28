package com.attendance.service;

import com.attendance.dto.GradeDtos.*;
import com.attendance.entity.*;
import com.attendance.exception.ResourceNotFoundException;
import com.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class GradeService {

    private final GradeRepository        gradeRepo;
    private final StudentRepository      studentRepo;
    private final ClassSectionRepository classRepo;

    @Transactional
    public GradeResponse create(CreateGradeRequest req) {
        Student      s   = studentRepo.findById(req.getStudentId())
                .orElseThrow(() -> new ResourceNotFoundException("Student not found"));
        ClassSection cls = classRepo.findById(req.getClassId())
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));

        Grade grade = Grade.builder()
                .student(s)
                .classSection(cls)
                .assessmentName(req.getAssessmentName())
                .marksObtained(req.getMarksObtained())
                .maxMarks(req.getMaxMarks())
                .gradeLetter(computeLetter(req.getMarksObtained(), req.getMaxMarks()))
                .build();
        return toDto(gradeRepo.save(grade));
    }

    public List<GradeResponse> list(Long classId, Long studentId) {
        if (classId != null && studentId != null)
            return gradeRepo.findByClassSectionIdAndStudentId(classId, studentId)
                    .stream().map(this::toDto).toList();
        if (classId   != null) return gradeRepo.findByClassSectionId(classId).stream().map(this::toDto).toList();
        if (studentId != null) return gradeRepo.findByStudentId(studentId).stream().map(this::toDto).toList();
        return gradeRepo.findAll().stream().map(this::toDto).toList();
    }

    @Transactional
    public GradeResponse update(Long id, UpdateGradeRequest req) {
        Grade g = gradeRepo.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Grade not found: " + id));
        if (req.getMarksObtained() != null) g.setMarksObtained(req.getMarksObtained());
        if (req.getMaxMarks()      != null) g.setMaxMarks(req.getMaxMarks());
        g.setGradeLetter(computeLetter(g.getMarksObtained(), g.getMaxMarks()));
        return toDto(gradeRepo.save(g));
    }

    public GradeSummary summary(Long studentId) {
        List<Grade> grades = gradeRepo.findByStudentId(studentId);
        double avg = grades.isEmpty() ? 0.0
                : grades.stream()
                        .mapToDouble(g -> g.getMarksObtained() / g.getMaxMarks() * 100)
                        .average().orElse(0.0);
        return GradeSummary.builder()
                .studentId(studentId)
                .averagePercentage(Math.round(avg * 10) / 10.0)
                .gradeLetter(computeLetter(avg, 100))
                .totalAssessments(grades.size())
                .grades(grades.stream().map(this::toDto).toList())
                .build();
    }

    private GradeResponse toDto(Grade g) {
        double pct = g.getMaxMarks() > 0 ? g.getMarksObtained() / g.getMaxMarks() * 100 : 0;
        return GradeResponse.builder()
                .id(g.getId())
                .assessmentName(g.getAssessmentName())
                .marksObtained(g.getMarksObtained())
                .maxMarks(g.getMaxMarks())
                .gradeLetter(g.getGradeLetter())
                .percentage(Math.round(pct * 10) / 10.0)
                .submittedAt(g.getSubmittedAt())
                .build();
    }

    private String computeLetter(double marks, double max) {
        double pct = max > 0 ? marks / max * 100 : 0;
        if (pct >= 90) return "A+";
        if (pct >= 80) return "A";
        if (pct >= 70) return "B";
        if (pct >= 60) return "C";
        if (pct >= 50) return "D";
        return "F";
    }
}
