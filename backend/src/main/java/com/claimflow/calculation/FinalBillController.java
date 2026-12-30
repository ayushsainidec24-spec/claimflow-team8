package com.claimflow.calculation;

import com.claimflow.auth.TenantPrincipal;
import com.claimflow.claim.ClaimService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/claims/{claimId}/bill-calculation")
public class FinalBillController {

    private final FinalBillCalculationService calculationService;
    private final ClaimService claimService;
    private final ClaimBillItemRepository billItemRepository;

    public FinalBillController(FinalBillCalculationService calculationService) {
        this(calculationService, null, null);
    }

    @Autowired
    public FinalBillController(
        FinalBillCalculationService calculationService,
        @Autowired(required = false) ClaimService claimService,
        @Autowired(required = false) ClaimBillItemRepository billItemRepository
    ) {
        this.calculationService = calculationService;
        this.claimService = claimService;
        this.billItemRepository = billItemRepository;
    }

    @GetMapping
    public List<ClaimBillItem> listSavedItems(
        @AuthenticationPrincipal TenantPrincipal principal,
        @PathVariable Long claimId
    ) {
        if (claimService != null) {
            claimService.getClaim(principal, claimId);
        }
        if (billItemRepository == null) {
            return List.of();
        }
        return billItemRepository.findByCompanyIdAndClaimIdOrderByLineNoAsc(principal.companyId(), claimId);
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('DESK_EXECUTIVE', 'MEDICAL_OFFICER', 'SENIOR_MEDICAL_OFFICER', 'ADMIN')")
    public FinalBillCalculator.CalculationResult calculateBill(
        @AuthenticationPrincipal TenantPrincipal principal,
        @PathVariable Long claimId,
        @Valid @RequestBody FinalBillCalculationService.CalculateBillRequest request
    ) {
        return calculationService.calculateForClaim(principal, claimId, request);
    }
}
