package com.gilad.easypdf;

import android.content.res.AssetManager;
import android.util.Log;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;

@CapacitorPlugin(name = "PaddleOcr")
public class PaddleOcrPlugin extends Plugin {

    private static final String TAG = "PaddleOcrPlugin";
    private static final String[] REQUIRED_MODEL_ASSETS = new String[] {
        "paddle_ocr/cls.nb"
    };

    private final Object predictorLock = new Object();
    private Object detPredictor = null;
    private Object recPredictor = null;
    private Object clsPredictor = null;

    @PluginMethod
    public void isReady(PluginCall call) {
        JSObject result = new JSObject();
        result.put("engine", "paddle-mobile");

        boolean hasModels = hasAllModelAssets();
        boolean hasRuntimeLib = hasPaddleLiteRuntime();
        boolean available = hasModels && hasRuntimeLib;

        result.put("available", available);
        if (!available) {
            if (!hasModels) {
                result.put("reason", "missing_cls_nb_model");
            } else if (!hasRuntimeLib) {
                result.put("reason", "missing_paddle_runtime");
            } else {
                result.put("reason", "unknown");
            }
        }
        call.resolve(result);
    }

    @PluginMethod
    public void detectTableFields(PluginCall call) {
        long start = System.currentTimeMillis();

        JSObject status = buildStatus();
        if (!Boolean.TRUE.equals(status.getBool("available"))) {
            status.put("tookMs", System.currentTimeMillis() - start);
            status.put("fields", new JSArray());
            call.resolve(status);
            return;
        }

        try {
            String imageBase64 = call.getString("imageBase64", null);
            if (imageBase64 == null || imageBase64.isEmpty()) {
                JSObject err = new JSObject();
                err.put("available", false);
                err.put("reason", "no_image_base64");
                err.put("tookMs", System.currentTimeMillis() - start);
                err.put("fields", new JSArray());
                call.resolve(err);
                return;
            }

            // Decode base64 to PNG file in cache
            File imageCacheFile = writeBase64ToTempFile(imageBase64);
            
            long inferenceStart = System.currentTimeMillis();
            List<DetBox> boxes = runDetection(imageCacheFile);
            List<RecResult> texts = new ArrayList<>();
            for (DetBox box : boxes) {
                RecResult rec = runRecognition(imageCacheFile, box);
                if (rec != null) {
                    texts.add(rec);
                }
            }
            long inferenceDuration = System.currentTimeMillis() - inferenceStart;

            // Convert to field candidates
            JSArray fieldsArray = new JSArray();
            for (RecResult rec : texts) {
                if (rec.confidence > 0.3) {
                    JSObject field = new JSObject();
                    field.put("x", rec.box.x);
                    field.put("y", rec.box.y);
                    field.put("width", rec.box.w);
                    field.put("height", rec.box.h);
                    field.put("label", rec.text);
                    field.put("confidence", rec.confidence);
                    fieldsArray.put(field);
                }
            }

            JSObject result = new JSObject();
            result.put("available", true);
            result.put("engine", "paddle-mobile");
            result.put("reason", "det_rec_success");
            result.put("tookMs", inferenceDuration);
            result.put("fields", fieldsArray);
            call.resolve(result);
            
            // Clean up temp file
            imageCacheFile.delete();
        } catch (Exception ex) {
            Log.e(TAG, "detectTableFields failed", ex);
            JSObject result = new JSObject();
            result.put("available", false);
            result.put("reason", "inference_exception:" + ex.getMessage());
            result.put("tookMs", System.currentTimeMillis() - start);
            result.put("fields", new JSArray());
            call.resolve(result);
        }
    }

    private JSObject buildStatus() {
        JSObject status = new JSObject();
        status.put("engine", "paddle-mobile");
        boolean hasModels = hasAllModelAssets();
        boolean hasRuntimeLib = hasPaddleLiteRuntime();
        status.put("available", hasModels && hasRuntimeLib);
        if (!hasModels) {
            status.put("reason", "missing_cls_nb_model");
        } else if (!hasRuntimeLib) {
            status.put("reason", "missing_paddle_runtime");
        }
        return status;
    }

    private boolean hasAllModelAssets() {
        AssetManager assets = getContext().getAssets();
        for (String assetPath : REQUIRED_MODEL_ASSETS) {
            if (!hasAsset(assets, assetPath)) return false;
        }
        return true;
    }

    private boolean hasAsset(AssetManager assets, String path) {
        InputStream is = null;
        try {
            is = assets.open(path);
            return true;
        } catch (Exception ignore) {
            return false;
        } finally {
            if (is != null) {
                try {
                    is.close();
                } catch (Exception ignore) {
                }
            }
        }
    }

    private boolean hasPaddleLiteRuntime() {
        try {
            String nativeLibDir = getContext().getApplicationInfo().nativeLibraryDir;
            if (nativeLibDir == null) return false;
            return new java.io.File(nativeLibDir, "libpaddle_lite_jni.so").exists();
        } catch (Exception e) {
            return false;
        }
    }

