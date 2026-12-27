"""Builds an unsigned DekRush.ipa with clang + lld. Sideloadly / AltStore sign it with your Apple ID."""
import subprocess, plistlib, shutil, zipfile, os, sys
from PIL import Image
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); V=sys.argv[1] if len(sys.argv)>1 else '1.0.0'
B=R+'/build'; A=B+'/Payload/DekRush.app'; shutil.rmtree(B,ignore_errors=True); os.makedirs(A)
fw=lambda n:f'/System/Library/Frameworks/{n}.framework/{n}'
cls=lambda *n:[p+x for x in n for p in('_OBJC_CLASS_$_','_OBJC_METACLASS_$_')]
libs={'System':('/usr/lib/libSystem.B.dylib',['dyld_stub_binder']),
 'objc':('/usr/lib/libobjc.A.dylib',['_objc_msgSend','_objc_msgSendSuper2','__objc_empty_cache','__objc_empty_vtable','_objc_retain','_objc_release','_objc_alloc','_objc_alloc_init','_objc_opt_new','_objc_opt_self','_objc_opt_class']+cls('NSObject')),
 'CoreFoundation':(fw('CoreFoundation'),['___CFConstantStringClassReference']),
 'Foundation':(fw('Foundation'),cls('NSDictionary','NSURL','NSString','NSUserDefaults','NSBundle')),
 'UIKit':(fw('UIKit'),['_UIApplicationMain']+cls('UIColor','UIScreen','UIApplication','UIResponder','UIView','UIScrollView','UIViewController','UIWindow','UIImpactFeedbackGenerator','UINotificationFeedbackGenerator')),
 'WebKit':(fw('WebKit'),cls('WKUserScript','WKWebViewConfiguration','WKWebView'))}
tb=[]
for n,(p,s) in libs.items():
    f=f'{B}/{n}.tbd'; tb.append(f)
    open(f,'w').write("--- !tapi-tbd\ntbd-version: 4\ntargets: [ arm64-ios ]\ninstall-name: '%s'\ncurrent-version: 1\ncompatibility-version: 1\nexports:\n  - targets: [ arm64-ios ]\n    symbols: [ %s ]\n...\n"%(p,', '.join("'%s'"%x for x in s)))
run=lambda *a:subprocess.run(a,check=True)
SIM='--sim' in sys.argv
if sys.platform=='darwin':
    sdk='iphonesimulator' if SIM else 'iphoneos'
    run('xcrun','--sdk',sdk,'clang','-target','arm64-apple-ios15.0'+('-simulator' if SIM else ''),'-Os','-fno-objc-arc','-framework','UIKit','-framework','WebKit','-framework','Foundation','-Wl,-headerpad,0x2000',R+'/ios/main.m','-o',A+'/DekRush')
else:
    run('clang','-target','arm64-apple-ios15.0','-Os','-fobjc-runtime=ios-15.0','-Wno-objc-root-class','-Wno-incomplete-implementation','-Wno-objc-method-access','-c',R+'/ios/main.m','-o',B+'/main.o')
    run('/usr/lib/llvm-18/bin/ld64.lld','-arch','arm64','-platform_version','ios','15.0','18.0','-headerpad','0x2000','-no_fixup_chains','-o',A+'/DekRush',B+'/main.o',*tb)
os.chmod(A+'/DekRush',0o755); shutil.copy(R+'/dist/index.html',A)
im=Image.open(R+'/ios/icon.png').convert('RGB')
for n,s in(('AppIcon60x60@2x',120),('AppIcon60x60@3x',180),('AppIcon76x76@2x~ipad',152),('AppIcon83.5x83.5@2x~ipad',167)): im.resize((s,s),Image.LANCZOS).save(f'{A}/{n}.png')
ic=lambda f:{'CFBundlePrimaryIcon':{'CFBundleIconFiles':f}}
plistlib.dump({'CFBundleDevelopmentRegion':'en','CFBundleDisplayName':'DekRush','CFBundleExecutable':'DekRush','CFBundleIdentifier':'com.dek.dekrush','CFBundleInfoDictionaryVersion':'6.0','CFBundleName':'DekRush','CFBundlePackageType':'APPL','CFBundleShortVersionString':V,'CFBundleVersion':V,'CFBundleSupportedPlatforms':['iPhoneSimulator' if SIM else 'iPhoneOS'],'DTPlatformName':'iphonesimulator' if SIM else 'iphoneos','DTPlatformVersion':'18.0','DTSDKName':'iphoneos18.0','LSRequiresIPhoneOS':True,'MinimumOSVersion':'15.0','UIDeviceFamily':[1,2],'UILaunchScreen':{},'UIRequiredDeviceCapabilities':['arm64'],'UIRequiresFullScreen':True,'UIStatusBarHidden':True,'UISupportedInterfaceOrientations':['UIInterfaceOrientationPortrait'],'UISupportedInterfaceOrientations~ipad':['UIInterfaceOrientationPortrait','UIInterfaceOrientationPortraitUpsideDown'],'CADisableMinimumFrameDurationOnPhone':True,'LSApplicationCategoryType':'public.app-category.games','ITSAppUsesNonExemptEncryption':False,'CFBundleIcons':ic(['AppIcon60x60']),'CFBundleIcons~ipad':ic(['AppIcon60x60','AppIcon76x76','AppIcon83.5x83.5'])},open(A+'/Info.plist','wb'),fmt=plistlib.FMT_BINARY)
open(A+'/PkgInfo','w').write('APPL????')
with zipfile.ZipFile(B+'/DekRush.ipa','w',zipfile.ZIP_DEFLATED) as z:
    for d in('Payload/','Payload/DekRush.app/'):
        i=zipfile.ZipInfo(d);i.external_attr=(0o40755<<16)|0x10;z.writestr(i,'')
    for f in sorted(os.listdir(A)):
        i=zipfile.ZipInfo('Payload/DekRush.app/'+f,(2026,12,27,3,0,0));i.create_system=3;i.compress_type=zipfile.ZIP_DEFLATED;i.external_attr=(0o100755 if f=='DekRush' else 0o100644)<<16;z.writestr(i,open(A+'/'+f,'rb').read())
print('built',os.path.getsize(B+'/DekRush.ipa')//1024,'KB')
