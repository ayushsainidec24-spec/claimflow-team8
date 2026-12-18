package com.claimflow.loader;

import com.claimflow.member.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.amqp.core.AmqpTemplate;

import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MemberLoaderServiceTest {

    @Mock private MemberLoadBatchRepository batchRepository;
    @Mock private MemberLoadRowRepository rowRepository;
    @Mock private InsurerRepository insurerRepository;
    @Mock private CorporateRepository corporateRepository;
    @Mock private PolicyRepository policyRepository;
    @Mock private FamilyRepository familyRepository;
    @Mock private MemberRepository memberRepository;
    @Mock private AmqpTemplate amqpTemplate;

    private final Map<String, MemberLoadBatch> batchesBySha = new HashMap<>();
    private final Map<Long, List<MemberLoadRow>> rowsByBatch = new HashMap<>();
    private final Map<String, Member> membersByCode = new HashMap<>();
    private final AtomicLong idSeq = new AtomicLong(1);

    private MemberLoaderService loaderService;

    @BeforeEach
    void setUp() {
        batchesBySha.clear();
        rowsByBatch.clear();
        membersByCode.clear();

        lenient().when(batchRepository.findByCompanyIdAndFileSha256(any(), any())).thenAnswer(inv -> {
            Long companyId = inv.getArgument(0);
            String sha = inv.getArgument(1);
            return Optional.ofNullable(batchesBySha.get(companyId + "::" + sha));
        });
        lenient().when(batchRepository.save(any())).thenAnswer(inv -> {
            MemberLoadBatch b = inv.getArgument(0);
            if (b.getId() == null) {
                setId(b, idSeq.getAndIncrement());
            }
            batchesBySha.put(b.getCompanyId() + "::" + b.getFileSha256(), b);
            return b;
        });
        lenient().when(rowRepository.saveAll(any())).thenAnswer(inv -> {
            List<MemberLoadRow> list = inv.getArgument(0);
            if (!list.isEmpty()) {
                rowsByBatch.put(list.get(0).getBatchId(), new ArrayList<>(list));
            }
            return list;
        });
        lenient().when(insurerRepository.findByCompanyIdAndCode(any(), any())).thenReturn(Optional.empty());
        lenient().when(insurerRepository.save(any())).thenAnswer(inv -> assignId(inv.getArgument(0)));
        lenient().when(corporateRepository.findByCompanyIdAndCode(any(), any())).thenReturn(Optional.empty());
        lenient().when(corporateRepository.save(any())).thenAnswer(inv -> assignId(inv.getArgument(0)));
        lenient().when(policyRepository.findByCompanyIdAndPolicyNo(any(), any())).thenReturn(Optional.empty());
        lenient().when(policyRepository.save(any())).thenAnswer(inv -> assignId(inv.getArgument(0)));
        lenient().when(familyRepository.findByCompanyIdAndPolicyIdAndFamilyKey(any(), any(), any())).thenReturn(Optional.empty());
        lenient().when(familyRepository.save(any())).thenAnswer(inv -> assignId(inv.getArgument(0)));
        lenient().when(memberRepository.findByCompanyIdAndMemberCode(any(), any())).thenAnswer(inv ->
            Optional.ofNullable(membersByCode.get(inv.getArgument(0) + "::" + inv.getArgument(1)))
        );
        lenient().when(memberRepository.save(any())).thenAnswer(inv -> {
            Member m = assignId(inv.getArgument(0));
            membersByCode.put(m.getCompanyId() + "::" + m.getMemberCode(), m);
            return m;
        });

        loaderService = new MemberLoaderService(
            batchRepository, rowRepository, insurerRepository, corporateRepository,
            policyRepository, familyRepository, memberRepository, amqpTemplate, false
        );
    }

    @Test
    void producesRowReportWithLoadedCorrectedAndLeftOutSummingToTotal() {
        String csv = """
            MEMBER_ID,EMP_NO,POLICY_NO,INSURER,CORPORATE,MEMBER_NAME,MOBILE,RELATION,DOB,SUM_INSURED,ROOM_LIMIT,START_DT,END_DT,COPAY
            SYNTH-101,EMP-1,POL-1,INS-ALPHA,DEMO CORP,Synthetic Alpha,9000000001,SELF,1988-08-12,300000,1%,2026-04-01,2027-03-31,0
            SYNTH-101-1,,POL-1,INS-ALPHA,Demo Corp Pvt Ltd,Synthetic Beta,9000000002,Wife,1990,3 L,SINGLE AC,,31/03/27,10
            SYNTH-102,EMP-2,POL-1,INS-ALPHA,DEMO CORP,Synthetic Future,9000000003,CHILD 1,2032-05-01,300000,1%,2026-04-01,2027-03-31,0
            SYNTH-101,EMP-1,POL-1,INS-ALPHA,DEMO CORP,Synthetic Alpha,9000000001,SELF,1988-08-12,300000,1%,2026-04-01,2027-03-31,0
            """;

        MemberLoadBatch batch = loaderService.loadCsv(1L, "synthetic.csv", csv.getBytes(StandardCharsets.UTF_8));
        List<MemberLoadRow> rows = rowsByBatch.get(batch.getId());

        assertThat(batch.getStatus()).isEqualTo("COMPLETED");
        assertThat(batch.getTotalRows()).isEqualTo(4);
        assertThat(batch.getLoadedCount()).isEqualTo(1);
        assertThat(batch.getCorrectedCount()).isEqualTo(2);
        assertThat(batch.getLeftOutCount()).isEqualTo(1);
        assertThat(batch.getLoadedCount() + batch.getCorrectedCount() + batch.getLeftOutCount())
            .isEqualTo(batch.getTotalRows());

        assertThat(rows).hasSize(4);
        assertThat(rows.get(0).getStatus()).isEqualTo(MemberLoaderService.STATUS_LOADED);
        assertThat(rows.get(1).getStatus()).isEqualTo(MemberLoaderService.STATUS_CORRECTED);
        assertThat(rows.get(1).getMessage()).contains("EMP_NO blank", "DOB year-only", "lakh shorthand");
        assertThat(rows.get(2).getStatus()).isEqualTo(MemberLoaderService.STATUS_LEFT_OUT);
        assertThat(rows.get(2).getMessage()).contains("Future date of birth");
        assertThat(rows.get(3).getStatus()).isEqualTo(MemberLoaderService.STATUS_CORRECTED);
        assertThat(rows.get(3).getMessage()).contains("Duplicate MEMBER_ID");

        // Verify formatted report has one line per row, totals, and zero PII
        String report = MemberLoadReportFormatter.formatCsvReport(batch, rows);
        assertThat(report).contains("totalRows=4, loaded=1, corrected=2, leftOut=1, accountedSum=4");
        assertThat(report).doesNotContain("Synthetic Alpha", "9000000001");
    }

    @Test
    void loadingSameFileTwiceIsIdempotent() {
        String csv = """
            MEMBER_ID,EMP_NO,POLICY_NO,INSURER,CORPORATE,MEMBER_NAME,MOBILE,RELATION,DOB,SUM_INSURED,ROOM_LIMIT,START_DT,END_DT,COPAY
            SYNTH-201,EMP-10,POL-2,INS-ALPHA,DEMO CORP,Synthetic Gamma,9000000010,SELF,1985-05-10,500000,NO LIMIT,2026-04-01,2027-03-31,0
            """;
        byte[] bytes = csv.getBytes(StandardCharsets.UTF_8);

        MemberLoadBatch first = loaderService.loadCsv(1L, "twice.csv", bytes);
        int savesAfterFirst = membersByCode.size();

        MemberLoadBatch second = loaderService.loadCsv(1L, "twice.csv", bytes);
        int savesAfterSecond = membersByCode.size();

        assertThat(second.getId()).isEqualTo(first.getId());
        assertThat(second.getTotalRows()).isEqualTo(1);
        assertThat(savesAfterSecond).isEqualTo(savesAfterFirst);
        verify(memberRepository, times(1)).save(any());
    }

    @Test
    void submitCsvPublishesRabbitMqJobWhenAsyncEnabled() {
        MemberLoaderService asyncLoader = new MemberLoaderService(
            batchRepository, rowRepository, insurerRepository, corporateRepository,
            policyRepository, familyRepository, memberRepository, amqpTemplate, true
        );
        byte[] bytes = "MEMBER_ID\nSYNTH-301\n".getBytes(StandardCharsets.UTF_8);

        MemberLoadBatch queued = asyncLoader.submitCsv(1L, "queued.csv", bytes);

        assertThat(queued.getStatus()).isEqualTo("QUEUED");
        verify(amqpTemplate).convertAndSend(eq(RabbitMqConfig.MEMBER_LOAD_QUEUE), any(MemberLoadJobMessage.class));
    }

    private <T> T assignId(T entity) {
        setId(entity, idSeq.getAndIncrement());
        return entity;
    }

    private static void setId(Object entity, long id) {
        try {
            Field f = entity.getClass().getDeclaredField("id");
            f.setAccessible(true);
            f.set(entity, id);
        } catch (Exception ex) {
            throw new RuntimeException(ex);
        }
    }
}
