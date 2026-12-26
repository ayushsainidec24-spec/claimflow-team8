package com.claimflow.calculation;

import com.claimflow.auth.TenantPrincipal;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/claims/{claimId}/bill-calculation")
public class FinalBillController {

    private final FinalBillCalculationService calculationService;

    public FinalBillController(FinalBillCalculationService calculationService) {
        this.calculationService = calculationService;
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
