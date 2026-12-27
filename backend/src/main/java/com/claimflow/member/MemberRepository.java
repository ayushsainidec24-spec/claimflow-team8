package com.claimflow.member;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface MemberRepository extends JpaRepository<Member, Long> {
    Optional<Member> findByIdAndCompanyId(Long id, Long companyId);
    Optional<Member> findByCompanyIdAndMemberCode(Long companyId, String memberCode);
    List<Member> findByCompanyId(Long companyId);
    List<Member> findTop20ByCompanyIdAndMobile(Long companyId, String mobile);
    List<Member> findTop20ByCompanyIdAndFullNameContainingIgnoreCase(Long companyId, String name);
    long countByCompanyId(Long companyId);
}
