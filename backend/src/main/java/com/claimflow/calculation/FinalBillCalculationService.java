package com.claimflow.calculation;

import com.claimflow.auth.TenantPrincipal;
import com.claimflow.claim.Claim;
import com.claimflow.claim.ClaimRepository;
import com.claimflow.claim.ClaimStage;
import com.claimflow.member.Family;
import com.claimflow.member.FamilyRepository;
import com.claimflow.member.Member;
import com.claimflow.member.MemberRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Service
public class FinalBillCalculationService {

    private final ClaimRepository claimRepository;
    private final MemberRepository memberRepository;
    private final FamilyRepository familyRepository;
    private final ClaimBillItemRepository billItemRepository;

    public FinalBillCalculationService(
        ClaimRepository claimRepository,
        MemberRepository memberRepository,
        FamilyRepository familyRepository
    ) {
        this(claimRepository, memberRepository, familyRepository, null);
    }

    @Autowired
    public FinalBillCalculationService(
        ClaimRepository claimRepository,
        MemberRepository memberRepository,
        FamilyRepository familyRepository,
        @Autowired(required = false) ClaimBillItemRepository billItemRepository
    ) {
        this.claimRepository = claimRepository;
        this.memberRepository = memberRepository;
        this.familyRepository = familyRepository;
        this.billItemRepository = billItemRepository;
    }

    public record BillLineRequest(
        @NotBlank String item,
        @NotNull BillCategory category,
        @Min(0) long billedPaise,
        boolean nonPayable
    ) {}

    public record CalculateBillRequest(
        @Min(1) int stayDays,
        Long roomChargedPerDayPaise,
        Long singleAcLimitOverridePaise,
        boolean apply,
        @NotEmpty List<@Valid BillLineRequest> lines
    ) {}

    @Transactional
    public FinalBillCalculator.CalculationResult calculateForClaim(
        TenantPrincipal principal,
        Long claimId,
        CalculateBillRequest req
    ) {
        Claim claim = claimRepository.findByIdAndCompanyId(claimId, principal.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));

        if (req.apply() && claim.getStage() != ClaimStage.FINAL_BILL_RECEIVED) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Final bill calculation can only be applied when claim is in FINAL_BILL_RECEIVED stage"
            );
        }

        Member member = memberRepository.findByIdAndCompanyId(claim.getMemberId(), principal.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));

        Family family = req.apply()
            ? familyRepository.findByIdAndCompanyIdForUpdate(claim.getFamilyId(), principal.companyId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"))
            : familyRepository.findById(claim.getFamilyId())
                .filter(f -> f.getCompanyId().equals(principal.companyId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "not found"));

        long availableSumInsured = family.getSumInsuredPaise()
            - family.getUsedAmountPaise()
            - Math.max(0L, family.getHeldAmountPaise() - claim.getHeldAmountPaise());

        Long roomLimitPerDayPaise = RoomLimitResolver
            .resolveDailyLimitPaise(member, req.singleAcLimitOverridePaise())
            .stream().boxed().findFirst().orElse(null);

        long roomChargedPerDayPaise = resolveRoomChargedPerDay(req);

        List<FinalBillCalculator.BillLineInput> inputs = req.lines().stream()
            .map(l -> new FinalBillCalculator.BillLineInput(l.item().trim(), l.category(), l.billedPaise(), l.nonPayable()))
            .toList();

        FinalBillCalculator.CalculationResult result = FinalBillCalculator.calculate(
            new FinalBillCalculator.CalculationInput(
                req.stayDays(),
                roomLimitPerDayPaise,
                roomChargedPerDayPaise,
                member.getCopayPercent(),
                availableSumInsured,
                inputs
            )
        );

        if (req.apply()) {
            if (claim.getFinalApprovedPaise() > 0) {
                throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Final bill calculation has already been applied to this claim"
                );
            }
            // Replace held amount with final approved amount (BRD R26)
            family.setHeldAmountPaise(Math.max(0L, family.getHeldAmountPaise() - claim.getHeldAmountPaise()));
            family.setUsedAmountPaise(family.getUsedAmountPaise() + result.finalApprovedPaise());
            familyRepository.save(family);

            claim.setHeldAmountPaise(0L);
            claim.setFinalApprovedPaise(result.finalApprovedPaise());
            claim.setUpdatedAt(Instant.now());
            claimRepository.save(claim);

            if (billItemRepository != null) {
                List<ClaimBillItem> savedLines = new ArrayList<>();
                int lineNo = 1;
                for (FinalBillCalculator.BillLineBreakdown line : result.lines()) {
                    ClaimBillItem entity = new ClaimBillItem();
                    entity.setCompanyId(principal.companyId());
                    entity.setClaimId(claimId);
                    entity.setLineNo(lineNo++);
                    entity.setItemName(line.item());
                    entity.setCategory(line.category());
                    entity.setBilledPaise(line.billedPaise());
                    entity.setDeductedPaise(line.deductedPaise());
                    entity.setDeductionReason(line.reason());
                    entity.setAdmissiblePaise(line.admissiblePaise());
                    entity.setCreatedBy(principal.userId());
                    savedLines.add(entity);
                }
                billItemRepository.saveAll(savedLines);
            }
        }

        return result;
    }

    private static long resolveRoomChargedPerDay(CalculateBillRequest req) {
        if (req.roomChargedPerDayPaise() != null && req.roomChargedPerDayPaise() > 0) {
            return req.roomChargedPerDayPaise();
        }
        long roomTotal = req.lines().stream()
            .filter(l -> l.category() == BillCategory.ROOM)
            .mapToLong(BillLineRequest::billedPaise)
            .sum();
        return roomTotal / req.stayDays();
    }
}
