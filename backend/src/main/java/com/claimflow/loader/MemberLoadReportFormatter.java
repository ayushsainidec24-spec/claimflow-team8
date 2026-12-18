package com.claimflow.loader;

import java.util.List;

/**
 * Formats a PII-free CSV/text reconciliation report with one line per row
 * and explicit summary totals verifying loaded + corrected + leftOut == totalRows.
 */
public final class MemberLoadReportFormatter {

    private MemberLoadReportFormatter() {}

    public static String formatCsvReport(MemberLoadBatch batch, List<MemberLoadRow> rows) {
        StringBuilder sb = new StringBuilder();
        sb.append("# ClaimFlow Member Load Report\n");
        sb.append("# batchId=").append(batch.getId())
            .append(", file=").append(escapeCsv(batch.getFileName()))
            .append(", sha256=").append(batch.getFileSha256())
            .append(", status=").append(batch.getStatus()).append('\n');
        sb.append("# totalRows=").append(batch.getTotalRows())
            .append(", loaded=").append(batch.getLoadedCount())
            .append(", corrected=").append(batch.getCorrectedCount())
            .append(", leftOut=").append(batch.getLeftOutCount())
            .append(", accountedSum=").append(batch.getLoadedCount() + batch.getCorrectedCount() + batch.getLeftOutCount())
            .append('\n');
        sb.append("row_number,member_id,status,reason\n");
        for (MemberLoadRow row : rows) {
            sb.append(row.getRowNumber()).append(',')
                .append(escapeCsv(row.getRawMemberCode())).append(',')
                .append(escapeCsv(row.getStatus())).append(',')
                .append(escapeCsv(row.getMessage())).append('\n');
        }
        return sb.toString();
    }

    private static String escapeCsv(String value) {
        if (value == null) {
            return "";
        }
        boolean needsQuotes = value.contains(",") || value.contains("\"") || value.contains("\n") || value.contains("\r");
        if (!needsQuotes) {
            return value;
        }
        return "\"" + value.replace("\"", "\"\"") + "\"";
    }
}
