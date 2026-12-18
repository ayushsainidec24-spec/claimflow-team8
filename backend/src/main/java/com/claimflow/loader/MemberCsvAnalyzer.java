package com.claimflow.loader;

import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.springframework.stereotype.Component;

import java.io.ByteArrayInputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.*;

/**
 * Pure CSV reader and validator (no database writes) that counts every row
 * and classifies it as LOADED, LOADED_WITH_CORRECTION, or LEFT_OUT with reasons.
 */
@Component
public class MemberCsvAnalyzer {

    public record RowOutcome(int rowNumber, String memberCode, String status, String reason) {}

    public record AnalysisSummary(
        int totalRows,
        int loadedCount,
        int correctedCount,
        int leftOutCount,
        Map<String, Integer> reasonCounts,
        List<RowOutcome> rows
    ) {}

    public AnalysisSummary analyze(byte[] csvBytes) {
        int total = 0;
        int loaded = 0;
        int corrected = 0;
        int leftOut = 0;
        Map<String, Integer> reasonCounts = new LinkedHashMap<>();
        List<RowOutcome> outcomes = new ArrayList<>();
        Set<String> seenMemberCodes = new HashSet<>();
        LocalDate today = LocalDate.now();

        CSVFormat format = CSVFormat.DEFAULT.builder()
            .setHeader()
            .setSkipHeaderRecord(true)
            .setIgnoreHeaderCase(true)
            .setTrim(true)
            .setIgnoreEmptyLines(true)
            .build();

        try (var reader = new InputStreamReader(new ByteArrayInputStream(csvBytes), StandardCharsets.UTF_8);
             var parser = new CSVParser(reader, format)) {

            for (CSVRecord rec : parser) {
                total++;
                String rawMemberCode = getField(rec, "MEMBER_ID");
                try {
                    List<String> corrections = validateAndNormalise(rec, today, seenMemberCodes);
                    if (corrections.isEmpty()) {
                        loaded++;
                        outcomes.add(new RowOutcome(total, rawMemberCode, MemberLoaderService.STATUS_LOADED, "Loaded cleanly"));
                    } else {
                        corrected++;
                        for (String c : corrections) {
                            reasonCounts.merge("CORRECTION: " + c, 1, Integer::sum);
                        }
                        outcomes.add(new RowOutcome(
                            total,
                            rawMemberCode,
                            MemberLoaderService.STATUS_CORRECTED,
                            MemberCsvParser.joinCorrections(corrections)
                        ));
                    }
                } catch (Exception ex) {
                    leftOut++;
                    String msg = ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName();
                    reasonCounts.merge("LEFT_OUT: " + msg, 1, Integer::sum);
                    outcomes.add(new RowOutcome(total, rawMemberCode, MemberLoaderService.STATUS_LEFT_OUT, msg));
                }
            }
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to analyze member CSV", ex);
        }

        return new AnalysisSummary(total, loaded, corrected, leftOut, reasonCounts, outcomes);
    }

    private static List<String> validateAndNormalise(CSVRecord rec, LocalDate today, Set<String> seenMemberCodes) {
        String memberCode = requireField(rec, "MEMBER_ID", 80);
        String insurerRaw = requireField(rec, "INSURER", 200);
        String corporateRaw = requireField(rec, "CORPORATE", 200);
        requireField(rec, "POLICY_NO", 80);
        requireField(rec, "MEMBER_NAME", 160);

        List<String> corrections = new ArrayList<>();
        if (!seenMemberCodes.add(memberCode)) {
            corrections.add("Duplicate MEMBER_ID in batch; updated to latest row");
        }

        MemberCsvParser.normaliseCorporateName(corporateRaw, corrections);
        MemberCsvParser.normaliseInsurerCode(insurerRaw, corrections);
        MemberCsvParser.normaliseRelation(getField(rec, "RELATION"), corrections);

        var sumInsured = MemberCsvParser.parseSumInsured(getField(rec, "SUM_INSURED"));
        if (sumInsured.correction() != null) {
            corrections.add(sumInsured.correction());
        }

        var dob = MemberCsvParser.parseDob(getField(rec, "DOB"), today);
        if (dob.correction() != null) {
            corrections.add(dob.correction());
        }

        LocalDate endDt = MemberCsvParser.parseFlexibleDate(getField(rec, "END_DT"));
        String startRaw = getField(rec, "START_DT");
        LocalDate startDt;
        if (startRaw == null || startRaw.isBlank()) {
            startDt = endDt.minusYears(1).plusDays(1);
            corrections.add("Blank START_DT defaulted from END_DT");
        } else {
            startDt = MemberCsvParser.parseFlexibleDate(startRaw);
        }
        if (startDt.isAfter(endDt)) {
            throw new IllegalArgumentException("START_DT is after END_DT");
        }

        var roomLimit = MemberCsvParser.parseRoomLimit(getField(rec, "ROOM_LIMIT"));
        if (roomLimit.correction() != null) {
            corrections.add(roomLimit.correction());
        }

        MemberCsvParser.parseCopay(getField(rec, "COPAY"), corrections);
        MemberCsvParser.deriveFamilyKey(getField(rec, "EMP_NO"), memberCode, corrections);
        return corrections;
    }

    private static String getField(CSVRecord rec, String column) {
        return rec.isMapped(column) ? rec.get(column) : null;
    }

    private static String requireField(CSVRecord rec, String column, int maxLen) {
        String val = getField(rec, column);
        if (val == null || val.isBlank()) {
            throw new IllegalArgumentException("Missing " + column);
        }
        String trimmed = val.trim();
        if (trimmed.length() > maxLen) {
            throw new IllegalArgumentException(column + " exceeds max length " + maxLen);
        }
        return trimmed;
    }
}
