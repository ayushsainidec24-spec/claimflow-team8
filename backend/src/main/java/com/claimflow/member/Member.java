package com.claimflow.member;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "members")
public class Member {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_id", nullable = false)
    private Long companyId;

    @Column(name = "policy_id", nullable = false)
    private Long policyId;

    @Column(name = "family_id", nullable = false)
    private Long familyId;

    @Column(name = "member_code", nullable = false, length = 80)
    private String memberCode;

    @Column(name = "full_name", nullable = false, length = 160)
    private String fullName;

    @Column(length = 30)
    private String mobile;

    @Column(nullable = false, length = 40)
    private String relation;

    private LocalDate dob;

    @Column(name = "sum_insured_paise", nullable = false)
    private long sumInsuredPaise;

    @Column(name = "room_limit_type", nullable = false, length = 30)
    private String roomLimitType = "NO_LIMIT";

    @Column(name = "room_limit_value_paise")
    private Long roomLimitValuePaise;

    @Column(name = "room_limit_percent", precision = 5, scale = 2)
    private BigDecimal roomLimitPercent;

    @Column(name = "copay_percent", nullable = false)
    private int copayPercent;

    @Column(name = "cover_start_date", nullable = false)
    private LocalDate coverStartDate;

    @Column(name = "cover_end_date", nullable = false)
    private LocalDate coverEndDate;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public Long getCompanyId() { return companyId; }
    public void setCompanyId(Long companyId) { this.companyId = companyId; }
    public Long getPolicyId() { return policyId; }
    public void setPolicyId(Long policyId) { this.policyId = policyId; }
    public Long getFamilyId() { return familyId; }
    public void setFamilyId(Long familyId) { this.familyId = familyId; }
    public String getMemberCode() { return memberCode; }
    public void setMemberCode(String memberCode) { this.memberCode = memberCode; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getMobile() { return mobile; }
    public void setMobile(String mobile) { this.mobile = mobile; }
    public String getRelation() { return relation; }
    public void setRelation(String relation) { this.relation = relation; }
    public LocalDate getDob() { return dob; }
    public void setDob(LocalDate dob) { this.dob = dob; }
    public long getSumInsuredPaise() { return sumInsuredPaise; }
    public void setSumInsuredPaise(long sumInsuredPaise) { this.sumInsuredPaise = sumInsuredPaise; }
    public String getRoomLimitType() { return roomLimitType; }
    public void setRoomLimitType(String roomLimitType) { this.roomLimitType = roomLimitType; }
    public Long getRoomLimitValuePaise() { return roomLimitValuePaise; }
    public void setRoomLimitValuePaise(Long roomLimitValuePaise) { this.roomLimitValuePaise = roomLimitValuePaise; }
    public BigDecimal getRoomLimitPercent() { return roomLimitPercent; }
    public void setRoomLimitPercent(BigDecimal roomLimitPercent) { this.roomLimitPercent = roomLimitPercent; }
    public int getCopayPercent() { return copayPercent; }
    public void setCopayPercent(int copayPercent) { this.copayPercent = copayPercent; }
    public LocalDate getCoverStartDate() { return coverStartDate; }
    public void setCoverStartDate(LocalDate coverStartDate) { this.coverStartDate = coverStartDate; }
    public LocalDate getCoverEndDate() { return coverEndDate; }
    public void setCoverEndDate(LocalDate coverEndDate) { this.coverEndDate = coverEndDate; }
}
