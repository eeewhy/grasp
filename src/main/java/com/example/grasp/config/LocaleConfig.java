package com.example.grasp.config;

import java.util.List;
import java.util.Locale;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.LocaleResolver;
import org.springframework.web.servlet.i18n.AcceptHeaderLocaleResolver;

/**
 * 다국어 처리(i18n) 설정.
 *
 * <p>브라우저가 보내는 {@code Accept-Language} 헤더로 응답 언어를 고른다.
 * 지원 언어는 한국어(기본)와 영어 두 개이고, 그 외 언어가 오면 기본값인 한국어를 쓴다.
 * 실제 문구는 {@code messages.properties}(한국어) / {@code messages_en.properties}(영어)에 있다.
 *
 * <p>세션에 언어를 저장하지 않으므로 수집기(토큰 인증)·브라우저(세션 인증) 양쪽에서
 * 요청마다 독립적으로 언어가 결정된다.
 */
@Configuration
public class LocaleConfig {

    public static final Locale DEFAULT_LOCALE = Locale.KOREAN;
    public static final List<Locale> SUPPORTED_LOCALES = List.of(Locale.KOREAN, Locale.ENGLISH);

    @Bean
    public LocaleResolver localeResolver() {
        AcceptHeaderLocaleResolver resolver = new AcceptHeaderLocaleResolver();
        resolver.setDefaultLocale(DEFAULT_LOCALE);
        resolver.setSupportedLocales(SUPPORTED_LOCALES);
        return resolver;
    }

    /**
     * 서블릿 필터(Spring Security)처럼 DispatcherServlet 밖에서 언어를 알아야 할 때 쓴다.
     * {@code LocaleContextHolder}는 그 시점에 아직 채워져 있지 않다.
     */
    public static Locale resolve(List<Locale> requested) {
        if (requested != null) {
            for (Locale locale : requested) {
                if (locale != null && SUPPORTED_LOCALES.stream()
                        .anyMatch(supported -> supported.getLanguage().equals(locale.getLanguage()))) {
                    return locale;
                }
            }
        }
        return DEFAULT_LOCALE;
    }
}
