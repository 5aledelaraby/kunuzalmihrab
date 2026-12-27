package com.kunuzalmihrab.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Kunuz Al Mihrab, offline: the site's built pages and data files travel inside the APK, under
 * assets/site, and every request for kunuzalmihrab.com is answered from them before the network is
 * touched. Anything the build did not put in the APK (the API, streamed audio, a page a later build
 * added) still goes to the network; with no connection the reader gets a bundled page that says so
 * instead of the browser's error screen.
 */
public class MainActivity extends Activity {

    private static final String HOST = "kunuzalmihrab.com";
    private static final String START = "https://" + HOST + "/ar";
    private static final String ASSETS = "site";
    private static final String OFFLINE_PAGE = "offline.html";
    private static final String UTF8 = "utf-8";

    private WebView web;
    private final Map<String, String> types = new HashMap<>();

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        fillTypes();

        web = new WebView(this);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        web.setBackgroundColor(Color.parseColor("#075C54"));
        web.setWebViewClient(new SiteClient());
        setContentView(
                web,
                new ViewGroup.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        if (state != null && web.restoreState(state) != null) return;
        web.loadUrl(START);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    private class SiteClient extends WebViewClient {

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            if (!"GET".equalsIgnoreCase(request.getMethod())) return null;
            Uri url = request.getUrl();
            if (url == null || !HOST.equals(url.getHost())) return null;
            String path = url.getPath();
            if (path == null || path.isEmpty()) path = "/";
            WebResourceResponse bundled = fromAssets(path);
            if (bundled != null) return bundled;
            // Not in the APK: the network may have it. Offline, a page gets the bundled note
            // rather than a browser error; a file just fails, as it would on the site.
            if (isPage(path) && !connected()) return offlinePage();
            return null;
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (url == null) return false;
            String host = url.getHost();
            if (host != null && (host.equals(HOST) || host.equals("www." + HOST))) return false;
            // WhatsApp, Facebook, mail and the like belong to the apps that own them.
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, url));
            } catch (ActivityNotFoundException noAppForIt) {
                return true;
            }
            return true;
        }
    }

    /** The file for a path inside the bundled site, or null when the build did not include it. */
    private WebResourceResponse fromAssets(String path) {
        String clean = Uri.decode(path);
        if (clean.contains("..")) return null;
        if (clean.equals("/")) clean = "/ar";
        if (clean.endsWith("/")) clean = clean.substring(0, clean.length() - 1);
        String[] shapes = {clean, clean + ".html", clean + "/index.html"};
        for (String shape : shapes) {
            try {
                InputStream in = getAssets().open(ASSETS + shape);
                String mime = mimeOf(shape);
                return new WebResourceResponse(mime, isText(mime) ? UTF8 : null, in);
            } catch (IOException notBundled) {
                // try the next shape
            }
        }
        return null;
    }

    private void fillTypes() {
        types.put("html", "text/html");
        types.put("css", "text/css");
        types.put("js", "application/javascript");
        types.put("mjs", "application/javascript");
        types.put("json", "application/json");
        types.put("webmanifest", "application/manifest+json");
        types.put("xml", "application/xml");
        types.put("txt", "text/plain");
        types.put("svg", "image/svg+xml");
        types.put("png", "image/png");
        types.put("jpg", "image/jpeg");
        types.put("jpeg", "image/jpeg");
        types.put("webp", "image/webp");
        types.put("gif", "image/gif");
        types.put("ico", "image/x-icon");
        types.put("woff", "font/woff");
        types.put("woff2", "font/woff2");
        types.put("ttf", "font/ttf");
        types.put("otf", "font/otf");
        types.put("mp3", "audio/mpeg");
        types.put("bin", "application/octet-stream");
    }

    private String mimeOf(String path) {
        int dot = path.lastIndexOf('.');
        if (dot < 0) return "application/octet-stream";
        String extension = path.substring(dot + 1).toLowerCase(Locale.US);
        String mime = types.get(extension);
        return mime == null ? "application/octet-stream" : mime;
    }

    private boolean isText(String mime) {
        return mime.startsWith("text/")
                || mime.contains("json")
                || mime.contains("javascript")
                || mime.contains("xml")
                || mime.contains("svg")
                || mime.contains("manifest");
    }

    private boolean isPage(String path) {
        String lower = path.toLowerCase(Locale.US);
        return lower.endsWith(".html") || !lower.matches(".*\\.[a-z0-9]{1,5}$");
    }

    private WebResourceResponse offlinePage() {
        try {
            return new WebResourceResponse(
                    "text/html", UTF8, getAssets().open(ASSETS + "/" + OFFLINE_PAGE));
        } catch (IOException missing) {
            return null;
        }
    }

    private boolean connected() {
        ConnectivityManager manager =
                (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        if (manager == null) return true;
        NetworkCapabilities capabilities = manager.getNetworkCapabilities(manager.getActiveNetwork());
        return capabilities != null
                && capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
    }
}
