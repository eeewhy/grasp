package com.example.grasp.export;

import java.util.List;

/**
 * 아주 작은 CSV 작성기 (RFC 4180 규칙).
 *
 * <p>값에 쉼표·따옴표·줄바꿈이 있으면 따옴표로 감싸고, 내부 따옴표는 두 번 쓴다.
 * 맨 앞에 UTF-8 BOM을 붙여서 Excel이 한글을 깨지 않고 바로 열 수 있게 한다
 * (BOM이 없으면 Excel이 시스템 기본 인코딩으로 읽어 한글이 깨진다).
 */
public final class CsvWriter {

    /** UTF-8 BOM. Excel 호환을 위해 파일 맨 앞에 한 번만 넣는다. */
    public static final char BOM = '﻿';

    private static final String LINE_END = "\r\n";   // Excel이 가장 잘 받아들이는 줄바꿈

    private final StringBuilder out = new StringBuilder().append(BOM);

    public CsvWriter row(Object... values) {
        for (int i = 0; i < values.length; i++) {
            if (i > 0) {
                out.append(',');
            }
            out.append(escape(values[i]));
        }
        out.append(LINE_END);
        return this;
    }

    public CsvWriter rows(List<Object[]> values) {
        values.forEach(this::row);
        return this;
    }

    public String text() {
        return out.toString();
    }

    private static String escape(Object value) {
        if (value == null) {
            return "";
        }
        String text = String.valueOf(value);
        boolean needsQuotes = text.indexOf(',') >= 0 || text.indexOf('"') >= 0
                || text.indexOf('\n') >= 0 || text.indexOf('\r') >= 0;
        if (!needsQuotes) {
            return text;
        }
        return '"' + text.replace("\"", "\"\"") + '"';
    }
}
