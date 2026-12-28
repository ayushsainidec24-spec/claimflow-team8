package com.claimflow.document;

import com.claimflow.auth.TenantPrincipal;
import com.claimflow.claim.*;
import com.claimflow.member.FamilyRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ClaimDocumentServiceTest {

    @Mock private ClaimRepository claimRepository;
    @Mock private ClaimDocumentRepository documentRepository;
    @Mock private ClaimStageHistoryRepository historyRepository;
    @Mock private FamilyRepository familyRepository;

    @TempDir Path tempDir;

    private ClaimDocumentService documentService;
    private ClaimStageService stageService;
    private TenantPrincipal desk;
    private TenantPrincipal seniorMo;
    private TenantPrincipal insurerViewer;
    private Claim claim;

    @BeforeEach
    void setUp() throws Exception {
        documentService = new ClaimDocumentService(claimRepository, documentRepository, tempDir.toString());
        stageService = new ClaimStageService(claimRepository, historyRepository, familyRepository, documentRepository);

        desk = new TenantPrincipal(1L, 1L, "AROGYA_MITRA", "Arogya Mitra", 5L,
            "DESK_EXECUTIVE", null, "desk@arogyamitra.demo", "Desk");
        seniorMo = new TenantPrincipal(2L, 1L, "AROGYA_MITRA", "Arogya Mitra", 5L,
            "SENIOR_MEDICAL_OFFICER", null, "smo@arogyamitra.demo", "SMO");
        insurerViewer = new TenantPrincipal(3L, 1L, "AROGYA_MITRA", "Arogya Mitra", 5L,
            "INSURER_VIEWER", 10L, "viewer@arogyamitra.demo", "Viewer");

        claim = new Claim();
        Field idField = Claim.class.getDeclaredField("id");
        idField.setAccessible(true);
        idField.set(claim, 42L);
        claim.setCompanyId(1L);
        claim.setBranchId(5L);
        claim.setStage(ClaimStage.FINAL_BILL_RECEIVED);
    }

    @Test
    void acceptsValidPdfAndRejectsSpoofedExtensionOrOversizedFile() {
        when(claimRepository.findByIdAndCompanyId(42L, 1L)).thenReturn(Optional.of(claim));
        when(documentRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        // Valid PDF magic bytes
        byte[] pdfBytes = "%PDF-1.7\n%synthetic\n".getBytes(StandardCharsets.US_ASCII);
        var uploaded = documentService.upload(desk, 42L, DocumentType.FINAL_BILL, "final_bill.pdf", pdfBytes);
        assertThat(uploaded.detectedMimeType()).isEqualTo("application/pdf");

        // Spoofed .pdf containing plain text / script
        byte[] fakePdf = "MZ_NOT_A_PDF".getBytes(StandardCharsets.UTF_8);
        assertThatThrownBy(() -> documentService.upload(desk, 42L, DocumentType.FINAL_BILL, "spoofed.pdf", fakePdf))
            .isInstanceOf(ResponseStatusException.class)
            .hasMessageContaining("400 BAD_REQUEST")
            .hasMessageContaining("spoofed");

        // Exceeds 15 MB
        byte[] oversized = new byte[(int) ClaimDocumentService.MAX_FILE_SIZE_BYTES + 1];
        oversized[0] = '%'; oversized[1] = 'P'; oversized[2] = 'D'; oversized[3] = 'F'; oversized[4] = '-';
        assertThatThrownBy(() -> documentService.upload(desk, 42L, DocumentType.FINAL_BILL, "huge.pdf", oversized))
            .isInstanceOf(ResponseStatusException.class)
            .hasMessageContaining("413 PAYLOAD_TOO_LARGE");

        // Insurer viewer cannot upload
        assertThatThrownBy(() -> documentService.upload(insurerViewer, 42L, DocumentType.OTHER, "note.pdf", pdfBytes))
            .isInstanceOf(ResponseStatusException.class)
            .hasMessageContaining("403 FORBIDDEN");
    }

    @Test
    void blocksFinalApprovalUntilRequiredDocumentsAreAttached() {
        when(claimRepository.findByIdAndCompanyId(42L, 1L)).thenReturn(Optional.of(claim));

        // Only DISCHARGE_SUMMARY attached -> FINAL_BILL missing -> 409 Conflict
        ClaimDocument discharge = new ClaimDocument();
        discharge.setDocType(DocumentType.DISCHARGE_SUMMARY);
        when(documentRepository.findByCompanyIdAndClaimIdOrderByUploadedAtAsc(1L, 42L))
            .thenReturn(List.of(discharge));

        var approveReq = new ClaimStageService.TransitionClaimRequest(ClaimStage.FINALLY_APPROVED, null, "Approve");
        assertThatThrownBy(() -> stageService.transition(seniorMo, 42L, approveReq))
            .isInstanceOf(ResponseStatusException.class)
            .hasMessageContaining("409 CONFLICT")
            .hasMessageContaining("FINAL_BILL");

        // Both DISCHARGE_SUMMARY and FINAL_BILL attached -> succeeds
        ClaimDocument bill = new ClaimDocument();
        bill.setDocType(DocumentType.FINAL_BILL);
        when(documentRepository.findByCompanyIdAndClaimIdOrderByUploadedAtAsc(1L, 42L))
            .thenReturn(List.of(discharge, bill));
        when(claimRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        ClaimService.ClaimSummary result = stageService.transition(seniorMo, 42L, approveReq);
        assertThat(result.stage()).isEqualTo(ClaimStage.FINALLY_APPROVED);
    }
}
