package com.claimflow.document;

import com.claimflow.auth.TenantPrincipal;
import com.claimflow.claim.Claim;
import com.claimflow.claim.ClaimRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.*;

@Service
public class ClaimDocumentService {

    public static final long MAX_FILE_SIZE_BYTES = 15L * 1024L * 1024L; // 15 MB (BRD R15)

    private final ClaimRepository claimRepository;
    private final ClaimDocumentRepository documentRepository;
    private final Path storageRoot;

    public ClaimDocumentService(
        ClaimRepository claimRepository,
        ClaimDocumentRepository documentRepository,
        @Value("${app.documents.storage-dir:./local-data/uploads}") String storageDir
    ) {
        this.claimRepository = claimRepository;
        this.documentRepository = documentRepository;
        this.storageRoot = Path.of(storageDir).toAbsolutePath().normalize();
    }

    public record DocumentSummary(
        Long id,
        DocumentType docType,
        String originalFilename,
        String detectedMimeType,
        long sizeBytes,
        String sha256,
        Long uploadedBy,
        Instant uploadedAt
    ) {
        static DocumentSummary from(ClaimDocument doc) {
            return new DocumentSummary(
                doc.getId(),
                doc.getDocType(),
                doc.getOriginalFilename(),
                doc.getDetectedMimeType(),
                doc.getSizeBytes(),
                doc.getSha256(),
                doc.getUploadedBy(),
                doc.getUploadedAt()
            );
        }
    }

    public record DocumentPayload(ClaimDocument metadata, byte[] bytes) {}

    @Transactional
    public DocumentSummary upload(
        TenantPrincipal principal,
        Long claimId,
        DocumentType docType,
        String originalFilename,
        byte[] bytes
    ) {
        if ("INSURER_VIEWER".equals(principal.roleCode()) || "ACCOUNTS".equals(principal.roleCode())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Role cannot upload claim documents");
        }

        claimRepository.findByIdAndCompanyId(claimId, principal.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));

        if (bytes == null || bytes.length == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Uploaded file is empty");
        }
        if (bytes.length > MAX_FILE_SIZE_BYTES) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "File exceeds 15 MB limit");
        }

        String detectedMime = FileMagicTypeDetector.detectSupportedMimeType(bytes);
        String sha256 = sha256Hex(bytes);
        String safeName = sanitizeFilename(originalFilename);
        String storageKey = "c" + principal.companyId() + "/claim-" + claimId + "/" + UUID.randomUUID() + "-" + safeName;

        Path target = storageRoot.resolve(storageKey).normalize();
        if (!target.startsWith(storageRoot)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid storage path");
        }

        try {
            Files.createDirectories(target.getParent());
            Files.write(target, bytes);
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to store claim document", ex);
        }

        ClaimDocument doc = new ClaimDocument();
        doc.setCompanyId(principal.companyId());
        doc.setClaimId(claimId);
        doc.setDocType(docType);
        doc.setOriginalFilename(safeName);
        doc.setDetectedMimeType(detectedMime);
        doc.setSizeBytes(bytes.length);
        doc.setSha256(sha256);
        doc.setStoragePath(storageKey);
        doc.setUploadedBy(principal.userId());
        doc.setUploadedAt(Instant.now());

        return DocumentSummary.from(documentRepository.save(doc));
    }

    @Transactional(readOnly = true)
    public List<DocumentSummary> listDocuments(TenantPrincipal principal, Long claimId) {
        findClaimForRead(principal, claimId);
        return documentRepository.findByCompanyIdAndClaimIdOrderByUploadedAtAsc(principal.companyId(), claimId)
            .stream()
            .map(DocumentSummary::from)
            .toList();
    }

    @Transactional(readOnly = true)
    public DocumentPayload download(TenantPrincipal principal, Long claimId, Long docId) {
        findClaimForRead(principal, claimId);
        ClaimDocument doc = documentRepository.findByIdAndCompanyIdAndClaimId(docId, principal.companyId(), claimId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));

        Path file = storageRoot.resolve(doc.getStoragePath()).normalize();
        if (!file.startsWith(storageRoot) || !Files.exists(file)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "not found");
        }
        try {
            return new DocumentPayload(doc, Files.readAllBytes(file));
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to read claim document", ex);
        }
    }

    @Transactional(readOnly = true)
    public void ensureRequiredDocumentsPresent(Long companyId, Long claimId) {
        List<ClaimDocument> attached = documentRepository
            .findByCompanyIdAndClaimIdOrderByUploadedAtAsc(companyId, claimId);
        Set<DocumentType> present = EnumSet.noneOf(DocumentType.class);
        for (ClaimDocument doc : attached) {
            present.add(doc.getDocType());
        }
        List<String> missing = DocumentType.REQUIRED_FOR_FINAL_APPROVAL.stream()
            .filter(req -> !present.contains(req))
            .map(Enum::name)
            .sorted()
            .toList();
        if (!missing.isEmpty()) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Missing required documents for final approval: " + String.join(", ", missing)
            );
        }
    }

    private Claim findClaimForRead(TenantPrincipal principal, Long claimId) {
        if ("INSURER_VIEWER".equals(principal.roleCode())) {
            if (principal.insurerId() == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "not found");
            }
            return claimRepository.findByIdAndCompanyIdAndInsurerId(claimId, principal.companyId(), principal.insurerId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));
        }
        return claimRepository.findByIdAndCompanyId(claimId, principal.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));
    }

    private static String sanitizeFilename(String name) {
        String base = name == null || name.isBlank() ? "document" : Path.of(name).getFileName().toString();
        String cleaned = base.replaceAll("[^A-Za-z0-9._-]", "_");
        return cleaned.length() > 200 ? cleaned.substring(0, 200) : cleaned;
    }

    private static String sha256Hex(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }
}
