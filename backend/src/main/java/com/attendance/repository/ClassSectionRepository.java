package com.attendance.repository;

import com.attendance.entity.ClassSection;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface ClassSectionRepository extends JpaRepository<ClassSection, Long> {
    List<ClassSection> findByStaffId(Long staffId);
    List<ClassSection> findByCourseId(Long courseId);
    List<ClassSection> findByStaffIdAndCourseId(Long staffId, Long courseId);
}
