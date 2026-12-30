package com.claimflow.member;

import com.claimflow.auth.TenantPrincipal;
import com.claimflow.calculation.RoomLimitResolver;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.OptionalLong;

@RestController
@RequestMapping("/api/members")
public class MemberController {

    private final MemberRepository memberRepository;
    private final PolicyRepository policyRepository;
    private final FamilyRepository familyRepository;
    private final CorporateRepository corporateRepository;
    private final InsurerRepository insurerRepository;

    public MemberController(
        MemberRepository memberRepository,
        PolicyRepository policyRepository,
        FamilyRepository familyRepository
    ) {
        this(memberRepository, policyRepository, familyRepository, null, null);
    }

    @Autowired
    public MemberController(
        MemberRepository memberRepository,
        PolicyRepository policyRepository,
        FamilyRepository familyRepository,
        @Autowired(required = false) CorporateRepository corporateRepository,
        @Autowired(required = false) InsurerRepository insurerRepository
    ) {
        this.memberRepository = memberRepository;
        this.policyRepository = policyRepository;
        this.familyRepository = familyRepository;
        this.corporateRepository = corporateRepository;
        this.insurerRepository = insurerRepository;
    }

    public record MemberSearchResult(
        Long id,
        String memberCode,
        String fullName,
        String relation,
        Long policyId,
        Long familyId,
        LocalDate coverStartDate,
        LocalDate coverEndDate,
        long familyAvailablePaise
    ) {}

    public record MemberLookupDto(
        Long id,
        String memberCode,
        String fullName,
        String relation,
        LocalDate dob,
        String mobile,
        Long policyId,
        String policyNumber,
        String corporate,
        String insurer,
        String employeeNo,
        Long familyId,
        LocalDate coverStartDate,
        LocalDate coverEndDate,
        long totalSumInsuredPaise,
        long familyAvailablePaise,
        String roomLimitType,
        long roomRentLimitPerDayPaise,
        int copayPercent
    ) {}

    @GetMapping("/search")
    public List<MemberSearchResult> search(
        @AuthenticationPrincipal TenantPrincipal principal,
        @RequestParam(required = false) String memberCode,
        @RequestParam(required = false) String mobile,
        @RequestParam(required = false) String name
    ) {
        return findMatchingMembers(principal, memberCode, mobile, name).stream()
            .map(m -> new MemberSearchResult(
                m.getId(),
                m.getMemberCode(),
                m.getFullName(),
                m.getRelation(),
                m.getPolicyId(),
                m.getFamilyId(),
                m.getCoverStartDate(),
                m.getCoverEndDate(),
                computeFamilyAvailablePaise(m.getFamilyId())
            ))
            .toList();
    }

    @GetMapping("/lookup")
    public List<MemberLookupDto> lookup(
        @AuthenticationPrincipal TenantPrincipal principal,
        @RequestParam(required = false) String memberCode,
        @RequestParam(required = false) String mobile,
        @RequestParam(required = false) String name
    ) {
        return findMatchingMembers(principal, memberCode, mobile, name).stream()
            .map(m -> toLookupDto(principal, m))
            .toList();
    }

    private List<Member> findMatchingMembers(
        TenantPrincipal principal,
        String memberCode,
        String mobile,
        String name
    ) {
        List<Member> found;
        if (memberCode != null && !memberCode.isBlank()) {
            found = memberRepository.findByCompanyIdAndMemberCode(principal.companyId(), memberCode.trim())
                .map(List::of).orElseGet(List::of);
        } else if (mobile != null && !mobile.isBlank()) {
            found = memberRepository.findTop20ByCompanyIdAndMobile(principal.companyId(), mobile.trim());
        } else if (name != null && !name.isBlank()) {
            found = memberRepository.findTop20ByCompanyIdAndFullNameContainingIgnoreCase(principal.companyId(), name.trim());
        } else {
            return List.of();
        }

        return found.stream()
            .filter(m -> {
                if (!"INSURER_VIEWER".equals(principal.roleCode())) {
                    return true;
                }
                return policyRepository.findByIdAndCompanyId(m.getPolicyId(), principal.companyId())
                    .map(p -> p.getInsurerId().equals(principal.insurerId()))
                    .orElse(false);
            })
            .toList();
    }

    private long computeFamilyAvailablePaise(Long familyId) {
        return familyRepository.findById(familyId)
            .map(f -> Math.max(0L, f.getSumInsuredPaise() - f.getUsedAmountPaise() - f.getHeldAmountPaise()))
            .orElse(0L);
    }

    private MemberLookupDto toLookupDto(TenantPrincipal principal, Member m) {
        Policy policy = policyRepository.findByIdAndCompanyId(m.getPolicyId(), principal.companyId()).orElse(null);
        Family family = familyRepository.findById(m.getFamilyId()).orElse(null);
        String policyNumber = policy != null ? policy.getPolicyNo() : "";
        String insurerName = policy != null && insurerRepository != null
            ? insurerRepository.findById(policy.getInsurerId()).map(Insurer::getName).orElse("")
            : "";
        String corporateName = policy != null && corporateRepository != null
            ? corporateRepository.findById(policy.getCorporateId()).map(Corporate::getName).orElse("")
            : "";
        long totalSi = family != null ? family.getSumInsuredPaise() : m.getSumInsuredPaise();
        long available = family != null
            ? Math.max(0L, family.getSumInsuredPaise() - family.getUsedAmountPaise() - family.getHeldAmountPaise())
            : 0L;
        String empNo = family != null && family.getEmpNo() != null ? family.getEmpNo() : "";
        OptionalLong roomLimit = RoomLimitResolver.resolveDailyLimitPaise(m, null);
        return new MemberLookupDto(
            m.getId(),
            m.getMemberCode(),
            m.getFullName(),
            m.getRelation(),
            m.getDob(),
            m.getMobile() != null ? m.getMobile() : "",
            m.getPolicyId(),
            policyNumber,
            corporateName,
            insurerName,
            empNo,
            m.getFamilyId(),
            m.getCoverStartDate(),
            m.getCoverEndDate(),
            totalSi,
            available,
            m.getRoomLimitType(),
            roomLimit.isPresent() ? roomLimit.getAsLong() : 0L,
            m.getCopayPercent()
        );
    }
}
