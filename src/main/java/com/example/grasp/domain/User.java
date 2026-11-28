package com.example.grasp.domain;

import java.time.LocalDateTime;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "users")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class User {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String email;
    private String passwordHash;
    private String nickname;
    @Enumerated(EnumType.STRING)
    private Role role;
    private String apiTokenHash;
    private LocalDateTime createdAt;

    public static User create(String email, String passwordHash, String nickname) {
        User u = new User();
        u.email = email;
        u.passwordHash = passwordHash;
        u.nickname = nickname;
        u.role = Role.MEMBER;
        u.createdAt = LocalDateTime.now();
        return u;
    }

    public void changeApiTokenHash(String hash) { this.apiTokenHash = hash; }
}