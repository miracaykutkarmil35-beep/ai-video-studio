/**
 * Note: When using the Node.JS APIs, the config file
 * doesn't apply. Instead, pass options directly to the APIs.
 *
 * All configuration options: https://remotion.dev/docs/config
 */

import { Config } from "@remotion/cli/config";

Config.setRspack(true);
Config.setOverwriteOutput(true);
Config.setDefaultPremountInSeconds(2);

// Delivery master: H.264 + AAC in an MP4, the format Instagram, TikTok and
// YouTube ingest without transcoding surprises.
Config.setCodec("h264");
Config.setPixelFormat("yuv420p");
Config.setColorSpace("bt709");
Config.setCrf(21);
Config.setX264Preset("slow");
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(96);
Config.setAudioCodec("aac");
Config.setAudioBitrate("256k");

// ANGLE works with and without a GPU (it falls back to software rendering on
// CI runners) and keeps CSS filters and blend modes consistent between them.
Config.setChromiumOpenGlRenderer("angle");

// Sandboxed cloud containers cannot always download Remotion's bundled
// browser. Point BROWSER_EXECUTABLE at a local Chrome Headless Shell there.
// Leave it unset everywhere else (GitHub Actions, laptops) so Remotion
// manages its own browser.
if (process.env.BROWSER_EXECUTABLE) {
  Config.setBrowserExecutable(process.env.BROWSER_EXECUTABLE);
}
