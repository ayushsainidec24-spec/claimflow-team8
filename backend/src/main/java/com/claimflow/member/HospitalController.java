package com.claimflow.member;

import com.claimflow.auth.TenantPrincipal;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Exposes company-scoped active network hospitals for claim registration.
 */
@RestController
@RequestMapping("/api/hospitals")
public class HospitalController {

    private final NetworkHospitalRepository hospitalRepository;

    public HospitalController(NetworkHospitalRepository hospitalRepository) {
        this.hospitalRepository = hospitalRepository;
    }

    public record HospitalOption(Long id, String code, String name, String city) {}

    @GetMapping
    public List<HospitalOption> listActive(@AuthenticationPrincipal TenantPrincipal principal) {
        return hospitalRepository.findByCompanyIdAndActiveTrueOrderByNameAsc(principal.companyId())
            .stream()
            .map(h -> new HospitalOption(h.getId(), h.getCode(), h.getName(), h.getCity()))
            .toList();
    }
}
