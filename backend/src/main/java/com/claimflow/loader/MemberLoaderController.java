package com.claimflow.loader;

import com.claimflow.auth.TenantPrincipal;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.List;

@RestController
@RequestMapping("/api/loader")
public class MemberLoaderController {

    private final MemberLoaderService loaderService;
    private final MemberLoadBatchRepository batchRepository;
    private final MemberLoadRowRepository rowRepository;

    public MemberLoaderController(
        MemberLoaderService loaderService,
        MemberLoadBatchRepository batchRepository,
        MemberLoadRowRepository rowRepository
    ) {
        this.loaderService = loaderService;
        this.batchRepository = batchRepository;
        this.rowRepository = rowRepository;
    }

    @PostMapping("/members")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<MemberLoadBatch> uploadMembers(
        @AuthenticationPrincipal TenantPrincipal principal,
        @RequestParam("file") MultipartFile file
    ) throws IOException {
        if (file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "CSV file is empty");
        }
        String name = file.getOriginalFilename() != null ? file.getOriginalFilename() : "members.csv";
        MemberLoadBatch batch = loaderService.submitCsv(principal.companyId(), name, file.getBytes());
        HttpStatus status = "QUEUED".equals(batch.getStatus()) ? HttpStatus.ACCEPTED : HttpStatus.OK;
        return ResponseEntity.status(status).body(batch);
    }

    @GetMapping("/batches")
    public List<MemberLoadBatch> listBatches(@AuthenticationPrincipal TenantPrincipal principal) {
        return batchRepository.findByCompanyIdOrderByStartedAtDesc(principal.companyId());
    }

    @GetMapping("/batches/{batchId}")
    public MemberLoadBatch getBatch(
        @AuthenticationPrincipal TenantPrincipal principal,
        @PathVariable Long batchId
    ) {
        return batchRepository.findByIdAndCompanyId(batchId, principal.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));
    }

    @GetMapping("/batches/{batchId}/rows")
    public List<MemberLoadRow> getBatchRows(
        @AuthenticationPrincipal TenantPrincipal principal,
        @PathVariable Long batchId
    ) {
        batchRepository.findByIdAndCompanyId(batchId, principal.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));
        return rowRepository.findByCompanyIdAndBatchIdOrderByRowNumberAsc(principal.companyId(), batchId);
    }

    @GetMapping(value = "/batches/{batchId}/report", produces = "text/csv")
    public ResponseEntity<String> downloadReport(
        @AuthenticationPrincipal TenantPrincipal principal,
        @PathVariable Long batchId
    ) {
        MemberLoadBatch batch = batchRepository.findByIdAndCompanyId(batchId, principal.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));
        List<MemberLoadRow> rows = rowRepository.findByCompanyIdAndBatchIdOrderByRowNumberAsc(
            principal.companyId(),
            batchId
        );
        String csvReport = MemberLoadReportFormatter.formatCsvReport(batch, rows);
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"member-load-report-" + batchId + ".csv\"")
            .contentType(MediaType.parseMediaType("text/csv"))
            .body(csvReport);
    }
}
