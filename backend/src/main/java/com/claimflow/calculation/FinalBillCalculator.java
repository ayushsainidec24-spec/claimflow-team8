package com.claimflow.calculation;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

/**
 * Pure server-side final bill calculation engine (BRD R22-R26, Rules 1-4, Annexure A.3).
 * Uses whole paise and BigDecimal arithmetic with HALF_UP rounding to the nearest rupee.
 */
public final class FinalBillCalculator {

    private static final BigDecimal PAISE_PER_RUPEE = BigDecimal.valueOf(100L);
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100L);

    private FinalBillCalculator() {}

    public record BillLineInput(
        String item,
        BillCategory category,
        long billedPaise,
        boolean nonPayable
    ) {}

    public record CalculationInput(
        int stayDays,
        Long roomLimitPerDayPaise,
        long roomChargedPerDayPaise,
        int copayPercent,
        long availableSumInsuredPaise,
        List<BillLineInput> lines
    ) {}

    public record BillLineBreakdown(
        String item,
        BillCategory category,
        long billedPaise,
        long deductedPaise,
        String reason,
        long admissiblePaise
    ) {}

    public record CalculationResult(
        Long roomLimitPerDayPaise,
        long roomChargedPerDayPaise,
        int stayDays,
        BigDecimal proportionApplied,
        List<BillLineBreakdown> lines,
        long totalBilledPaise,
        long totalDeductedPaise,
        long totalAdmissiblePaise,
        int copayPercent,
        long copayPaise,
        long afterCopayPaise,
        long availableSumInsuredPaise,
        long finalApprovedPaise,
        String finalApprovedWords,
        long patientPayablePaise,
        String patientPayableWords
    ) {}

    public static CalculationResult calculate(CalculationInput input) {
        if (input.stayDays() <= 0) {
            throw new IllegalArgumentException("stayDays must be positive");
        }
        if (input.copayPercent() < 0 || input.copayPercent() > 100) {
            throw new IllegalArgumentException("copayPercent must be between 0 and 100");
        }
        if (input.lines() == null || input.lines().isEmpty()) {
            throw new IllegalArgumentException("At least one bill line item is required");
        }

        boolean excessRoomRent = input.roomLimitPerDayPaise() != null
            && input.roomLimitPerDayPaise() > 0
            && input.roomChargedPerDayPaise() > input.roomLimitPerDayPaise();

        BigDecimal proportion = BigDecimal.ONE;
        if (excessRoomRent) {
            proportion = BigDecimal.valueOf(input.roomLimitPerDayPaise())
                .divide(BigDecimal.valueOf(input.roomChargedPerDayPaise()), 6, RoundingMode.HALF_UP);
        }

        List<BillLineBreakdown> breakdowns = new ArrayList<>();
        long totalBilled = 0L;
        long totalDeducted = 0L;
        long totalAdmissible = 0L;

        for (BillLineInput line : input.lines()) {
            if (line.billedPaise() < 0) {
                throw new IllegalArgumentException("billedPaise cannot be negative");
            }
            totalBilled += line.billedPaise();

            if (NonPayableCatalog.isNonPayable(line.item(), line.nonPayable())) {
                totalDeducted += line.billedPaise();
                breakdowns.add(new BillLineBreakdown(
                    line.item(), line.category(), line.billedPaise(), line.billedPaise(), "Non-payable", 0L
                ));
                continue;
            }

            if (excessRoomRent && !line.category().isExemptFromProportion()) {
                long admissible = applyRatioRoundedToRupee(
                    line.billedPaise(),
                    input.roomLimitPerDayPaise(),
                    input.roomChargedPerDayPaise()
                );
                long deducted = line.billedPaise() - admissible;
                String reason = line.category() == BillCategory.ROOM ? "Above limit" : "Proportionate";
                totalDeducted += deducted;
                totalAdmissible += admissible;
                breakdowns.add(new BillLineBreakdown(
                    line.item(), line.category(), line.billedPaise(), deducted, reason, admissible
                ));
                continue;
            }

            totalAdmissible += line.billedPaise();
            breakdowns.add(new BillLineBreakdown(
                line.item(), line.category(), line.billedPaise(), 0L, "", line.billedPaise()
            ));
        }

        long copayPaise = roundHalfUpToNearestRupee(
            BigDecimal.valueOf(totalAdmissible)
                .multiply(BigDecimal.valueOf(input.copayPercent()))
                .divide(HUNDRED, 4, RoundingMode.HALF_UP)
        );

        long afterCopay = Math.max(0L, totalAdmissible - copayPaise);
        long availableCap = Math.max(0L, input.availableSumInsuredPaise());
        long finalApproved = Math.min(afterCopay, availableCap);
        long patientPayable = Math.max(0L, totalBilled - finalApproved);

        return new CalculationResult(
            input.roomLimitPerDayPaise(),
            input.roomChargedPerDayPaise(),
            input.stayDays(),
            proportion,
            breakdowns,
            totalBilled,
            totalDeducted,
            totalAdmissible,
            input.copayPercent(),
            copayPaise,
            afterCopay,
            availableCap,
            finalApproved,
            IndianCurrencyWords.fromPaise(finalApproved),
            patientPayable,
            IndianCurrencyWords.fromPaise(patientPayable)
        );
    }

    /**
     * Exact rational multiplication (billedPaise * limitPerDay / chargedPerDay)
     * rounded HALF_UP to the nearest whole rupee (100 paise).
     */
    private static long applyRatioRoundedToRupee(long billedPaise, long limitPerDayPaise, long chargedPerDayPaise) {
        BigDecimal exactPaise = BigDecimal.valueOf(billedPaise)
            .multiply(BigDecimal.valueOf(limitPerDayPaise))
            .divide(BigDecimal.valueOf(chargedPerDayPaise), 4, RoundingMode.HALF_UP);
        return roundHalfUpToNearestRupee(exactPaise);
    }

    private static long roundHalfUpToNearestRupee(BigDecimal paise) {
        BigDecimal wholeRupees = paise.divide(PAISE_PER_RUPEE, 0, RoundingMode.HALF_UP);
        return wholeRupees.multiply(PAISE_PER_RUPEE).longValueExact();
    }
}
