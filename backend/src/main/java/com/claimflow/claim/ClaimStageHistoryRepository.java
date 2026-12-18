package com.claimflow.claim;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ClaimStageHistoryRepository extends JpaRepository<ClaimStageHistory, Long> {
    List<ClaimStageHistory> findByCompanyIdAndClaimIdOrderByTransitionedAtAsc(Long companyId, Long claimId);
}
