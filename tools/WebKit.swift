// Offscreen macOS test runner. Accept local HTTP pages only, stream JPEGs to stdout.
import Cocoa
import WebKit

let args = CommandLine.arguments
guard args.count == 2, let target = URL(string: args[1]), target.scheme == "http",
      ["127.0.0.1", "localhost"].contains(target.host ?? "") else { exit(2) }
let url=target
let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
func logLine(_ s:String){FileHandle.standardError.write(Data((s + "\n").utf8))}
class Runner: NSObject, WKScriptMessageHandlerWithReply, WKNavigationDelegate {
    var window:NSWindow!
    var view:WKWebView!
    var last = Date()
    func start(){
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.addScriptMessageHandler(self,contentWorld:.page,name:"qa")
        let audit = """
        window.report = data => webkit.messageHandlers.qa.postMessage(data)
        window.addEventListener('error', e=>report({error:[e.message,e.filename,e.lineno,e.target?.src,e.error?.stack].join(' ')}),true)
        window.addEventListener('unhandledrejection', e=>report({error:e.reason+' '+e.reason?.stack}))
        console.error=(...a)=>report({error:a.join(' ')})
        """
        config.userContentController.addUserScript(WKUserScript(source:audit,injectionTime:.atDocumentStart,forMainFrameOnly:true))
        if #available(macOS 14.0, *) { config.preferences.inactiveSchedulingPolicy = .none }
        let rect = NSRect(x:0,y:0,width:1920,height:1080)
        view = WKWebView(frame:rect,configuration:config)
        view.navigationDelegate = self
        window = NSWindow(contentRect:rect,styleMask:.borderless,backing:.buffered,defer:false)
        window.ignoresMouseEvents=true
        window.contentView=view
        window.setFrameOrigin(NSPoint(x:-20000,y:-20000))
        window.orderBack(nil)
        view.load(URLRequest(url:url,timeoutInterval:40))
        _ = Timer.scheduledTimer(withTimeInterval:5,repeats:true){_ in
            if Date().timeIntervalSince(self.last)>100 { logLine("Idle timeout");exit(3) }
        }
    }
    func webView(_ web:WKWebView, decidePolicyFor nav:WKNavigationAction, decisionHandler:@escaping (WKNavigationActionPolicy)->Void) {
        decisionHandler(nav.request.url == url ? .allow:.cancel)
    }
    func webView(_ web: WKWebView, didFailProvisionalNavigation nav: WKNavigation!, withError error: Error) {logLine(error.localizedDescription);exit(4)}
    func webViewWebContentProcessDidTerminate(_ web: WKWebView){ logLine("Web process ended");exit(5) }
    func userContentController(_ uc: WKUserContentController,didReceive message:WKScriptMessage,replyHandler reply:@escaping (Any?,String?)->Void){
        last=Date()
        guard let d=message.body as? [String:Any],message.frameInfo.isMainFrame else {reply(nil,"Invalid");return}
        if let e=d["error"] {logLine("Error \(e)");exit(6)}
        if let line=d["log"] as? String {logLine(line)}
        if let s=(d["jpeg"] ?? d["binary"]) as? String,let data=Data(base64Encoded:s) {FileHandle.standardOutput.write(data)}
        reply(true,nil)
        if d["done"] != nil {exit(0)}
    }
}
let activity=ProcessInfo.processInfo.beginActivity(options:[.userInitiated,.latencyCritical],reason:"Local WebGL benchmark")
let runner=Runner()
runner.start()
app.run()
