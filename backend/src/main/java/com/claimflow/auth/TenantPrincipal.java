package com.claimflow.auth;

public record TenantPrincipal(
    Long userId,
    Long companyId,
    String companyCode,
    String companyName,
    Long branchId,
    String roleCode,
    Long insurerId,
    String email,
    String fullName
) {}
