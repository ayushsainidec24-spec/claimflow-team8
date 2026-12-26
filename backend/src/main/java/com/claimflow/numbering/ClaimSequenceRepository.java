package com.claimflow.numbering;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface ClaimSequenceRepository extends JpaRepository<ClaimSequence, ClaimSequenceId> {

    @Modifying
    @Query(
        value = "INSERT INTO claim_sequences (company_id, branch_id, financial_year, last_seq) " +
                "VALUES (:companyId, :branchId, :fy, 0) ON CONFLICT (company_id, branch_id, financial_year) DO NOTHING",
        nativeQuery = true
    )
    void ensureSequenceRow(
        @Param("companyId") Long companyId,
        @Param("branchId") Long branchId,
        @Param("fy") String financialYear
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT cs FROM ClaimSequence cs WHERE cs.id.companyId = :companyId AND cs.id.branchId = :branchId AND cs.id.financialYear = :fy")
    Optional<ClaimSequence> findForUpdate(
        @Param("companyId") Long companyId,
        @Param("branchId") Long branchId,
        @Param("fy") String financialYear
    );
}
