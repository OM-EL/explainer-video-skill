import {Config} from '@remotion/cli/config';

// Quality defaults for 1080x1920 reels. Tools pass --concurrency explicitly.
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(95);
Config.setCodec('h264');
Config.setCrf(16);
Config.setPixelFormat('yuv420p');
Config.setOverwriteOutput(true);
Config.setChromiumOpenGlRenderer('angle');
