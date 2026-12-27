package com.claimflow;

import com.claimflow.loader.MemberLoadBatch;
import com.claimflow.loader.MemberLoadReportFormatter;
import com.claimflow.loader.MemberLoadRow;
import com.claimflow.loader.MemberLoadRowRepository;
import com.claimflow.loader.MemberLoaderService;
import com.claimflow.member.MemberRepository;
import com.claimflow.organisation.OrganisationRepository;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@Testcontainers
class LocalClientFilePostgresLoadTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired private OrganisationRepository organisationRepository;
    @Autowired private MemberLoaderService memberLoaderService;
    @Autowired private MemberLoadRowRepository rowRepository;
    @Autowired private MemberRepository memberRepository;

    @Test
    void loadsClientCsvTwiceInPostgresWithIdenticalDbAndReports() throws Exception {
        Path csvPath = Path.of("..", "local-data", "AMT_MEMBERS_17NOV.csv");
        Assumptions.assumeTrue(Files.exists(csvPath), "Local client CSV not present (skipped in CI)");

        byte[] csvBytes = Files.readAllBytes(csvPath);
        Long arogyaId = organisationRepository.findByCode("AROGYA_MITRA").orElseThrow().getId();

        // First load on clean database
        MemberLoadBatch load1 = memberLoaderService.loadCsv(arogyaId, "AMT_MEMBERS_17NOV.csv", csvBytes);
        long dbMembersAfterLoad1 = memberRepository.countByCompanyId(arogyaId);
        List<MemberLoadRow> rows1 = rowRepository.findByCompanyIdAndBatchIdOrderByRowNumberAsc(arogyaId, load1.getId());
        String report1 = MemberLoadReportFormatter.formatCsvReport(load1, rows1);
        Files.writeString(Path.of("..", "local-data", "load1.csv"), report1, StandardCharsets.UTF_8);

        // Second load without clearing database
        MemberLoadBatch load2 = memberLoaderService.loadCsv(arogyaId, "AMT_MEMBERS_17NOV.csv", csvBytes);
        long dbMembersAfterLoad2 = memberRepository.countByCompanyId(arogyaId);
        List<MemberLoadRow> rows2 = rowRepository.findByCompanyIdAndBatchIdOrderByRowNumberAsc(arogyaId, load2.getId());
        String report2 = MemberLoadReportFormatter.formatCsvReport(load2, rows2);
        Files.writeString(Path.of("..", "local-data", "load2.csv"), report2, StandardCharsets.UTF_8);

        System.out.println("=== PostgreSQL Double-Load Verification (No PII) ===");
        System.out.println("Load 1: batchId=" + load1.getId()
            + ", totalRows=" + load1.getTotalRows()
            + ", loaded=" + load1.getLoadedCount()
            + ", corrected=" + load1.getCorrectedCount()
            + ", leftOut=" + load1.getLeftOutCount()
            + ", dbMembers=" + dbMembersAfterLoad1);
        System.out.println("Load 2: batchId=" + load2.getId()
            + ", totalRows=" + load2.getTotalRows()
            + ", loaded=" + load2.getLoadedCount()
            + ", corrected=" + load2.getCorrectedCount()
            + ", leftOut=" + load2.getLeftOutCount()
            + ", dbMembers=" + dbMembersAfterLoad2);

        assertThat(load1.getTotalRows()).isEqualTo(32_656);
        assertThat(load1.getLoadedCount() + load1.getCorrectedCount() + load1.getLeftOutCount())
            .isEqualTo(32_656);
        assertThat(load2.getId()).isEqualTo(load1.getId());
        assertThat(dbMembersAfterLoad2).isEqualTo(dbMembersAfterLoad1);
        assertThat(report2).isEqualTo(report1);
    }
}
