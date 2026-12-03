package vn.anyen.util;

import java.util.*;
import java.util.stream.Collectors;

public final class Json {
    private Json() {}
    public static String encode(Object value) {
        if (value instanceof Map<?,?> m) return m.entrySet().stream()
            .map(e -> encode(String.valueOf(e.getKey())) + ":" + encode(e.getValue())).collect(Collectors.joining(",","{","}"));
        if (value instanceof Collection<?> c) return c.stream().map(Json::encode).collect(Collectors.joining(",","[","]"));
        if (value instanceof Double d && !Double.isFinite(d) || value instanceof Float f && !Float.isFinite(f)) return "null";
        if (value instanceof Number || value instanceof Boolean) return value.toString();
        if (value == null) return "null";
        var out = new StringBuilder("\"");
        value.toString().chars().forEach(ch -> {
            if (ch == '"' || ch == '\\') out.append('\\').append((char)ch);
            else if (ch < 32) out.append(String.format("\\u%04x", ch));
            else out.append((char)ch);
        });
        return out.append('"').toString();
    }
}

