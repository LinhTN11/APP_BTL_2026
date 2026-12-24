import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

export interface PreviewProgress {
  progress: number;
  currentTime: number;
  duration: number;
}

function escapeAttr(value: string) {
  return value.replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function ItunesPreviewPlayer({
  previewUrl,
  onProgress,
  onEnded,
  onError,
}: {
  previewUrl: string | null;
  onProgress?: (state: PreviewProgress) => void;
  onEnded?: () => void;
  onError?: () => void;
}) {
  const html = useMemo(() => {
    if (!previewUrl) {
      return '';
    }
    const safeUrl = escapeAttr(previewUrl);
    return `<!doctype html><html><body style="margin:0;background:transparent">
<audio id="a" src="${safeUrl}" autoplay playsinline></audio>
<script>
  var a = document.getElementById('a');
  function post(obj) {
    try { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(obj)); } catch (e) {}
  }
  a.addEventListener('timeupdate', function() {
    var d = a.duration || 30;
    post({ type: 'progress', progress: Math.min(1, (a.currentTime || 0) / d), currentTime: a.currentTime || 0, duration: d });
  });
  a.addEventListener('ended', function() { post({ type: 'ended' }); });
  a.addEventListener('error', function() { post({ type: 'error' }); });
  var p = a.play();
  if (p && p.catch) { p.catch(function() { post({ type: 'error' }); }); }
</script></body></html>`;
  }, [previewUrl]);

  if (!previewUrl) {
    return null;
  }

  return (
    <View style={styles.hidden} pointerEvents="none">
      <WebView
        key={previewUrl}
        originWhitelist={['*']}
        source={{ html }}
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback
        javaScriptEnabled
        onMessage={event => {
          try {
            const msg = JSON.parse(event.nativeEvent.data);
            if (msg?.type === 'progress') {
              onProgress?.({
                progress: Number(msg.progress) || 0,
                currentTime: Number(msg.currentTime) || 0,
                duration: Number(msg.duration) || 30,
              });
            } else if (msg?.type === 'ended') {
              onEnded?.();
            } else if (msg?.type === 'error') {
              onError?.();
            }
          } catch {
            // ignore malformed messages
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: {
    width: 1,
    height: 1,
    position: 'absolute',
    opacity: 0,
    left: -10,
    top: -10,
  },
});
