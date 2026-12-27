package com.claimflow.calculation;

import com.claimflow.auth.TenantPrincipal;
import com.claimflow.claim.Claim;
import com.claimflow.claim.ClaimRepository;
import com.claimflow.claim.ClaimStage;
import com.claimflow.member.Family;
import com.claimflow.member.FamilyRepository;
import com.claimflow.member.Member;
import com.claimflow.member.MemberRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.lang.reflect.Field;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FinalBillCalculationServiceTest {

    @Mock private ClaimRepository claimRepository;
    @Mock private MemberRepository memberRepository;
    @Mock private FamilyRepository familyRepository;

    private FinalBillCalculationService service;
    private TenantPrincipal principal;
    private Claim claim;
    private Member member;
    private Family family;

    @BeforeEach
    void setUp() throws Exception {
        service = new FinalBillCalculationService(claimRepository, memberRepository, familyRepository);
        principal = new TenantPrincipal(
            1L, 1L, "AROGYA_MITRA", "Arogya Mitra", 5L,
            "MEDICAL_OFFICER", null, "mo@arogyamitra.demo", "Dr. MO"
        );

        claim = new Claim();
        setId(claim, 55L);
        claim.setCompanyId(1L);
        claim.setMemberId(100L);
        claim.setFamilyId(30L);
        claim.setStage(ClaimStage.FINAL_BILL_RECEIVED);
        claim.setHeldAmountPaise(4_000_000L); // Rs. 40,000 held

        member = new Member();
        setId(member, 100L);
        member.setCompanyId(1L);
        member.setFamilyId(30L);
        member.setRoomLimitType("FIXED_PAISE");
        member.setRoomLimitValuePaise(300_000L); // Rs. 3,000/day
        member.setCopayPercent(10);

        family = new Family();
        setId(family, 30L);
        family.setCompanyId(1L);
        family.setSumInsuredPaise(20_000_000L); // Rs. 2,00,000
        family.setHeldAmountPaise(6_000_000L);  // Rs. 40,000 (this claim) + Rs. 20,000 (other claim)
        family.setUsedAmountPaise(15_000_000L); // Rs. 1,50,000 already used -> Rs. 30,000 left for this claim
    }

    @Test
    void applyReplacesHeldAmountWithFinalApprovedCappedAtRemainingSumInsured() {
        when(claimRepository.findByIdAndCompanyId(55L, 1L)).thenReturn(Optional.of(claim));
        when(memberRepository.findByIdAndCompanyId(100L, 1L)).thenReturn(Optional.of(member));
        when(familyRepository.findByIdAndCompanyIdForUpdate(30L, 1L)).thenReturn(Optional.of(family));
        when(claimRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(familyRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        var req = new FinalBillCalculationService.CalculateBillRequest(
            2,
            300_000L,
            null,
            true,
            List.of(
                new FinalBillCalculationService.BillLineRequest("Room rent", BillCategory.ROOM, 600_000L, false),
                new FinalBillCalculationService.BillLineRequest("Procedure", BillCategory.PROFESSIONAL_FEES, 7_400_000L, false)
            )
        );

        var result = service.calculateForClaim(principal, 55L, req);

        // 80,000 admissible - 10% copay = 72,000, capped at 30,000 remaining family SI
        assertThat(result.finalApprovedPaise()).isEqualTo(3_000_000L);
        assertThat(claim.getHeldAmountPaise()).isZero();
        assertThat(claim.getFinalApprovedPaise()).isEqualTo(3_000_000L);
        assertThat(family.getHeldAmountPaise()).isEqualTo(2_000_000L); // only the other claim's Rs. 20,000 remains held
        assertThat(family.getUsedAmountPaise()).isEqualTo(18_000_000L); // 1,50,000 + 30,000
    }

    @Test
    void blocksApplyingCalculationWhenStageIsNotFinalBillReceived() {
        claim.setStage(ClaimStage.UNDER_REVIEW);
        when(claimRepository.findByIdAndCompanyId(55L, 1L)).thenReturn(Optional.of(claim));

        var req = new FinalBillCalculationService.CalculateBillRequest(
            1,
            300_000L,
            null,
            true,
            List.of(new FinalBillCalculationService.BillLineRequest("Room", BillCategory.ROOM, 300_000L, false))
        );

        assertThatThrownBy(() -> service.calculateForClaim(principal, 55L, req))
            .isInstanceOf(ResponseStatusException.class)
            .hasMessageContaining("409 CONFLICT");
    }

    private static void setId(Object target, long id) throws Exception {
        Field f = target.getClass().getDeclaredField("id");
        f.setAccessible(true);
        f.set(target, id);
    }
}
