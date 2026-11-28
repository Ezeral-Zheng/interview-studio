# PDF 中文字体

`droid-sans-fallback.json` 是 Droid Sans Fallback 字体原始 TTF 的 zlib 压缩及 Base64 编码。保留并完整嵌入原始字体，避免依赖操作系统字体、外部字体请求，以及运行时字形裁剪的兼容问题。仅压缩存储，不裁剪字形。西文与常见数学符号使用 PDF 标准 Helvetica、Courier、Symbol 字体。

原始字体来自 Android Open Source Project 的固定发布标签：

https://android.googlesource.com/platform/frameworks/base/+/android-13.0.0_r22/data/fonts/DroidSansFallback.ttf

原始 TTF 为 3,451,900 字节。字体原样压缩，未改动字形。版权和 Apache 2.0 许可证保存在同目录 `LICENSE.txt`。
