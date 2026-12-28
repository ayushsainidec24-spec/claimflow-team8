package com.claimflow.pdf;

import com.claimflow.auth.TenantPrincipal;
import com.claimflow.calculation.ClaimBillItem;
import com.claimflow.calculation.ClaimBillItemRepository;
import com.claimflow.calculation.IndianCurrencyWords;
import com.claimflow.calculation.RoomLimitResolver;
import com.claimflow.claim.Claim;
import com.claimflow.claim.ClaimRepository;
import com.claimflow.member.*;
import com.claimflow.organisation.Organisation;
import com.claimflow.organisation.OrganisationRepository;
import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.text.NumberFormat;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

@Service
public class ClaimPdfService {

    private static final DateTimeFormatter IST_DATE_TIME =
        DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm 'IST'").withZone(ZoneId.of("Asia/Kolkata"));
    private static final Font TITLE_FONT = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 13, Color.BLACK);
    private static final Font ORG_FONT = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11, new Color(30, 58, 138));
    private static final Font HEADER_FONT = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, Color.BLACK);
    private static final Font BODY_FONT = FontFactory.getFont(FontFactory.HELVETICA, 9, Color.BLACK);
    private static final Font NOTE_FONT = FontFactory.getFont(FontFactory.HELVETICA_OBLIQUE, 8, Color.DARK_GRAY);

    private final ClaimRepository claimRepository;
    private final OrganisationRepository organisationRepository;
    private final MemberRepository memberRepository;
    private final PolicyRepository policyRepository;
    private final NetworkHospitalRepository hospitalRepository;
    private final ClaimBillItemRepository billItemRepository;

    public ClaimPdfService(
        ClaimRepository claimRepository,
        OrganisationRepository organisationRepository,
        MemberRepository memberRepository,
        PolicyRepository policyRepository,
        NetworkHospitalRepository hospitalRepository,
        ClaimBillItemRepository billItemRepository
    ) {
        this.claimRepository = claimRepository;
        this.organisationRepository = organisationRepository;
        this.memberRepository = memberRepository;
        this.policyRepository = policyRepository;
        this.hospitalRepository = hospitalRepository;
        this.billItemRepository = billItemRepository;
    }

    @Transactional(readOnly = true)
    public byte[] renderAuthorisationLetter(TenantPrincipal principal, Long claimId) {
        Claim claim = findClaimForRead(principal, claimId);
        Organisation org = organisationRepository.findById(principal.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));
        Member member = memberRepository.findByIdAndCompanyId(claim.getMemberId(), principal.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));
        Policy policy = policyRepository.findByIdAndCompanyId(member.getPolicyId(), principal.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));
        NetworkHospital hospital = hospitalRepository.findByIdAndCompanyId(claim.getHospitalId(), principal.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));

        long authorisedPaise = claim.getHeldAmountPaise() > 0
            ? claim.getHeldAmountPaise()
            : claim.getInitialApprovedPaise() + claim.getEnhancementApprovedPaise();

        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4, 36, 36, 36, 36);
            PdfWriter.getInstance(doc, baos);
            doc.open();

            addOrganisationHeader(doc, org.getName(), "CASHLESS AUTHORISATION LETTER");

            PdfPTable meta = new PdfPTable(2);
            meta.setWidthPercentage(100);
            meta.setSpacingAfter(12f);
            meta.addCell(cell("Claim No.: " + claim.getClaimNumber(), BODY_FONT));
            meta.addCell(cell("Date and time of issue: " + IST_DATE_TIME.format(claim.getUpdatedAt()), BODY_FONT));
            meta.addCell(cell("Member ID: " + member.getMemberCode(), BODY_FONT));
            meta.addCell(cell("Policy No.: " + policy.getPolicyNo(), BODY_FONT));
            meta.addCell(cell("Hospital: " + hospital.getName() + " (" + hospital.getCity() + ")", BODY_FONT));
            meta.addCell(cell("Date of admission: " + claim.getAdmissionDate(), BODY_FONT));
            doc.add(meta);

            PdfPTable details = new PdfPTable(new float[]{1f, 4f, 6f});
            details.setWidthPercentage(100);
            details.setSpacingAfter(14f);
            details.addCell(headerCell("Sr."));
            details.addCell(headerCell("Particulars"));
            details.addCell(headerCell("Details"));

            addParticularRow(details, 1, "Patient name and relation", member.getFullName() + " (" + member.getRelation() + ")");
            addParticularRow(details, 2, "Diagnosis and planned treatment", claim.getDiagnosis() + " — " + claim.getPlannedTreatment());
            addParticularRow(details, 3, "Room category eligible", formatRoomEligibility(member));
            addParticularRow(
                details, 4, "Amount authorised (Rs.)",
                formatInr(authorisedPaise) + " (" + IndianCurrencyWords.fromPaise(authorisedPaise) + ")"
            );
            addParticularRow(details, 5, "Co-pay applicable", member.getCopayPercent() + "%");
            doc.add(details);

            PdfPTable sign = new PdfPTable(3);
            sign.setWidthPercentage(100);
            sign.setSpacingAfter(10f);
            sign.addCell(headerCell("Processed by"));
            sign.addCell(headerCell("Medical Officer"));
            sign.addCell(headerCell("For " + org.getName()));
            sign.addCell(cell("Desk Executive (#" + claim.getCreatedBy() + ")", BODY_FONT));
            sign.addCell(cell(principal.fullName(), BODY_FONT));
            sign.addCell(cell("Authorised Signatory", BODY_FONT));
            doc.add(sign);

            doc.add(new Paragraph(
                "This authorisation is subject to the final bill and the terms of the policy. Non-payable items are to be collected from the patient.",
                NOTE_FONT
            ));

            doc.close();
            return baos.toByteArray();
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to generate authorisation letter PDF", ex);
        }
    }

    @Transactional(readOnly = true)
    public byte[] renderFinalBillSheet(TenantPrincipal principal, Long claimId) {
        Claim claim = findClaimForRead(principal, claimId);
        Organisation org = organisationRepository.findById(principal.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));
        Member member = memberRepository.findByIdAndCompanyId(claim.getMemberId(), principal.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));
        List<ClaimBillItem> items = billItemRepository
            .findByCompanyIdAndClaimIdOrderByLineNoAsc(principal.companyId(), claimId);

        long totalBilled = items.stream().mapToLong(ClaimBillItem::getBilledPaise).sum();
        long totalDeducted = items.stream().mapToLong(ClaimBillItem::getDeductedPaise).sum();
        long totalAdmissible = items.stream().mapToLong(ClaimBillItem::getAdmissiblePaise).sum();
        long finalApproved = claim.getFinalApprovedPaise();
        long copayDeducted = Math.max(0L, totalAdmissible - finalApproved);
        long collectFromPatient = Math.max(0L, totalBilled - finalApproved);

        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4, 36, 36, 36, 36);
            PdfWriter.getInstance(doc, baos);
            doc.open();

            addOrganisationHeader(doc, org.getName(), "FINAL BILL PROCESSING SHEET");

            PdfPTable meta = new PdfPTable(2);
            meta.setWidthPercentage(100);
            meta.setSpacingAfter(12f);
            meta.addCell(cell("Claim No.: " + claim.getClaimNumber(), BODY_FONT));
            meta.addCell(cell("Date of admission: " + claim.getAdmissionDate(), BODY_FONT));
            meta.addCell(cell("Room eligibility: " + formatRoomEligibility(member), BODY_FONT));
            meta.addCell(cell("Co-pay (%): " + member.getCopayPercent() + "%", BODY_FONT));
            doc.add(meta);

            PdfPTable table = new PdfPTable(new float[]{0.8f, 3.4f, 2f, 1.6f, 1.6f, 2.2f, 1.8f});
            table.setWidthPercentage(100);
            table.setSpacingAfter(12f);
            table.addCell(headerCell("Sr."));
            table.addCell(headerCell("Item"));
            table.addCell(headerCell("Category"));
            table.addCell(headerCell("Billed (Rs.)"));
            table.addCell(headerCell("Deducted (Rs.)"));
            table.addCell(headerCell("Reason"));
            table.addCell(headerCell("Admissible (Rs.)"));

            if (items.isEmpty()) {
                PdfPCell empty = new PdfPCell(new Phrase("No bill line items applied yet.", BODY_FONT));
                empty.setColspan(7);
                empty.setPadding(8f);
                table.addCell(empty);
            } else {
                for (ClaimBillItem item : items) {
                    table.addCell(cell(String.valueOf(item.getLineNo()), BODY_FONT));
                    table.addCell(cell(item.getItemName(), BODY_FONT));
                    table.addCell(cell(item.getCategory().name(), BODY_FONT));
                    table.addCell(cell(formatInr(item.getBilledPaise()), BODY_FONT));
                    table.addCell(cell(formatInr(item.getDeductedPaise()), BODY_FONT));
                    table.addCell(cell(item.getDeductionReason() != null ? item.getDeductionReason() : "", BODY_FONT));
                    table.addCell(cell(formatInr(item.getAdmissiblePaise()), BODY_FONT));
                }
            }
            doc.add(table);

            PdfPTable summary = new PdfPTable(2);
            summary.setWidthPercentage(100);
            summary.setSpacingAfter(12f);
            summary.addCell(cell("Total Billed: Rs. " + formatInr(totalBilled), BODY_FONT));
            summary.addCell(cell("Total Deducted: Rs. " + formatInr(totalDeducted), BODY_FONT));
            summary.addCell(cell("Total Admissible: Rs. " + formatInr(totalAdmissible), BODY_FONT));
            summary.addCell(cell("Less Co-pay / Cap: Rs. " + formatInr(copayDeducted), BODY_FONT));
            summary.addCell(cell(
                "Final Approved: Rs. " + formatInr(finalApproved) + " (" + IndianCurrencyWords.fromPaise(finalApproved) + ")",
                HEADER_FONT
            ));
            summary.addCell(cell(
                "Collect from Patient: Rs. " + formatInr(collectFromPatient) + " (" + IndianCurrencyWords.fromPaise(collectFromPatient) + ")",
                HEADER_FONT
            ));
            doc.add(summary);

            PdfPTable sign = new PdfPTable(3);
            sign.setWidthPercentage(100);
            sign.addCell(headerCell("Processed by"));
            sign.addCell(headerCell("Medical Officer"));
            sign.addCell(headerCell("Senior Medical Officer (above limit)"));
            sign.addCell(cell("Desk Executive", BODY_FONT));
            sign.addCell(cell(principal.fullName(), BODY_FONT));
            sign.addCell(cell("Authorised Reviewer", BODY_FONT));
            doc.add(sign);

            doc.close();
            return baos.toByteArray();
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to generate final bill sheet PDF", ex);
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

    private static void addOrganisationHeader(Document doc, String orgName, String title) throws DocumentException {
        Paragraph orgPara = new Paragraph(orgName.toUpperCase(Locale.ENGLISH), ORG_FONT);
        orgPara.setAlignment(Element.ALIGN_CENTER);
        doc.add(orgPara);

        Paragraph titlePara = new Paragraph(title, TITLE_FONT);
        titlePara.setAlignment(Element.ALIGN_CENTER);
        titlePara.setSpacingBefore(6f);
        titlePara.setSpacingAfter(12f);
        doc.add(titlePara);
    }

    private static void addParticularRow(PdfPTable table, int sr, String label, String value) {
        table.addCell(cell(String.valueOf(sr), BODY_FONT));
        table.addCell(cell(label, BODY_FONT));
        table.addCell(cell(value, BODY_FONT));
    }

    private static PdfPCell headerCell(String text) {
        PdfPCell c = new PdfPCell(new Phrase(text, HEADER_FONT));
        c.setBackgroundColor(new Color(241, 245, 249));
        c.setPadding(6f);
        return c;
    }

    private static PdfPCell cell(String text, Font font) {
        PdfPCell c = new PdfPCell(new Phrase(text, font));
        c.setPadding(6f);
        return c;
    }

    private static String formatRoomEligibility(Member member) {
        var resolved = RoomLimitResolver.resolveDailyLimitPaise(member, null);
        if (resolved.isPresent()) {
            return "Rs. " + formatInr(resolved.getAsLong()) + " / day (" + member.getRoomLimitType() + ")";
        }
        return member.getRoomLimitType();
    }

    private static String formatInr(long paise) {
        NumberFormat nf = NumberFormat.getNumberInstance(Locale.of("en", "IN"));
        if (paise % 100 == 0) {
            return nf.format(paise / 100L);
        }
        nf.setMinimumFractionDigits(2);
        nf.setMaximumFractionDigits(2);
        return nf.format(paise / 100.0);
    }
}
