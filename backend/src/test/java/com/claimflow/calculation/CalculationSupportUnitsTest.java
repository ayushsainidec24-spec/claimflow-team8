package com.claimflow.calculation;

import com.claimflow.member.Member;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.OptionalLong;

import static org.assertj.core.api.Assertions.assertThat;

class CalculationSupportUnitsTest {

    @Test
    void resolvesRoomRentLimitsAcrossAllPolicyTypes() {
        Member fixed = new Member();
        fixed.setRoomLimitType("FIXED_PAISE");
        fixed.setRoomLimitValuePaise(300_000L);
        assertThat(RoomLimitResolver.resolveDailyLimitPaise(fixed, null))
            .isEqualTo(OptionalLong.of(300_000L));

        Member percent = new Member();
        percent.setRoomLimitType("PERCENT");
        percent.setSumInsuredPaise(30_000_000L);
        percent.setRoomLimitPercent(new BigDecimal("1.00"));
        assertThat(RoomLimitResolver.resolveDailyLimitPaise(percent, null))
            .isEqualTo(OptionalLong.of(300_000L));

        Member singleAc = new Member();
        singleAc.setRoomLimitType("SINGLE_AC");
        assertThat(RoomLimitResolver.resolveDailyLimitPaise(singleAc, 450_000L))
            .isEqualTo(OptionalLong.of(450_000L));
        assertThat(RoomLimitResolver.resolveDailyLimitPaise(singleAc, null))
            .isEmpty();

        Member noLimit = new Member();
        noLimit.setRoomLimitType("NO_LIMIT");
        assertThat(RoomLimitResolver.resolveDailyLimitPaise(noLimit, null))
            .isEmpty();
        assertThat(RoomLimitResolver.resolveDailyLimitPaise(null, null))
            .isEmpty();
    }

    @Test
    void formatsIndianCurrencyWordsFromPaise() {
        assertThat(IndianCurrencyWords.fromPaise(0L))
            .isEqualTo("Rupees zero only");
        assertThat(IndianCurrencyWords.fromPaise(4_626_000L))
            .isEqualTo("Rupees forty six thousand two hundred sixty only");
        assertThat(IndianCurrencyWords.fromPaise(25_000_000L))
            .isEqualTo("Rupees two lakh fifty thousand only");
        assertThat(IndianCurrencyWords.fromPaise(100_000_000_0L))
            .isEqualTo("Rupees one crore only");
    }

    @Test
    void detectsNonPayableCatalogKeywordsAndExplicitFlags() {
        assertThat(NonPayableCatalog.isNonPayable("Surgical Gloves & Masks", false)).isTrue();
        assertThat(NonPayableCatalog.isNonPayable("Hospital Admission Charge", false)).isTrue();
        assertThat(NonPayableCatalog.isNonPayable("Insulin Injection", true)).isTrue();
        assertThat(NonPayableCatalog.isNonPayable("Insulin Injection", false)).isFalse();
        assertThat(NonPayableCatalog.isNonPayable("   ", false)).isFalse();
    }
}