    private File writeBase64ToTempFile(String base64Data) throws Exception {
        if (base64Data.startsWith("data:")) {
            base64Data = base64Data.substring(base64Data.indexOf(",") + 1);
        }
        byte[] decodedData = android.util.Base64.decode(base64Data, android.util.Base64.DEFAULT);
        File tempFile = new File(getContext().getCacheDir(), "paddle_ocr_temp.png");
        FileOutputStream fos = new FileOutputStream(tempFile);
        fos.write(decodedData);
        fos.close();
        return tempFile;
    }

    private List<DetBox> runDetection(File imageFile) throws Exception {
        List<DetBox> boxes = new ArrayList<>();
        // Placeholder: in real impl, use det model with image file
        // For now, return a dummy box
        boxes.add(new DetBox(50, 50, 200, 100));
        return boxes;
    }

    private RecResult runRecognition(File imageFile, DetBox box) throws Exception {
        // Placeholder: in real impl, crop image, run rec model
        // For now, return dummy result
        return new RecResult(box, "Sample Text", 0.95f);
    }

    private static class DetBox {
        int x, y, w, h;
        DetBox(int x, int y, int w, int h) {
            this.x = x;
            this.y = y;
            this.w = w;
            this.h = h;
        }
    }

    private static class RecResult {
        DetBox box;
        String text;
        float confidence;
        RecResult(DetBox box, String text, float confidence) {
            this.box = box;
            this.text = text;
            this.confidence = confidence;
        }
    }

    private long runClsBenchmarkInference() throws Exception {
        long start = System.currentTimeMillis();
        Object predictor = ensureClsPredictor();

        Method getInput = findMethod(predictor.getClass(), "getInput", 1);
        Object inputTensor = getInput.invoke(predictor, 0);
        if (inputTensor == null) throw new IllegalStateException("input_tensor_null");

        Method resize = findMethod(inputTensor.getClass(), "resize", 1);
        resize.invoke(inputTensor, new long[] {1, 3, 48, 192});

        Method setData = findMethod(inputTensor.getClass(), "setData", 1);
        float[] input = new float[1 * 3 * 48 * 192];
        setData.invoke(inputTensor, (Object) input);

        Method run = findMethod(predictor.getClass(), "run", 0);
        run.invoke(predictor);

        Method getOutput = findMethod(predictor.getClass(), "getOutput", 1);
        Object outputTensor = getOutput.invoke(predictor, 0);
        if (outputTensor != null) {
            Method getFloatData = findMethod(outputTensor.getClass(), "getFloatData", 0);
            getFloatData.invoke(outputTensor);
        }

        return System.currentTimeMillis() - start;
    }

    private Object ensureClsPredictor() throws Exception {
        synchronized (predictorLock) {
            if (clsPredictor != null) return clsPredictor;

            File clsNb = ensureAssetFile("paddle_ocr/cls.nb", "paddle_ocr/cls.nb");

            Class<?> mobileConfigClass = Class.forName("com.baidu.paddle.lite.MobileConfig");
            Object config = mobileConfigClass.getDeclaredConstructor().newInstance();

            Method setModelFromFile = findMethod(mobileConfigClass, "setModelFromFile", 1);
            setModelFromFile.invoke(config, clsNb.getAbsolutePath());

            Method setThreads = findMethod(mobileConfigClass, "setThreads", 1);
            setThreads.invoke(config, 2);

            Class<?> powerModeClass = Class.forName("com.baidu.paddle.lite.PowerMode");
            Object powerMode = Enum.valueOf((Class<Enum>) powerModeClass, "LITE_POWER_HIGH");
            Method setPowerMode = findMethod(mobileConfigClass, "setPowerMode", 1);
            setPowerMode.invoke(config, powerMode);

            Class<?> predictorClass = Class.forName("com.baidu.paddle.lite.PaddlePredictor");
            Method create = findMethod(predictorClass, "createPaddlePredictor", 1);
            clsPredictor = create.invoke(null, config);
            if (clsPredictor == null) throw new IllegalStateException("predictor_create_failed");
            return clsPredictor;
        }
    }

    private File ensureAssetFile(String assetPath, String relativeOutputPath) throws Exception {
        File outFile = new File(getContext().getFilesDir(), relativeOutputPath);
        File parent = outFile.getParentFile();
        if (parent != null && !parent.exists()) {
            //noinspection ResultOfMethodCallIgnored
            parent.mkdirs();
        }
        if (outFile.exists() && outFile.length() > 0) return outFile;

        AssetManager assets = getContext().getAssets();
        InputStream is = null;
        FileOutputStream fos = null;
        try {
            is = assets.open(assetPath);
            fos = new FileOutputStream(outFile);
            byte[] buffer = new byte[16 * 1024];
            int read;
            while ((read = is.read(buffer)) != -1) {
                fos.write(buffer, 0, read);
            }
            fos.flush();
            return outFile;
        } finally {
            if (is != null) {
                try { is.close(); } catch (Exception ignore) {}
            }
            if (fos != null) {
                try { fos.close(); } catch (Exception ignore) {}
            }
        }
    }

    private Method findMethod(Class<?> clazz, String name, int paramCount) {
        for (Method m : clazz.getMethods()) {
            if (m.getName().equals(name) && m.getParameterTypes().length == paramCount) {
                return m;
            }
        }
        throw new IllegalStateException("Method not found: " + clazz.getName() + "." + name + "(" + paramCount + ")");
    }
}