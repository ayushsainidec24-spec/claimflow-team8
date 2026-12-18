package com.claimflow.claim;

import com.claimflow.auth.TenantPrincipal;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/claims")
public class ClaimController {

    private final ClaimService claimService;

    public ClaimController(ClaimService claimService) {
        this.claimService = claimService;
    }

    @GetMapping
    public List<ClaimService.ClaimSummary> listClaims(@AuthenticationPrincipal TenantPrincipal principal) {
        return claimService.listClaims(principal);
    }

    @GetMapping("/{claimId}")
    public ClaimService.ClaimSummary getClaim(
        @AuthenticationPrincipal TenantPrincipal principal,
        @PathVariable Long claimId
    ) {
        return claimService.getClaim(principal, claimId);
    }

    @GetMapping("/{claimId}/history")
    public List<ClaimStageHistory> getHistory(
        @AuthenticationPrincipal TenantPrincipal principal,
        @PathVariable Long claimId
    ) {
        return claimService.getHistory(principal, claimId);
    }
}
