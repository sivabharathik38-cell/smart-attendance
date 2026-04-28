package com.attendance.repository;

import com.attendance.entity.Grade;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface GradeRepository extends JpaRepository<Grade, Long> {
    List<Grade> findByClassSectionIdAndStudentId(Long classId, Long studentId);
    List<Grade> findByStudentId(Long studentId);
    List<Grade> findByClassSectionId(Long classId);

    @Query("SELECT AVG(g.marksObtained / g.maxMarks * 100) FROM Grade g WHERE g.student.id = :studentId")
    Double avgPercentageByStudentId(@Param("studentId") Long studentId);
}
