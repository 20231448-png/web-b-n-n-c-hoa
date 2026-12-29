package com.perfumeshop.service;

import com.perfumeshop.dto.RegisterRequest;
import com.perfumeshop.entity.Role;
import com.perfumeshop.entity.User;
import com.perfumeshop.repository.RoleRepository;
import com.perfumeshop.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Slf4j
public class UserService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;

    @Transactional
    public User register(RegisterRequest req) {
        if (!req.isPasswordMatch()) {
            throw new IllegalArgumentException("Mật khẩu xác nhận không khớp");
        }
        if (userRepository.existsByUsername(req.getUsername())) {
            throw new IllegalArgumentException("Tên đăng nhập đã tồn tại");
        }
        if (userRepository.existsByEmail(req.getEmail())) {
            throw new IllegalArgumentException("Email đã được sử dụng");
        }

        Role role = roleRepository.findByName("CUSTOMER")
                .orElseGet(() -> {
                    Role newRole = new Role("CUSTOMER");
                    return roleRepository.save(newRole);
                });

        User user = new User();
        user.setRole(role);
        user.setFullName(req.getFullName());
        user.setUsername(req.getUsername());
        user.setEmail(req.getEmail());
        user.setPasswordHash(passwordEncoder.encode(req.getPassword()));
        user.setDateOfBirth(req.getDateOfBirth());
        user.setPhone(req.getPhone());
        if (req.getGender() != null && !req.getGender().isBlank()) {
            try {
                user.setGender(User.Gender.valueOf(req.getGender()));
            } catch (IllegalArgumentException ignored) {}
        }
        user.setStatus(User.UserStatus.ACTIVE);
        user.setPersonalizationEnabled(true);

        User saved = userRepository.save(user);
        log.info("Đăng ký tài khoản thành công: {}", saved.getUsername());
        return saved;
    }

    @Transactional(readOnly = true)
    public User findByUsername(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy người dùng: " + username));
    }

    @Transactional
    public User updateProfile(Long userId, String fullName, String phone, String gender) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy người dùng"));
        user.setFullName(fullName);
        user.setPhone(phone);
        if (gender != null && !gender.isBlank()) {
            try { user.setGender(User.Gender.valueOf(gender)); } catch (IllegalArgumentException ignored) {}
        }
        return userRepository.save(user);
    }

    @Transactional
    public void changePassword(Long userId, String oldPassword, String newPassword, PasswordEncoder encoder) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy người dùng"));
        if (!encoder.matches(oldPassword, user.getPasswordHash())) {
            throw new IllegalArgumentException("Mật khẩu cũ không đúng");
        }
        user.setPasswordHash(encoder.encode(newPassword));
        userRepository.save(user);
    }

    @Transactional
    public void togglePersonalization(Long userId, boolean enabled) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy người dùng"));
        user.setPersonalizationEnabled(enabled);
        userRepository.save(user);
    }
}
