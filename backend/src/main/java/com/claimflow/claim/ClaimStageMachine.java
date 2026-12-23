package com.claimflow.claim;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.EnumMap;
import java.util.Map;
import java.util.Set;

/**
 * Server-side enforcement of ClaimFlow stage sequence, role permissions,
 * 15-day reopen rule, and denial/cancellation reasons (BRD R11-R14, R18, Rules 7 & 10).
 */
public final class ClaimStageMachine {

    public static final long MEDICAL_OFFICER_LIMIT_PAISE = 20_000_000L; // Rs. 2,00,000
    public static final long REOPEN_WINDOW_DAYS = 15L;

    public static final Set<String> FIXED_DENIAL_REASONS = Set.of(
        "NOT_COVERED_IN_POLICY",
        "PRE_EXISTING_WAITING_PERIOD",
        "EXCLUSION_CLAUSE",
        "NON_DISCLOSURE",
        "NON_NETWORK_HOSPITAL",
        "INSUFFICIENT_DOCUMENTS",
        "COVER_EXPIRED"
    );

    private static final Set<String> MEDICAL_ROLES = Set.of(
        "MEDICAL_OFFICER", "SENIOR_MEDICAL_OFFICER", "ADMIN"
    );

    private static final Map<ClaimStage, Set<ClaimStage>> ALLOWED_TRANSITIONS = new EnumMap<>(ClaimStage.class);

    static {
        ALLOWED_TRANSITIONS.put(ClaimStage.REGISTERED, Set.of(ClaimStage.UNDER_REVIEW, ClaimStage.CANCELLED));
        ALLOWED_TRANSITIONS.put(ClaimStage.UNDER_REVIEW, Set.of(
            ClaimStage.QUERY_RAISED, ClaimStage.INITIALLY_APPROVED, ClaimStage.DENIED
        ));
        ALLOWED_TRANSITIONS.put(ClaimStage.QUERY_RAISED, Set.of(ClaimStage.UNDER_REVIEW, ClaimStage.DENIED));
        ALLOWED_TRANSITIONS.put(ClaimStage.INITIALLY_APPROVED, Set.of(
            ClaimStage.ENHANCEMENT_REQUESTED, ClaimStage.FINAL_BILL_RECEIVED
        ));
        ALLOWED_TRANSITIONS.put(ClaimStage.ENHANCEMENT_REQUESTED, Set.of(
            ClaimStage.INITIALLY_APPROVED, ClaimStage.FINAL_BILL_RECEIVED
        ));
        ALLOWED_TRANSITIONS.put(ClaimStage.FINAL_BILL_RECEIVED, Set.of(
            ClaimStage.FINALLY_APPROVED, ClaimStage.DENIED
        ));
        ALLOWED_TRANSITIONS.put(ClaimStage.FINALLY_APPROVED, Set.of(ClaimStage.CLOSED));
        ALLOWED_TRANSITIONS.put(ClaimStage.DENIED, Set.of(ClaimStage.CLOSED));
        ALLOWED_TRANSITIONS.put(ClaimStage.CLOSED, Set.of(ClaimStage.UNDER_REVIEW));
        ALLOWED_TRANSITIONS.put(ClaimStage.CANCELLED, Set.of());
    }

    private ClaimStageMachine() {}

    public static void validateTransition(
        Claim claim,
        ClaimStage targetStage,
        String actorRole,
        Long approvedAmountPaise,
        String reason,
        Instant now
    ) {
        if (targetStage == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Target stage is required");
        }
        ClaimStage current = claim.getStage();
        Set<ClaimStage> allowed = ALLOWED_TRANSITIONS.getOrDefault(current, Set.of());
        if (!allowed.contains(targetStage)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Stage transition from " + current + " to " + targetStage + " is not allowed"
            );
        }

        if ("INSURER_VIEWER".equals(actorRole) || "ACCOUNTS".equals(actorRole)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Role cannot modify claim stages");
        }

        if (targetStage == ClaimStage.CANCELLED) {
            if (!"DESK_EXECUTIVE".equals(actorRole) && !"ADMIN".equals(actorRole)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only desk executive or admin can cancel");
            }
            requireReason(reason, "Cancellation reason is required");
            return;
        }

        if (targetStage == ClaimStage.DENIED) {
            if (!"SENIOR_MEDICAL_OFFICER".equals(actorRole)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only a senior medical officer can deny a claim");
            }
            requireReason(reason, "Denial reason from fixed list is required");
            if (!FIXED_DENIAL_REASONS.contains(reason.trim().toUpperCase())) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Denial reason must be one of: " + String.join(", ", FIXED_DENIAL_REASONS)
                );
            }
            return;
        }

        if (targetStage == ClaimStage.QUERY_RAISED) {
            if (!MEDICAL_ROLES.contains(actorRole)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Medical officer role required");
            }
            requireReason(reason, "Query reason is required");
            return;
        }

        if (current == ClaimStage.CLOSED && targetStage == ClaimStage.UNDER_REVIEW) {
            requireReason(reason, "Reopen reason is required");
            if (claim.getClosedAt() == null
                || Duration.between(claim.getClosedAt(), now).toDays() > REOPEN_WINDOW_DAYS) {
                throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Closed claims can only be reopened within 15 days of closing"
                );
            }
        }

        if (targetStage == ClaimStage.INITIALLY_APPROVED) {
            if (!MEDICAL_ROLES.contains(actorRole)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Medical officer role required for approval");
            }
            if (approvedAmountPaise == null || approvedAmountPaise <= 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Positive approvedAmountPaise is required");
            }
            long totalRequested = claim.getHeldAmountPaise() + approvedAmountPaise;
            if (totalRequested > MEDICAL_OFFICER_LIMIT_PAISE && !"SENIOR_MEDICAL_OFFICER".equals(actorRole)) {
                throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Approvals above Rs. 2,00,000 require a senior medical officer"
                );
            }
        }

        if (targetStage == ClaimStage.FINALLY_APPROVED) {
            if (!MEDICAL_ROLES.contains(actorRole)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Medical officer role required for final approval");
            }
            if (approvedAmountPaise != null && approvedAmountPaise > MEDICAL_OFFICER_LIMIT_PAISE
                && !"SENIOR_MEDICAL_OFFICER".equals(actorRole)) {
                throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Approvals above Rs. 2,00,000 require a senior medical officer"
                );
            }
        }
    }

    private static void requireReason(String reason, String message) {
        if (reason == null || reason.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
        }
    }
}
