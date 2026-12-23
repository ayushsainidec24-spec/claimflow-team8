package com.claimflow.member;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface PolicyRepository extends JpaRepository<Policy, Long> {
    Optional<Policy> findByIdAndCompanyId(Long id, Long companyId);
    Optional<Policy> findByCompanyIdAndPolicyNo(Long companyId, String policyNo);
}
