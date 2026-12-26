package com.claimflow.numbering;

import com.claimflow.organisation.Branch;
import com.claimflow.organisation.BranchRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;

/**
 * Generates gap-free, duplicate-free claim numbers per (company, branch, Indian financial year)
 * using a row-level pessimistic write lock inside the caller's transaction.
 */
@Service
public class ClaimNumberingService {

    private final ClaimSequenceRepository sequenceRepository;
    private final BranchRepository branchRepository;

    public ClaimNumberingService(
        ClaimSequenceRepository sequenceRepository,
        BranchRepository branchRepository
    ) {
        this.sequenceRepository = sequenceRepository;
        this.branchRepository = branchRepository;
    }

    @Transactional
    public String nextClaimNumber(Long companyId, Long branchId, LocalDate admissionDate) {
        Branch branch = branchRepository.findByIdAndCompanyId(branchId, companyId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));

        String fy = financialYearFor(admissionDate);
        sequenceRepository.ensureSequenceRow(companyId, branchId, fy);

        ClaimSequence seq = sequenceRepository.findForUpdate(companyId, branchId, fy)
            .orElseGet(() -> sequenceRepository.save(
                new ClaimSequence(new ClaimSequenceId(companyId, branchId, fy), 0)
            ));

        int next = seq.getLastSeq() + 1;
        seq.setLastSeq(next);
        sequenceRepository.save(seq);

        return formatClaimNumber(branch.getCode(), fy, next);
    }

    public static String financialYearFor(LocalDate date) {
        int year = date.getYear();
        int startYear = date.getMonthValue() >= 4 ? year : year - 1;
        int endYearTwoDigit = (startYear + 1) % 100;
        return "%d-%02d".formatted(startYear, endYearTwoDigit);
    }

    public static String formatClaimNumber(String branchCode, String financialYear, int seq) {
        return "%s-%s-%06d".formatted(branchCode, financialYear, seq);
    }
}
