package com.claimflow.auth;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface UserAccountRepository extends JpaRepository<UserAccount, Long> {
    Optional<UserAccount> findByCompanyIdAndEmailIgnoreCase(Long companyId, String email);
    List<UserAccount> findByPasswordHash(String passwordHash);
    List<UserAccount> findByCompanyIdOrderByFullNameAsc(Long companyId);
}
