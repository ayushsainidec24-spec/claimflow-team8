package com.claimflow.calculation;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ClaimBillItemRepository extends JpaRepository<ClaimBillItem, Long> {
    List<ClaimBillItem> findByCompanyIdAndClaimIdOrderByLineNoAsc(Long companyId, Long claimId);
}
