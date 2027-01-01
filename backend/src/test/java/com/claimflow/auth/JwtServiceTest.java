package com.claimflow.auth;

import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {

    private static final String TEST_SECRET = "test-only-hmac-sha256-secret-key-32-chars-min";

    @Test
    void roundTripsTenantClaimsForInternalStaffAndInsurerViewer() {
        JwtService jwtService = new JwtService(TEST_SECRET, 60_000L);

        TenantPrincipal desk = new TenantPrincipal(
            12L, 1L, "AROGYA_MITRA", "Arogya Mitra TPA", 10L, "DESK_EXECUTIVE", null, "desk@arogyamitra.demo", "Demo Desk"
        );
        TenantPrincipal parsedDesk = jwtService.parseToken(jwtService.generateToken(desk));
        assertThat(parsedDesk).isEqualTo(desk);

        TenantPrincipal viewer = new TenantPrincipal(
            19L, 1L, "AROGYA_MITRA", "Arogya Mitra TPA", 10L, "INSURER_VIEWER", 3L, "viewer.alpha@arogyamitra.demo", "Alpha Viewer"
        );
        TenantPrincipal parsedViewer = jwtService.parseToken(jwtService.generateToken(viewer));
        assertThat(parsedViewer).isEqualTo(viewer);
        assertThat(parsedViewer.insurerId()).isEqualTo(3L);
    }

    @Test
    void rejectsTamperedOrExpiredTokens() {
        JwtService issuer = new JwtService(TEST_SECRET, 60_000L);
        TenantPrincipal principal = new TenantPrincipal(
            5L, 1L, "AROGYA_MITRA", "Arogya Mitra TPA", 10L, "ADMIN", null, "admin@arogyamitra.demo", "Demo Admin"
        );
        String token = issuer.generateToken(principal);

        JwtService differentSecretVerifier = new JwtService("another-different-hmac-sha256-secret-key-32", 60_000L);
        assertThatThrownBy(() -> differentSecretVerifier.parseToken(token))
            .isInstanceOf(JwtException.class);

        JwtService expiredIssuer = new JwtService(TEST_SECRET, -1_000L);
        String expiredToken = expiredIssuer.generateToken(principal);
        assertThatThrownBy(() -> issuer.parseToken(expiredToken))
            .isInstanceOf(JwtException.class);
    }
}
