package com.claimflow.document;

import com.claimflow.auth.TenantPrincipal;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

@RestController
@RequestMapping("/api/claims/{claimId}/documents")
public class ClaimDocumentController {

    private final ClaimDocumentService documentService;

    public ClaimDocumentController(ClaimDocumentService documentService) {
        this.documentService = documentService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('DESK_EXECUTIVE', 'MEDICAL_OFFICER', 'SENIOR_MEDICAL_OFFICER', 'ADMIN')")
    public ClaimDocumentService.DocumentSummary upload(
        @AuthenticationPrincipal TenantPrincipal principal,
        @PathVariable Long claimId,
        @RequestParam("docType") DocumentType docType,
        @RequestParam("file") MultipartFile file
    ) throws IOException {
        return documentService.upload(
            principal,
            claimId,
            docType,
            file.getOriginalFilename(),
            file.getBytes()
        );
    }

    @GetMapping
    public List<ClaimDocumentService.DocumentSummary> list(
        @AuthenticationPrincipal TenantPrincipal principal,
        @PathVariable Long claimId
    ) {
        return documentService.listDocuments(principal, claimId);
    }

    @GetMapping("/{docId}/download")
    public ResponseEntity<byte[]> download(
        @AuthenticationPrincipal TenantPrincipal principal,
        @PathVariable Long claimId,
        @PathVariable Long docId
    ) {
        ClaimDocumentService.DocumentPayload payload = documentService.download(principal, claimId, docId);
        return ResponseEntity.ok()
            .header(
                HttpHeaders.CONTENT_DISPOSITION,
                "attachment; filename=\"" + payload.metadata().getOriginalFilename() + "\""
            )
            .contentType(MediaType.parseMediaType(payload.metadata().getDetectedMimeType()))
            .body(payload.bytes());
    }
}
