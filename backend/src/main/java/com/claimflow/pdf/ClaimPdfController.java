package com.claimflow.pdf;

import com.claimflow.auth.TenantPrincipal;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/claims/{claimId}")
public class ClaimPdfController {

    private final ClaimPdfService pdfService;

    public ClaimPdfController(ClaimPdfService pdfService) {
        this.pdfService = pdfService;
    }

    @GetMapping(value = "/authorisation-letter.pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> authorisationLetter(
        @AuthenticationPrincipal TenantPrincipal principal,
        @PathVariable Long claimId
    ) {
        byte[] pdf = pdfService.renderAuthorisationLetter(principal, claimId);
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"authorisation-letter-" + claimId + ".pdf\"")
            .contentType(MediaType.APPLICATION_PDF)
            .body(pdf);
    }

    @GetMapping(value = "/final-bill-sheet.pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> finalBillSheet(
        @AuthenticationPrincipal TenantPrincipal principal,
        @PathVariable Long claimId
    ) {
        byte[] pdf = pdfService.renderFinalBillSheet(principal, claimId);
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"final-bill-sheet-" + claimId + ".pdf\"")
            .contentType(MediaType.APPLICATION_PDF)
            .body(pdf);
    }
}
