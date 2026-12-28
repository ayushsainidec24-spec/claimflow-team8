package com.claimflow.member;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface InsurerRepository extends JpaRepository<Insurer, Long> {
    Optional<Insurer> findByCompanyIdAndCode(Long companyId, String code);
    List<Insurer> findByCompanyId(Long companyId);
}
