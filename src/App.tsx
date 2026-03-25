/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect } from 'react';
import { Play, Loader2, AlertCircle, Upload, Square, LogIn, LogOut, Volume2 } from 'lucide-react';
import { auth, googleProvider } from './firebase';
import { signInWithPopup, signOut, onAuthStateChanged, User } from 'firebase/auth';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [streamKey, setStreamKey] = useState('');
  const [resolution, setResolution] = useState('720p');
  const [bitrate, setBitrate] = useState('3000');
  const [platform, setPlatform] = useState('youtube');
  const [audioVolume, setAudioVolume] = useState('1.0');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError('Login failed');
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      setError('Logout failed');
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError('');
    const formData = new FormData();
    formData.append('video', file);

    try {
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) throw new Error('Upload failed');
      const data = await response.json();
      setVideoUrl(data.url);
      setStatus('File uploaded: ' + file.name);
    } catch (err) {
      setError('Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const startStream = async () => {
    setLoading(true);
    setStatus('Starting stream...');
    setError('');

    try {
      const response = await fetch('/api/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ videoUrl, streamKey, resolution, bitrate, platform, audioVolume }),
      });

      if (!response.ok) {
        throw new Error('Failed to start stream');
      }

      setStatus('Stream started successfully!');
      setIsStreaming(true);
    } catch (err) {
      setError('Failed to start stream. Please check your inputs.');
      setStatus('');
    } finally {
      setLoading(false);
    }
  };

  const stopStream = async () => {
    try {
      const response = await fetch('/api/stop', { method: 'POST' });
      if (!response.ok) throw new Error('Failed to stop stream');
      setStatus('Stream stopped');
      setIsStreaming(false);
    } catch (err) {
      setError('Failed to stop stream');
    }
  };

  return (
    <div className="min-h-screen p-8 font-sans">
      <header className="mb-12 flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-bold tracking-tighter text-[var(--text-primary)]">StreamMaster Pro</h1>
          <p className="text-sm text-[var(--text-secondary)] uppercase tracking-widest mt-2">Professional Live Streaming Dashboard</p>
        </div>
        {user ? (
          <button onClick={handleLogout} className="flex items-center gap-2 bg-[#d1d1d1] p-2 rounded text-sm">
            <LogOut size={16} /> Logout
          </button>
        ) : (
          <button onClick={handleLogin} className="flex items-center gap-2 bg-[var(--accent)] text-white p-2 rounded text-sm">
            <LogIn size={16} /> Login
          </button>
        )}
      </header>

      {user ? (
        <main className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <section className="bg-[var(--card-bg)] p-6 border border-[#d1d1d1] rounded-lg">
            <h2 className="col-header mb-6">Configuration</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-xs uppercase mb-1 text-[var(--text-secondary)]">Video Source URL</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    className="w-full p-2 bg-[var(--bg-color)] border border-[#d1d1d1] text-[var(--text-primary)] font-mono text-sm rounded"
                    placeholder="https://example.com/video.mp4 or upload file"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="p-2 bg-[#d1d1d1] text-[var(--text-primary)] rounded hover:opacity-90"
                  >
                    <Upload size={20} />
                  </button>
                  <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept="video/*" />
                </div>
                {uploading && <p className="text-xs mt-1 text-[var(--text-secondary)]">Uploading...</p>}
              </div>
              <div>
                <label className="block text-xs uppercase mb-1 text-[var(--text-secondary)]">Platform</label>
                <select value={platform} onChange={(e) => setPlatform(e.target.value)} className="w-full p-2 bg-[var(--bg-color)] border border-[#d1d1d1] text-[var(--text-primary)] font-mono text-sm rounded">
                  <option value="youtube">YouTube</option>
                  <option value="twitch">Twitch</option>
                  <option value="facebook">Facebook</option>
                </select>
              </div>
              <div>
                <label className="block text-xs uppercase mb-1 text-[var(--text-secondary)]">Stream Key</label>
                <input
                  type="password"
                  value={streamKey}
                  onChange={(e) => setStreamKey(e.target.value)}
                  className="w-full p-2 bg-[var(--bg-color)] border border-[#d1d1d1] text-[var(--text-primary)] font-mono text-sm rounded"
                  placeholder="xxxx-xxxx-xxxx-xxxx"
                />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs uppercase mb-1 text-[var(--text-secondary)]">Resolution</label>
                  <select value={resolution} onChange={(e) => setResolution(e.target.value)} className="w-full p-2 bg-[var(--bg-color)] border border-[#d1d1d1] text-[var(--text-primary)] font-mono text-sm rounded">
                    <option value="720p">720p</option>
                    <option value="1080p">1080p</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs uppercase mb-1 text-[var(--text-secondary)]">Bitrate (kbps)</label>
                  <input type="number" value={bitrate} onChange={(e) => setBitrate(e.target.value)} className="w-full p-2 bg-[var(--bg-color)] border border-[#d1d1d1] text-[var(--text-primary)] font-mono text-sm rounded" />
                </div>
                <div>
                  <label className="block text-xs uppercase mb-1 text-[var(--text-secondary)]">Volume</label>
                  <input type="number" step="0.1" value={audioVolume} onChange={(e) => setAudioVolume(e.target.value)} className="w-full p-2 bg-[var(--bg-color)] border border-[#d1d1d1] text-[var(--text-primary)] font-mono text-sm rounded" />
                </div>
              </div>
              <button
                onClick={isStreaming ? stopStream : startStream}
                disabled={loading || uploading}
                className={`w-full p-3 uppercase tracking-widest text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition rounded ${isStreaming ? 'bg-red-600 text-white' : 'bg-[var(--accent)] text-white'}`}
              >
                {loading ? <Loader2 className="animate-spin" size={16} /> : isStreaming ? <Square size={16} /> : <Play size={16} />}
                {loading ? 'Starting...' : isStreaming ? 'Stop Stream' : 'Start Stream'}
              </button>
            </div>
          </section>

          <section className="bg-[var(--card-bg)] p-6 border border-[#d1d1d1] rounded-lg">
            <h2 className="col-header mb-6">Status & Preview</h2>
            <div className="h-48 flex flex-col items-center justify-center border-2 border-dashed border-[#d1d1d1] p-4 text-center rounded mb-4">
              {status && <p className="text-sm font-mono text-green-700">{status}</p>}
              {error && (
                <div className="text-red-700 flex items-center gap-2">
                  <AlertCircle size={16} />
                  <p className="text-sm font-mono">{error}</p>
                </div>
              )}
              {!status && !error && <p className="text-sm opacity-50 font-mono text-[var(--text-secondary)]">Waiting for input...</p>}
            </div>
            {videoUrl && (
              <video src={videoUrl} controls className="w-full h-48 bg-black rounded" />
            )}
          </section>
        </main>
      ) : (
        <div className="text-center mt-20">
          <p className="text-lg text-[var(--text-secondary)]">Please login to access the dashboard.</p>
        </div>
      )}
    </div>
  );
}
