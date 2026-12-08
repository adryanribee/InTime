import {readFile,writeFile} from 'node:fs/promises';
const path='android/app/src/main/AndroidManifest.xml';
const manifest=await readFile(path,'utf8');
if(!manifest.includes('android.permission.CAMERA')) await writeFile(path,manifest.replace('<application','<uses-permission android:name="android.permission.CAMERA"/>\n    <application'));
