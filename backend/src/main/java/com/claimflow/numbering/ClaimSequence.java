package com.claimflow.numbering;

import jakarta.persistence.*;

@Entity
@Table(name = "claim_sequences")
public class ClaimSequence {

    @EmbeddedId
    private ClaimSequenceId id;

    @Column(name = "last_seq", nullable = false)
    private int lastSeq = 0;

    public ClaimSequence() {}

    public ClaimSequence(ClaimSequenceId id, int lastSeq) {
        this.id = id;
        this.lastSeq = lastSeq;
    }

    public ClaimSequenceId getId() { return id; }
    public int getLastSeq() { return lastSeq; }
    public void setLastSeq(int lastSeq) { this.lastSeq = lastSeq; }
}
