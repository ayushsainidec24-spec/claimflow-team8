package com.claimflow.loader;

import com.claimflow.member.*;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.springframework.amqp.core.AmqpTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayInputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@Service
public class MemberLoaderService {

    public static final String STATUS_LOADED = "LOADED";
    public static final String STATUS_CORRECTED = "LOADED_WITH_CORRECTION";
    public static final String STATUS_LEFT_OUT = "LEFT_OUT";

    private final MemberLoadBatchRepository batchRepository;
    private final MemberLoadRowRepository rowRepository;
    private final InsurerRepository insurerRepository;
    private final CorporateRepository corporateRepository;
    private final PolicyRepository policyRepository;
    private final FamilyRepository familyRepository;
    private final MemberRepository memberRepository;
    private final AmqpTemplate amqpTemplate;
    private final boolean asyncEnabled;

    @Autowired
    public MemberLoaderService(
        MemberLoadBatchRepository batchRepository,
        MemberLoadRowRepository rowRepository,
        InsurerRepository insurerRepository,
        CorporateRepository corporateRepository,
        PolicyRepository policyRepository,
        FamilyRepository familyRepository,
        MemberRepository memberRepository,
        @Autowired(required = false) AmqpTemplate amqpTemplate,
        @Value("${app.loader.async:false}") boolean asyncEnabled
    ) {
        this.batchRepository = batchRepository;
        this.rowRepository = rowRepository;
        this.insurerRepository = insurerRepository;
        this.corporateRepository = corporateRepository;
        this.policyRepository = policyRepository;
        this.familyRepository = familyRepository;
        this.memberRepository = memberRepository;
        this.amqpTemplate = amqpTemplate;
        this.asyncEnabled = asyncEnabled;
    }

    @Transactional
    public MemberLoadBatch submitCsv(Long companyId, String fileName, byte[] csvBytes) {
        String sha256 = sha256Hex(csvBytes);
        Optional<MemberLoadBatch> existing = batchRepository.findByCompanyIdAndFileSha256(companyId, sha256);
        if (existing.isPresent() && "COMPLETED".equals(existing.get().getStatus())) {
            return existing.get();
        }

        if (asyncEnabled && amqpTemplate != null) {
            MemberLoadBatch batch = existing.orElseGet(() -> createBatch(companyId, fileName, sha256, "QUEUED"));
            amqpTemplate.convertAndSend(
                RabbitMqConfig.MEMBER_LOAD_QUEUE,
                new MemberLoadJobMessage(batch.getId(), companyId, fileName, csvBytes)
            );
            return batch;
        }

        return loadCsv(companyId, fileName, csvBytes);
    }

    @Transactional
    public MemberLoadBatch loadCsv(Long companyId, String fileName, byte[] csvBytes) {
        String sha256 = sha256Hex(csvBytes);
        Optional<MemberLoadBatch> existing = batchRepository.findByCompanyIdAndFileSha256(companyId, sha256);
        if (existing.isPresent() && "COMPLETED".equals(existing.get().getStatus())) {
            return existing.get();
        }

        MemberLoadBatch batch = existing.orElseGet(() -> createBatch(companyId, fileName, sha256, "PROCESSING"));
        return processExistingBatch(batch, csvBytes);
    }

    @Transactional
    public MemberLoadBatch processQueuedBatch(Long batchId, Long companyId, byte[] csvBytes) {
        MemberLoadBatch batch = batchRepository.findByIdAndCompanyId(batchId, companyId)
            .orElseThrow(() -> new IllegalArgumentException("Batch not found: " + batchId));
        if ("COMPLETED".equals(batch.getStatus())) {
            return batch;
        }
        batch.setStatus("PROCESSING");
        batchRepository.save(batch);
        return processExistingBatch(batch, csvBytes);
    }

    private MemberLoadBatch createBatch(Long companyId, String fileName, String sha256, String status) {
        MemberLoadBatch b = new MemberLoadBatch();
        b.setCompanyId(companyId);
        b.setFileName(truncate(fileName, 255));
        b.setFileSha256(sha256);
        b.setStatus(status);
        return batchRepository.save(b);
    }

