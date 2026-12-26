package com.claimflow.calculation;

/**
 * Bill line item categories defined in BRD R22 & Business Rule 3.
 */
public enum BillCategory {
    ROOM,
    ICU,
    PROFESSIONAL_FEES,
    INVESTIGATIONS,
    PHARMACY,
    CONSUMABLES,
    OTHER;

    public boolean isExemptFromProportion() {
        return this == PHARMACY || this == CONSUMABLES;
    }
}
