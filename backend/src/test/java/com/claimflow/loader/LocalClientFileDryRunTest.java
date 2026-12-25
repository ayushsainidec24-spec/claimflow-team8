package com.claimflow.loader;

import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class LocalClientFileDryRunTest {

    @Test
    void analyzesLocalClientFileAndAccountsForAllRowsWithoutPiiLogging() throws Exception {
        Path csvPath = Path.of("..", "local-data", "AMT_MEMBERS_17NOV.csv");
        Assumptions.assumeTrue(Files.exists(csvPath), "Local client CSV not present (skipped in CI)");

        byte[] bytes = Files.readAllBytes(csvPath);
        MemberCsvAnalyzer analyzer = new MemberCsvAnalyzer();
        MemberCsvAnalyzer.AnalysisSummary summary = analyzer.analyze(bytes);

        System.out.println("=== AMT_MEMBERS_17NOV.csv Dry-Run Summary (No PII) ===");
        System.out.println("totalRows=" + summary.totalRows()
            + ", loaded=" + summary.loadedCount()
            + ", corrected=" + summary.correctedCount()
            + ", leftOut=" + summary.leftOutCount());

        summary.reasonCounts().entrySet().stream()
            .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
            .forEach(e -> System.out.println("  " + e.getValue() + "x -> " + e.getKey()));

        assertThat(summary.totalRows()).isEqualTo(32_656);
        assertThat(summary.loadedCount() + summary.correctedCount() + summary.leftOutCount())
            .isEqualTo(summary.totalRows());
    }
}
