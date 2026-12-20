import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const manifestPath = path.join(root, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
const stylesPath = path.join(root, 'android', 'app', 'src', 'main', 'res', 'values', 'styles.xml');
const mainActivityPath = path.join(
  root,
  'android',
  'app',
  'src',
  'main',
  'java',
  'com',
  'lensapro',
  'camera',
  'MainActivity.java'
);

if (!fs.existsSync(manifestPath)) {
  console.error('AndroidManifest.xml tidak ditemukan di:', manifestPath);
  process.exit(1);
}

let manifest = fs.readFileSync(manifestPath, 'utf8');

const permissionsBlock = `
    <!-- Lensa Pro: Izin kamera, mikrofon, penyimpanan & sensor stabilisasi -->
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
    <uses-permission android:name="android.permission.FLASHLIGHT" />
    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
    <uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />
    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="28" />

    <!-- Fitur hardware (required="false" agar kompatibel di semua HP Android) -->
    <uses-feature android:name="android.hardware.camera" android:required="false" />
    <uses-feature android:name="android.hardware.camera.any" android:required="false" />
    <uses-feature android:name="android.hardware.camera.autofocus" android:required="false" />
    <uses-feature android:name="android.hardware.camera.flash" android:required="false" />
    <uses-feature android:name="android.hardware.microphone" android:required="false" />
    <uses-feature android:name="android.hardware.sensor.gyroscope" android:required="false" />
    <uses-feature android:name="android.hardware.sensor.accelerometer" android:required="false" />
`;

if (!manifest.includes('android.permission.CAMERA')) {
  manifest = manifest.replace('</manifest>', `${permissionsBlock}\n</manifest>`);
}

// Ensure hardware acceleration is explicitly enabled on <application> for smooth 60fps WebGL2
if (!manifest.includes('android:hardwareAccelerated=')) {
  manifest = manifest.replace(
    '<application',
    '<application\n        android:hardwareAccelerated="true"'
  );
}

// Lock main camera activity to portrait with hardware acceleration
if (manifest.includes('<activity') && !manifest.includes('android:screenOrientation=')) {
  manifest = manifest.replace(
    '<activity',
    '<activity\n            android:screenOrientation="portrait"'
  );
}

fs.writeFileSync(manifestPath, manifest, 'utf8');
console.log('✓ AndroidManifest.xml diperbarui dengan izin kamera, audio, sensor, & akselerasi GPU.');

// Set dark black system status bar matching obsidian camera UI
if (fs.existsSync(stylesPath)) {
  let styles = fs.readFileSync(stylesPath, 'utf8');
  if (!styles.includes('android:statusBarColor')) {
    styles = styles.replace(
      '</style>',
      '        <item name="android:statusBarColor">#000000</item>\n        <item name="android:navigationBarColor">#000000</item>\n        <item name="android:windowBackground">#000000</item>\n    </style>'
    );
    fs.writeFileSync(stylesPath, styles, 'utf8');
    console.log('✓ styles.xml diperbarui dengan tema hitam obsidian.');
  }
}

// Keep screen awake during video recording and allow WebView camera permissions cleanly
if (fs.existsSync(mainActivityPath)) {
  const activitySource = `package com.lensapro.camera;

import android.os.Bundle;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Layar tetap menyala saat merekam video
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
}
`;
  fs.writeFileSync(mainActivityPath, activitySource, 'utf8');
  console.log('✓ MainActivity.java diperbarui (FLAG_KEEP_SCREEN_ON).');
}
