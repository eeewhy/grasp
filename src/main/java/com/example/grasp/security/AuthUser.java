package com.example.grasp.security;

import java.util.Collection;
import java.util.List;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import com.example.grasp.domain.Role;
import com.example.grasp.domain.User;

public record AuthUser(Long id, String email, String passwordHash, Role role) implements UserDetails {

    public static AuthUser from(User u) {
        return new AuthUser(u.getId(), u.getEmail(), u.getPasswordHash(), u.getRole());
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_" + role.name()));
    }

    @Override public String getPassword() { return passwordHash; }
    @Override public String getUsername() { return email; }
}