package com.claimflow.claim;

import com.claimflow.auth.TenantPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/claims")
public class ClaimController {

    private final ClaimService claimService;
    private final ClaimRegistrationService registrationService;
    private final ClaimStageService stageService;

    public ClaimController(
        ClaimService claimService,
        ClaimRegistrationService registrationService,
        ClaimStageService stageService
    ) {
        this.claimService = claimService;
        this.registrationService = registrationService;
        this.stageService = stageService;
    }

    @GetMapping
    public List<ClaimService.ClaimSummary> listClaims(@AuthenticationPrincipal TenantPrincipal principal) {
        return claimService.listClaims(principal);
    }

    @GetMapping("/summary")
    public List<ClaimService.ClaimDetailView> listClaimDetails(@AuthenticationPrincipal TenantPrincipal principal) {
        return claimService.listClaimDetails(principal);
    }

    @GetMapping("/{claimId}")
    public ClaimService.ClaimSummary getClaim(
        @AuthenticationPrincipal TenantPrincipal principal,
        @PathVariable Long claimId
    ) {
        return claimService.getClaim(principal, claimId);
    }

    @GetMapping("/{claimId}/detail")
    public ClaimService.ClaimDetailView getClaimDetail(
        @AuthenticationPrincipal TenantPrincipal principal,
        @PathVariable Long claimId
    ) {
        return claimService.getClaimDetail(principal, claimId);
    }

    @GetMapping("/{claimId}/history")
    public List<ClaimStageHistory> getHistory(
        @AuthenticationPrincipal TenantPrincipal principal,
        @PathVariable Long claimId
    ) {
        return claimService.getHistory(principal, claimId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('DESK_EXECUTIVE', 'ADMIN')")
    public ClaimService.ClaimSummary registerClaim(
        @AuthenticationPrincipal TenantPrincipal principal,
        @Valid @RequestBody ClaimRegistrationService.RegisterClaimRequest request
    ) {
        return registrationService.registerClaim(principal, request);
    }

    @PostMapping("/{claimId}/transition")
    @PreAuthorize("hasAnyRole('DESK_EXECUTIVE', 'MEDICAL_OFFICER', 'SENIOR_MEDICAL_OFFICER', 'ADMIN')")
    public ClaimService.ClaimSummary transitionClaim(
        @AuthenticationPrincipal TenantPrincipal principal,
        @PathVariable Long claimId,
        @Valid @RequestBody ClaimStageService.TransitionClaimRequest request
    ) {
        return stageService.transition(principal, claimId, request);
    }
}
