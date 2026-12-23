package com.claimflow.claim;

import com.claimflow.auth.TenantPrincipal;
import com.claimflow.member.*;
import com.claimflow.numbering.ClaimNumberingService;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;

@Service
public class ClaimRegistrationService {

    private final MemberRepository memberRepository;
    private final PolicyRepository policyRepository;
    private final NetworkHospitalRepository hospitalRepository;
    private final ClaimRepository claimRepository;
    private final ClaimStageHistoryRepository historyRepository;
    private final ClaimNumberingService numberingService;

    public ClaimRegistrationService(
        MemberRepository memberRepository,
        PolicyRepository policyRepository,
        NetworkHospitalRepository hospitalRepository,
        ClaimRepository claimRepository,
        ClaimStageHistoryRepository historyRepository,
        ClaimNumberingService numberingService
    ) {
        this.memberRepository = memberRepository;
        this.policyRepository = policyRepository;
        this.hospitalRepository = hospitalRepository;
        this.claimRepository = claimRepository;
        this.historyRepository = historyRepository;
        this.numberingService = numberingService;
    }

    public record RegisterClaimRequest(
        @NotNull Long memberId,
        @NotNull Long hospitalId,
        @NotNull LocalDate admissionDate,
        @NotBlank String diagnosis,
        @NotBlank String plannedTreatment
    ) {}

    @Transactional
    public ClaimService.ClaimSummary registerClaim(TenantPrincipal principal, RegisterClaimRequest req) {
        if (!"DESK_EXECUTIVE".equals(principal.roleCode()) && !"ADMIN".equals(principal.roleCode())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only desk executive or admin can register claims");
        }

        Member member = memberRepository.findByIdAndCompanyId(req.memberId(), principal.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));

        if (!CoverEligibilityRule.isCoverInForce(member, req.admissionDate())) {
            throw new ResponseStatusException(
                HttpStatus.UNPROCESSABLE_ENTITY,
                "Member cover is not in force on admission date"
            );
        }

        Policy policy = policyRepository.findByIdAndCompanyId(member.getPolicyId(), principal.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));

        NetworkHospital hospital = hospitalRepository.findByIdAndCompanyId(req.hospitalId(), principal.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));

        if (!hospital.isActive()) {
            throw new ResponseStatusException(
                HttpStatus.UNPROCESSABLE_ENTITY,
                "Hospital is not active on the network list for cashless claims"
            );
        }

        Instant now = Instant.now();
        String claimNumber = numberingService.nextClaimNumber(
            principal.companyId(),
            principal.branchId(),
            req.admissionDate()
        );

        Claim claim = new Claim();
        claim.setCompanyId(principal.companyId());
        claim.setBranchId(principal.branchId());
        claim.setInsurerId(policy.getInsurerId());
        claim.setMemberId(member.getId());
        claim.setFamilyId(member.getFamilyId());
        claim.setHospitalId(hospital.getId());
        claim.setClaimNumber(claimNumber);
        claim.setAdmissionDate(req.admissionDate());
        claim.setDiagnosis(req.diagnosis().trim());
        claim.setPlannedTreatment(req.plannedTreatment().trim());
        claim.setStage(ClaimStage.REGISTERED);
        claim.setRegisteredAt(now);
        claim.setCreatedBy(principal.userId());
        claim.setUpdatedAt(now);

        Claim saved = claimRepository.save(claim);

        historyRepository.save(new ClaimStageHistory(
            principal.companyId(),
            saved.getId(),
            null,
            ClaimStage.REGISTERED,
            principal.userId(),
            principal.branchId(),
            "Claim registered",
            now
        ));

        return ClaimService.ClaimSummary.from(saved);
    }
}