    private MemberLoadBatch processExistingBatch(MemberLoadBatch batch, byte[] csvBytes) {
        Long companyId = batch.getCompanyId();
        int total = 0;
        int loaded = 0;
        int corrected = 0;
        int leftOut = 0;
        List<MemberLoadRow> rowReports = new ArrayList<>();
        LocalDate today = LocalDate.now();

        Map<String, Insurer> insurerCache = new HashMap<>();
        for (Insurer ins : insurerRepository.findByCompanyId(companyId)) {
            insurerCache.put(ins.getCode(), ins);
        }
        Map<String, Corporate> corporateCache = new HashMap<>();
        for (Corporate corp : corporateRepository.findByCompanyId(companyId)) {
            corporateCache.put(corp.getCode(), corp);
        }
        Map<String, Policy> policyCache = new HashMap<>();
        for (Policy pol : policyRepository.findByCompanyId(companyId)) {
            policyCache.put(pol.getPolicyNo(), pol);
        }
        Map<String, Family> familyCache = new HashMap<>();
        for (Family fam : familyRepository.findByCompanyId(companyId)) {
            familyCache.put(fam.getPolicyId() + "::" + fam.getFamilyKey(), fam);
        }
        Map<String, Member> memberCache = new HashMap<>();
        for (Member existingMember : memberRepository.findByCompanyId(companyId)) {
            memberCache.put(existingMember.getMemberCode(), existingMember);
        }
        Map<String, Member> dirtyMembers = new LinkedHashMap<>();
        Set<String> seenMemberCodes = new HashSet<>();

        CSVFormat format = CSVFormat.DEFAULT.builder()
            .setHeader()
            .setSkipHeaderRecord(true)
            .setIgnoreHeaderCase(true)
            .setTrim(true)
            .setIgnoreEmptyLines(true)
            .build();

        try (var reader = new InputStreamReader(new ByteArrayInputStream(csvBytes), StandardCharsets.UTF_8);
             var parser = new CSVParser(reader, format)) {

            for (CSVRecord rec : parser) {
                total++;
                String memberCode = getField(rec, "MEMBER_ID");
                MemberLoadRow rowReport = new MemberLoadRow();
                rowReport.setCompanyId(companyId);
                rowReport.setBatchId(batch.getId());
                rowReport.setRowNumber(total);
                rowReport.setRawMemberCode(truncate(memberCode, 100));

                try {
                    String status = processSingleRecord(
                        companyId, rec, today, rowReport,
                        insurerCache, corporateCache, policyCache, familyCache, memberCache, dirtyMembers, seenMemberCodes
                    );
                    if (STATUS_LOADED.equals(status)) {
                        loaded++;
                    } else {
                        corrected++;
                    }
                } catch (Exception ex) {
                    leftOut++;
                    rowReport.setStatus(STATUS_LEFT_OUT);
                    rowReport.setMessage(truncate(ex.getMessage(), 500));
                }
                rowReports.add(rowReport);
            }
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to parse member CSV", ex);
        }

        if (!dirtyMembers.isEmpty()) {
            memberRepository.saveAll(dirtyMembers.values());
        }
        rowRepository.saveAll(rowReports);
        batch.setTotalRows(total);
        batch.setLoadedCount(loaded);
        batch.setCorrectedCount(corrected);
        batch.setLeftOutCount(leftOut);
        batch.setStatus("COMPLETED");
        batch.setCompletedAt(Instant.now());
        return batchRepository.save(batch);
    }

