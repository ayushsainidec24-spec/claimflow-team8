package com.claimflow.loader;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface MemberLoadBatchRepository extends JpaRepository<MemberLoadBatch, Long> {
    Optional<MemberLoadBatch> findByCompanyIdAndFileSha256(Long companyId, String fileSha256);
    Optional<MemberLoadBatch> findByIdAndCompanyId(Long id, Long companyId);
    List<MemberLoadBatch> findByCompanyIdOrderByStartedAtDesc(Long companyId);
}
