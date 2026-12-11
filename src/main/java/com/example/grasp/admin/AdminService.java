package com.example.grasp.admin;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.example.grasp.domain.Role;
import com.example.grasp.domain.User;
import com.example.grasp.exception.BadRequestException;
import com.example.grasp.exception.NotFoundException;
import com.example.grasp.repository.AttachmentRepository;
import com.example.grasp.repository.EpisodeRepository;
import com.example.grasp.repository.PolicyModelRepository;
import com.example.grasp.repository.RunRepository;
import com.example.grasp.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * 운영자(ADMIN) 전용 기능.
 *
 * <p>일반 회원은 자기 데이터만 볼 수 있지만(소유권 검사), 운영자는 회원 목록과 전체 통계를
 * 볼 수 있고 권한을 바꿀 수 있다. 접근 통제는 `SecurityConfig`의 `/api/admin/**` 규칙
 * (`hasRole("ADMIN")`)이 담당하므로 서비스에서는 업무 규칙만 다룬다.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserRepository userRepository;
    private final RunRepository runRepository;
    private final EpisodeRepository episodeRepository;
    private final AttachmentRepository attachmentRepository;
    private final PolicyModelRepository policyModelRepository;

    /** 회원 목록 + 회원별 실험·회차 수. 집계는 그룹 쿼리 2개로 끝낸다 (회원 수만큼 쿼리하지 않는다). */
    @Transactional(readOnly = true)
    public List<AdminUserResponse> users() {
        Map<Long, Long> runCounts = runRepository.countGroupByOwner().stream()
                .collect(Collectors.toMap(RunRepository.OwnerCountRow::getOwnerId,
                                          RunRepository.OwnerCountRow::getCount));
        Map<Long, Long> episodeCounts = episodeRepository.countGroupByOwner().stream()
                .collect(Collectors.toMap(EpisodeRepository.OwnerCountRow::getOwnerId,
                                          EpisodeRepository.OwnerCountRow::getCount));

        return userRepository.findAll().stream()
                .sorted((a, b) -> Long.compare(a.getId(), b.getId()))
                .map(u -> new AdminUserResponse(
                        u.getId(), u.getEmail(), u.getNickname(), u.getRole(), u.getCreatedAt(),
                        runCounts.getOrDefault(u.getId(), 0L),
                        episodeCounts.getOrDefault(u.getId(), 0L)))
                .toList();
    }

    /** 전체 규모 (운영 관점 지표) */
    @Transactional(readOnly = true)
    public AdminStatsResponse stats() {
        return new AdminStatsResponse(
                userRepository.count(),
                runRepository.count(),
                episodeRepository.count(),
                attachmentRepository.count(),
                policyModelRepository.count(),
                attachmentRepository.totalBytes());
    }

    /**
     * 회원 권한 변경. 자기 자신의 운영자 권한은 내릴 수 없다 —
     * 마지막 운영자가 스스로 권한을 내리면 아무도 관리자 화면에 못 들어가게 되기 때문이다.
     */
    @Transactional
    public AdminUserResponse changeRole(Long targetUserId, Role role, Long actingUserId) {
        if (targetUserId.equals(actingUserId) && role != Role.ADMIN) {
            throw new BadRequestException("SELF_DEMOTE", "자신의 운영자 권한은 내릴 수 없습니다.");
        }
        User target = userRepository.findById(targetUserId)
                .orElseThrow(() -> new NotFoundException("USER_NOT_FOUND", targetUserId));
        target.changeRole(role);
        log.info("role changed userId={} role={} by={}", targetUserId, role, actingUserId);
        return new AdminUserResponse(target.getId(), target.getEmail(), target.getNickname(),
                target.getRole(), target.getCreatedAt(), null, null);
    }
}
