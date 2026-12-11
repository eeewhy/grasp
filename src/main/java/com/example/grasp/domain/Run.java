package com.example.grasp.domain;

import java.time.LocalDateTime;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "runs")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Run {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "owner_id")
    private User owner;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "model_id")
    private PolicyModel model;
    private String name;
    private String description;
    @Enumerated(EnumType.STRING) private RunKind kind;
    @Enumerated(EnumType.STRING) private Method method;
    private Integer seed;
    private String evalSet;
    private String initialPose;
    private String envVersion;
    private String codeVersion;
    private String configJson;
    @Enumerated(EnumType.STRING) private RunSource source;
    @Enumerated(EnumType.STRING) private RunStatus status;
    private boolean archived;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    @Builder
    private Run(User owner, PolicyModel model, String name, String description, RunKind kind,
                Method method, Integer seed, String evalSet, String initialPose,
                String envVersion, String codeVersion, String configJson) {
        this.owner = owner; this.model = model; this.name = name; this.description = description;
        this.kind = kind; this.method = method; this.seed = seed; this.evalSet = evalSet;
        this.initialPose = initialPose; this.envVersion = envVersion;
        this.codeVersion = codeVersion; this.configJson = configJson;
        this.source = RunSource.GENERATED;
        this.status = RunStatus.CREATED;
        this.createdAt = this.updatedAt = LocalDateTime.now();
    }

    public boolean isOwnedBy(Long userId) { return owner.getId().equals(userId); }

    public void rename(String name, String description) {
        if (name != null) this.name = name;
        if (description != null) this.description = description;
        this.updatedAt = LocalDateTime.now();
    }

    public void archive() { this.archived = true; this.updatedAt = LocalDateTime.now(); }

    /** 보관 해제. 회차 기록은 보관 중에도 지우지 않으므로 그대로 되살아난다. */
    public void restore() { this.archived = false; this.updatedAt = LocalDateTime.now(); }

    public void markCollecting() { this.status = RunStatus.COLLECTING; }
}