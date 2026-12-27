package com.claimflow.calculation;

import java.util.Locale;
import java.util.Set;

/**
 * Standard IRDAI-aligned non-payable item keywords (BRD R23).
 * Items matching this list or explicitly flagged as non-payable are deducted 100%.
 */
public final class NonPayableCatalog {

    private static final Set<String> KEYWORDS = Set.of(
        "GLOVES", "MASK", "MASKS", "SYRINGE", "NEEDLE", "COTTON", "BANDAGE",
        "ADMISSION FEE", "ADMISSION CHARGE", "REGISTRATION FEE", "FILE CHARGE",
        "DOCUMENTATION CHARGE", "MEDICAL RECORD CHARGE", "TOILET KIT", "TOILETRIES",
        "BABY SET", "DIAPER", "DIAPERS", "UNDERPAD", "SANITARY PAD",
        "THERMOMETER", "BED PAN", "URINAL", "KIDNEY TRAY", "TISSUE",
        "ATTENDANT FOOD", "ATTENDANT CHARGE", "VISITOR PASS", "DIET CHARGE",
        "MINERAL WATER", "TELEPHONE", "TV CHARGE", "LAUNDRY", "BARBER",
        "LUXURY TAX", "SERVICE CHARGE", "SURCHARGE", "BIO MEDICAL WASTE",
        "DISPOSABLE CAP", "SHOE COVER", "GOWN", "APRON", "RAZOR",
        "HOT WATER BAG", "ICE BAG", "BELT", "BRACE", "WALKER", "CRUTCHES",
        "POWDER", "CREAM", "LOTION", "HAND SANITIZER", "SPIRIT", "BETADINE SWAB"
    );

    private NonPayableCatalog() {}

    public static boolean isNonPayable(String itemName, boolean explicitlyFlagged) {
        if (explicitlyFlagged) {
            return true;
        }
        if (itemName == null || itemName.isBlank()) {
            return false;
        }
        String upper = itemName.trim().toUpperCase(Locale.ENGLISH);
        for (String kw : KEYWORDS) {
            if (upper.contains(kw)) {
                return true;
            }
        }
        return false;
    }
}
