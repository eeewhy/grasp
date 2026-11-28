package com.example.grasp.domain;

import java.time.LocalDateTime;
import java.util.Objects;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "episodes",
       uniqueConstraints = @UniqueConstraint(columnNames = {"run_id", "episode_no"}))
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Episode {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "run_id")
    private Run run;
    private Integer episodeNo;
    private String startPos;
    private boolean success;
    @Enumerated(EnumType.STRING)
    private FailureType failureType;
    private Double rewardSum;
    private Integer steps;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "video_id")
    private Attachment video;
    private LocalDateTime recordedAt;

    public static Episode of(Run run, Integer episodeNo, String startPos, boolean success,
                             FailureType failureType, Double rewardSum, Integer steps,
                             LocalDateTime recordedAt) {
        Episode e = new Episode();
        e.run = run; e.episodeNo = episodeNo; e.startPos = startPos; e.success = success;
        e.failureType = failureType; e.rewardSum = rewardSum; e.steps = steps;
        e.recordedAt = recordedAt;
        return e;
    }

    /** 재전송된 회차가 저장된 내용과 같은지 비교 (같으면 건너뛰고, 다르면 409) */
    public boolean sameContent(String startPos, boolean success, FailureType failureType,
                               Double rewardSum, Integer steps) {
        return Objects.equals(this.startPos, startPos)
            && this.success == success
            && this.failureType == failureType
            && Double.compare(this.rewardSum, rewardSum) == 0
            && Objects.equals(this.steps, steps);
    }

    public void linkVideo(Attachment video) { this.video = video; }
}