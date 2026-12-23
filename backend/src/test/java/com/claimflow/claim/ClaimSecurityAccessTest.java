package com.claimflow.claim;

import com.claimflow.auth.ApiExceptionHandler;
import com.claimflow.auth.JwtAuthenticationFilter;
import com.claimflow.auth.JwtService;
import com.claimflow.auth.SecurityConfig;
import com.claimflow.auth.TenantPrincipal;
import com.claimflow.member.*;
import com.claimflow.numbering.ClaimNumberingService;
import com.claimflow.numbering.ClaimSequenceRepository;
import com.claimflow.organisation.BranchRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.lang.reflect.Field;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = ClaimController.class)
@Import({
    SecurityConfig.class,
    JwtService.class,
    JwtAuthenticationFilter.class,
    ApiExceptionHandler.class,
    ClaimService.class,
    ClaimRegistrationService.class,
    ClaimStageService.class,
    ClaimNumberingService.class
})
class ClaimSecurityAccessTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtService jwtService;

    @MockitoBean private ClaimRepository claimRepository;
    @MockitoBean private ClaimStageHistoryRepository historyRepository;
    @MockitoBean private MemberRepository memberRepository;
    @MockitoBean private PolicyRepository policyRepository;
    @MockitoBean private NetworkHospitalRepository hospitalRepository;
    @MockitoBean private FamilyRepository familyRepository;
    @MockitoBean private ClaimSequenceRepository sequenceRepository;
    @MockitoBean private BranchRepository branchRepository;

    @Test
    void rejectsUnauthenticatedRequestsWith401() throws Exception {
        mockMvc.perform(get("/api/claims"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void preventsCompanyBFromReadingCompanyAClaims() throws Exception {
        Claim companyAClaim = buildClaim(77L, 1L, 10L, "HYD-BEG-2026-27-000001");
        when(claimRepository.findByIdAndCompanyId(77L, 1L)).thenReturn(Optional.of(companyAClaim));
        when(claimRepository.findByIdAndCompanyId(77L, 2L)).thenReturn(Optional.empty());
        when(claimRepository.findByCompanyIdOrderByRegisteredAtDesc(2L)).thenReturn(List.of());

        String companyAToken = jwtService.generateToken(new TenantPrincipal(
            1L, 1L, "AROGYA_MITRA", "Arogya Mitra", 5L,
            "DESK_EXECUTIVE", null, "desk@arogyamitra.demo", "Desk A"
        ));
        String companyBToken = jwtService.generateToken(new TenantPrincipal(
            2L, 2L, "HORIZON_DEMO", "Horizon Demo", 6L,
            "DESK_EXECUTIVE", null, "desk@horizondemo.demo", "Desk B"
        ));

        // Company A can read its own claim
        mockMvc.perform(get("/api/claims/77")
                .header("Authorization", "Bearer " + companyAToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.claimNumber").value("HYD-BEG-2026-27-000001"));

        // Company B sees an empty list and gets 404 "not found" on Company A's claim ID
        mockMvc.perform(get("/api/claims")
                .header("Authorization", "Bearer " + companyBToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$").isEmpty());

        mockMvc.perform(get("/api/claims/77")
                .header("Authorization", "Bearer " + companyBToken))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.message").value("not found"));
    }

    @Test
    void restrictsInsurerViewerToOwnInsurerReadOnlyAccess() throws Exception {
        when(claimRepository.findByIdAndCompanyIdAndInsurerId(77L, 1L, 10L))
            .thenReturn(Optional.of(buildClaim(77L, 1L, 10L, "HYD-BEG-2026-27-000001")));
        when(claimRepository.findByIdAndCompanyIdAndInsurerId(88L, 1L, 10L))
            .thenReturn(Optional.empty());

        String insurer1ViewerToken = jwtService.generateToken(new TenantPrincipal(
            3L, 1L, "AROGYA_MITRA", "Arogya Mitra", 5L,
            "INSURER_VIEWER", 10L, "viewer1@arogyamitra.demo", "Viewer 1"
        ));

        // Own insurer's claim succeeds
        mockMvc.perform(get("/api/claims/77")
                .header("Authorization", "Bearer " + insurer1ViewerToken))
            .andExpect(status().isOk());

        // Another insurer's claim in the same company returns 404 "not found"
        mockMvc.perform(get("/api/claims/88")
                .header("Authorization", "Bearer " + insurer1ViewerToken))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.message").value("not found"));

        // Insurer viewer is blocked (403 Forbidden) from registering or transitioning claims
        mockMvc.perform(post("/api/claims")
                .header("Authorization", "Bearer " + insurer1ViewerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"memberId\":1,\"hospitalId\":1,\"admissionDate\":\"2026-12-20\",\"diagnosis\":\"Dx\",\"plannedTreatment\":\"Tx\"}"))
            .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/claims/77/transition")
                .header("Authorization", "Bearer " + insurer1ViewerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"targetStage\":\"UNDER_REVIEW\"}"))
            .andExpect(status().isForbidden());
    }

    private static Claim buildClaim(Long id, Long companyId, Long insurerId, String claimNumber) throws Exception {
        Claim c = new Claim();
        Field f = Claim.class.getDeclaredField("id");
        f.setAccessible(true);
        f.set(c, id);
        c.setCompanyId(companyId);
        c.setBranchId(5L);
        c.setInsurerId(insurerId);
        c.setMemberId(100L);
        c.setFamilyId(30L);
        c.setHospitalId(50L);
        c.setClaimNumber(claimNumber);
        c.setAdmissionDate(LocalDate.of(2026, 12, 20));
        c.setDiagnosis("Test Diagnosis");
        c.setPlannedTreatment("Test Procedure");
        c.setStage(ClaimStage.REGISTERED);
        c.setCreatedBy(1L);
        return c;
    }
}
