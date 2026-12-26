package org.pixelrepairlab.game;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

/** Read the bundled website with normal, stable HTTPS origin semantics, including worker fetches. */
final class GameAssets {
    static final String HOST = "appassets.androidplatform.net";
    static final String ORIGIN = "https://" + HOST;
    private final AssetManager assets;

    GameAssets(AssetManager assets) { this.assets = assets; }

    static boolean isLocal(Uri url) {
        return "https".equals(url.getScheme()) && HOST.equals(url.getEncodedAuthority());
    }

    WebResourceResponse open(WebResourceRequest request) {
        Uri url = request.getUrl();
        if (!isLocal(url)) return null;
        if (!"GET".equals(request.getMethod())) return error(405, "Method Not Allowed");
        String path = url.getPath();
        if (path == null || "/".equals(path)) path = "/index.html";
        if (!path.startsWith("/") || path.contains("\\") || path.contains("\0")) return error(404, "Not Found");
        for (String segment : path.substring(1).split("/")) {
            if (segment.isEmpty() || ".".equals(segment) || "..".equals(segment)) return error(404, "Not Found");
        }
        try {
            String mime = contentType(path);
            String encoding = mime.startsWith("text/") || mime.endsWith("json") || mime.endsWith("javascript") ? "UTF-8" : null;
            return new WebResourceResponse(mime, encoding, 200, "OK", Collections.singletonMap("Cache-Control", "no-store"),
                assets.open(path.substring(1), AssetManager.ACCESS_STREAMING));
        } catch (IOException missing) {
            return error(404, "Not Found");
        }
    }

    private static WebResourceResponse error(int status, String reason) {
        return new WebResourceResponse("text/plain", "UTF-8", status, reason, Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private static String contentType(String path) {
        String extension = path.substring(path.lastIndexOf('.') + 1);
        switch (extension) {
            case "html": return "text/html";
            case "css": return "text/css";
            case "js": case "mjs": return "application/javascript";
            case "json": return "application/json";
            case "wasm": return "application/wasm";
            case "svg": return "image/svg+xml";
            case "webp": return "image/webp";
            case "jpg": case "jpeg": return "image/jpeg";
            case "gif": return "image/gif";
            case "png": return "image/png";
            case "woff": return "font/woff";
            case "woff2": return "font/woff2";
            case "mp3": return "audio/mpeg";
            case "ogg": return "audio/ogg";
            case "txt": return "text/plain";
            default: return "application/octet-stream";
        }
    }
}
