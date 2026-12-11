package com.example.grasp.export;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Locale;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.example.grasp.config.LocaleConfig;
import com.example.grasp.security.AuthUser;
import lombok.RequiredArgsConstructor;

/**
 * CSV 내보내기 엔드포인트.
 *
 * <p>브라우저의 링크(`<a href>`)로 바로 내려받기 때문에 요청에 헤더를 끼울 수 없다.
 * 그래서 머리글 언어는 `?lang=ko|en` 쿼리로 받고, 없으면 요청의 Accept-Language를 쓴다.
 */
@RestController
@RequestMapping("/api/exports")
@RequiredArgsConstructor
public class ExportController {

    private final ExportService exportService;

    /** 내 실험 목록 CSV: GET /api/exports/runs.csv?archived=false&lang=ko */
    @GetMapping(value = "/runs.csv", produces = "text/csv")
    public ResponseEntity<byte[]> runs(
            @RequestParam(name = "archived", defaultValue = "false") boolean archived,
            @RequestParam(name = "lang", required = false) String lang,
            Locale requestLocale,
            @AuthenticationPrincipal AuthUser user) {
        String csv = exportService.runsCsv(user.id(), archived, locale(lang, requestLocale));
        String name = "grasplab-runs-" + LocalDate.now() + ".csv";
        return csvResponse(csv, name);
    }

    /** 실험 하나의 회차 CSV: GET /api/exports/runs/{runId}/episodes.csv */
    @GetMapping(value = "/runs/{runId}/episodes.csv", produces = "text/csv")
    public ResponseEntity<byte[]> episodes(
            @PathVariable("runId") Long runId,
            @RequestParam(name = "lang", required = false) String lang,
            Locale requestLocale,
            @AuthenticationPrincipal AuthUser user) {
        String csv = exportService.episodesCsv(runId, user.id(), locale(lang, requestLocale));
        String name = "grasplab-run" + runId + "-episodes-" + LocalDate.now() + ".csv";
        return csvResponse(csv, name);
    }

    private static Locale locale(String lang, Locale requestLocale) {
        if (lang == null || lang.isBlank()) {
            return LocaleConfig.resolve(java.util.List.of(requestLocale));
        }
        return LocaleConfig.resolve(java.util.List.of(Locale.forLanguageTag(lang)));
    }

    private static ResponseEntity<byte[]> csvResponse(String csv, String fileName) {
        byte[] body = csv.getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(fileName).build().toString())
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(body);
    }
}
