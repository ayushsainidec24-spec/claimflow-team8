package com.claimflow.claim;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "claim_stage_history")
public class ClaimStageHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_id", nullable = false)
    private Long companyId;

    @Column(name = "claim_id", nullable = false)
    private Long claimId;

    @Enumerated(EnumType.STRING)
    @Column(name = "from_stage", length = 40)
    private ClaimStage fromStage;

    @Enumerated(EnumType.STRING)
    @Column(name = "to_stage", nullable = false, length = 40)
    private ClaimStage toStage;

    @Column(name = "actor_user_id", nullable = false)
    private Long actorUserId;

    @Column(name = "branch_id", nullable = false)
    private Long branchId;

    @Column(length = 500)
    private String reason;

    @Column(name = "transitioned_at", nullable = false, updatable = false)
    private Instant transitionedAt = Instant.now();

    public ClaimStageHistory() {}

    public ClaimStageHistory(
        Long companyId,
        Long claimId,
        ClaimStage fromStage,
        ClaimStage toStage,
        Long actorUserId,
        Long branchId,
        String reason,
        Instant transitionedAt
    ) {
        this.companyId = companyId;
        this.claimId = claimId;
        this.fromStage = fromStage;
        this.toStage = toStage;
        this.actorUserId = actorUserId;
        this.branchId = branchId;
        this.reason = reason;
        this.transitionedAt = transitionedAt != null ? transitionedAt : Instant.now();
    }

    public Long getId() { return id; }
    public Long getCompanyId() { return companyId; }
    public Long getClaimId() { return claimId; }
    public ClaimStage getFromStage() { return fromStage; }
    public ClaimStage getToStage() { return toStage; }
    public Long getActorUserId() { return actorUserId; }
    public Long getBranchId() { return branchId; }
    public String getReason() { return reason; }
    public Instant getTransitionedAt() { return transitionedAt; }
}
