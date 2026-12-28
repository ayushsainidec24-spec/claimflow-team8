package com.claimflow;

import com.claimflow.auth.TenantPrincipal;
import com.claimflow.auth.UserAccountRepository;
import com.claimflow.claim.Claim;
import com.claimflow.claim.ClaimRegistrationService;
import com.claimflow.claim.ClaimRepository;
import com.claimflow.claim.ClaimService;
import com.claimflow.claim.ClaimStage;
import com.claimflow.loader.MemberLoadBatch;
import com.claimflow.loader.MemberLoaderService;
import com.claimflow.member.MemberRepository;
import com.claimflow.organisation.OrganisationRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class TenantAndLoaderIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private OrganisationRepository organisationRepository;

    @Autowired
    private UserAccountRepository userAccountRepository;

    @Autowired
    private MemberLoaderService memberLoaderService;

    @Autowired
    private MemberRepository memberRepository;

    @Autowired
    private ClaimRepository claimRepository;

    @Autowired
    private ClaimRegistrationService claimRegistrationService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void loginAndCrossCompanyRecordReturnsNotFound() throws Exception {
        String arogyaToken = login("AROGYA_MITRA", "desk@arogyamitra.demo", "ClaimFlow@123");
        String horizonToken = login("HORIZON_DEMO", "desk@horizondemo.demo", "ClaimFlow@123");

        // Company B starts with an empty claims list
        mockMvc.perform(get("/api/claims")
                .header("Authorization", "Bearer " + horizonToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$").isArray());

        // Seed one synthetic claim in AROGYA_MITRA
        Long arogyaId = organisationRepository.findByCode("AROGYA_MITRA").orElseThrow().getId();
        String syntheticCsv = """
            MEMBER_ID,EMP_NO,POLICY_NO,INSURER,CORPORATE,MEMBER_NAME,MOBILE,RELATION,DOB,SUM_INSURED,ROOM_LIMIT,START_DT,END_DT,COPAY
            SYNTH-1001,EMP-10,POL-SYNTH-1,INS-ALPHA,Synthetic Corp Pvt Ltd,Test Member One,9000000001,SELF,1988-08-12,300000,1%,01-04-2026,31-03-2027,0
            """;
        memberLoaderService.loadCsv(arogyaId, "synthetic.csv", syntheticCsv.getBytes(StandardCharsets.UTF_8));

        Long memberId = memberRepository.findByCompanyIdAndMemberCode(arogyaId, "SYNTH-1001").orElseThrow().getId();
        Long familyId = memberRepository.findByCompanyIdAndMemberCode(arogyaId, "SYNTH-1001").orElseThrow().getFamilyId();
        Long insurerId = jdbcTemplate.queryForObject(
            "SELECT id FROM insurers WHERE company_id = ? LIMIT 1", Long.class, arogyaId);
        Long branchId = jdbcTemplate.queryForObject(
            "SELECT id FROM branches WHERE company_id = ? LIMIT 1", Long.class, arogyaId);
        Long userId = userAccountRepository.findByCompanyIdAndEmailIgnoreCase(arogyaId, "desk@arogyamitra.demo")
            .orElseThrow().getId();
        Long hospitalId = jdbcTemplate.queryForObject(
            "INSERT INTO network_hospitals (company_id, code, name, city) VALUES (?, 'HOSP-SYNTH-1', 'Synthetic Hospital', 'Hyderabad') ON CONFLICT (company_id, code) DO UPDATE SET name = EXCLUDED.name RETURNING id",
            Long.class, arogyaId
        );

        Claim claim = new Claim();
        claim.setCompanyId(arogyaId);
        claim.setBranchId(branchId);
        claim.setInsurerId(insurerId);
        claim.setMemberId(memberId);
        claim.setFamilyId(familyId);
        claim.setHospitalId(hospitalId);
        claim.setClaimNumber("HYD-2026-00001");
        claim.setAdmissionDate(LocalDate.of(2026, 12, 10));
        claim.setDiagnosis("Synthetic Diagnosis");
        claim.setPlannedTreatment("Synthetic Procedure");
        claim.setStage(ClaimStage.REGISTERED);
        claim.setCreatedBy(userId);
        Claim saved = claimRepository.save(claim);

        // Company A can see its own claim
        mockMvc.perform(get("/api/claims/" + saved.getId())
                .header("Authorization", "Bearer " + arogyaToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.claimNumber").value("HYD-2026-00001"));

        // Company B requesting Company A's claim MUST receive 404 "not found" (Annexure A.2)
        mockMvc.perform(get("/api/claims/" + saved.getId())
                .header("Authorization", "Bearer " + horizonToken))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.message").value("not found"));
    }

    @Test
    void loaderIsIdempotentAndAccountsForEveryRow() {
        Long arogyaId = organisationRepository.findByCode("AROGYA_MITRA").orElseThrow().getId();
        String csv = """
            MEMBER_ID,EMP_NO,POLICY_NO,INSURER,CORPORATE,MEMBER_NAME,MOBILE,RELATION,DOB,SUM_INSURED,ROOM_LIMIT,START_DT,END_DT,COPAY
            SYNTH-2001,EMP-20,POL-SYNTH-2,INS-ALPHA,Demo Tech,Demo Self,9000000011,SELF,1985-05-10,500000,NO LIMIT,2026-04-01,2027-03-31,0
            SYNTH-2001-1,,POL-SYNTH-2,INS-ALPHA,Demo Tech Pvt Ltd,Demo Spouse,9000000012,Wife,1990,5 L,1%,01/04/26,31/03/27,10
            SYNTH-2002,EMP-21,POL-SYNTH-2,INS-ALPHA,Demo Tech,Future Dob Member,9000000013,CHILD 1,2030-01-01,500000,1%,2026-04-01,2027-03-31,0
            """;
        byte[] bytes = csv.getBytes(StandardCharsets.UTF_8);

        MemberLoadBatch first = memberLoaderService.loadCsv(arogyaId, "idempotent-test.csv", bytes);
        long countAfterFirst = memberRepository.countByCompanyId(arogyaId);

        MemberLoadBatch second = memberLoaderService.loadCsv(arogyaId, "idempotent-test.csv", bytes);
        long countAfterSecond = memberRepository.countByCompanyId(arogyaId);

        assertThat(first.getTotalRows()).isEqualTo(3);
        assertThat(first.getLoadedCount()).isEqualTo(1);
        assertThat(first.getCorrectedCount()).isEqualTo(1);
        assertThat(first.getLeftOutCount()).isEqualTo(1);
        assertThat(first.getLoadedCount() + first.getCorrectedCount() + first.getLeftOutCount())
            .isEqualTo(first.getTotalRows());

        assertThat(second.getId()).isEqualTo(first.getId());
        assertThat(countAfterSecond).isEqualTo(countAfterFirst);
    }

    @Test
    void twentyParallelRegistrationsInPostgresProduceTwentyConsecutiveNumbers() throws Exception {
        Long horizonId = organisationRepository.findByCode("HORIZON_DEMO").orElseThrow().getId();
        String csv = """
            MEMBER_ID,EMP_NO,POLICY_NO,INSURER,CORPORATE,MEMBER_NAME,MOBILE,RELATION,DOB,SUM_INSURED,ROOM_LIMIT,START_DT,END_DT,COPAY
            SYNTH-CONC-1,EMP-C1,POL-CONC-1,INS-CONC,Conc Corp,Conc Member,9000000099,SELF,1990-01-01,500000,1%,2026-04-01,2027-03-31,0
            """;
        memberLoaderService.loadCsv(horizonId, "conc.csv", csv.getBytes(StandardCharsets.UTF_8));

        Long memberId = memberRepository.findByCompanyIdAndMemberCode(horizonId, "SYNTH-CONC-1").orElseThrow().getId();
        Long branchId = jdbcTemplate.queryForObject(
            "SELECT id FROM branches WHERE company_id = ? LIMIT 1", Long.class, horizonId);
        Long userId = userAccountRepository.findByCompanyIdAndEmailIgnoreCase(horizonId, "desk@horizondemo.demo")
            .orElseThrow().getId();
        Long hospitalId = jdbcTemplate.queryForObject(
            "INSERT INTO network_hospitals (company_id, code, name, city) VALUES (?, 'HOSP-CONC-1', 'Conc Hospital', 'Bengaluru') ON CONFLICT (company_id, code) DO UPDATE SET name = EXCLUDED.name RETURNING id",
            Long.class, horizonId
        );

        TenantPrincipal principal = new TenantPrincipal(
            userId, horizonId, "HORIZON_DEMO", "Horizon Demo", branchId,
            "DESK_EXECUTIVE", null, "desk@horizondemo.demo", "Horizon Desk"
        );

        int threads = 20;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<String>> futures = new ArrayList<>();

        for (int i = 0; i < threads; i++) {
            futures.add(pool.submit(() -> {
                ready.countDown();
                start.await(10, TimeUnit.SECONDS);
                ClaimService.ClaimSummary created = claimRegistrationService.registerClaim(
                    principal,
                    new ClaimRegistrationService.RegisterClaimRequest(
                        memberId, hospitalId, LocalDate.of(2026, 12, 20), "Concurrent Test", "Observation"
                    )
                );
                return created.claimNumber();
            }));
        }

        assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
        start.countDown();

        List<String> numbers = new ArrayList<>();
        for (Future<String> future : futures) {
            numbers.add(future.get(15, TimeUnit.SECONDS));
        }
        pool.shutdown();

        List<String> expected = new ArrayList<>();
        for (int seq = 1; seq <= 20; seq++) {
            expected.add("BLR-HQ-2026-27-%06d".formatted(seq));
        }

        assertThat(numbers).hasSize(20);
        assertThat(new HashSet<>(numbers)).hasSize(20);
        assertThat(numbers).containsExactlyInAnyOrderElementsOf(expected);
    }

    private String login(String companyCode, String email, String password) throws Exception {
        String body = """
            {"companyCode":"%s","email":"%s","password":"%s"}
            """.formatted(companyCode, email, password);

        MvcResult result = mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
            .andExpect(status().isOk())
            .andReturn();

        String json = result.getResponse().getContentAsString();
        int idx = json.indexOf("\"token\":\"") + 9;
        int end = json.indexOf("\"", idx);
        return json.substring(idx, end);
    }
}
