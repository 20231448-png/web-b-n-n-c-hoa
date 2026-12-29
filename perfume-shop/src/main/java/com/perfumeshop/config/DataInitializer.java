package com.perfumeshop.config;

import com.perfumeshop.entity.Role;
import com.perfumeshop.entity.User;
import com.perfumeshop.repository.RoleRepository;
import com.perfumeshop.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

/**
 * Seeds required data (roles + default admin) on every application startup.
 * Safe to run multiple times (idempotent).
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(String... args) {
        seedRoles();
        seedAdminUser();
    }

    private void seedRoles() {
        // Ensure CUSTOMER role exists (used when new user registers)
        if (roleRepository.findByName("CUSTOMER").isEmpty()) {
            roleRepository.save(new Role("CUSTOMER"));
            log.info("[DataInitializer] Đã tạo role CUSTOMER");
        }
        // Ensure ADMIN role exists
        if (roleRepository.findByName("ADMIN").isEmpty()) {
            roleRepository.save(new Role("ADMIN"));
            log.info("[DataInitializer] Đã tạo role ADMIN");
        }
    }

    private void seedAdminUser() {
        if (userRepository.existsByUsername("admin")) {
            return; // Admin đã tồn tại, bỏ qua
        }

        Role adminRole = roleRepository.findByName("ADMIN")
                .orElseGet(() -> roleRepository.save(new Role("ADMIN")));

        User admin = new User();
        admin.setRole(adminRole);
        admin.setFullName("Quản trị viên");
        admin.setUsername("admin");
        admin.setEmail("admin@perfumehouse.vn");
        admin.setPasswordHash(passwordEncoder.encode("admin123"));
        admin.setDateOfBirth(LocalDate.of(1990, 1, 1));
        admin.setPhone("0900000000");
        admin.setStatus(User.UserStatus.ACTIVE);
        admin.setPersonalizationEnabled(false);

        userRepository.save(admin);
        log.info("[DataInitializer] Đã tạo tài khoản admin mặc định (username: admin / password: admin123)");
    }
}
