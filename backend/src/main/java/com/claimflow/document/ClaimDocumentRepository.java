package com.claimflow.document;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ClaimDocumentRepository extends JpaRepository<ClaimDocument, Long> {
    List<ClaimDocument> findByCompanyIdAndClaimIdOrderByUploadedAtAsc(Long companyId, Long claimId);
    Optional<ClaimDocument> findByIdAndCompanyIdAndClaimId(Long id, Long companyId, Long claimId);
}
