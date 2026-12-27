package com.claimflow.member;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface CorporateRepository extends JpaRepository<Corporate, Long> {
    Optional<Corporate> findByCompanyIdAndCode(Long companyId, String code);
    List<Corporate> findByCompanyId(Long companyId);
}
