import {readFile,writeFile} from 'node:fs/promises';
const path='android/app/src/main/AndroidManifest.xml';
const manifest=await readFile(path,'utf8');
if(!manifest.includes('android.permission.CAMERA')) await writeFile(path,manifest.replace('<application','<uses-permission android:name="android.permission.CAMERA"/>\n    <application'));
const root='android/app/src/main';
await writeFile(root+'/assets/public/index.html','<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=mobile/index.html"><a href="mobile/index.html">Abrir PointID</a>');
const res=root+'/res/';
await writeFile(res+'drawable/pointid_mark.xml','<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108"><path android:fillColor="#A5EED0" android:fillType="evenOdd" android:pathData="M36,78V32Q36,28 42,28H57Q76,28 76,46Q76,65 57,65H47V78ZM47,40V54H57Q65,54 65,47Q65,40 57,40Z"/></vector>');
const stylePath=res+'values/styles.xml';
const style=await readFile(stylePath,'utf8');
await writeFile(stylePath,style.replace('<item name="android:background">@drawable/splash</item>','<item name="windowSplashScreenBackground">#101c28</item><item name="windowSplashScreenAnimatedIcon">@drawable/pointid_mark</item><item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>'));
for(const name of ['ic_launcher','ic_launcher_round']){
 await writeFile(res+'mipmap-anydpi-v26/'+name+'.xml','<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/pointid_ink"/><foreground android:drawable="@drawable/pointid_mark"/></adaptive-icon>');
}
await writeFile(res+'values/pointid.xml','<resources><color name="pointid_ink">#101c28</color></resources>');
