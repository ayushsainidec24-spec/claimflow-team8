package com.claimflow.claim;

import com.claimflow.auth.TenantPrincipal;
import com.claimflow.member.*;
import com.claimflow.numbering.ClaimNumberingService;
import com.claimflow.numbering.ClaimSequence;
import com.claimflow.numbering.ClaimSequenceId;
import com.claimflow.numbering.ClaimSequenceRepository;
import com.claimflow.organisation.Branch;
import com.claimflow.organisation.BranchRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.lang.reflect.Field;
import java.time.LocalDate;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ClaimRegistrationServiceTest {

    @Mock private MemberRepository memberRepository;
    @Mock private PolicyRepository policyRepository;
    @Mock private NetworkHospitalRepository hospitalRepository;
    @Mock private ClaimRepository claimRepository;
    @Mock private ClaimStageHistoryRepository historyRepository;
    @Mock private ClaimSequenceRepository sequenceRepository;
    @Mock private BranchRepository branchRepository;

    private ClaimRegistrationService registrationService;
    private TenantPrincipal deskPrincipal;
    private Member member;
    private Policy policy;
    private NetworkHospital activeHospital;

    @BeforeEach
    void setUp() throws Exception {
        ClaimNumberingService numberingService = new ClaimNumberingService(sequenceRepository, branchRepository);
        registrationService = new ClaimRegistrationService(
            memberRepository, policyRepository, hospitalRepository,
            claimRepository, historyRepository, numberingService
        );

        deskPrincipal = new TenantPrincipal(
            10L, 1L, "AROGYA_MITRA", "Arogya Mitra", 5L,
            "DESK_EXECUTIVE", null, "desk@arogyamitra.demo", "Desk Executive"
        );

        member = new Member();
        setId(member, 100L);
        member.setCompanyId(1L);
        member.setPolicyId(20L);
        member.setFamilyId(30L);
        member.setCoverStartDate(LocalDate.of(2026, 4, 1));
        member.setCoverEndDate(LocalDate.of(2027, 3, 31));

        policy = new Policy();
        setId(policy, 20L);
        policy.setCompanyId(1L);
        policy.setInsurerId(2L);

        activeHospital = new NetworkHospital();
        setId(activeHospital, 50L);
        activeHospital.setCompanyId(1L);
        activeHospital.setCode("HOSP-01");
        activeHospital.setName("City Care Hospital");
        activeHospital.setCity("Hyderabad");
        activeHospital.setActive(true);
    }

    @Test
    void refusesRegistrationWhenCoverNotInForceOnAdmissionDate() {
        when(memberRepository.findByIdAndCompanyId(100L, 1L)).thenReturn(Optional.of(member));

        // 1 day before cover start
        var beforeStart = new ClaimRegistrationService.RegisterClaimRequest(
            100L, 50L, LocalDate.of(2026, 3, 31), "Appendicitis", "Surgery"
        );
        assertThatThrownBy(() -> registrationService.registerClaim(deskPrincipal, beforeStart))
            .isInstanceOf(ResponseStatusException.class)
            .hasMessageContaining("422 UNPROCESSABLE_ENTITY")
            .hasMessageContaining("not in force");

        // 1 day after cover end
        var afterEnd = new ClaimRegistrationService.RegisterClaimRequest(
            100L, 50L, LocalDate.of(2027, 4, 1), "Appendicitis", "Surgery"
        );
        assertThatThrownBy(() -> registrationService.registerClaim(deskPrincipal, afterEnd))
            .isInstanceOf(ResponseStatusException.class)
            .hasMessageContaining("422 UNPROCESSABLE_ENTITY")
            .hasMessageContaining("not in force");

        verify(claimRepository, never()).save(any());
    }

    @Test
    void acceptsRegistrationWhenCoverInForceOnAdmissionDateAndRecordsHistory() throws Exception {
        Branch branch = new Branch();
        setId(branch, 5L);
        setField(branch, "code", "HYD-BEG");

        when(memberRepository.findByIdAndCompanyId(100L, 1L)).thenReturn(Optional.of(member));
        when(policyRepository.findByIdAndCompanyId(20L, 1L)).thenReturn(Optional.of(policy));
        when(hospitalRepository.findByIdAndCompanyId(50L, 1L)).thenReturn(Optional.of(activeHospital));
        when(branchRepository.findByIdAndCompanyId(5L, 1L)).thenReturn(Optional.of(branch));
        when(sequenceRepository.findForUpdate(1L, 5L, "2026-27"))
            .thenReturn(Optional.of(new ClaimSequence(new ClaimSequenceId(1L, 5L, "2026-27"), 0)));
        when(sequenceRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(claimRepository.save(any())).thenAnswer(inv -> {
            Claim c = inv.getArgument(0);
            setId(c, 999L);
            return c;
        });

        var req = new ClaimRegistrationService.RegisterClaimRequest(
            100L, 50L, LocalDate.of(2026, 4, 1), "Appendicitis", "Laparoscopic Appendectomy"
        );

        ClaimService.ClaimSummary summary = registrationService.registerClaim(deskPrincipal, req);

        assertThat(summary.claimNumber()).isEqualTo("HYD-BEG-2026-27-000001");
        assertThat(summary.stage()).isEqualTo(ClaimStage.REGISTERED);

        ArgumentCaptor<ClaimStageHistory> historyCaptor = ArgumentCaptor.forClass(ClaimStageHistory.class);
        verify(historyRepository).save(historyCaptor.capture());
        assertThat(historyCaptor.getValue().getFromStage()).isNull();
        assertThat(historyCaptor.getValue().getToStage()).isEqualTo(ClaimStage.REGISTERED);
        assertThat(historyCaptor.getValue().getActorUserId()).isEqualTo(10L);
        assertThat(historyCaptor.getValue().getBranchId()).isEqualTo(5L);
    }

    @Test
    void refusesRegistrationWhenHospitalIsInactive() {
        activeHospital.setActive(false);
        when(memberRepository.findByIdAndCompanyId(100L, 1L)).thenReturn(Optional.of(member));
        when(policyRepository.findByIdAndCompanyId(20L, 1L)).thenReturn(Optional.of(policy));
        when(hospitalRepository.findByIdAndCompanyId(50L, 1L)).thenReturn(Optional.of(activeHospital));

        var req = new ClaimRegistrationService.RegisterClaimRequest(
            100L, 50L, LocalDate.of(2026, 6, 15), "Fever", "Observation"
        );

        assertThatThrownBy(() -> registrationService.registerClaim(deskPrincipal, req))
            .isInstanceOf(ResponseStatusException.class)
            .hasMessageContaining("network list");
        verify(claimRepository, never()).save(any());
    }

    private static void setId(Object target, long id) throws Exception {
        setField(target, "id", id);
    }

    private static void setField(Object target, String name, Object value) throws Exception {
        Field f = target.getClass().getDeclaredField(name);
        f.setAccessible(true);
        f.set(target, value);
    }
}
