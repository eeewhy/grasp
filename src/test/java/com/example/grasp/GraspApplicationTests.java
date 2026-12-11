package com.example.grasp;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import com.example.grasp.testsupport.EmbeddedPostgresSupport;

/**
 * 전체 스프링 컨텍스트 로딩 테스트.
 *
 * <p>DB는 {@link EmbeddedPostgresSupport}가 띄우는 임시 PostgreSQL을 쓴다 —
 * 밖에 PostgreSQL이 떠 있지 않아도, Docker가 없어도 통과해야 한다.
 */
@SpringBootTest
class GraspApplicationTests extends EmbeddedPostgresSupport {

	@Autowired
	private DataSource dataSource;

	@Test
	void contextLoads() {
	}

	@Test
	void Flyway가_임시_DB에_스키마를_만든다() throws Exception {
		try (Connection connection = dataSource.getConnection();
			 Statement statement = connection.createStatement()) {
			ResultSet tables = statement.executeQuery(
					"select table_name from information_schema.tables where table_schema = 'public'");
			var names = new java.util.ArrayList<String>();
			while (tables.next()) {
				names.add(tables.getString(1));
			}
			assertThat(names).contains("users", "runs", "episodes", "attachments", "models",
					"flyway_schema_history");
		}
	}

}
