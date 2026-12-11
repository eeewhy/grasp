package com.example.grasp.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import com.example.grasp.domain.Role;
import com.example.grasp.domain.User;
import com.example.grasp.exception.BadRequestException;
import com.example.grasp.exception.NotFoundException;
import com.example.grasp.repository.AttachmentRepository;
import com.example.grasp.repository.EpisodeRepository;
import com.example.grasp.repository.PolicyModelRepository;
import com.example.grasp.repository.RunRepository;
import com.example.grasp.repository.UserRepository;
import com.example.grasp.testsupport.UserTestDataBuilder;

/**
 * 운영자 기능 단위 테스트.
 *
 * <p>특히 "자기 자신의 운영자 권한은 못 내린다"는 규칙은 깨지면 마지막 운영자가
 * 스스로 잠겨서 되돌릴 방법이 없기 때문에 테스트로 고정한다.
 */
@ExtendWith(MockitoExtension.class)
class AdminServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private RunRepository runRepository;
    @Mock private EpisodeRepository episodeRepository;
    @Mock private AttachmentRepository attachmentRepository;
    @Mock private PolicyModelRepository policyModelRepository;

    private AdminService adminService;

    @BeforeEach
    void setUp() {
        adminService = new AdminService(userRepository, runRepository, episodeRepository,
                attachmentRepository, policyModelRepository);
    }

    @Test
    void 자기_자신의_운영자_권한은_내릴_수_없다() {
        assertThatThrownBy(() -> adminService.changeRole(7L, Role.MEMBER, 7L))
                .isInstanceOf(BadRequestException.class)
                .hasFieldOrPropertyWithValue("code", "SELF_DEMOTE");
    }

    @Test
    void 자기_자신을_다시_운영자로_지정하는_것은_허용된다() {
        User me = UserTestDataBuilder.aUser().id(7L).role(Role.ADMIN).build();
        when(userRepository.findById(7L)).thenReturn(Optional.of(me));

        AdminUserResponse result = adminService.changeRole(7L, Role.ADMIN, 7L);

        assertThat(result.role()).isEqualTo(Role.ADMIN);
    }

    @Test
    void 다른_회원을_운영자로_올린다() {
        User target = UserTestDataBuilder.aUser().id(2L).build();
        when(userRepository.findById(2L)).thenReturn(Optional.of(target));

        AdminUserResponse result = adminService.changeRole(2L, Role.ADMIN, 7L);

        assertThat(result.role()).isEqualTo(Role.ADMIN);
        assertThat(target.getRole()).isEqualTo(Role.ADMIN);
    }

    @Test
    void 다른_운영자의_권한은_회수할_수_있다() {
        User target = UserTestDataBuilder.aUser().id(2L).role(Role.ADMIN).build();
        when(userRepository.findById(2L)).thenReturn(Optional.of(target));

        adminService.changeRole(2L, Role.MEMBER, 7L);

        assertThat(target.getRole()).isEqualTo(Role.MEMBER);
    }

    @Test
    void 없는_회원의_권한을_바꾸면_404() {
        when(userRepository.findById(404L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> adminService.changeRole(404L, Role.ADMIN, 7L))
                .isInstanceOf(NotFoundException.class)
                .hasFieldOrPropertyWithValue("code", "USER_NOT_FOUND");
    }

    @Test
    void 회원별_집계를_id로_맞춰_붙이고_없는_회원은_0으로_둔다() {
        User first = UserTestDataBuilder.aUser().id(1L).email("a@example.test").build();
        User second = UserTestDataBuilder.aUser().id(2L).email("b@example.test").build();
        when(userRepository.findAll()).thenReturn(List.of(second, first));   // 순서가 섞여 와도 id 순으로 정렬
        when(runRepository.countGroupByOwner()).thenReturn(List.of(ownerCount(1L, 5L)));
        when(episodeRepository.countGroupByOwner()).thenReturn(List.of(episodeCount(1L, 180L)));

        List<AdminUserResponse> users = adminService.users();

        assertThat(users).extracting(AdminUserResponse::id).containsExactly(1L, 2L);
        assertThat(users.get(0).runCount()).isEqualTo(5L);
        assertThat(users.get(0).episodeCount()).isEqualTo(180L);
        assertThat(users.get(1).runCount()).isZero();         // 집계 행이 없는 회원
        assertThat(users.get(1).episodeCount()).isZero();
    }

    @Test
    void 전체_규모_지표를_모아서_돌려준다() {
        when(userRepository.count()).thenReturn(3L);
        when(runRepository.count()).thenReturn(20L);
        when(episodeRepository.count()).thenReturn(599L);
        when(attachmentRepository.count()).thenReturn(185L);
        when(policyModelRepository.count()).thenReturn(7L);
        when(attachmentRepository.totalBytes()).thenReturn(35033451L);

        AdminStatsResponse stats = adminService.stats();

        assertThat(stats.userCount()).isEqualTo(3L);
        assertThat(stats.episodeCount()).isEqualTo(599L);
        assertThat(stats.attachmentBytes()).isEqualTo(35033451L);
    }

    private static RunRepository.OwnerCountRow ownerCount(Long ownerId, Long count) {
        return new RunRepository.OwnerCountRow() {
            @Override public Long getOwnerId() { return ownerId; }
            @Override public Long getCount() { return count; }
        };
    }

    private static EpisodeRepository.OwnerCountRow episodeCount(Long ownerId, Long count) {
        return new EpisodeRepository.OwnerCountRow() {
            @Override public Long getOwnerId() { return ownerId; }
            @Override public Long getCount() { return count; }
        };
    }
}
