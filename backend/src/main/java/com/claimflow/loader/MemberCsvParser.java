package com.claimflow.loader;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeFormatterBuilder;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoField;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class MemberCsvParser {

    private static final Pattern LAKH_PATTERN = Pattern.compile("^(\\d+(?:\\.\\d+)?)\\s*(?:L|LAKH|LAKHS)$", Pattern.CASE_INSENSITIVE);
    private static final Pattern YEAR_ONLY_PATTERN = Pattern.compile("^\\d{4}$");
    private static final Pattern PERCENT_PATTERN = Pattern.compile("^(\\d+(?:\\.\\d+)?)\\s*%$");
    private static final List<DateTimeFormatter> DATE_FORMATTERS = List.of(
        DateTimeFormatter.ISO_LOCAL_DATE,
        DateTimeFormatter.ofPattern("yyyy/MM/dd"),
        DateTimeFormatter.ofPattern("d-M-yyyy"),
        DateTimeFormatter.ofPattern("d/M/yyyy"),
        new DateTimeFormatterBuilder().parseCaseInsensitive().appendPattern("d-MMM-yyyy").toFormatter(Locale.ENGLISH),
        new DateTimeFormatterBuilder().parseCaseInsensitive().appendPattern("d/MMM/yyyy").toFormatter(Locale.ENGLISH),
        new DateTimeFormatterBuilder()
            .appendPattern("d/M/")
            .appendValueReduced(ChronoField.YEAR, 2, 2, 1930)
            .toFormatter(Locale.ENGLISH),
        new DateTimeFormatterBuilder()
            .appendPattern("d-M-")
            .appendValueReduced(ChronoField.YEAR, 2, 2, 1930)
            .toFormatter(Locale.ENGLISH)
    );

    private MemberCsvParser() {}

    public record ParsedMoney(long paise, String correction) {}
    public record ParsedDate(LocalDate date, String correction) {}
    public record ParsedRoomLimit(String type, Long paise, BigDecimal percent, String correction) {}

    public static ParsedMoney parseSumInsured(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new IllegalArgumentException("Missing SUM_INSURED");
        }
        String cleaned = raw.trim().replaceFirst("(?i)^(?:RS\\.?|INR)\\s*", "");
        Matcher lakhMatcher = LAKH_PATTERN.matcher(cleaned);
        if (lakhMatcher.matches()) {
            BigDecimal lakhs = new BigDecimal(lakhMatcher.group(1));
            long paise = lakhs.multiply(BigDecimal.valueOf(100_000L)).multiply(BigDecimal.valueOf(100L)).longValueExact();
            return new ParsedMoney(paise, "SUM_INSURED normalised from lakh shorthand");
        }
        String numeric = cleaned.replace(",", "");
        BigDecimal rupees;
        try {
            rupees = new BigDecimal(numeric);
        } catch (NumberFormatException ex) {
            throw new IllegalArgumentException("Invalid SUM_INSURED: " + raw.trim());
        }
        if (rupees.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("SUM_INSURED must be positive");
        }
        long paise = rupees.multiply(BigDecimal.valueOf(100L)).longValueExact();
        String correction = !cleaned.equals(raw.trim()) || cleaned.contains(",")
            ? "SUM_INSURED formatting normalised"
            : null;
        return new ParsedMoney(paise, correction);
    }

    public static ParsedDate parseDob(String raw, LocalDate today) {
        if (raw == null || raw.isBlank()) {
            return new ParsedDate(null, "DOB blank");
        }
        String trimmed = raw.trim();
        if (YEAR_ONLY_PATTERN.matcher(trimmed).matches()) {
            int year = Integer.parseInt(trimmed);
            LocalDate date = LocalDate.of(year, 1, 1);
            if (date.isAfter(today)) {
                throw new IllegalArgumentException("Future date of birth");
            }
            return new ParsedDate(date, "DOB year-only normalised to 01 Jan");
        }
        LocalDate parsed = parseFlexibleDate(trimmed);
        if (parsed.isAfter(today)) {
            throw new IllegalArgumentException("Future date of birth");
        }
        String correction = trimmed.matches("^\\d{4}-\\d{2}-\\d{2}$") ? null : "DOB format normalised";
        return new ParsedDate(parsed, correction);
    }

    public static LocalDate parseFlexibleDate(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new IllegalArgumentException("Missing date");
        }
        String trimmed = raw.trim();
        for (DateTimeFormatter fmt : DATE_FORMATTERS) {
            try {
                return LocalDate.parse(trimmed, fmt);
            } catch (DateTimeParseException ignored) {
            }
        }
        throw new IllegalArgumentException("Unrecognised date format: " + trimmed);
    }

    public static ParsedRoomLimit parseRoomLimit(String raw) {
        if (raw == null || raw.isBlank()) {
            return new ParsedRoomLimit("NO_LIMIT", null, null, "Blank ROOM_LIMIT defaulted to NO_LIMIT");
        }
        String upper = raw.trim().toUpperCase(Locale.ENGLISH);
        if ("NO LIMIT".equals(upper) || "NO_LIMIT".equals(upper) || "UNLIMITED".equals(upper)) {
            return new ParsedRoomLimit("NO_LIMIT", null, null, null);
        }
        if ("SINGLE AC".equals(upper) || "SINGLE_AC".equals(upper)) {
            return new ParsedRoomLimit("SINGLE_AC", null, null, null);
        }
        Matcher pct = PERCENT_PATTERN.matcher(upper);
        if (pct.matches()) {
            return new ParsedRoomLimit("PERCENT", null, new BigDecimal(pct.group(1)), null);
        }
        String numeric = upper.replaceFirst("^(?:RS\\.?|INR)\\s*", "").replace(",", "");
        try {
            BigDecimal rupees = new BigDecimal(numeric);
            return new ParsedRoomLimit("FIXED_PAISE", rupees.multiply(BigDecimal.valueOf(100L)).longValueExact(), null, null);
        } catch (NumberFormatException ex) {
            throw new IllegalArgumentException("Unrecognised ROOM_LIMIT: " + raw.trim());
        }
    }

    public static String normaliseRelation(String raw, List<String> corrections) {
        if (raw == null || raw.isBlank()) {
            throw new IllegalArgumentException("Missing RELATION");
        }
        String upper = raw.trim().toUpperCase(Locale.ENGLISH);
        return switch (upper) {
            case "SELF" -> raw.trim().equals("SELF") ? "SELF" : mark(corrections, "SELF", "RELATION case normalised");
            case "EMP", "EMPLOYEE" -> mark(corrections, "SELF", "RELATION mapped to SELF");
            case "SPOUSE" -> raw.trim().equals("SPOUSE") ? "SPOUSE" : mark(corrections, "SPOUSE", "RELATION case normalised");
            case "WIFE", "HUSBAND" -> mark(corrections, "SPOUSE", "RELATION mapped to SPOUSE");
            case "SON", "DAUGHTER", "CHILD", "CHILD 1", "CHILD 2", "CHILD 3" ->
                raw.trim().equals("CHILD") ? "CHILD" : mark(corrections, "CHILD", "RELATION mapped to CHILD");
            case "FATHER", "MOTHER" -> raw.trim().equals(upper) ? upper : mark(corrections, upper, "RELATION case normalised");
            default -> upper;
        };
    }

    public static String normaliseCorporateName(String raw, List<String> corrections) {
        if (raw == null || raw.isBlank()) {
            throw new IllegalArgumentException("Missing CORPORATE");
        }
        String collapsed = raw.trim().replaceAll("\\s+", " ");
        String stripped = collapsed.replaceAll("(?i)\\s+(Pvt\\.?\\s*Ltd\\.?|Private\\s+Limited)$", "").trim();
        if (!stripped.equalsIgnoreCase(raw.trim())) {
            corrections.add("CORPORATE name normalised");
        }
        return stripped.toUpperCase(Locale.ENGLISH);
    }

    public static String normaliseInsurerCode(String raw, List<String> corrections) {
        if (raw == null || raw.isBlank()) {
            throw new IllegalArgumentException("Missing INSURER");
        }
        String collapsed = raw.trim().replaceAll("\\s+", " ");
        String canonical = collapsed.toUpperCase(Locale.ENGLISH).replaceAll("[^A-Z0-9]+", "_");
        if (!collapsed.equals(raw.trim())) {
            corrections.add("INSURER whitespace normalised");
        }
        return canonical;
    }

    public static String deriveFamilyKey(String rawEmpNo, String memberCode, List<String> corrections) {
        if (rawEmpNo != null && !rawEmpNo.isBlank()) {
            return rawEmpNo.trim().toUpperCase(Locale.ENGLISH);
        }
        int dash = memberCode.indexOf('-');
        if (dash > 0) {
            corrections.add("EMP_NO blank; derived family key from MEMBER_ID prefix");
            return memberCode.substring(0, dash).toUpperCase(Locale.ENGLISH);
        }
        corrections.add("EMP_NO blank; used MEMBER_ID as family key");
        return memberCode.toUpperCase(Locale.ENGLISH);
    }

    public static int parseCopay(String raw, List<String> corrections) {
        if (raw == null || raw.isBlank()) {
            corrections.add("Blank COPAY defaulted to 0%");
            return 0;
        }
        int val;
        try {
            val = Integer.parseInt(raw.trim().replace("%", "").trim());
        } catch (NumberFormatException ex) {
            throw new IllegalArgumentException("Invalid COPAY: " + raw.trim());
        }
        if (val < 0 || val > 100) {
            throw new IllegalArgumentException("Invalid COPAY percent");
        }
        return val;
    }

    public static String joinCorrections(List<String> corrections) {
        if (corrections.isEmpty()) {
            return null;
        }
        return String.join("; ", new ArrayList<>(corrections));
    }

    private static String mark(List<String> corrections, String canonical, String note) {
        corrections.add(note);
        return canonical;
    }
}
