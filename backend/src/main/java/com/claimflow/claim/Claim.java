package com.claimflow.claim;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "claims")
public class Claim {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_id", nullable = false)
    private Long companyId;

    @Column(name = "branch_id", nullable = false)
    private Long branchId;

    @Column(name = "insurer_id", nullable = false)
    private Long insurerId;

    @Column(name = "member_id", nullable = false)
    private Long memberId;

    @Column(name = "family_id", nullable = false)
    private Long familyId;

    @Column(name = "hospital_id", nullable = false)
    private Long hospitalId;

    @Column(name = "claim_number", nullable = false, length = 60)
    private String claimNumber;

    @Column(name = "admission_date", nullable = false)
    private LocalDate admissionDate;

    @Column(nullable = false, length = 500)
    private String diagnosis;

    @Column(name = "planned_treatment", nullable = false, length = 500)
    private String plannedTreatment;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private ClaimStage stage;

    @Column(name = "initial_approved_paise", nullable = false)
    private long initialApprovedPaise = 0L;

    @Column(name = "enhancement_approved_paise", nullable = false)
    private long enhancementApprovedPaise = 0L;

    @Column(name = "held_amount_paise", nullable = false)
    private long heldAmountPaise = 0L;

    @Column(name = "final_approved_paise", nullable = false)
    private long finalApprovedPaise = 0L;

    @Column(name = "registered_at", nullable = false)
    private Instant registeredAt = Instant.now();

    @Column(name = "first_response_at")
    private Instant firstResponseAt;

    @Column(name = "query_paused_seconds", nullable = false)
    private long queryPausedSeconds = 0L;

    @Column(name = "closed_at")
    private Instant closedAt;

    @Column(name = "cancelled_reason", length = 500)
    private String cancelledReason;

    @Column(name = "created_by", nullable = false)
    private Long createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public Long getId() { return id; }
    public Long getCompanyId() { return companyId; }
    public void setCompanyId(Long companyId) { this.companyId = companyId; }
    public Long getBranchId() { return branchId; }
    public void setBranchId(Long branchId) { this.branchId = branchId; }
    public Long getInsurerId() { return insurerId; }
    public void setInsurerId(Long insurerId) { this.insurerId = insurerId; }
    public Long getMemberId() { return memberId; }
    public void setMemberId(Long memberId) { this.memberId = memberId; }
    public Long getFamilyId() { return familyId; }
    public void setFamilyId(Long familyId) { this.familyId = familyId; }
    public Long getHospitalId() { return hospitalId; }
    public void setHospitalId(Long hospitalId) { this.hospitalId = hospitalId; }
    public String getClaimNumber() { return claimNumber; }
    public void setClaimNumber(String claimNumber) { this.claimNumber = claimNumber; }
    public LocalDate getAdmissionDate() { return admissionDate; }
    public void setAdmissionDate(LocalDate admissionDate) { this.admissionDate = admissionDate; }
    public String getDiagnosis() { return diagnosis; }
    public void setDiagnosis(String diagnosis) { this.diagnosis = diagnosis; }
    public String getPlannedTreatment() { return plannedTreatment; }
    public void setPlannedTreatment(String plannedTreatment) { this.plannedTreatment = plannedTreatment; }
    public ClaimStage getStage() { return stage; }
    public void setStage(ClaimStage stage) { this.stage = stage; }
    public long getInitialApprovedPaise() { return initialApprovedPaise; }
    public void setInitialApprovedPaise(long initialApprovedPaise) { this.initialApprovedPaise = initialApprovedPaise; }
    public long getEnhancementApprovedPaise() { return enhancementApprovedPaise; }
    public void setEnhancementApprovedPaise(long enhancementApprovedPaise) { this.enhancementApprovedPaise = enhancementApprovedPaise; }
    public long getHeldAmountPaise() { return heldAmountPaise; }
    public void setHeldAmountPaise(long heldAmountPaise) { this.heldAmountPaise = heldAmountPaise; }
    public long getFinalApprovedPaise() { return finalApprovedPaise; }
    public void setFinalApprovedPaise(long finalApprovedPaise) { this.finalApprovedPaise = finalApprovedPaise; }
    public Instant getRegisteredAt() { return registeredAt; }
    public void setRegisteredAt(Instant registeredAt) { this.registeredAt = registeredAt; }
    public Instant getFirstResponseAt() { return firstResponseAt; }
    public void setFirstResponseAt(Instant firstResponseAt) { this.firstResponseAt = firstResponseAt; }
    public long getQueryPausedSeconds() { return queryPausedSeconds; }
    public void setQueryPausedSeconds(long queryPausedSeconds) { this.queryPausedSeconds = queryPausedSeconds; }
    public Instant getClosedAt() { return closedAt; }
    public void setClosedAt(Instant closedAt) { this.closedAt = closedAt; }
    public String getCancelledReason() { return cancelledReason; }
    public void setCancelledReason(String cancelledReason) { this.cancelledReason = cancelledReason; }
    public Long getCreatedBy() { return createdBy; }
    public void setCreatedBy(Long createdBy) { this.createdBy = createdBy; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
