package com.claimflow.calculation;

/**
 * Formats whole rupee amounts in Indian numbering words for printed PDFs (BRD Section 9).
 */
public final class IndianCurrencyWords {

    private static final String[] ONES = {
        "", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
        "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
        "seventeen", "eighteen", "nineteen"
    };

    private static final String[] TENS = {
        "", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"
    };

    private IndianCurrencyWords() {}

    public static String fromPaise(long paise) {
        long rupees = paise / 100L;
        if (rupees == 0) {
            return "Rupees zero only";
        }
        return "Rupees " + convert(rupees).trim() + " only";
    }

    private static String convert(long n) {
        if (n < 20) {
            return ONES[(int) n];
        }
        if (n < 100) {
            return TENS[(int) (n / 10)] + (n % 10 != 0 ? " " + ONES[(int) (n % 10)] : "");
        }
        if (n < 1000) {
            return ONES[(int) (n / 100)] + " hundred" + (n % 100 != 0 ? " " + convert(n % 100) : "");
        }
        if (n < 100_000) {
            return convert(n / 1000) + " thousand" + (n % 1000 != 0 ? " " + convert(n % 1000) : "");
        }
        if (n < 10_000_000) {
            return convert(n / 100_000) + " lakh" + (n % 100_000 != 0 ? " " + convert(n % 100_000) : "");
        }
        return convert(n / 10_000_000) + " crore" + (n % 10_000_000 != 0 ? " " + convert(n % 10_000_000) : "");
    }
}
