package com.example.grasp.testsupport;

import org.springframework.test.util.ReflectionTestUtils;
import com.example.grasp.domain.Role;
import com.example.grasp.domain.User;

/**
 * 테스트 전용 User 빌더.
 *
 * <p>id는 DB가 넣어주는 값이라 도메인에 setter가 없다. 테스트에서는 집계 매핑을
 * 확인해야 하므로 리플렉션으로 채운다(운영 코드에 setter를 뚫지 않기 위해).
 */
public class UserTestDataBuilder {

    private Long id = 1L;
    private String email = "member@example.test";
    private String nickname = "테스터";
    private Role role = Role.MEMBER;

    public static UserTestDataBuilder aUser() {
        return new UserTestDataBuilder();
    }

    public UserTestDataBuilder id(Long id) {
        this.id = id;
        return this;
    }

    public UserTestDataBuilder email(String email) {
        this.email = email;
        return this;
    }

    public UserTestDataBuilder nickname(String nickname) {
        this.nickname = nickname;
        return this;
    }

    public UserTestDataBuilder role(Role role) {
        this.role = role;
        return this;
    }

    public User build() {
        User user = User.create(email, "bcrypt-해시-아님", nickname);
        ReflectionTestUtils.setField(user, "id", id);
        if (role != Role.MEMBER) {
            user.changeRole(role);
        }
        return user;
    }
}
