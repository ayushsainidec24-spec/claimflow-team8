package com.claimflow.calculation;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "claim_bill_items")
public class ClaimBillItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_id", nullable = false)
    private Long companyId;

    @Column(name = "claim_id", nullable = false)
    private Long claimId;

    @Column(name = "line_no", nullable = false)
    private int lineNo;

    @Column(name = "item_name", nullable = false, length = 200)
    private String itemName;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private BillCategory category;

    @Column(name = "billed_paise", nullable = false)
    private long billedPaise;

    @Column(name = "deducted_paise", nullable = false)
    private long deductedPaise;

    @Column(name = "deduction_reason", length = 120)
    private String deductionReason;

    @Column(name = "admissible_paise", nullable = false)
    private long admissiblePaise;

    @Column(name = "created_by", nullable = false)
    private Long createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public Long getCompanyId() { return companyId; }
    public void setCompanyId(Long companyId) { this.companyId = companyId; }
    public Long getClaimId() { return claimId; }
    public void setClaimId(Long claimId) { this.claimId = claimId; }
    public int getLineNo() { return lineNo; }
    public void setLineNo(int lineNo) { this.lineNo = lineNo; }
    public String getItemName() { return itemName; }
    public void setItemName(String itemName) { this.itemName = itemName; }
    public BillCategory getCategory() { return category; }
    public void setCategory(BillCategory category) { this.category = category; }
    public long getBilledPaise() { return billedPaise; }
    public void setBilledPaise(long billedPaise) { this.billedPaise = billedPaise; }
    public long getDeductedPaise() { return deductedPaise; }
    public void setDeductedPaise(long deductedPaise) { this.deductedPaise = deductedPaise; }
    public String getDeductionReason() { return deductionReason; }
    public void setDeductionReason(String deductionReason) { this.deductionReason = deductionReason; }
    public long getAdmissiblePaise() { return admissiblePaise; }
    public void setAdmissiblePaise(long admissiblePaise) { this.admissiblePaise = admissiblePaise; }
    public Long getCreatedBy() { return createdBy; }
    public void setCreatedBy(Long createdBy) { this.createdBy = createdBy; }
    public Instant getCreatedAt() { return createdAt; }
}
