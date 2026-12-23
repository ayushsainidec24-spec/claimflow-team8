package com.claimflow.member;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "families")
public class Family {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_id", nullable = false)
    private Long companyId;

    @Column(name = "policy_id", nullable = false)
    private Long policyId;

    @Column(name = "family_key", nullable = false, length = 80)
    private String familyKey;

    @Column(name = "emp_no", length = 80)
    private String empNo;

    @Column(name = "sum_insured_paise", nullable = false)
    private long sumInsuredPaise;

    @Column(name = "held_amount_paise", nullable = false)
    private long heldAmountPaise;

    @Column(name = "used_amount_paise", nullable = false)
    private long usedAmountPaise;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public Long getCompanyId() { return companyId; }
    public void setCompanyId(Long companyId) { this.companyId = companyId; }
    public Long getPolicyId() { return policyId; }
    public void setPolicyId(Long policyId) { this.policyId = policyId; }
    public String getFamilyKey() { return familyKey; }
    public void setFamilyKey(String familyKey) { this.familyKey = familyKey; }
    public String getEmpNo() { return empNo; }
    public void setEmpNo(String empNo) { this.empNo = empNo; }
    public long getSumInsuredPaise() { return sumInsuredPaise; }
    public void setSumInsuredPaise(long sumInsuredPaise) { this.sumInsuredPaise = sumInsuredPaise; }
    public long getHeldAmountPaise() { return heldAmountPaise; }
    public void setHeldAmountPaise(long heldAmountPaise) { this.heldAmountPaise = heldAmountPaise; }
    public long getUsedAmountPaise() { return usedAmountPaise; }
    public void setUsedAmountPaise(long usedAmountPaise) { this.usedAmountPaise = usedAmountPaise; }
}
