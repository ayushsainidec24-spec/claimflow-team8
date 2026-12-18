package com.claimflow.auth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Component
public class BootstrapPasswordRunner implements ApplicationRunner {

    private static final String BOOTSTRAP_MARKER = "BOOTSTRAP";

    private final UserAccountRepository userAccountRepository;
    private final PasswordEncoder passwordEncoder;
    private final String demoPassword;

    public BootstrapPasswordRunner(
        UserAccountRepository userAccountRepository,
        PasswordEncoder passwordEncoder,
        @Value("${app.demo-password:ClaimFlow@123}") String demoPassword
    ) {
        this.userAccountRepository = userAccountRepository;
        this.passwordEncoder = passwordEncoder;
        this.demoPassword = demoPassword;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        List<UserAccount> pending = userAccountRepository.findByPasswordHash(BOOTSTRAP_MARKER);
        if (pending.isEmpty()) {
            return;
        }
        String encoded = passwordEncoder.encode(demoPassword);
        for (UserAccount account : pending) {
            account.setPasswordHash(encoded);
        }
        userAccountRepository.saveAll(pending);
    }
}
