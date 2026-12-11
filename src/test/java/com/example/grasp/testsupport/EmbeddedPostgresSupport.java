package com.example.grasp.testsupport;

import java.io.IOException;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;

/**
 * 전체 컨텍스트를 띄우는 테스트가 **밖에 있는 PostgreSQL에 의존하지 않도록** 임시 서버를 직접 띄운다.
 *
 * <p>예전에는 `./gradlew test`를 돌리려면 로컬에 PostgreSQL이 떠 있어야 했다
 * (`IMPLEMENTATION_PIPELINE.md` B6의 트레이드오프). 그래서 다른 PC나 채점 환경에서는
 * 테스트가 그냥 실패했다. 여기서 쓰는 임베디드 PostgreSQL은 Docker가 필요 없고
 * 비어 있는 DB로 시작하므로, 스키마는 Flyway 마이그레이션이 그대로 만든다.
 *
 * <p>서버는 테스트 JVM당 한 번만 띄우고(여러 테스트 클래스가 공유) JVM이 끝날 때 정리한다.
 * {@code @DynamicPropertySource}는 환경변수·`application.yml`보다 우선하므로,
 * 로컬에 다른 DB가 떠 있어도 테스트는 이 임시 서버만 쓴다.
 */
public abstract class EmbeddedPostgresSupport {

    private static EmbeddedPostgres postgres;

    @DynamicPropertySource
    static void datasource(DynamicPropertyRegistry registry) {
        EmbeddedPostgres server = server();
        registry.add("spring.datasource.url", () -> server.getJdbcUrl("postgres", "postgres"));
        registry.add("spring.datasource.username", () -> "postgres");
        registry.add("spring.datasource.password", () -> "");
        registry.add("spring.datasource.driver-class-name", () -> "org.postgresql.Driver");
    }

    private static synchronized EmbeddedPostgres server() {
        if (postgres == null) {
            try {
                postgres = EmbeddedPostgres.builder().start();
            } catch (IOException e) {
                throw new IllegalStateException("테스트용 임베디드 PostgreSQL을 띄우지 못했습니다.", e);
            }
            Runtime.getRuntime().addShutdownHook(new Thread(EmbeddedPostgresSupport::stop));
        }
        return postgres;
    }

    private static void stop() {
        try {
            if (postgres != null) {
                postgres.close();
            }
        } catch (IOException e) {
            // 테스트가 끝난 뒤의 정리 실패는 결과에 영향을 주지 않는다.
            System.err.println("임베디드 PostgreSQL 정리 실패: " + e.getMessage());
        }
    }
}
