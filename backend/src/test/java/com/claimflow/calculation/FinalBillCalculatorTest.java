package com.claimflow.calculation;

import com.claimflow.member.Member;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class FinalBillCalculatorTest {

    private static long rs(long rupees) {
        return rupees * 100L;
    }

    @Test
    void reviewCase1_matchesArogyaMitraFormatSheetHandCalculation() {
        // AMT_document_formats.pdf Page 2: 4 days, limit 3,000/day, charged 5,000/day (0.6 proportion), 10% co-pay
        var input = new FinalBillCalculator.CalculationInput(
            4,
            rs(3_000),
            rs(5_000),
            10,
            rs(500_000),
            List.of(
                new FinalBillCalculator.BillLineInput("Room rent, 4 days", BillCategory.ROOM, rs(20_000), false),
                new FinalBillCalculator.BillLineInput("Surgeon fee", BillCategory.PROFESSIONAL_FEES, rs(45_000), false),
                new FinalBillCalculator.BillLineInput("Gloves, masks", BillCategory.CONSUMABLES, rs(1_850), false),
                new FinalBillCalculator.BillLineInput("Medicines", BillCategory.PHARMACY, rs(12_400), false)
            )
        );

        var result = FinalBillCalculator.calculate(input);

        assertThat(result.proportionApplied()).isEqualByComparingTo(new BigDecimal("0.600000"));
        assertThat(result.lines().get(0).deductedPaise()).isEqualTo(rs(8_000));
        assertThat(result.lines().get(0).admissiblePaise()).isEqualTo(rs(12_000));
        assertThat(result.lines().get(0).reason()).isEqualTo("Above limit");

        assertThat(result.lines().get(1).deductedPaise()).isEqualTo(rs(18_000));
        assertThat(result.lines().get(1).admissiblePaise()).isEqualTo(rs(27_000));
        assertThat(result.lines().get(1).reason()).isEqualTo("Proportionate");

        assertThat(result.lines().get(2).deductedPaise()).isEqualTo(rs(1_850));
        assertThat(result.lines().get(2).admissiblePaise()).isEqualTo(0L);
        assertThat(result.lines().get(2).reason()).isEqualTo("Non-payable");

        assertThat(result.lines().get(3).deductedPaise()).isEqualTo(0L);
        assertThat(result.lines().get(3).admissiblePaise()).isEqualTo(rs(12_400));

        assertThat(result.totalBilledPaise()).isEqualTo(rs(79_250));
        assertThat(result.totalDeductedPaise()).isEqualTo(rs(27_850));
        assertThat(result.totalAdmissiblePaise()).isEqualTo(rs(51_400));
        assertThat(result.copayPaise()).isEqualTo(rs(5_140));
        assertThat(result.finalApprovedPaise()).isEqualTo(rs(46_260));
        assertThat(result.patientPayablePaise()).isEqualTo(rs(32_990));
        assertThat(result.finalApprovedWords()).isEqualTo("Rupees forty six thousand two hundred sixty only");
    }

    @Test
    void reviewCase2_onePercentRoomLimitAndHalfUpRoundingToNearestRupee() {
        // Member with 1% of Rs. 3,00,000 = Rs. 3,000/day, charged 4,000/day (0.75), 15% co-pay
        Member member = new Member();
        member.setSumInsuredPaise(rs(300_000));
        member.setRoomLimitType("PERCENT");
        member.setRoomLimitPercent(new BigDecimal("1.00"));

        long dailyLimit = RoomLimitResolver.resolveDailyLimitPaise(member, null).orElseThrow();
        assertThat(dailyLimit).isEqualTo(rs(3_000));

        var input = new FinalBillCalculator.CalculationInput(
            3,
            dailyLimit,
            rs(4_000),
            15,
            rs(300_000),
            List.of(
                new FinalBillCalculator.BillLineInput("General ward, 3 days", BillCategory.ROOM, rs(12_000), false),
                new FinalBillCalculator.BillLineInput("Lab investigations", BillCategory.INVESTIGATIONS, rs(5_555), false),
                new FinalBillCalculator.BillLineInput("Surgical consumables", BillCategory.CONSUMABLES, rs(3_000), false),
                new FinalBillCalculator.BillLineInput("Admission kit", BillCategory.OTHER, rs(500), true)
            )
        );

        var result = FinalBillCalculator.calculate(input);

        // 5,555 * 0.75 = 4,166.25 -> HALF_UP to nearest rupee = 4,166; Consumables exempt from proportion
        assertThat(result.lines().get(0).admissiblePaise()).isEqualTo(rs(9_000));
        assertThat(result.lines().get(1).admissiblePaise()).isEqualTo(rs(4_166));
        assertThat(result.lines().get(2).admissiblePaise()).isEqualTo(rs(3_000));
        assertThat(result.lines().get(3).admissiblePaise()).isEqualTo(0L);

        // Total admissible = 16,166; 15% co-pay = 2,424.90 -> HALF_UP = 2,425
        assertThat(result.totalAdmissiblePaise()).isEqualTo(rs(16_166));
        assertThat(result.copayPaise()).isEqualTo(rs(2_425));
        assertThat(result.finalApprovedPaise()).isEqualTo(rs(13_741));
        assertThat(result.patientPayablePaise()).isEqualTo(rs(7_314));
    }

    @Test
    void reviewCase3_capsFinalApprovedAtRemainingFamilySumInsured() {
        // NO_LIMIT room, available SI = 30,000, bill admissible = 80,000, 10% co-pay -> after co-pay 72,000 -> capped at 30,000
        var input = new FinalBillCalculator.CalculationInput(
            2,
            null,
            rs(3_000),
            10,
            rs(30_000),
            List.of(
                new FinalBillCalculator.BillLineInput("Room, 2 days", BillCategory.ROOM, rs(6_000), false),
                new FinalBillCalculator.BillLineInput("ICU and procedure", BillCategory.ICU, rs(74_000), false)
            )
        );

        var result = FinalBillCalculator.calculate(input);

        assertThat(result.totalAdmissiblePaise()).isEqualTo(rs(80_000));
        assertThat(result.copayPaise()).isEqualTo(rs(8_000));
        assertThat(result.afterCopayPaise()).isEqualTo(rs(72_000));
        assertThat(result.finalApprovedPaise()).isEqualTo(rs(30_000));
        assertThat(result.patientPayablePaise()).isEqualTo(rs(50_000));
    }

    @Test
    void formatsIndianCurrencyWordsCorrectly() {
        assertThat(IndianCurrencyWords.fromPaise(rs(60_000))).isEqualTo("Rupees sixty thousand only");
        assertThat(IndianCurrencyWords.fromPaise(rs(2_50_000))).isEqualTo("Rupees two lakh fifty thousand only");
    }
}
