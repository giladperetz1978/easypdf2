package com.gilad.easypdf;

import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;

@CapacitorPlugin(name = "PdfOpen")
public class PdfOpenPlugin extends Plugin {
    private static Uri pendingUri;
    private static String pendingMimeType;
    private static String pendingFileName;

    public static void captureIntent(Intent intent) {
        if (intent == null) return;
        if (!Intent.ACTION_VIEW.equals(intent.getAction())) return;

        Uri data = intent.getData();
        if (data == null) return;

        String type = intent.getType();
        if (type == null || !"application/pdf".equalsIgnoreCase(type)) {
            return;
        }

        pendingUri = data;
        pendingMimeType = type;
        pendingFileName = null;
    }

    @PluginMethod
    public void getPendingPdf(PluginCall call) {
        JSObject result = new JSObject();

        if (pendingUri == null) {
            result.put("available", false);
            call.resolve(result);
            return;
        }

        try {
            Uri uri = pendingUri;
            String mimeType = pendingMimeType != null ? pendingMimeType : "application/pdf";
            String fileName = resolveFileName(uri);

            byte[] data = readAllBytes(uri);
            if (data == null || data.length == 0) {
                throw new IOException("Failed to read PDF from intent URI");
            }

            result.put("available", true);
            result.put("mimeType", mimeType);
            result.put("fileName", fileName != null ? fileName : "opened-file.pdf");
            result.put("base64", android.util.Base64.encodeToString(data, android.util.Base64.NO_WRAP));

            clearPending();
            call.resolve(result);
        } catch (Exception ex) {
            call.reject("Unable to load PDF from open intent", ex);
        }
    }

    private String resolveFileName(Uri uri) {
        if (pendingFileName != null) return pendingFileName;

        String name = null;
        Cursor cursor = null;
        try {
            cursor = getContext().getContentResolver().query(uri, null, null, null, null);
            if (cursor != null && cursor.moveToFirst()) {
                int index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (index >= 0) {
                    name = cursor.getString(index);
                }
            }
        } catch (Exception ignored) {
        } finally {
            if (cursor != null) cursor.close();
        }

        if (name == null || name.trim().isEmpty()) {
            name = "opened-file.pdf";
        }

        pendingFileName = name;
        return name;
    }

    private byte[] readAllBytes(Uri uri) throws IOException {
        InputStream inputStream = null;
        ByteArrayOutputStream outputStream = null;
        try {
            inputStream = getContext().getContentResolver().openInputStream(uri);
            if (inputStream == null) return null;

            outputStream = new ByteArrayOutputStream();
            byte[] buffer = new byte[16 * 1024];
            int read;
            while ((read = inputStream.read(buffer)) != -1) {
                outputStream.write(buffer, 0, read);
            }
            return outputStream.toByteArray();
        } finally {
            if (inputStream != null) inputStream.close();
            if (outputStream != null) outputStream.close();
        }
    }

    private static void clearPending() {
        pendingUri = null;
        pendingMimeType = null;
        pendingFileName = null;
    }
}
