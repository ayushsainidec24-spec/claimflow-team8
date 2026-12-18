package com.claimflow.loader;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MemberLoadRowRepository extends JpaRepository<MemberLoadRow, Long> {
    List<MemberLoadRow> findByCompanyIdAndBatchIdOrderByRowNumberAsc(Long companyId, Long batchId);
}
