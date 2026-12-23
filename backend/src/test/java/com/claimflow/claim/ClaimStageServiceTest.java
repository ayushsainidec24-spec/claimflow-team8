package com.claimflow.claim;

import com.claimflow.auth.TenantPrincipal;
import com.claimflow.member.Family;
import com.claimflow.member.FamilyRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.lang.reflect.Field;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ClaimStageServiceTest {

    @Mock private ClaimRepository claimRepository;
    @Mock private ClaimStageHistoryRepository historyRepository;
    @Mock private FamilyRepository familyRepository;

    private ClaimStageService stageService;
    private TenantPrincipal medicalOfficer;
    private TenantPrincipal seniorMedicalOfficer;
    private Claim claim;
    private Family family;

    @BeforeEach
    void setUp() throws Exception {
        stageService = new ClaimStageService(claimRepository, historyRepository, familyRepository);

        medicalOfficer = new TenantPrincipal(
            21L, 1L, "AROGYA_MITRA", "Arogya Mitra", 5L,
            "MEDICAL_OFFICER", null, "mo@arogyamitra.demo", "Dr. MO"
        );
        seniorMedicalOfficer = new TenantPrincipal(
            22L, 1L, "AROGYA_MITRA", "Arogya Mitra", 5L,
            "SENIOR_MEDICAL_OFFICER", null, "smo@arogyamitra.demo", "Dr. SMO"
        );

        claim = new Claim();
        setId(claim, 10L);
        claim.setCompanyId(1L);
        claim.setBranchId(5L);
        claim.setFamilyId(30L);
        claim.setStage(ClaimStage.REGISTERED);
        claim.setRegisteredAt(Instant.now().minus(20, ChronoUnit.MINUTES));

        family = new Family();
        setId(family, 30L);
        family.setCompanyId(1L);
        family.setSumInsuredPaise(30_000_000L); // Rs. 3,00,000
        family.setHeldAmountPaise(10_000_000L);  // Rs. 1,00,000 already held
    }

    @Test
    void blocksDisallowedStageTransitionsOnServer() {
        when(claimRepository.findByIdAndCompanyId(10L, 1L)).thenReturn(Optional.of(claim));

        // Cannot skip UNDER_REVIEW and jump straight from REGISTERED -> INITIALLY_APPROVED
        var skip = new ClaimStageService.TransitionClaimRequest(ClaimStage.INITIALLY_APPROVED, 5_000_000L, null);
        assertThatThrownBy(() -> stageService.transition(medicalOfficer, 10L, skip))
            .isInstanceOf(ResponseStatusException.class)
            .hasMessageContaining("409 CONFLICT")
            .hasMessageContaining("not allowed");

        verify(claimRepository, never()).save(any());
        verify(historyRepository, never()).save(any());
    }

    @Test
    void enforcesRoleLimitsAndRecordsActorTimeAndFamilyHold() {
        claim.setStage(ClaimStage.UNDER_REVIEW);
        when(claimRepository.findByIdAndCompanyId(10L, 1L)).thenReturn(Optional.of(claim));
        when(familyRepository.findByIdAndCompanyIdForUpdate(30L, 1L)).thenReturn(Optional.of(family));
        when(claimRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        // Medical officer cannot deny
        var denyAttempt = new ClaimStageService.TransitionClaimRequest(
            ClaimStage.DENIED, null, "EXCLUSION_CLAUSE"
        );
        assertThatThrownBy(() -> stageService.transition(medicalOfficer, 10L, denyAttempt))
            .isInstanceOf(ResponseStatusException.class)
            .hasMessageContaining("403 FORBIDDEN");

        // Medical officer cannot approve > Rs. 2,00,000 (20_000_000 paise)
        var overLimit = new ClaimStageService.TransitionClaimRequest(
            ClaimStage.INITIALLY_APPROVED, 25_000_000L, "Initial approval"
        );
        assertThatThrownBy(() -> stageService.transition(medicalOfficer, 10L, overLimit))
            .isInstanceOf(ResponseStatusException.class)
            .hasMessageContaining("403 FORBIDDEN");

        // Senior Medical Officer approves Rs. 1,50,000 -> succeeds and holds against family sum insured
        var validApproval = new ClaimStageService.TransitionClaimRequest(
            ClaimStage.INITIALLY_APPROVED, 15_000_000L, "Initial approval"
        );
        ClaimService.ClaimSummary result = stageService.transition(seniorMedicalOfficer, 10L, validApproval);

        assertThat(result.stage()).isEqualTo(ClaimStage.INITIALLY_APPROVED);
        assertThat(result.heldAmountPaise()).isEqualTo(15_000_000L);
        assertThat(result.firstResponseAt()).isNotNull();
        assertThat(family.getHeldAmountPaise()).isEqualTo(25_000_000L);

        ArgumentCaptor<ClaimStageHistory> captor = ArgumentCaptor.forClass(ClaimStageHistory.class);
        verify(historyRepository).save(captor.capture());
        assertThat(captor.getValue().getFromStage()).isEqualTo(ClaimStage.UNDER_REVIEW);
        assertThat(captor.getValue().getToStage()).isEqualTo(ClaimStage.INITIALLY_APPROVED);
        assertThat(captor.getValue().getActorUserId()).isEqualTo(22L);
        assertThat(captor.getValue().getBranchId()).isEqualTo(5L);
        assertThat(captor.getValue().getTransitionedAt()).isNotNull();
    }

    @Test
    void blocksApprovalExceedingFamilySumInsuredAndAllowsReopenWithin15Days() {
        claim.setStage(ClaimStage.UNDER_REVIEW);
        when(claimRepository.findByIdAndCompanyId(10L, 1L)).thenReturn(Optional.of(claim));
        when(familyRepository.findByIdAndCompanyIdForUpdate(30L, 1L)).thenReturn(Optional.of(family));

        // Family has 3,00,000 total - 1,00,000 held = 2,00,000 left; requesting 2,50,000 fails
        var exceed = new ClaimStageService.TransitionClaimRequest(
            ClaimStage.INITIALLY_APPROVED, 25_000_000L, "Over sum insured"
        );
        assertThatThrownBy(() -> stageService.transition(seniorMedicalOfficer, 10L, exceed))
            .isInstanceOf(ResponseStatusException.class)
            .hasMessageContaining("409 CONFLICT")
            .hasMessageContaining("sum insured");

        // Closed > 15 days ago cannot reopen
        claim.setStage(ClaimStage.CLOSED);
        claim.setClosedAt(Instant.now().minus(16, ChronoUnit.DAYS));
        var lateReopen = new ClaimStageService.TransitionClaimRequest(
            ClaimStage.UNDER_REVIEW, null, "Additional bill received"
        );
        assertThatThrownBy(() -> stageService.transition(medicalOfficer, 10L, lateReopen))
            .isInstanceOf(ResponseStatusException.class)
            .hasMessageContaining("15 days");

        // Closed 3 days ago can reopen
        claim.setClosedAt(Instant.now().minus(3, ChronoUnit.DAYS));
        when(claimRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        ClaimService.ClaimSummary reopened = stageService.transition(medicalOfficer, 10L, lateReopen);
        assertThat(reopened.stage()).isEqualTo(ClaimStage.UNDER_REVIEW);
    }

    @Test
    void excludesQueryDurationFromNetSlaTime() {
        claim.setStage(ClaimStage.QUERY_RAISED);
        when(claimRepository.findByIdAndCompanyId(10L, 1L)).thenReturn(Optional.of(claim));
        when(claimRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(historyRepository.findByCompanyIdAndClaimIdOrderByTransitionedAtAsc(1L, 10L)).thenReturn(List.of(
            new ClaimStageHistory(1L, 10L, ClaimStage.UNDER_REVIEW, ClaimStage.QUERY_RAISED,
                21L, 5L, "Need discharge card", Instant.now().minus(10, ChronoUnit.MINUTES))
        ));

        var resume = new ClaimStageService.TransitionClaimRequest(ClaimStage.UNDER_REVIEW, null, "Hospital replied");
        ClaimService.ClaimSummary result = stageService.transition(medicalOfficer, 10L, resume);

        assertThat(result.queryPausedSeconds()).isGreaterThanOrEqualTo(590L);
    }

    private static void setId(Object target, long id) throws Exception {
        Field f = target.getClass().getDeclaredField("id");
        f.setAccessible(true);
        f.set(target, id);
    }
}
