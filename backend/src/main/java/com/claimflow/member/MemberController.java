package com.claimflow.member;

import com.claimflow.auth.TenantPrincipal;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/members")
public class MemberController {

    private final MemberRepository memberRepository;
    private final PolicyRepository policyRepository;
    private final FamilyRepository familyRepository;

    public MemberController(
        MemberRepository memberRepository,
        PolicyRepository policyRepository,
        FamilyRepository familyRepository
    ) {
        this.memberRepository = memberRepository;
        this.policyRepository = policyRepository;
        this.familyRepository = familyRepository;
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

    @GetMapping("/search")
    public List<MemberSearchResult> search(
        @AuthenticationPrincipal TenantPrincipal principal,
        @RequestParam(required = false) String memberCode,
        @RequestParam(required = false) String mobile,
        @RequestParam(required = false) String name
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
            .map(m -> {
                long available = familyRepository.findById(m.getFamilyId())
                    .map(f -> Math.max(0L, f.getSumInsuredPaise() - f.getUsedAmountPaise() - f.getHeldAmountPaise()))
                    .orElse(0L);
                return new MemberSearchResult(
                    m.getId(),
                    m.getMemberCode(),
                    m.getFullName(),
                    m.getRelation(),
                    m.getPolicyId(),
                    m.getFamilyId(),
                    m.getCoverStartDate(),
                    m.getCoverEndDate(),
                    available
                );
            })
            .toList();
    }
}
