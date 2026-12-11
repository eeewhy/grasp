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

    /** 운영자 권한 부여/회수. 관리자 화면과 기동 시 관리자 지정에서 쓴다. */
    public void changeRole(Role role) { this.role = role; }

    public boolean isAdmin() { return this.role == Role.ADMIN; }
}