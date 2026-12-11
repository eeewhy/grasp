package com.example.grasp.export;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/**
 * CSV 내보내기의 escape 규칙 단위 테스트.
 *
 * <p>여기가 깨지면 열이 조용히 밀려서 눈으로는 알아채기 어렵다 —
 * 회차의 시작 위치(`-0.064,0.528,-0.115`)처럼 값 안에 쉼표가 들어오기 때문에
 * 특히 중요하다.
 */
class CsvWriterTest {

    @Test
    void 맨_앞에_UTF8_BOM을_넣는다() {
        String csv = new CsvWriter().row("a").text();

        assertThat(csv).startsWith("﻿");
    }

    @Test
    void 줄바꿈은_Excel이_읽는_CRLF다() {
        String csv = new CsvWriter().row("a", "b").text();

        assertThat(csv).isEqualTo("﻿a,b\r\n");
    }

    @Test
    void 쉼표가_있는_값은_따옴표로_감싼다() {
        String csv = new CsvWriter().row("-0.0640,0.5284,-0.1150", 93).text();

        assertThat(csv).isEqualTo("﻿\"-0.0640,0.5284,-0.1150\",93\r\n");
    }

    @Test
    void 따옴표는_두_번_써서_escape한다() {
        String csv = new CsvWriter().row("그는 \"성공\"이라 했다").text();

        assertThat(csv).isEqualTo("﻿\"그는 \"\"성공\"\"이라 했다\"\r\n");
    }

    @Test
    void 값_안의_줄바꿈도_따옴표로_감싼다() {
        String csv = new CsvWriter().row("첫 줄\n둘째 줄").text();

        assertThat(csv).isEqualTo("﻿\"첫 줄\n둘째 줄\"\r\n");
    }

    @Test
    void null은_빈_칸으로_둔다() {
        String csv = new CsvWriter().row("a", null, "b").text();

        assertThat(csv).isEqualTo("﻿a,,b\r\n");
    }

    @Test
    void escape가_필요없는_값은_그대로_쓴다() {
        String csv = new CsvWriter().row("EVAL", "PPO", 42, true, 0.5).text();

        assertThat(csv).isEqualTo("﻿EVAL,PPO,42,true,0.5\r\n");
    }

    @Test
    void 여러_행을_이어서_쓴다() {
        String csv = new CsvWriter().row("머리글").row("값1").row("값2").text();

        assertThat(csv.split("\r\n")).containsExactly("﻿머리글", "값1", "값2");
    }
}
