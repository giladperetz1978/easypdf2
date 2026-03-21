param(
    [string]$Workspace = "."
)

$ErrorActionPreference = "Stop"

function Ensure-Dir {
    param([string]$Path)
    if (-not (Test-Path $Path)) {
        New-Item -ItemType Directory -Path $Path | Out-Null
    }
}

function Download-File {
    param(
        [string]$Url,
        [string]$OutFile
    )
    Write-Host "Downloading $Url"
    Invoke-WebRequest -Uri $Url -OutFile $OutFile
}

function Expand-TarGz {
    param(
        [string]$Archive,
        [string]$Destination
    )
    Ensure-Dir $Destination
    tar -xzf $Archive -C $Destination
}

$root = (Resolve-Path $Workspace).Path
$tmp = Join-Path $root "android\tmp\paddle"
Ensure-Dir $tmp

$runtimeArchive = Join-Path $tmp "inference_lite_lib.android.armv8.tar.gz"
$runtimeExtract = Join-Path $tmp "runtime"

$detArchive = Join-Path $tmp "det_infer.tar"
$recArchive = Join-Path $tmp "rec_infer.tar"
$clsArchive = Join-Path $tmp "cls_infer.tar"
$clsNbFile = Join-Path $tmp "cls.nb"

$modelExtract = Join-Path $tmp "models"

# Paddle Lite runtime (Java + JNI)
Download-File -Url "https://github.com/PaddlePaddle/Paddle-Lite/releases/download/v2.10/inference_lite_lib.android.armv8.gcc.c++_shared.with_extra.with_cv.tar.gz" -OutFile $runtimeArchive
Expand-TarGz -Archive $runtimeArchive -Destination $runtimeExtract

$runtimeRoot = Get-ChildItem $runtimeExtract -Directory | Select-Object -First 1
if (-not $runtimeRoot) { throw "Runtime archive extraction failed" }

$appLibs = Join-Path $root "android\app\libs"
$jniArm64 = Join-Path $root "android\app\src\main\jniLibs\arm64-v8a"
Ensure-Dir $appLibs
Ensure-Dir $jniArm64

Copy-Item (Join-Path $runtimeRoot.FullName "java\jar\PaddlePredictor.jar") (Join-Path $appLibs "PaddlePredictor.jar") -Force
Copy-Item (Join-Path $runtimeRoot.FullName "java\so\libpaddle_lite_jni.so") (Join-Path $jniArm64 "libpaddle_lite_jni.so") -Force

# PP-OCR models (pdmodel/pdiparams)
Download-File -Url "https://paddleocr.bj.bcebos.com/dygraph_v2.0/ch/ch_ppocr_mobile_v2.0_det_infer.tar" -OutFile $detArchive
Download-File -Url "https://paddleocr.bj.bcebos.com/dygraph_v2.0/ch/ch_ppocr_mobile_v2.0_rec_infer.tar" -OutFile $recArchive
Download-File -Url "https://paddleocr.bj.bcebos.com/dygraph_v2.0/ch/ch_ppocr_mobile_v2.0_cls_infer.tar" -OutFile $clsArchive
Download-File -Url "https://paddleocr.bj.bcebos.com/PP-OCRv2/lite/ch_ppocr_mobile_v2.0_cls_slim_opt.nb" -OutFile $clsNbFile

Ensure-Dir $modelExtract
tar -xf $detArchive -C $modelExtract
tar -xf $recArchive -C $modelExtract
tar -xf $clsArchive -C $modelExtract

$assetsDir = Join-Path $root "android\app\src\main\assets\paddle_ocr"
Ensure-Dir $assetsDir

$detDir = Get-ChildItem $modelExtract -Directory | Where-Object { $_.Name -match "_det_" } | Select-Object -First 1
$recDir = Get-ChildItem $modelExtract -Directory | Where-Object { $_.Name -match "_rec_" } | Select-Object -First 1
$clsDir = Get-ChildItem $modelExtract -Directory | Where-Object { $_.Name -match "_cls_" } | Select-Object -First 1

if (-not $detDir -or -not $recDir -or -not $clsDir) {
    throw "Could not locate required det/rec/cls model directories after extraction"
}

Ensure-Dir (Join-Path $assetsDir "det")
Ensure-Dir (Join-Path $assetsDir "rec")
Ensure-Dir (Join-Path $assetsDir "cls")

Copy-Item (Join-Path $detDir.FullName "inference.pdmodel") (Join-Path $assetsDir "det\inference.pdmodel") -Force
Copy-Item (Join-Path $detDir.FullName "inference.pdiparams") (Join-Path $assetsDir "det\inference.pdiparams") -Force
Copy-Item (Join-Path $recDir.FullName "inference.pdmodel") (Join-Path $assetsDir "rec\inference.pdmodel") -Force
Copy-Item (Join-Path $recDir.FullName "inference.pdiparams") (Join-Path $assetsDir "rec\inference.pdiparams") -Force
Copy-Item (Join-Path $clsDir.FullName "inference.pdmodel") (Join-Path $assetsDir "cls\inference.pdmodel") -Force
Copy-Item (Join-Path $clsDir.FullName "inference.pdiparams") (Join-Path $assetsDir "cls\inference.pdiparams") -Force
Copy-Item $clsNbFile (Join-Path $assetsDir "cls.nb") -Force

$dictUrl = "https://raw.githubusercontent.com/PaddlePaddle/PaddleOCR/main/ppocr/utils/ppocr_keys_v1.txt"
Download-File -Url $dictUrl -OutFile (Join-Path $assetsDir "ppocr_keys_v1.txt")

Write-Host "Paddle Android runtime and models prepared successfully."