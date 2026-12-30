package com.claimflow.claim;

import com.claimflow.auth.TenantPrincipal;
import com.claimflow.calculation.RoomLimitResolver;
import com.claimflow.member.*;
import com.claimflow.organisation.Branch;
import com.claimflow.organisation.BranchRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.OptionalLong;

@Service
public class ClaimService {

    private static final String INSURER_VIEWER_ROLE = "INSURER_VIEWER";

    private final ClaimRepository claimRepository;
    private final ClaimStageHistoryRepository historyRepository;
    private final MemberRepository memberRepository;
    private final FamilyRepository familyRepository;
    private final PolicyRepository policyRepository;
    private final CorporateRepository corporateRepository;
    private final InsurerRepository insurerRepository;
    private final NetworkHospitalRepository hospitalRepository;
    private final BranchRepository branchRepository;

    public ClaimService(
        ClaimRepository claimRepository,
        ClaimStageHistoryRepository historyRepository
    ) {
        this(claimRepository, historyRepository, null, null, null, null, null, null, null);
    }

    @Autowired
    public ClaimService(
        ClaimRepository claimRepository,
        ClaimStageHistoryRepository historyRepository,
        @Autowired(required = false) MemberRepository memberRepository,
        @Autowired(required = false) FamilyRepository familyRepository,
        @Autowired(required = false) PolicyRepository policyRepository,
        @Autowired(required = false) CorporateRepository corporateRepository,
        @Autowired(required = false) InsurerRepository insurerRepository,
        @Autowired(required = false) NetworkHospitalRepository hospitalRepository,
        @Autowired(required = false) BranchRepository branchRepository
    ) {
        this.claimRepository = claimRepository;
        this.historyRepository = historyRepository;
        this.memberRepository = memberRepository;
        this.familyRepository = familyRepository;
        this.policyRepository = policyRepository;
        this.corporateRepository = corporateRepository;
        this.insurerRepository = insurerRepository;
        this.hospitalRepository = hospitalRepository;
        this.branchRepository = branchRepository;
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
            Long netSeconds = computeNetFirstResponseSeconds(c);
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

    public record ClaimDetailView(
        Long id,
        String claimNumber,
        String memberCode,
        String memberName,
        String relation,
        String corporate,
        String employeeNo,
        String coverWindow,
        String policyNumber,
        String insurer,
        String hospital,
        String branch,
        LocalDate admissionDate,
        String diagnosis,
        String plannedTreatment,
        ClaimStage stage,
        long initialApprovedPaise,
        long heldAmountPaise,
        long finalApprovedPaise,
        long totalSumInsuredPaise,
        long availableFloaterPaise,
        long roomRentLimitPerDayPaise,
        int copayPercent,
        Instant registeredAt,
        Instant firstResponseAt,
        long queryPausedSeconds,
        Long netFirstResponseSeconds,
        Instant updatedAt
    ) {}

    private static Long computeNetFirstResponseSeconds(Claim c) {
        if (c.getFirstResponseAt() == null || c.getRegisteredAt() == null) {
            return null;
        }
        long gross = Duration.between(c.getRegisteredAt(), c.getFirstResponseAt()).getSeconds();
        return Math.max(0L, gross - c.getQueryPausedSeconds());
    }

    @Transactional(readOnly = true)
    public List<ClaimSummary> listClaims(TenantPrincipal principal) {
        return fetchVisibleClaims(principal).stream().map(ClaimSummary::from).toList();
    }

    @Transactional(readOnly = true)
    public List<ClaimDetailView> listClaimDetails(TenantPrincipal principal) {
        return fetchVisibleClaims(principal).stream().map(this::toDetailView).toList();
    }

    @Transactional(readOnly = true)
    public ClaimSummary getClaim(TenantPrincipal principal, Long claimId) {
        Claim claim = findClaimForPrincipal(principal, claimId);
        return ClaimSummary.from(claim);
    }

    @Transactional(readOnly = true)
    public ClaimDetailView getClaimDetail(TenantPrincipal principal, Long claimId) {
        Claim claim = findClaimForPrincipal(principal, claimId);
        return toDetailView(claim);
    }

    @Transactional(readOnly = true)
    public List<ClaimStageHistory> getHistory(TenantPrincipal principal, Long claimId) {
        findClaimForPrincipal(principal, claimId);
        return historyRepository.findByCompanyIdAndClaimIdOrderByTransitionedAtAsc(
            principal.companyId(),
            claimId
        );
    }

    private List<Claim> fetchVisibleClaims(TenantPrincipal principal) {
        if (INSURER_VIEWER_ROLE.equals(principal.roleCode())) {
            if (principal.insurerId() == null) {
                return List.of();
            }
            return claimRepository.findByCompanyIdAndInsurerIdOrderByRegisteredAtDesc(
                principal.companyId(),
                principal.insurerId()
            );
        }
        return claimRepository.findByCompanyIdOrderByRegisteredAtDesc(principal.companyId());
    }

    private ClaimDetailView toDetailView(Claim c) {
        Member member = memberRepository != null ? memberRepository.findById(c.getMemberId()).orElse(null) : null;
        Family family = familyRepository != null ? familyRepository.findById(c.getFamilyId()).orElse(null) : null;
        Policy policy = member != null && policyRepository != null
            ? policyRepository.findById(member.getPolicyId()).orElse(null)
            : null;
        String corporate = policy != null && corporateRepository != null
            ? corporateRepository.findById(policy.getCorporateId()).map(Corporate::getName).orElse("")
            : "";
        String insurer = insurerRepository != null
            ? insurerRepository.findById(c.getInsurerId()).map(Insurer::getName).orElse("")
            : "";
        String hospital = hospitalRepository != null
            ? hospitalRepository.findById(c.getHospitalId()).map(NetworkHospital::getName).orElse("")
            : "";
        String branch = branchRepository != null
            ? branchRepository.findById(c.getBranchId()).map(b -> b.getCode() + " — " + b.getName()).orElse("")
            : "";

        long totalSi = family != null ? family.getSumInsuredPaise() : (member != null ? member.getSumInsuredPaise() : 0L);
        long available = family != null
            ? Math.max(0L, family.getSumInsuredPaise() - family.getUsedAmountPaise() - family.getHeldAmountPaise())
            : 0L;
        OptionalLong roomLimit = RoomLimitResolver.resolveDailyLimitPaise(member, null);
        String coverWindow = member != null && member.getCoverStartDate() != null && member.getCoverEndDate() != null
            ? member.getCoverStartDate() + " to " + member.getCoverEndDate()
            : "";

        return new ClaimDetailView(
            c.getId(),
            c.getClaimNumber(),
            member != null ? member.getMemberCode() : "",
            member != null ? member.getFullName() : "",
            member != null ? member.getRelation() : "",
            corporate,
            family != null && family.getEmpNo() != null ? family.getEmpNo() : "",
            coverWindow,
            policy != null ? policy.getPolicyNo() : "",
            insurer,
            hospital,
            branch,
            c.getAdmissionDate(),
            c.getDiagnosis(),
            c.getPlannedTreatment(),
            c.getStage(),
            c.getInitialApprovedPaise(),
            c.getHeldAmountPaise(),
            c.getFinalApprovedPaise(),
            totalSi,
            available,
            roomLimit.isPresent() ? roomLimit.getAsLong() : 0L,
            member != null ? member.getCopayPercent() : 0,
            c.getRegisteredAt(),
            c.getFirstResponseAt(),
            c.getQueryPausedSeconds(),
            computeNetFirstResponseSeconds(c),
            c.getUpdatedAt()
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
