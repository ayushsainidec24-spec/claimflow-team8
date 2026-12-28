package com.claimflow.claim;

import com.claimflow.auth.TenantPrincipal;
import com.claimflow.document.ClaimDocument;
import com.claimflow.document.ClaimDocumentRepository;
import com.claimflow.document.DocumentType;
import com.claimflow.member.Family;
import com.claimflow.member.FamilyRepository;
import jakarta.validation.constraints.NotNull;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

@Service
public class ClaimStageService {

    private final ClaimRepository claimRepository;
    private final ClaimStageHistoryRepository historyRepository;
    private final FamilyRepository familyRepository;
    private final ClaimDocumentRepository documentRepository;

    public ClaimStageService(
        ClaimRepository claimRepository,
        ClaimStageHistoryRepository historyRepository,
        FamilyRepository familyRepository
    ) {
        this(claimRepository, historyRepository, familyRepository, null);
    }

    @Autowired
    public ClaimStageService(
        ClaimRepository claimRepository,
        ClaimStageHistoryRepository historyRepository,
        FamilyRepository familyRepository,
        @Autowired(required = false) ClaimDocumentRepository documentRepository
    ) {
        this.claimRepository = claimRepository;
        this.historyRepository = historyRepository;
        this.familyRepository = familyRepository;
        this.documentRepository = documentRepository;
    }

    public record TransitionClaimRequest(
        @NotNull ClaimStage targetStage,
        Long approvedAmountPaise,
        String reason
    ) {}

    @Transactional
    public ClaimService.ClaimSummary transition(
        TenantPrincipal principal,
        Long claimId,
        TransitionClaimRequest req
    ) {
        Claim claim = claimRepository.findByIdAndCompanyId(claimId, principal.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));

        Instant now = Instant.now();
        ClaimStage previousStage = claim.getStage();

        ClaimStageMachine.validateTransition(
            claim,
            req.targetStage(),
            principal.roleCode(),
            req.approvedAmountPaise(),
            req.reason(),
            now
        );

        // Enforce required documents before moving to or past FINALLY_APPROVED (BRD R16)
        if (documentRepository != null && (
            req.targetStage() == ClaimStage.FINALLY_APPROVED
                || (previousStage == ClaimStage.FINALLY_APPROVED && req.targetStage() == ClaimStage.CLOSED)
        )) {
            Set<DocumentType> present = EnumSet.noneOf(DocumentType.class);
            for (ClaimDocument doc : documentRepository.findByCompanyIdAndClaimIdOrderByUploadedAtAsc(principal.companyId(), claimId)) {
                present.add(doc.getDocType());
            }
            List<String> missing = DocumentType.REQUIRED_FOR_FINAL_APPROVAL.stream()
                .filter(required -> !present.contains(required))
                .map(Enum::name)
                .sorted()
                .toList();
            if (!missing.isEmpty()) {
                throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Missing required documents: " + String.join(", ", missing)
                );
            }
        }

        // Pause SLA clock tracking when leaving QUERY_RAISED
        if (previousStage == ClaimStage.QUERY_RAISED && req.targetStage() != ClaimStage.QUERY_RAISED) {
            List<ClaimStageHistory> history = historyRepository
                .findByCompanyIdAndClaimIdOrderByTransitionedAtAsc(principal.companyId(), claimId);
            for (int i = history.size() - 1; i >= 0; i--) {
                if (history.get(i).getToStage() == ClaimStage.QUERY_RAISED) {
                    long paused = Math.max(0L, Duration.between(history.get(i).getTransitionedAt(), now).getSeconds());
                    claim.setQueryPausedSeconds(claim.getQueryPausedSeconds() + paused);
                    break;
                }
            }
        }

        // Record first medical response time (BRD R21)
        if (claim.getFirstResponseAt() == null && (
            req.targetStage() == ClaimStage.QUERY_RAISED
                || req.targetStage() == ClaimStage.INITIALLY_APPROVED
                || req.targetStage() == ClaimStage.DENIED
        )) {
            claim.setFirstResponseAt(now);
        }

        // Atomic family sum-insured hold on initial approval or enhancement approval (BRD R19, R20)
        if (req.targetStage() == ClaimStage.INITIALLY_APPROVED) {
            long additionalHold = req.approvedAmountPaise();
            Family family = familyRepository.findByIdAndCompanyIdForUpdate(claim.getFamilyId(), principal.companyId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));

            long available = family.getSumInsuredPaise() - family.getUsedAmountPaise() - family.getHeldAmountPaise();
            if (additionalHold > available) {
                throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Approved amount exceeds available family sum insured"
                );
            }

            family.setHeldAmountPaise(family.getHeldAmountPaise() + additionalHold);
            familyRepository.save(family);

            if (previousStage == ClaimStage.ENHANCEMENT_REQUESTED) {
                claim.setEnhancementApprovedPaise(claim.getEnhancementApprovedPaise() + additionalHold);
            } else {
                claim.setInitialApprovedPaise(claim.getInitialApprovedPaise() + additionalHold);
            }
            claim.setHeldAmountPaise(claim.getHeldAmountPaise() + additionalHold);
        }

        if (req.targetStage() == ClaimStage.CLOSED) {
            claim.setClosedAt(now);
        }
        if (req.targetStage() == ClaimStage.CANCELLED) {
            claim.setCancelledReason(req.reason().trim());
        }

        claim.setStage(req.targetStage());
        claim.setUpdatedAt(now);
        Claim saved = claimRepository.save(claim);

        historyRepository.save(new ClaimStageHistory(
            principal.companyId(),
            saved.getId(),
            previousStage,
            req.targetStage(),
            principal.userId(),
            principal.branchId(),
            req.reason() != null ? req.reason().trim() : null,
            now
        ));

        return ClaimService.ClaimSummary.from(saved);
    }
}
