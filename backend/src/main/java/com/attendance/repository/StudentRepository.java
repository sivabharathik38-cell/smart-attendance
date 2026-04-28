package com.attendance.repository;

import com.attendance.entity.Student;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface StudentRepository extends JpaRepository<Student, Long> {

    Optional<Student> findByUserId(Long userId);

    boolean existsByStudentCode(String studentCode);

    @Query("SELECT s FROM Student s JOIN s.user u " +
           "WHERE (:search IS NULL OR LOWER(s.firstName) LIKE LOWER(CONCAT('%',:search,'%')) " +
           "OR LOWER(s.lastName) LIKE LOWER(CONCAT('%',:search,'%')) " +
           "OR LOWER(u.email) LIKE LOWER(CONCAT('%',:search,'%'))) " +
           "AND (:deptId IS NULL OR s.department.id = :deptId)")
    Page<Student> search(@Param("search") String search,
                         @Param("deptId") Long deptId,
                         Pageable pageable);

    @Query("SELECT s FROM Student s JOIN ClassSection cs ON s MEMBER OF cs.students WHERE cs.id = :classId")
    List<Student> findByClassId(@Param("classId") Long classId);
}
