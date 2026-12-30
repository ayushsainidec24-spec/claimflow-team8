package com.claimflow.member;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface NetworkHospitalRepository extends JpaRepository<NetworkHospital, Long> {
    Optional<NetworkHospital> findByIdAndCompanyId(Long id, Long companyId);
    List<NetworkHospital> findByCompanyIdAndActiveTrueOrderByNameAsc(Long companyId);
}
