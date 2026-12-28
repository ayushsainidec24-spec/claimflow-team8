package com.claimflow.member;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface FamilyRepository extends JpaRepository<Family, Long> {
    Optional<Family> findByCompanyIdAndPolicyIdAndFamilyKey(Long companyId, Long policyId, String familyKey);
    List<Family> findByCompanyId(Long companyId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT f FROM Family f WHERE f.id = :id AND f.companyId = :companyId")
    Optional<Family> findByIdAndCompanyIdForUpdate(@Param("id") Long id, @Param("companyId") Long companyId);
}
