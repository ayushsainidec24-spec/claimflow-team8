package com.claimflow.calculation;

import com.claimflow.member.Member;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.OptionalLong;

/**
 * Resolves a member's daily room rent limit in paise (BRD Rule 1).
 */
public final class RoomLimitResolver {

    private RoomLimitResolver() {}

    public static OptionalLong resolveDailyLimitPaise(Member member, Long singleAcOverridePaise) {
        if (member == null || member.getRoomLimitType() == null) {
            return OptionalLong.empty();
        }
        return switch (member.getRoomLimitType()) {
            case "NO_LIMIT" -> OptionalLong.empty();
            case "FIXED_PAISE" -> member.getRoomLimitValuePaise() != null && member.getRoomLimitValuePaise() > 0
                ? OptionalLong.of(member.getRoomLimitValuePaise())
                : OptionalLong.empty();
            case "PERCENT" -> {
                if (member.getRoomLimitPercent() == null || member.getSumInsuredPaise() <= 0) {
                    yield OptionalLong.empty();
                }
                long paise = BigDecimal.valueOf(member.getSumInsuredPaise())
                    .multiply(member.getRoomLimitPercent())
                    .divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP)
                    .longValueExact();
                yield paise > 0 ? OptionalLong.of(paise) : OptionalLong.empty();
            }
            case "SINGLE_AC" -> singleAcOverridePaise != null && singleAcOverridePaise > 0
                ? OptionalLong.of(singleAcOverridePaise)
                : OptionalLong.empty();
            default -> OptionalLong.empty();
        };
    }
}
