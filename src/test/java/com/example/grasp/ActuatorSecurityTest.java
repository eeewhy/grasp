package com.example.grasp;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.TestPropertySource;
import com.example.grasp.testsupport.EmbeddedPostgresSupport;

/**
 * 운영 지표(Actuator) 접근 통제 테스트.
 *
 * <p>지표 엔드포인트는 예전에 로그인 없이 열려 있었다. 지금은 전용 Basic 계정만 읽을 수 있고,
 * 그 계정은 DB 회원과 분리돼 있다. 실제 서버를 띄워서(랜덤 포트) 자격증명 유무에 따라
 * 응답이 어떻게 달라지는지 확인한다.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestPropertySource(properties = {
		"app.metrics.username=metrics",
		"app.metrics.password=metrics-test-pw"
})
class ActuatorSecurityTest extends EmbeddedPostgresSupport {

	private static final HttpClient CLIENT = HttpClient.newHttpClient();

	@LocalServerPort
	private int port;

	@Test
	void 자격증명이_없으면_지표를_볼_수_없다() throws Exception {
		HttpResponse<String> response = get("/actuator/prometheus", null);

		assertThat(response.statusCode()).isEqualTo(401);
		// 수집기가 인증 방식을 알 수 있도록 표준 Basic 요구 헤더를 보낸다.
		assertThat(response.headers().firstValue("WWW-Authenticate").orElse(""))
				.contains("Basic");
	}

	@Test
	void 헬스체크도_자격증명을_요구한다() throws Exception {
		assertThat(get("/actuator/health", null).statusCode()).isEqualTo(401);
	}

	@Test
	void 지표_계정으로는_읽을_수_있다() throws Exception {
		HttpResponse<String> response = get("/actuator/prometheus", basic("metrics", "metrics-test-pw"));

		assertThat(response.statusCode()).isEqualTo(200);
		assertThat(response.body()).contains("jvm_memory_used_bytes");
	}

	@Test
	void 비밀번호가_틀리면_거부한다() throws Exception {
		assertThat(get("/actuator/health", basic("metrics", "wrong")).statusCode()).isEqualTo(401);
	}

	private HttpResponse<String> get(String path, String authorization) throws Exception {
		HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path));
		if (authorization != null) {
			request.header("Authorization", authorization);
		}
		return CLIENT.send(request.GET().build(), HttpResponse.BodyHandlers.ofString());
	}

	private static String basic(String username, String password) {
		String credentials = username + ":" + password;
		return "Basic " + Base64.getEncoder()
				.encodeToString(credentials.getBytes(StandardCharsets.UTF_8));
	}
}
