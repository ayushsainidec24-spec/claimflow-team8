package com.claimflow.pdf;

import com.claimflow.auth.TenantPrincipal;
import com.claimflow.calculation.BillCategory;
import com.claimflow.calculation.ClaimBillItem;
import com.claimflow.calculation.ClaimBillItemRepository;
import com.claimflow.claim.Claim;
import com.claimflow.claim.ClaimRepository;
import com.claimflow.claim.ClaimStage;
import com.claimflow.member.*;
import com.claimflow.organisation.Organisation;
import com.claimflow.organisation.OrganisationRepository;
import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.lang.reflect.Field;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ClaimPdfServiceTest {

    @Mock private ClaimRepository claimRepository;
    @Mock private OrganisationRepository organisationRepository;
    @Mock private MemberRepository memberRepository;
    @Mock private PolicyRepository policyRepository;
    @Mock private NetworkHospitalRepository hospitalRepository;
    @Mock private ClaimBillItemRepository billItemRepository;

    private ClaimPdfService pdfService;
    private TenantPrincipal principal;
    private TenantPrincipal otherCompany;

    @BeforeEach
    void setUp() throws Exception {
        pdfService = new ClaimPdfService(
            claimRepository, organisationRepository, memberRepository,
            policyRepository, hospitalRepository, billItemRepository
        );
        principal = new TenantPrincipal(1L, 1L, "AROGYA_MITRA", "Arogya Mitra TPA", 5L,
            "MEDICAL_OFFICER", null, "mo@arogyamitra.demo", "Dr. Demo MO");
        otherCompany = new TenantPrincipal(9L, 2L, "HORIZON_DEMO", "Horizon Demo", 6L,
            "DESK_EXECUTIVE", null, "desk@horizondemo.demo", "Other Desk");

        Claim claim = new Claim();
        setId(claim, 88L);
        claim.setCompanyId(1L);
        claim.setMemberId(10L);
        claim.setHospitalId(20L);
        claim.setClaimNumber("HYD-BEG-2026-27-000001");
        claim.setAdmissionDate(LocalDate.of(2026, 12, 20));
        claim.setDiagnosis("Acute Appendicitis");
        claim.setPlannedTreatment("Laparoscopic Appendectomy");
        claim.setStage(ClaimStage.FINALLY_APPROVED);
        claim.setHeldAmountPaise(6_000_000L);
        claim.setFinalApprovedPaise(4_626_000L); // Rs. 46,260
        claim.setCreatedBy(1L);

        Organisation org = new Organisation();
        setField(org, "name", "Arogya Mitra TPA Services Private Limited");

        Member member = new Member();
        setId(member, 10L);
        member.setCompanyId(1L);
        member.setPolicyId(30L);
        member.setMemberCode("SYNTH-MEM-01");
        member.setFullName("Synthetic Patient");
        member.setRelation("SELF");
        member.setRoomLimitType("FIXED_PAISE");
        member.setRoomLimitValuePaise(300_000L);
        member.setCopayPercent(10);

        Policy policy = new Policy();
        setId(policy, 30L);
        policy.setPolicyNo("POL-SYNTH-99");

        NetworkHospital hospital = new NetworkHospital();
        setId(hospital, 20L);
        hospital.setName("City Care Hospital");
        hospital.setCity("Hyderabad");

        ClaimBillItem item1 = new ClaimBillItem();
        item1.setLineNo(1);
        item1.setItemName("Room rent, 4 days");
        item1.setCategory(BillCategory.ROOM);
        item1.setBilledPaise(2_000_000L);
        item1.setDeductedPaise(800_000L);
        item1.setDeductionReason("Above limit");
        item1.setAdmissiblePaise(1_200_000L);

        ClaimBillItem item2 = new ClaimBillItem();
        item2.setLineNo(2);
        item2.setItemName("Surgeon fee");
        item2.setCategory(BillCategory.PROFESSIONAL_FEES);
        item2.setBilledPaise(4_500_000L);
        item2.setDeductedPaise(1_800_000L);
        item2.setDeductionReason("Proportionate");
        item2.setAdmissiblePaise(2_700_000L);

        when(claimRepository.findByIdAndCompanyId(88L, 1L)).thenReturn(Optional.of(claim));
        when(claimRepository.findByIdAndCompanyId(88L, 2L)).thenReturn(Optional.empty());
        when(organisationRepository.findById(1L)).thenReturn(Optional.of(org));
        when(memberRepository.findByIdAndCompanyId(10L, 1L)).thenReturn(Optional.of(member));
        when(policyRepository.findByIdAndCompanyId(30L, 1L)).thenReturn(Optional.of(policy));
        when(hospitalRepository.findByIdAndCompanyId(20L, 1L)).thenReturn(Optional.of(hospital));
        when(billItemRepository.findByCompanyIdAndClaimIdOrderByLineNoAsc(1L, 88L))
            .thenReturn(List.of(item1, item2));
    }

    @Test
    void rendersAuthorisationLetterAndFinalBillSheetPdfsAndEnforcesTenantIsolation() throws Exception {
        byte[] authPdf = pdfService.renderAuthorisationLetter(principal, 88L);
        assertThat(new String(authPdf, 0, 5)).isEqualTo("%PDF-");
        try (PdfReader reader = new PdfReader(authPdf)) {
            String text = new PdfTextExtractor(reader).getTextFromPage(1).replaceAll("\\s+", " ");
            assertThat(text).contains("CASHLESS AUTHORISATION LETTER");
            assertThat(text).contains("HYD-BEG-2026-27-000001");
            assertThat(text).contains("Rupees sixty thousand only");
        }

        byte[] billPdf = pdfService.renderFinalBillSheet(principal, 88L);
        assertThat(new String(billPdf, 0, 5)).isEqualTo("%PDF-");
        try (PdfReader reader = new PdfReader(billPdf)) {
            String text = new PdfTextExtractor(reader).getTextFromPage(1).replaceAll("\\s+", " ");
            assertThat(text).contains("FINAL BILL PROCESSING SHEET");
            assertThat(text).contains("Surgeon fee");
            assertThat(text).contains("Rupees forty six thousand two hundred sixty only");
        }

        assertThatThrownBy(() -> pdfService.renderAuthorisationLetter(otherCompany, 88L))
            .isInstanceOf(ResponseStatusException.class)
            .hasMessageContaining("not found");
    }

    private static void setId(Object target, long id) throws Exception {
        setField(target, "id", id);
    }

    private static void setField(Object target, String name, Object value) throws Exception {
        Field f = target.getClass().getDeclaredField(name);
        f.setAccessible(true);
        f.set(target, value);
    }
}
