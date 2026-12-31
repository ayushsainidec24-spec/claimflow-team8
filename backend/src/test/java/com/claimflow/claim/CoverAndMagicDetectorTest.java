package com.claimflow.claim;

import com.claimflow.document.FileMagicTypeDetector;
import com.claimflow.member.Member;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CoverAndMagicDetectorTest {

    @Test
    void enforcesInclusiveCoverWindowAndHandlesMissingInputs() {
        Member member = new Member();
        member.setCoverStartDate(LocalDate.of(2026, 4, 1));
        member.setCoverEndDate(LocalDate.of(2027, 3, 31));

        assertThat(CoverEligibilityRule.isCoverInForce(member, LocalDate.of(2026, 4, 1))).isTrue();
        assertThat(CoverEligibilityRule.isCoverInForce(member, LocalDate.of(2027, 3, 31))).isTrue();
        assertThat(CoverEligibilityRule.isCoverInForce(member, LocalDate.of(2026, 3, 31))).isFalse();
        assertThat(CoverEligibilityRule.isCoverInForce(member, LocalDate.of(2027, 4, 1))).isFalse();
        assertThat(CoverEligibilityRule.isCoverInForce(null, LocalDate.of(2026, 5, 1))).isFalse();
        assertThat(CoverEligibilityRule.isCoverInForce(member, null)).isFalse();
    }

    @Test
    void identifiesSupportedMagicBytesAndRejectsSpoofedPayloads() {
        byte[] pdfBytes = "%PDF-1.7\n".getBytes(StandardCharsets.US_ASCII);
        byte[] jpegBytes = new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0};
        byte[] pngBytes = new byte[] {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};

        assertThat(FileMagicTypeDetector.detectSupportedMimeType(pdfBytes)).isEqualTo("application/pdf");
        assertThat(FileMagicTypeDetector.detectSupportedMimeType(jpegBytes)).isEqualTo("image/jpeg");
        assertThat(FileMagicTypeDetector.detectSupportedMimeType(pngBytes)).isEqualTo("image/png");

        assertThatThrownBy(() -> FileMagicTypeDetector.detectSupportedMimeType("MZ_FAKE_EXE".getBytes(StandardCharsets.US_ASCII)))
            .isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> FileMagicTypeDetector.detectSupportedMimeType(new byte[2]))
            .isInstanceOf(ResponseStatusException.class);
    }
}
