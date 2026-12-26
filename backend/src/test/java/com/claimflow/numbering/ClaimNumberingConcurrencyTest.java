package com.claimflow.numbering;

import com.claimflow.organisation.Branch;
import com.claimflow.organisation.BranchRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.lang.reflect.Field;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.locks.ReentrantLock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ClaimNumberingConcurrencyTest {

    @Mock private ClaimSequenceRepository sequenceRepository;
    @Mock private BranchRepository branchRepository;

    @Test
    void computesIndianFinancialYearBoundaries() {
        assertThat(ClaimNumberingService.financialYearFor(LocalDate.of(2026, 3, 31))).isEqualTo("2025-26");
        assertThat(ClaimNumberingService.financialYearFor(LocalDate.of(2026, 4, 1))).isEqualTo("2026-27");
        assertThat(ClaimNumberingService.financialYearFor(LocalDate.of(2026, 12, 23))).isEqualTo("2026-27");
    }

    @Test
    void twentyParallelRegistrationsProduceTwentyConsecutiveNumbersWithoutGapsOrDuplicates() throws Exception {
        Branch branch = new Branch();
        Field codeField = Branch.class.getDeclaredField("code");
        codeField.setAccessible(true);
        codeField.set(branch, "HYD-BEG");
        when(branchRepository.findByIdAndCompanyId(5L, 1L)).thenReturn(Optional.of(branch));

        // Simulates PostgreSQL row-level SELECT ... FOR UPDATE lock per sequence key
        ReentrantLock rowLock = new ReentrantLock();
        ClaimSequence sharedRow = new ClaimSequence(new ClaimSequenceId(1L, 5L, "2026-27"), 0);

        lenient().when(sequenceRepository.findForUpdate(1L, 5L, "2026-27")).thenAnswer(inv -> {
            rowLock.lock();
            return Optional.of(sharedRow);
        });
        lenient().when(sequenceRepository.save(any())).thenAnswer(inv -> {
            ClaimSequence saved = inv.getArgument(0);
            rowLock.unlock();
            return saved;
        });

        ClaimNumberingService service = new ClaimNumberingService(sequenceRepository, branchRepository);

        int threads = 20;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<String>> futures = new ArrayList<>();

        for (int i = 0; i < threads; i++) {
            futures.add(pool.submit(() -> {
                ready.countDown();
                start.await(5, TimeUnit.SECONDS);
                return service.nextClaimNumber(1L, 5L, LocalDate.of(2026, 12, 23));
            }));
        }

        assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
        start.countDown();

        List<String> numbers = new ArrayList<>();
        for (Future<String> future : futures) {
            numbers.add(future.get(5, TimeUnit.SECONDS));
        }
        pool.shutdown();

        List<String> expected = new ArrayList<>();
        for (int seq = 1; seq <= 20; seq++) {
            expected.add("HYD-BEG-2026-27-%06d".formatted(seq));
        }

        assertThat(numbers).hasSize(20);
        assertThat(new HashSet<>(numbers)).hasSize(20);
        assertThat(numbers).containsExactlyInAnyOrderElementsOf(expected);
    }
}
