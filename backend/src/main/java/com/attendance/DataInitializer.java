package com.attendance;

import com.attendance.entity.*;
import com.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Runs once on startup.
 * Creates demo accounts if they don't already exist.
 * Passwords are encoded at runtime by Spring's BCryptPasswordEncoder —
 * this guarantees correct hashes regardless of BCrypt cost factor.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final UserRepository         userRepo;
    private final StudentRepository      studentRepo;
    private final StaffRepository        staffRepo;
    private final DepartmentRepository   deptRepo;
    private final CourseRepository       courseRepo;
    private final ClassSectionRepository classRepo;
    private final PasswordEncoder        passwordEncoder;

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepo.existsByEmail("admin@attendance.edu")) {
            log.info("Demo data already exists — skipping initialization.");
            return;
        }

        log.info("=== Initializing demo data ===");

        // ── Departments ───────────────────────────────────────────────
        Department cs = saveDept("Computer Science",        "CS");
        Department ec = saveDept("Electronics & Comm.",     "EC");
        Department me = saveDept("Mechanical Engineering",  "ME");
        Department ba = saveDept("Business Administration", "BA");

        // ── Admin user ────────────────────────────────────────────────
        saveUser("admin@attendance.edu", "Admin@123", User.Role.ADMIN);
        log.info("Created admin:   admin@attendance.edu / Admin@123");

        // ── Staff users ───────────────────────────────────────────────
        User staffUser1 = saveUser("staff1@attendance.edu", "Staff@123", User.Role.STAFF);
        User staffUser2 = saveUser("staff2@attendance.edu", "Staff@123", User.Role.STAFF);

        Staff staff1 = Staff.builder()
                .user(staffUser1).staffCode("STF001")
                .firstName("Rajesh").lastName("Kumar")
                .department(cs).designation("Assistant Professor")
                .createdAt(LocalDateTime.now()).build();
        staffRepo.save(staff1);

        Staff staff2 = Staff.builder()
                .user(staffUser2).staffCode("STF002")
                .firstName("Priya").lastName("Sharma")
                .department(cs).designation("Lecturer")
                .createdAt(LocalDateTime.now()).build();
        staffRepo.save(staff2);

        log.info("Created staff:   staff1@attendance.edu / Staff@123");

        // ── Student users ─────────────────────────────────────────────
        User aliceUser   = saveUser("alice@attendance.edu",   "Student@123", User.Role.STUDENT);
        User bobUser     = saveUser("bob@attendance.edu",     "Student@123", User.Role.STUDENT);
        User charlieUser = saveUser("charlie@attendance.edu", "Student@123", User.Role.STUDENT);

        Student alice = Student.builder()
                .user(aliceUser).studentCode("STU2024001")
                .firstName("Alice").lastName("Johnson")
                .department(cs).enrollmentYear(2024)
                .createdAt(LocalDateTime.now()).build();
        studentRepo.save(alice);

        Student bob = Student.builder()
                .user(bobUser).studentCode("STU2024002")
                .firstName("Bob").lastName("Smith")
                .department(cs).enrollmentYear(2024)
                .createdAt(LocalDateTime.now()).build();
        studentRepo.save(bob);

        Student charlie = Student.builder()
                .user(charlieUser).studentCode("STU2024003")
                .firstName("Charlie").lastName("Brown")
                .department(cs).enrollmentYear(2024)
                .createdAt(LocalDateTime.now()).build();
        studentRepo.save(charlie);

        log.info("Created students: alice@attendance.edu / Student@123");

        // ── Courses ───────────────────────────────────────────────────
        Course dsa = saveCourse("CS301", "Data Structures & Algorithms", 4, cs);
        Course dbms = saveCourse("CS302", "Database Management Systems",  4, cs);
        Course web  = saveCourse("CS303", "Web Technologies",             3, cs);

        // ── Classes ───────────────────────────────────────────────────
        ClassSection class1 = ClassSection.builder()
                .course(dsa).staff(staff1).section("A")
                .academicYear("2024-2025").semester("Spring 2025").build();
        classRepo.save(class1);

        ClassSection class2 = ClassSection.builder()
                .course(dbms).staff(staff1).section("A")
                .academicYear("2024-2025").semester("Spring 2025").build();
        classRepo.save(class2);

        ClassSection class3 = ClassSection.builder()
                .course(web).staff(staff2).section("A")
                .academicYear("2024-2025").semester("Spring 2025").build();
        classRepo.save(class3);

        // ── Enroll students ───────────────────────────────────────────
        List<Student> allStudents = List.of(alice, bob, charlie);
        for (ClassSection cls : List.of(class1, class2, class3)) {
            cls.getStudents().addAll(allStudents);
            classRepo.save(cls);
        }

        log.info("=== Demo data initialized successfully ===");
        log.info("Login at http://localhost:3000");
        log.info("  Admin:   admin@attendance.edu   / Admin@123");
        log.info("  Staff:   staff1@attendance.edu  / Staff@123");
        log.info("  Student: alice@attendance.edu   / Student@123");
    }

    // ── Helpers ───────────────────────────────────────────────────────

    private User saveUser(String email, String rawPassword, User.Role role) {
        User user = User.builder()
                .email(email)
                .passwordHash(passwordEncoder.encode(rawPassword))
                .role(role)
                .isActive(true)
                .createdAt(LocalDateTime.now())
                .build();
        return userRepo.save(user);
    }

    private Department saveDept(String name, String code) {
        Department dept = Department.builder()
                .name(name).code(code)
                .createdAt(LocalDateTime.now()).build();
        return deptRepo.save(dept);
    }

    private Course saveCourse(String code, String name, int credits, Department dept) {
        Course course = Course.builder()
                .code(code).name(name)
                .credits(credits).department(dept).build();
        return courseRepo.save(course);
    }
}
