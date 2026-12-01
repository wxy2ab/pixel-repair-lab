package org.pixelrepairlab.game;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.JsPromptResult;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public final class GameActivity extends Activity {
    private static final int OPEN_FILE = 1, SAVE_FILE = 2;
    private FrameLayout surface;
    private WebView web;
    private View fullscreen;
    private WebChromeClient.CustomViewCallback closeFullscreen;
    private ValueCallback<Uri[]> chooseFile;
    private String exportText;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        surface = new FrameLayout(this);
        surface.setBackgroundColor(Color.rgb(21, 57, 48));
        setContentView(surface);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            surface.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets edges = insets.getInsets(WindowInsets.Type.systemBars() |
                    WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(edges.left, edges.top, edges.right, edges.bottom);
                return insets;
            });
        }
        web = new WebView(this);
        surface.addView(web, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);

        GameAssets files = new GameAssets(getApplicationContext().getAssets());
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) { return files.open(request); }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return files.open(request);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !GameAssets.isLocal(request.getUrl());
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (GameAssets.isLocal(Uri.parse(url))) installDownloads();
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onShowCustomView(View view, CustomViewCallback callback) {
                if (fullscreen != null) { callback.onCustomViewHidden(); return; }
                fullscreen = view;
                closeFullscreen = callback;
                surface.addView(view, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
                web.setVisibility(View.GONE);
                getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN |
                    View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
            }
            @Override public void onHideCustomView() { leaveFullscreen(); }
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (chooseFile != null) chooseFile.onReceiveValue(null);
                chooseFile = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try { startActivityForResult(intent, OPEN_FILE); }
                catch (ActivityNotFoundException noPicker) { chooseFile.onReceiveValue(null); chooseFile = null; fileError(); }
                return true;
            }
            @Override public boolean onJsPrompt(WebView view, String url, String message, String value, JsPromptResult result) {
                if (!GameAssets.isLocal(Uri.parse(url))) return false;
                if ("pixel-repair-file-error".equals(message)) { fileError(); result.confirm(""); return true; }
                if (!"pixel-repair-save".equals(message)) return false;
                result.confirm("");
                if (exportText != null) return true;
                try {
                    JSONObject file = new JSONObject(value);
                    String name = file.getString("name").replaceAll("[/\\\\\\p{Cntrl}]", "_");
                    String mime = name.endsWith(".json") ? "application/json" : "text/plain";
                    exportText = file.getString("text");
                    Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(mime).putExtra(Intent.EXTRA_TITLE, name);
                    startActivityForResult(save, SAVE_FILE);
                } catch (JSONException | ActivityNotFoundException problem) { exportText = null; fileError(); }
                return true;
            }
        });
        if (state == null || web.restoreState(state) == null) web.loadUrl(GameAssets.ORIGIN + "/");
    }

    private void installDownloads() {
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(getAssets().open("android-shell/downloads.js"), StandardCharsets.UTF_8))) {
            StringBuilder script = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) script.append(line).append('\n');
            web.evaluateJavascript(script.toString(), null);
        } catch (IOException error) { fileError(); }
    }

    private void fileError() { Toast.makeText(this, R.string.file_error, Toast.LENGTH_SHORT).show(); }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri selected = result == RESULT_OK && data != null ? data.getData() : null;
        if (selected != null && !"content".equals(selected.getScheme())) selected = null;
        if (request == OPEN_FILE && chooseFile != null) {
            chooseFile.onReceiveValue(selected == null ? null : new Uri[]{ selected });
            chooseFile = null;
        } else if (request == SAVE_FILE) {
            if (selected != null && exportText != null) {
                try (OutputStream out = getContentResolver().openOutputStream(selected, "wt")) {
                    if (out == null) throw new IOException("No document stream");
                    out.write(exportText.getBytes(StandardCharsets.UTF_8));
                } catch (IOException | SecurityException error) { fileError(); }
            }
            exportText = null;
        }
    }

    private void leaveFullscreen() {
        if (fullscreen == null) return;
        surface.removeView(fullscreen);
        fullscreen = null;
        web.setVisibility(View.VISIBLE);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
        closeFullscreen.onCustomViewHidden();
        closeFullscreen = null;
    }

    @Override public void onBackPressed() {
        if (fullscreen != null) leaveFullscreen();
        else if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onSaveInstanceState(Bundle saved) { super.onSaveInstanceState(saved); web.saveState(saved); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { surface.removeAllViews(); web.destroy(); super.onDestroy(); }
}
