package com.attendance.service;

import com.attendance.entity.Attendance;
import com.attendance.entity.ClassSection;
import com.attendance.exception.ResourceNotFoundException;
import com.attendance.repository.AttendanceRepository;
import com.attendance.repository.ClassSectionRepository;
import lombok.RequiredArgsConstructor;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ReportService {

    private final AttendanceRepository   attRepo;
    private final ClassSectionRepository classRepo;

    public ResponseEntity<byte[]> attendanceReport(
            Long classId, LocalDate from, LocalDate to, String format) {

        ClassSection cls = classRepo.findById(classId)
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));

        List<Attendance> records = attRepo.query(classId, null, null,
                PageRequest.of(0, 10000, Sort.by("attendanceDate"))).getContent();

        try {
            byte[]    bytes    = "csv".equalsIgnoreCase(format) ? toCsv(records) : toExcel(records);
            String    filename = "attendance_" + classId + "_"
                    + LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE) + "." + format;
            MediaType mt = "csv".equalsIgnoreCase(format)
                    ? MediaType.parseMediaType("text/csv")
                    : MediaType.parseMediaType(
                            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=" + filename)
                    .contentType(mt)
                    .body(bytes);
        } catch (IOException e) {
            throw new RuntimeException("Report generation failed: " + e.getMessage());
        }
    }

    private byte[] toCsv(List<Attendance> records) {
        StringBuilder sb = new StringBuilder("Student,Code,Date,Status,Method\n");
        for (Attendance r : records) {
            sb.append(r.getStudent().getFullName()).append(',')
              .append(r.getStudent().getStudentCode()).append(',')
              .append(r.getAttendanceDate()).append(',')
              .append(r.getStatus().name()).append(',')
              .append(r.getMethod().name()).append('\n');
        }
        return sb.toString().getBytes();
    }

    private byte[] toExcel(List<Attendance> records) throws IOException {
        try (Workbook wb = new XSSFWorkbook();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            Sheet  sheet = wb.createSheet("Attendance");
            Row    hdr   = sheet.createRow(0);
            String[] cols = {"Student Name", "Student Code", "Date", "Status", "Method"};
            for (int i = 0; i < cols.length; i++) {
                hdr.createCell(i).setCellValue(cols[i]);
            }

            int rowNum = 1;
            for (Attendance r : records) {
                Row row = sheet.createRow(rowNum++);
                row.createCell(0).setCellValue(r.getStudent().getFullName());
                row.createCell(1).setCellValue(r.getStudent().getStudentCode());
                row.createCell(2).setCellValue(r.getAttendanceDate().toString());
                row.createCell(3).setCellValue(r.getStatus().name());
                row.createCell(4).setCellValue(r.getMethod().name());
            }
            for (int i = 0; i < cols.length; i++) sheet.autoSizeColumn(i);
            wb.write(out);
            return out.toByteArray();
        }
    }
}
