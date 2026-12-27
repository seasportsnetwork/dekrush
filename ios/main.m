// DekRush iPhone shell: one full-screen web view that runs the bundled game, plus native saves and haptics.
// The few system interfaces used are declared here, so it builds with plain clang + lld (no Xcode needed).
// With Xcode the real headers are used instead.
#if __has_include(<UIKit/UIKit.h>)
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#else
typedef unsigned long UIRectEdge; typedef _Bool BOOL; typedef long NSInteger; typedef unsigned long NSUInteger; typedef double CGFloat;
typedef struct { CGFloat x, y; } CGPoint; typedef struct { CGFloat width, height; } CGSize; typedef struct { CGPoint origin; CGSize size; } CGRect;
#define nil ((id)0)
#define YES 1
#define NO 0
@class NSString, NSURL, NSDictionary, UIView, UIScreen, UIColor, WKUserContentController;
__attribute__((objc_root_class)) @interface NSObject
+ (instancetype)alloc; + (instancetype)new; - (instancetype)init; - (instancetype)retain; - (void)release;
@end
@interface NSString : NSObject
+ (instancetype)stringWithFormat:(NSString *)f, ...; - (BOOL)hasPrefix:(NSString *)p; - (NSString *)substringFromIndex:(NSUInteger)i; - (BOOL)isEqualToString:(NSString *)s;
@end
@interface NSUserDefaults : NSObject
+ (NSUserDefaults *)standardUserDefaults; - (NSString *)stringForKey:(NSString *)k; - (void)setObject:(id)o forKey:(NSString *)k;
@end
@interface NSBundle : NSObject
+ (NSBundle *)mainBundle; - (NSURL *)URLForResource:(NSString *)n withExtension:(NSString *)e; - (id)objectForInfoDictionaryKey:(NSString *)k;
@end
@interface NSDictionary : NSObject
+ (instancetype)dictionary;
@end
@interface NSURL : NSObject
+ (NSURL *)URLWithString:(NSString *)s; - (NSURL *)URLByDeletingLastPathComponent;
@end
@interface UIColor : NSObject
+ (UIColor *)colorWithRed:(CGFloat)r green:(CGFloat)g blue:(CGFloat)b alpha:(CGFloat)a;
@end
@interface UIScreen : NSObject
+ (UIScreen *)mainScreen; - (CGRect)bounds;
@end
@interface UIApplication : NSObject
+ (UIApplication *)sharedApplication; - (void)setIdleTimerDisabled:(BOOL)b; - (void)openURL:(NSURL *)u options:(NSDictionary *)o completionHandler:(void (^)(BOOL))h;
@end
@interface UIResponder : NSObject
@end
@interface UIView : UIResponder
- (instancetype)initWithFrame:(CGRect)f; - (void)setBackgroundColor:(UIColor *)c; - (void)setOpaque:(BOOL)o; - (CGRect)bounds; - (void)setAutoresizingMask:(NSUInteger)m; - (void)addSubview:(UIView *)v;
@end
@interface UIScrollView : UIView
- (void)setScrollEnabled:(BOOL)b; - (void)setBounces:(BOOL)b; - (void)setContentInsetAdjustmentBehavior:(NSInteger)b;
@end
@interface UIViewController : UIResponder
- (UIView *)view; - (void)viewDidLoad;
@end
@interface UIWindow : UIView
- (void)setRootViewController:(UIViewController *)v; - (void)makeKeyAndVisible;
@end
@interface UIImpactFeedbackGenerator : NSObject
- (instancetype)initWithStyle:(NSInteger)s; - (void)impactOccurred; - (void)prepare;
@end
@interface UINotificationFeedbackGenerator : NSObject
- (void)notificationOccurred:(NSInteger)t;
@end
@interface WKUserScript : NSObject
- (instancetype)initWithSource:(NSString *)s injectionTime:(NSInteger)t forMainFrameOnly:(BOOL)m;
@end
@interface WKScriptMessage : NSObject
- (id)body;
@end
@interface WKUserContentController : NSObject
- (void)addUserScript:(WKUserScript *)s; - (void)addScriptMessageHandler:(id)h name:(NSString *)n;
- (void)removeAllUserScripts;
@end
@interface WKWebViewConfiguration : NSObject
- (WKUserContentController *)userContentController; - (void)setAllowsInlineMediaPlayback:(BOOL)b; - (void)setMediaTypesRequiringUserActionForPlayback:(NSUInteger)t;
@end
@interface WKWebView : UIView
- (instancetype)initWithFrame:(CGRect)f configuration:(WKWebViewConfiguration *)c; - (UIScrollView *)scrollView; - (id)loadFileURL:(NSURL *)u allowingReadAccessToURL:(NSURL *)d; - (void)setNavigationDelegate:(id)d;
@end
extern int UIApplicationMain(int, char **, NSString *, NSString *);

