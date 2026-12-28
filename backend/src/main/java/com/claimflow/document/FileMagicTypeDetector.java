package com.claimflow.document;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/**
 * Inspects actual file header magic bytes (not the filename extension)
 * to accept only PDF, JPEG, and PNG files (BRD R17).
 */
public final class FileMagicTypeDetector {

    private FileMagicTypeDetector() {}

    public static String detectSupportedMimeType(byte[] bytes) {
        if (bytes == null || bytes.length < 4) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Empty or invalid file");
        }

        // PDF: "%PDF-" (25 50 44 46 2D)
        if (bytes.length >= 5
            && bytes[0] == 0x25 && bytes[1] == 0x50 && bytes[2] == 0x44 && bytes[3] == 0x46 && bytes[4] == 0x2D) {
            return "application/pdf";
        }

        // JPEG: FF D8 FF
        if ((bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8 && (bytes[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (bytes.length >= 8
            && (bytes[0] & 0xFF) == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47
            && bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A) {
            return "image/png";
        }

        throw new ResponseStatusException(
            HttpStatus.BAD_REQUEST,
            "Unsupported or spoofed file contents; only PDF, JPEG, and PNG files are allowed"
        );
    }
}
