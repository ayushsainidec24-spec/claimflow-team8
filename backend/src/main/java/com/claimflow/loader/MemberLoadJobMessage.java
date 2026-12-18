package com.claimflow.loader;

import java.io.Serializable;

public record MemberLoadJobMessage(
    Long batchId,
    Long companyId,
    String fileName,
    byte[] csvBytes
) implements Serializable {}
