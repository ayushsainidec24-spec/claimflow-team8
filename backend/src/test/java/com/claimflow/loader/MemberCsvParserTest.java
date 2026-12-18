package com.claimflow.loader;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class MemberCsvParserTest {

    @Test
    void parsesSumInsuredFormatsIntoPaise() {
        assertThat(MemberCsvParser.parseSumInsured("300000").paise()).isEqualTo(30_000_000L);
        assertThat(MemberCsvParser.parseSumInsured("3,00,000").paise()).isEqualTo(30_000_000L);
        assertThat(MemberCsvParser.parseSumInsured("Rs. 3,00,000").paise()).isEqualTo(30_000_000L);
        assertThat(MemberCsvParser.parseSumInsured("3 L").paise()).isEqualTo(30_000_000L);
        assertThat(MemberCsvParser.parseSumInsured("3.5 Lakhs").paise()).isEqualTo(35_000_000L);
        assertThat(MemberCsvParser.parseSumInsured("3 L").correction()).isNotNull();
    }

    @Test
    void parsesDobFormatsAndRejectsFutureDob() {
        LocalDate today = LocalDate.of(2026, 12, 18);

        assertThat(MemberCsvParser.parseDob("1988-08-12", today).date()).isEqualTo(LocalDate.of(1988, 8, 12));
        assertThat(MemberCsvParser.parseDob("12-08-1988", today).date()).isEqualTo(LocalDate.of(1988, 8, 12));
        assertThat(MemberCsvParser.parseDob("04/11/58", today).date()).isEqualTo(LocalDate.of(1958, 11, 4));
        assertThat(MemberCsvParser.parseDob("12-Aug-1988", today).date()).isEqualTo(LocalDate.of(1988, 8, 12));
        assertThat(MemberCsvParser.parseDob("1990", today).date()).isEqualTo(LocalDate.of(1990, 1, 1));
        assertThat(MemberCsvParser.parseDob("1990", today).correction()).isNotNull();

        assertThatThrownBy(() -> MemberCsvParser.parseDob("2030-01-01", today))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("Future");
    }

    @Test
    void parsesRoomLimitVariants() {
        var pct = MemberCsvParser.parseRoomLimit("1%");
        assertThat(pct.type()).isEqualTo("PERCENT");
        assertThat(pct.percent()).isEqualByComparingTo(new BigDecimal("1"));

        var singleAc = MemberCsvParser.parseRoomLimit("SINGLE AC");
        assertThat(singleAc.type()).isEqualTo("SINGLE_AC");

        var fixed = MemberCsvParser.parseRoomLimit("5,000");
        assertThat(fixed.type()).isEqualTo("FIXED_PAISE");
        assertThat(fixed.paise()).isEqualTo(500_000L);

        var blank = MemberCsvParser.parseRoomLimit("");
        assertThat(blank.type()).isEqualTo("NO_LIMIT");
        assertThat(blank.correction()).isNotNull();
    }

    @Test
    void normalisesCorporateRelationCopayAndFamilyKey() {
        List<String> corrections = new ArrayList<>();
        assertThat(MemberCsvParser.normaliseCorporateName("Demo Tech Pvt Ltd", corrections)).isEqualTo("DEMO TECH");
        assertThat(MemberCsvParser.normaliseCorporateName("DEMO TECH", corrections)).isEqualTo("DEMO TECH");
        assertThat(MemberCsvParser.normaliseRelation("Wife", corrections)).isEqualTo("SPOUSE");
        assertThat(MemberCsvParser.normaliseRelation("CHILD 1", corrections)).isEqualTo("CHILD");
        assertThat(MemberCsvParser.deriveFamilyKey("", "SYNTH001-1", corrections)).isEqualTo("SYNTH001");
        assertThat(MemberCsvParser.parseCopay("", corrections)).isEqualTo(0);
        assertThat(corrections).hasSize(5);
    }
}