    private String processSingleRecord(
        Long companyId,
        CSVRecord rec,
        LocalDate today,
        MemberLoadRow report,
        Map<String, Insurer> insurerCache,
        Map<String, Corporate> corporateCache,
        Map<String, Policy> policyCache,
        Map<String, Family> familyCache,
        Map<String, Member> memberCache,
        Map<String, Member> dirtyMembers,
        Set<String> seenMemberCodes
    ) {
        String memberCode = requireField(rec, "MEMBER_ID", 80);
        String insurerRaw = requireField(rec, "INSURER", 200);
        String corporateRaw = requireField(rec, "CORPORATE", 200);
        String policyNo = requireField(rec, "POLICY_NO", 80);
        String memberName = requireField(rec, "MEMBER_NAME", 160);
        String mobile = truncate(getField(rec, "MOBILE"), 30);

        List<String> corrections = new ArrayList<>();
        if (!seenMemberCodes.add(memberCode)) {
            corrections.add("Duplicate MEMBER_ID in batch; updated to latest row");
        }

        String corpCode = truncate(MemberCsvParser.normaliseCorporateName(corporateRaw, corrections), 80);
        String insurerCode = truncate(MemberCsvParser.normaliseInsurerCode(insurerRaw, corrections), 50);
        String relation = truncate(MemberCsvParser.normaliseRelation(getField(rec, "RELATION"), corrections), 40);

        MemberCsvParser.ParsedMoney sumInsured = MemberCsvParser.parseSumInsured(getField(rec, "SUM_INSURED"));
        if (sumInsured.correction() != null) {
            corrections.add(sumInsured.correction());
        }

        MemberCsvParser.ParsedDate dob = MemberCsvParser.parseDob(getField(rec, "DOB"), today);
        if (dob.correction() != null) {
            corrections.add(dob.correction());
        }

        LocalDate endDt = MemberCsvParser.parseFlexibleDate(getField(rec, "END_DT"));
        String startRaw = getField(rec, "START_DT");
        LocalDate startDt;
        if (startRaw == null || startRaw.isBlank()) {
            startDt = endDt.minusYears(1).plusDays(1);
            corrections.add("Blank START_DT defaulted from END_DT");
        } else {
            startDt = MemberCsvParser.parseFlexibleDate(startRaw);
        }
        if (startDt.isAfter(endDt)) {
            throw new IllegalArgumentException("START_DT is after END_DT");
        }

        MemberCsvParser.ParsedRoomLimit roomLimit = MemberCsvParser.parseRoomLimit(getField(rec, "ROOM_LIMIT"));
        if (roomLimit.correction() != null) {
            corrections.add(roomLimit.correction());
        }

        int copay = MemberCsvParser.parseCopay(getField(rec, "COPAY"), corrections);
        String familyKey = truncate(MemberCsvParser.deriveFamilyKey(getField(rec, "EMP_NO"), memberCode, corrections), 80);

        Insurer insurer = insurerCache.computeIfAbsent(insurerCode, code -> {
            Insurer ins = new Insurer();
            ins.setCompanyId(companyId);
            ins.setCode(code);
            ins.setName(insurerRaw);
            return insurerRepository.save(ins);
        });

        Corporate corporate = corporateCache.computeIfAbsent(corpCode, code -> {
            Corporate corp = new Corporate();
            corp.setCompanyId(companyId);
            corp.setCode(code);
            corp.setName(corporateRaw);
            return corporateRepository.save(corp);
        });

        Policy policy = policyCache.computeIfAbsent(policyNo, pNo -> {
            Policy p = new Policy();
            p.setCompanyId(companyId);
            p.setInsurerId(insurer.getId());
            p.setCorporateId(corporate.getId());
            p.setPolicyNo(pNo);
            p.setPolicyType("FLOATER");
            p.setStartDate(startDt);
            p.setEndDate(endDt);
            return policyRepository.save(p);
        });

        String familyCacheKey = policy.getId() + "::" + familyKey;
        Family family = familyCache.computeIfAbsent(familyCacheKey, k -> {
            Family f = new Family();
            f.setCompanyId(companyId);
            f.setPolicyId(policy.getId());
            f.setFamilyKey(familyKey);
            f.setEmpNo(truncate(getField(rec, "EMP_NO"), 80));
            f.setSumInsuredPaise(sumInsured.paise());
            return familyRepository.save(f);
        });

        Member member = memberCache.computeIfAbsent(memberCode, code -> new Member());
        member.setCompanyId(companyId);
        member.setPolicyId(policy.getId());
        member.setFamilyId(family.getId());
        member.setMemberCode(memberCode);
        member.setFullName(memberName);
        member.setMobile(mobile);
        member.setRelation(relation);
        member.setDob(dob.date());
        member.setSumInsuredPaise(sumInsured.paise());
        member.setRoomLimitType(roomLimit.type());
        member.setRoomLimitValuePaise(roomLimit.paise());
        member.setRoomLimitPercent(roomLimit.percent());
        member.setCopayPercent(copay);
        member.setCoverStartDate(startDt);
        member.setCoverEndDate(endDt);
        dirtyMembers.put(memberCode, member);

        String note = MemberCsvParser.joinCorrections(corrections);
        if (note != null) {
            report.setStatus(STATUS_CORRECTED);
            report.setMessage(truncate(note, 500));
            return STATUS_CORRECTED;
        }
        report.setStatus(STATUS_LOADED);
        report.setMessage("Loaded cleanly");
        return STATUS_LOADED;
    }

    private static String getField(CSVRecord rec, String column) {
        return rec.isMapped(column) ? rec.get(column) : null;
    }

    private static String requireField(CSVRecord rec, String column, int maxLen) {
        String val = getField(rec, column);
        if (val == null || val.isBlank()) {
            throw new IllegalArgumentException("Missing " + column);
        }
        String trimmed = val.trim();
        if (trimmed.length() > maxLen) {
            throw new IllegalArgumentException(column + " exceeds max length " + maxLen);
        }
        return trimmed;
    }

    private static String sha256Hex(byte[] bytes) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(bytes);
            return HexFormat.of().formatHex(digest);
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    private static String truncate(String val, int max) {
        if (val == null || val.length() <= max) {
            return val;
        }
        return val.substring(0, max);
    }
}
