package com.attendance.repository;

import com.attendance.entity.Attendance;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.time.LocalDate;
import java.util.List;

@Repository
public interface AttendanceRepository extends JpaRepository<Attendance, Long> {

    boolean existsByClassSectionIdAndStudentIdAndAttendanceDate(
            Long classId, Long studentId, LocalDate date);

    List<Attendance> findByClassSectionIdAndAttendanceDate(Long classId, LocalDate date);

    @Query("SELECT a FROM Attendance a WHERE " +
           "(:classId IS NULL OR a.classSection.id = :classId) AND " +
           "(:studentId IS NULL OR a.student.id = :studentId) AND " +
           "(:date IS NULL OR a.attendanceDate = :date)")
    Page<Attendance> query(@Param("classId") Long classId,
                           @Param("studentId") Long studentId,
                           @Param("date") LocalDate date,
                           Pageable pageable);

    @Query("SELECT COUNT(a) FROM Attendance a WHERE a.student.id = :studentId " +
           "AND a.classSection.id = :classId AND a.status = 'PRESENT'")
    long countPresent(@Param("studentId") Long studentId, @Param("classId") Long classId);

    @Query("SELECT COUNT(a) FROM Attendance a WHERE a.student.id = :studentId " +
           "AND a.classSection.id = :classId")
    long countTotal(@Param("studentId") Long studentId, @Param("classId") Long classId);

    @Query("SELECT a.attendanceDate, COUNT(a) FROM Attendance a " +
           "WHERE a.status = 'PRESENT' AND a.attendanceDate BETWEEN :from AND :to " +
           "GROUP BY a.attendanceDate ORDER BY a.attendanceDate")
    List<Object[]> countByDateRange(@Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("SELECT COUNT(DISTINCT a.student.id) FROM Attendance a " +
           "WHERE a.attendanceDate = :date AND a.status = 'PRESENT'")
    long countPresentToday(@Param("date") LocalDate date);
}
