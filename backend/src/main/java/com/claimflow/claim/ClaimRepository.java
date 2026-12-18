package com.claimflow.claim;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ClaimRepository extends JpaRepository<Claim, Long> {
    List<Claim> findByCompanyIdOrderByRegisteredAtDesc(Long companyId);
    List<Claim> findByCompanyIdAndInsurerIdOrderByRegisteredAtDesc(Long companyId, Long insurerId);
    Optional<Claim> findByIdAndCompanyId(Long id, Long companyId);
    Optional<Claim> findByIdAndCompanyIdAndInsurerId(Long id, Long companyId, Long insurerId);
}
