package com.claimflow.claim;

import com.claimflow.auth.TenantPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@Service
public class ClaimService {

    private static final String INSURER_VIEWER_ROLE = "INSURER_VIEWER";

    private final ClaimRepository claimRepository;
    private final ClaimStageHistoryRepository historyRepository;

    public ClaimService(
        ClaimRepository claimRepository,
        ClaimStageHistoryRepository historyRepository
    ) {
        this.claimRepository = claimRepository;
        this.historyRepository = historyRepository;
    }

    public record ClaimSummary(
        Long id,
        String claimNumber,
        LocalDate admissionDate,
        String diagnosis,
        ClaimStage stage,
        long heldAmountPaise,
        long finalApprovedPaise,
        Instant registeredAt,
        Instant firstResponseAt,
        long queryPausedSeconds,
        Long netFirstResponseSeconds
    ) {
        static ClaimSummary from(Claim c) {
            Long netSeconds = null;
            if (c.getFirstResponseAt() != null && c.getRegisteredAt() != null) {
                long gross = Duration.between(c.getRegisteredAt(), c.getFirstResponseAt()).getSeconds();
                netSeconds = Math.max(0L, gross - c.getQueryPausedSeconds());
            }
            return new ClaimSummary(
                c.getId(),
                c.getClaimNumber(),
                c.getAdmissionDate(),
                c.getDiagnosis(),
                c.getStage(),
                c.getHeldAmountPaise(),
                c.getFinalApprovedPaise(),
                c.getRegisteredAt(),
                c.getFirstResponseAt(),
                c.getQueryPausedSeconds(),
                netSeconds
            );
        }
    }

    @Transactional(readOnly = true)
    public List<ClaimSummary> listClaims(TenantPrincipal principal) {
        List<Claim> claims;
        if (INSURER_VIEWER_ROLE.equals(principal.roleCode())) {
            if (principal.insurerId() == null) {
                return List.of();
            }
            claims = claimRepository.findByCompanyIdAndInsurerIdOrderByRegisteredAtDesc(
                principal.companyId(),
                principal.insurerId()
            );
        } else {
            claims = claimRepository.findByCompanyIdOrderByRegisteredAtDesc(principal.companyId());
        }
        return claims.stream().map(ClaimSummary::from).toList();
    }

    @Transactional(readOnly = true)
    public ClaimSummary getClaim(TenantPrincipal principal, Long claimId) {
        Claim claim = findClaimForPrincipal(principal, claimId);
        return ClaimSummary.from(claim);
    }

    @Transactional(readOnly = true)
    public List<ClaimStageHistory> getHistory(TenantPrincipal principal, Long claimId) {
        findClaimForPrincipal(principal, claimId);
        return historyRepository.findByCompanyIdAndClaimIdOrderByTransitionedAtAsc(
            principal.companyId(),
            claimId
        );
    }

    private Claim findClaimForPrincipal(TenantPrincipal principal, Long claimId) {
        if (INSURER_VIEWER_ROLE.equals(principal.roleCode())) {
            if (principal.insurerId() == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "not found");
            }
            return claimRepository.findByIdAndCompanyIdAndInsurerId(
                claimId,
                principal.companyId(),
                principal.insurerId()
            ).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));
        }
        return claimRepository.findByIdAndCompanyId(claimId, principal.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));
    }
}
