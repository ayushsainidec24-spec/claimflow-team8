package com.claimflow.auth;

import com.claimflow.organisation.Branch;
import com.claimflow.organisation.BranchRepository;
import com.claimflow.organisation.Organisation;
import com.claimflow.organisation.OrganisationRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final OrganisationRepository organisationRepository;
    private final UserAccountRepository userAccountRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final BranchRepository branchRepository;

    public AuthController(
        OrganisationRepository organisationRepository,
        UserAccountRepository userAccountRepository,
        PasswordEncoder passwordEncoder,
        JwtService jwtService
    ) {
        this(organisationRepository, userAccountRepository, passwordEncoder, jwtService, null);
    }

    @Autowired
    public AuthController(
        OrganisationRepository organisationRepository,
        UserAccountRepository userAccountRepository,
        PasswordEncoder passwordEncoder,
        JwtService jwtService,
        @Autowired(required = false) BranchRepository branchRepository
    ) {
        this.organisationRepository = organisationRepository;
        this.userAccountRepository = userAccountRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.branchRepository = branchRepository;
    }

    public record CompanyUserSummary(
        Long id,
        String fullName,
        String email,
        String roleCode,
        String roleName,
        String branch,
        String regnNo,
        boolean active
    ) {}

    public record LoginRequest(
        @NotBlank String companyCode,
        @NotBlank @Email String email,
        @NotBlank String password
    ) {}

    public record LoginResponse(
        String token,
        TenantPrincipal user
    ) {}

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        Organisation org = organisationRepository.findByCode(request.companyCode().trim().toUpperCase())
            .filter(Organisation::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials"));

        UserAccount account = userAccountRepository.findByCompanyIdAndEmailIgnoreCase(org.getId(), request.email().trim())
            .filter(UserAccount::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials"));

        if (!passwordEncoder.matches(request.password(), account.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }

        TenantPrincipal principal = new TenantPrincipal(
            account.getId(),
            org.getId(),
            org.getCode(),
            org.getName(),
            account.getBranchId(),
            account.getRole().getCode(),
            account.getInsurerId(),
            account.getEmail(),
            account.getFullName()
        );

        String token = jwtService.generateToken(principal);
        return new LoginResponse(token, principal);
    }

    @GetMapping("/me")
    public TenantPrincipal me(@AuthenticationPrincipal TenantPrincipal principal) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Not authenticated");
        }
        return principal;
    }

    @GetMapping("/users")
    @PreAuthorize("hasAnyRole('ADMIN', 'DESK_EXECUTIVE', 'MEDICAL_OFFICER', 'SENIOR_MEDICAL_OFFICER', 'ACCOUNTS')")
    public List<CompanyUserSummary> companyUsers(@AuthenticationPrincipal TenantPrincipal principal) {
        return userAccountRepository.findByCompanyIdOrderByFullNameAsc(principal.companyId())
            .stream()
            .map(u -> {
                String branchName = branchRepository != null
                    ? branchRepository.findById(u.getBranchId())
                        .map(b -> b.getCode() + " — " + b.getName())
                        .orElse("Branch #" + u.getBranchId())
                    : "Branch #" + u.getBranchId();
                return new CompanyUserSummary(
                    u.getId(),
                    u.getFullName(),
                    u.getEmail(),
                    u.getRole().getCode(),
                    u.getRole().getName(),
                    branchName,
                    u.getRegnNo() != null ? u.getRegnNo() : "",
                    u.isActive()
                );
            })
            .toList();
    }
}
