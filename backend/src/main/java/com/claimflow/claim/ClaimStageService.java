package com.claimflow.claim;

import com.claimflow.auth.TenantPrincipal;
import com.claimflow.member.Family;
import com.claimflow.member.FamilyRepository;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

@Service
public class ClaimStageService {

    private final ClaimRepository claimRepository;
    private final ClaimStageHistoryRepository historyRepository;
    private final FamilyRepository familyRepository;

    public ClaimStageService(
        ClaimRepository claimRepository,
        ClaimStageHistoryRepository historyRepository,
        FamilyRepository familyRepository
    ) {
        this.claimRepository = claimRepository;
        this.historyRepository = historyRepository;
        this.familyRepository = familyRepository;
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
