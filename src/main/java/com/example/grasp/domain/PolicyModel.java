package com.example.grasp.domain;

import java.time.LocalDateTime;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "models")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PolicyModel {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "owner_id")
    private User owner;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "source_run_id")
    private Run sourceRun;
    private String version;
    private String description;
    private String originalName;
    private String storageKey;
    private Long size;
    private String sha256;
    private LocalDateTime uploadedAt;

    @Builder
    private PolicyModel(User owner, Run sourceRun, String version, String description,
                        String originalName, String storageKey, Long size, String sha256) {
        this.owner = owner; this.sourceRun = sourceRun; this.version = version;
        this.description = description; this.originalName = originalName;
        this.storageKey = storageKey; this.size = size; this.sha256 = sha256;
        this.uploadedAt = LocalDateTime.now();
    }

    public boolean isOwnedBy(Long userId) { return owner.getId().equals(userId); }
    public void changeDescription(String description) { this.description = description; }
}