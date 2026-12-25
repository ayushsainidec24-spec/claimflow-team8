package com.claimflow.auth;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;

@Service
public class JwtService {

    private final SecretKey signingKey;
    private final long expirationMs;

    public JwtService(
        @Value("${app.jwt.secret}") String secret,
        @Value("${app.jwt.expiration-ms}") long expirationMs
    ) {
        this.signingKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationMs = expirationMs;
    }

    public String generateToken(TenantPrincipal principal) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + expirationMs);

        Map<String, Object> claims = new HashMap<>();
        claims.put("uid", principal.userId());
        claims.put("cid", principal.companyId());
        claims.put("ccode", principal.companyCode());
        claims.put("cname", principal.companyName());
        claims.put("bid", principal.branchId());
        claims.put("role", principal.roleCode());
        claims.put("name", principal.fullName());
        if (principal.insurerId() != null) {
            claims.put("iid", principal.insurerId());
        }

        return Jwts.builder()
            .subject(principal.email())
            .claims(claims)
            .issuedAt(now)
            .expiration(expiry)
            .signWith(signingKey)
            .compact();
    }

    public TenantPrincipal parseToken(String token) {
        Claims claims = Jwts.parser()
            .verifyWith(signingKey)
            .build()
            .parseSignedClaims(token)
            .getPayload();

        Number insurerNum = claims.get("iid", Number.class);
        return new TenantPrincipal(
            claims.get("uid", Number.class).longValue(),
            claims.get("cid", Number.class).longValue(),
            claims.get("ccode", String.class),
            claims.get("cname", String.class),
            claims.get("bid", Number.class).longValue(),
            claims.get("role", String.class),
            insurerNum != null ? insurerNum.longValue() : null,
            claims.getSubject(),
            claims.get("name", String.class)
        );
    }
}
