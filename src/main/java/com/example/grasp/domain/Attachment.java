package com.example.grasp.domain;

import java.time.LocalDateTime;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "attachments")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Attachment {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "run_id")
    private Run run;
    @Enumerated(EnumType.STRING)
    private AttachmentKind kind;
    private String originalName;
    private String storageKey;
    private String contentType;
    private Long size;
    private LocalDateTime uploadedAt;

    @Builder
    private Attachment(Run run, AttachmentKind kind, String originalName,
                       String storageKey, String contentType, Long size) {
        this.run = run; this.kind = kind; this.originalName = originalName;
        this.storageKey = storageKey; this.contentType = contentType; this.size = size;
        this.uploadedAt = LocalDateTime.now();
    }
}