@protocol WKNavigationDelegate @end
@protocol WKScriptMessageHandler @end
@protocol UIApplicationDelegate @end
#endif

@interface GameController : UIViewController <WKNavigationDelegate, WKScriptMessageHandler> { WKWebView *web; WKUserContentController *ucc; UIImpactFeedbackGenerator *soft, *mid, *hard; UINotificationFeedbackGenerator *note; }
@end
@implementation GameController
- (void)loadGame {
  // hand the saved progress to the page before it starts
  NSString *s = [[NSUserDefaults standardUserDefaults] stringForKey:@"save"];
  [ucc removeAllUserScripts];
  NSString *v = [[NSBundle mainBundle] objectForInfoDictionaryKey:@"CFBundleVersion"];
  [ucc addUserScript:[[WKUserScript alloc] initWithSource:[NSString stringWithFormat:@"window.__DEK_BUILD='%@';", v] injectionTime:0 forMainFrameOnly:YES]];
  if (s) [ucc addUserScript:[[WKUserScript alloc] initWithSource:[NSString stringWithFormat:@"window.__DEK_SAVE=%@;", s] injectionTime:0 forMainFrameOnly:YES]];
  NSURL *u = [[NSBundle mainBundle] URLForResource:@"index" withExtension:@"html"];
  [web loadFileURL:u allowingReadAccessToURL:[u URLByDeletingLastPathComponent]];
}
- (void)viewDidLoad {
  [super viewDidLoad];
  UIColor *sky = [UIColor colorWithRed:0.18 green:0.56 blue:0.91 alpha:1];
  [[self view] setBackgroundColor:sky];
  soft = [[UIImpactFeedbackGenerator alloc] initWithStyle:0]; mid = [[UIImpactFeedbackGenerator alloc] initWithStyle:1]; hard = [[UIImpactFeedbackGenerator alloc] initWithStyle:2]; note = [UINotificationFeedbackGenerator new];
  WKWebViewConfiguration *c = [WKWebViewConfiguration new];
  [c setAllowsInlineMediaPlayback:YES]; [c setMediaTypesRequiringUserActionForPlayback:0];
  ucc = [[c userContentController] retain]; [ucc addScriptMessageHandler:self name:@"dek"];
  web = [[WKWebView alloc] initWithFrame:[[self view] bounds] configuration:c];
  [web setAutoresizingMask:18]; [web setOpaque:NO]; [web setBackgroundColor:sky]; [web setNavigationDelegate:self];
  UIScrollView *sv = [web scrollView]; [sv setScrollEnabled:NO]; [sv setBounces:NO]; [sv setContentInsetAdjustmentBehavior:2];
  [[self view] addSubview:web];
  [self loadGame];
}
- (void)userContentController:(WKUserContentController *)u didReceiveScriptMessage:(WKScriptMessage *)m {
  NSString *b = [m body];
  if ([b hasPrefix:@"save:"]) [[NSUserDefaults standardUserDefaults] setObject:[b substringFromIndex:5] forKey:@"save"];
  else if ([b hasPrefix:@"open:https://github.com/seasportsnetwork/dekrush/"]) [[UIApplication sharedApplication] openURL:[NSURL URLWithString:[b substringFromIndex:5]] options:[NSDictionary dictionary] completionHandler:nil];
  else if ([b isEqualToString:@"tap:light"]) [soft impactOccurred];
  else if ([b isEqualToString:@"tap:medium"]) [mid impactOccurred];
  else if ([b isEqualToString:@"tap:heavy"]) [hard impactOccurred];
  else if ([b isEqualToString:@"tap:success"]) [note notificationOccurred:0];
  else if ([b isEqualToString:@"tap:error"]) [note notificationOccurred:2];
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)w { [self loadGame]; }
- (BOOL)prefersStatusBarHidden { return YES; }
- (BOOL)prefersHomeIndicatorAutoHidden { return NO; }
- (UIRectEdge)preferredScreenEdgesDeferringSystemGestures { return 4; }
@end

@interface AppDelegate : UIResponder <UIApplicationDelegate> { UIWindow *window; }
@end
@implementation AppDelegate
- (UIWindow *)window { return window; }
- (void)setWindow:(UIWindow *)w { window = [w retain]; }
- (BOOL)application:(UIApplication *)app didFinishLaunchingWithOptions:(NSDictionary *)o {
  window = [[UIWindow alloc] initWithFrame:[[UIScreen mainScreen] bounds]];
  [window setRootViewController:[GameController new]]; [window makeKeyAndVisible];
  [app setIdleTimerDisabled:YES];
  return YES;
}
@end
int main(int argc, char **argv) { return UIApplicationMain(argc, argv, nil, @"AppDelegate"); }
