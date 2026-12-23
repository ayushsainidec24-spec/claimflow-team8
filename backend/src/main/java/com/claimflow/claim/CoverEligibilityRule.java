package com.claimflow.claim;

import com.claimflow.member.Member;
import java.time.LocalDate;

/**
 * BRD R8 & Business Rules 5-6:
 * Admission date decides cover (00:00 on start date through 23:59 on end date).
 */
public final class CoverEligibilityRule {

    private CoverEligibilityRule() {}

    public static boolean isCoverInForce(Member member, LocalDate admissionDate) {
        if (member == null || admissionDate == null
            || member.getCoverStartDate() == null || member.getCoverEndDate() == null) {
            return false;
        }
        return !admissionDate.isBefore(member.getCoverStartDate())
            && !admissionDate.isAfter(member.getCoverEndDate());
    }
}
