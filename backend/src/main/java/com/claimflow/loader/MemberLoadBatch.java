package com.claimflow.loader;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "member_load_batches")
public class MemberLoadBatch {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_id", nullable = false)
    private Long companyId;

    @Column(name = "file_name", nullable = false, length = 255)
    private String fileName;

    @Column(name = "file_sha256", nullable = false, length = 64)
    private String fileSha256;

    @Column(name = "total_rows", nullable = false)
    private int totalRows;

    @Column(name = "loaded_count", nullable = false)
    private int loadedCount;

    @Column(name = "corrected_count", nullable = false)
    private int correctedCount;

    @Column(name = "left_out_count", nullable = false)
    private int leftOutCount;

    @Column(nullable = false, length = 30)
    private String status;

    @Column(name = "started_at", nullable = false, updatable = false)
    private Instant startedAt = Instant.now();

    @Column(name = "completed_at")
    private Instant completedAt;

    public Long getId() { return id; }
    public Long getCompanyId() { return companyId; }
    public void setCompanyId(Long companyId) { this.companyId = companyId; }
    public String getFileName() { return fileName; }
    public void setFileName(String fileName) { this.fileName = fileName; }
    public String getFileSha256() { return fileSha256; }
    public void setFileSha256(String fileSha256) { this.fileSha256 = fileSha256; }
    public int getTotalRows() { return totalRows; }
    public void setTotalRows(int totalRows) { this.totalRows = totalRows; }
    public int getLoadedCount() { return loadedCount; }
    public void setLoadedCount(int loadedCount) { this.loadedCount = loadedCount; }
    public int getCorrectedCount() { return correctedCount; }
    public void setCorrectedCount(int correctedCount) { this.correctedCount = correctedCount; }
    public int getLeftOutCount() { return leftOutCount; }
    public void setLeftOutCount(int leftOutCount) { this.leftOutCount = leftOutCount; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Instant getStartedAt() { return startedAt; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
}
