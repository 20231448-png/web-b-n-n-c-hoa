package com.perfumeshop.security;

import com.perfumeshop.entity.User;
import com.perfumeshop.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        User user = userRepository.findByUsername(username)
                .or(() -> userRepository.findByEmail(username))
                .orElseThrow(() -> new UsernameNotFoundException("Không tìm thấy tài khoản: " + username));

        if (user.getStatus() == User.UserStatus.LOCKED) {
            throw new UsernameNotFoundException("Tài khoản đã bị khóa");
        }

        String roleName = user.getRole() != null ? "ROLE_" + user.getRole().getName() : "ROLE_CUSTOMER";

        return org.springframework.security.core.userdetails.User
                .withUsername(user.getUsername())
                .password(user.getPasswordHash())
                .authorities(new SimpleGrantedAuthority(roleName))
                .accountExpired(false)
                .accountLocked(user.getStatus() == User.UserStatus.LOCKED)
                .credentialsExpired(false)
                .disabled(user.getStatus() == User.UserStatus.PENDING)
                .build();
    }
}
