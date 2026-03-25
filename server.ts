import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import cors from "cors";
import ffmpeg from "fluent-ffmpeg";
import multer from "multer";
import fs from "fs";

const upload = multer({ dest: 'uploads/' });
let ffmpegProcess: ffmpeg.FfmpegCommand | null = null;

// Automated cleanup: delete files older than 1 hour
setInterval(() => {
  const uploadsDir = 'uploads/';
  if (fs.existsSync(uploadsDir)) {
    fs.readdir(uploadsDir, (err, files) => {
      if (err) return;
      files.forEach(file => {
        const filePath = path.join(uploadsDir, file);
        fs.stat(filePath, (err, stats) => {
          if (err) return;
          if (Date.now() - stats.mtimeMs > 3600000) {
            fs.unlink(filePath, () => {});
          }
        });
      });
    });
  }
}, 3600000);

async function startServer() {
  const app = express();
  const PORT = 3000;

  if (!fs.existsSync('uploads')) {
    fs.mkdirSync('uploads');
  }

  app.use(cors());
  app.use(express.json());

  // API routes
  app.post("/api/upload", upload.single('video'), (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }
    res.json({ url: `/uploads/${req.file.filename}` });
  });

  app.use('/uploads', express.static('uploads'));

  app.post("/api/stream", (req, res) => {
    const { videoUrl, streamKey, resolution, bitrate, platform, audioVolume } = req.body;

    if (!videoUrl) {
      return res.status(400).json({ error: "Invalid video URL" });
    }
    if (!streamKey) {
      return res.status(400).json({ error: "Stream key is required" });
    }

    const fullVideoUrl = videoUrl.startsWith('/') ? path.join(process.cwd(), videoUrl) : videoUrl;
    
    let rtmpUrl = '';
    if (platform === 'youtube') {
        rtmpUrl = `rtmp://a.rtmp.youtube.com/live2/${streamKey}`;
    } else if (platform === 'twitch') {
        rtmpUrl = `rtmp://live.twitch.tv/app/${streamKey}`;
    } else if (platform === 'facebook') {
        rtmpUrl = `rtmps://live-api-s.facebook.com:443/rtmp/${streamKey}`;
    }

    console.log(`Starting stream: ${fullVideoUrl} to ${rtmpUrl}`);

    const outputOptions = [
        '-c:v libx264',
        '-preset veryfast',
        `-maxrate ${bitrate}k`,
        `-bufsize ${parseInt(bitrate) * 2}k`,
        '-pix_fmt yuv420p',
        '-g 50',
        `-af volume=${audioVolume}`,
        '-c:a aac',
        '-b:a 128k',
        '-f flv'
    ];

    if (resolution === '720p') {
        outputOptions.push('-s 1280x720');
    } else if (resolution === '1080p') {
        outputOptions.push('-s 1920x1080');
    }

    ffmpegProcess = ffmpeg(fullVideoUrl)
      .inputOptions(['-re'])
      .outputOptions(outputOptions)
      .output(rtmpUrl)
      .on('start', (commandLine) => {
        console.log('Spawned Ffmpeg with command: ' + commandLine);
        res.json({ status: "Streaming started" });
      })
      .on('error', (err) => {
        console.error('An error occurred: ' + err.message);
        ffmpegProcess = null;
      })
      .on('end', () => {
        console.log('Streaming finished !');
        ffmpegProcess = null;
      })
      .run();
  });

  app.post("/api/stop", (req, res) => {
    if (ffmpegProcess) {
      ffmpegProcess.kill('SIGKILL');
      ffmpegProcess = null;
      res.json({ status: "Streaming stopped" });
    } else {
      res.status(400).json({ error: "No stream is running" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
