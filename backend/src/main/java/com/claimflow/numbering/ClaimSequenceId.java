package com.claimflow.numbering;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.io.Serializable;
import java.util.Objects;

@Embeddable
public class ClaimSequenceId implements Serializable {

    @Column(name = "company_id", nullable = false)
    private Long companyId;

    @Column(name = "branch_id", nullable = false)
    private Long branchId;

    @Column(name = "financial_year", nullable = false, length = 10)
    private String financialYear;

    public ClaimSequenceId() {}

    public ClaimSequenceId(Long companyId, Long branchId, String financialYear) {
        this.companyId = companyId;
        this.branchId = branchId;
        this.financialYear = financialYear;
    }

    public Long getCompanyId() { return companyId; }
    public Long getBranchId() { return branchId; }
    public String getFinancialYear() { return financialYear; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof ClaimSequenceId that)) return false;
        return Objects.equals(companyId, that.companyId)
            && Objects.equals(branchId, that.branchId)
            && Objects.equals(financialYear, that.financialYear);
    }

    @Override
    public int hashCode() {
        return Objects.hash(companyId, branchId, financialYear);
    }
}
