package com.claimflow.document;

import java.util.Set;

/**
 * Document types supported for cashless claims (BRD R15-R16).
 */
public enum DocumentType {
    PRE_AUTH_FORM,
    DISCHARGE_SUMMARY,
    FINAL_BILL,
    INVESTIGATION_REPORT,
    ID_PROOF,
    OTHER;

    public static final Set<DocumentType> REQUIRED_FOR_FINAL_APPROVAL = Set.of(
        DISCHARGE_SUMMARY,
        FINAL_BILL
    );
}
