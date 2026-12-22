# python3.12 wk.py <url or /abs/file.html> <out dir> <w> <h> '<json list of {n, js, wait}>'   the page in WebKit, the engine of Safari
# Run it under Xvfb:  xvfb-run -a -s "-screen 0 1440x900x24" python3.12 wk.py …
import json, os, subprocess, sys, time
import gi
gi.require_version('Gtk', '3.0'); gi.require_version('WebKit2', '4.1')
from gi.repository import Gtk, GLib, WebKit2

url, out, W, H, steps = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), json.loads(sys.argv[5])
if url.startswith('/'): url = 'file://' + url
os.makedirs(out, exist_ok=True); T0 = time.time(); say = lambda *a: print(f'{time.time() - T0:6.1f}s', *a, flush=True)
ctx = WebKit2.WebContext.new_ephemeral(); view = WebKit2.WebView.new_with_context(ctx); st = view.get_settings()
st.set_enable_webgl(True); st.set_enable_write_console_messages_to_stdout(True); st.set_hardware_acceleration_policy(WebKit2.HardwareAccelerationPolicy.ALWAYS); st.set_enable_developer_extras(False)
win = Gtk.Window(type=Gtk.WindowType.POPUP); win.set_default_size(W, H); win.move(0, 0); win.add(view); win.show_all()
um = view.get_user_content_manager()
um.add_script(WebKit2.UserScript.new("window.__err=[];window.__log=[];for(const k of ['log','info','warn','error'])console[k]=(...a)=>__log.push(k+': '+a.map(x=>x&&x.message||String(x)).join(' ').slice(0,300));addEventListener('error',e=>__err.push('error '+(e.message||e.type)+' '+(e.filename||'')+':'+e.lineno));addEventListener('unhandledrejection',e=>__err.push('rejection '+(e.reason&&(e.reason.stack||e.reason.message)||e.reason)));", WebKit2.UserContentInjectedFrames.TOP_FRAME, WebKit2.UserScriptInjectionTime.START, None, None))


def js(code, done):
    def got(v, res):
        try: r = v.evaluate_javascript_finish(res); done(r.to_string())
        except Exception as e: done('ERR ' + str(e)[:400])
    view.evaluate_javascript(code, -1, None, None, None, got)


def shot(name):
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'x11grab', '-video_size', f'{W}x{H}', '-i', os.environ['DISPLAY'], '-frames:v', '1', f'{out}/{name}.png'])


def step(i):
    if i >= len(steps): js("JSON.stringify([window.__err,window.__log])", lambda r: (say('errors, log:', r), Gtk.main_quit())); return False
    s = steps[i]; js(s.get('js', '1') + ';0' if s.get('js') and not s.get('say') else s.get('say', '1'), lambda r: (say(s['n'], r) if s.get('say') else None, GLib.timeout_add(int(s.get('wait', 1200)), lambda: (shot(s['n']), step(i + 1))[1] or False)))
    return False


def poll():
    def seen(r):
        if r == 'true' or time.time() - T0 > 150: js("JSON.stringify({ready:!!window.ready,fail:window.fail,body:document.body.className,ua:navigator.userAgent,gl:(()=>{const g=document.createElement('canvas').getContext('webgl2');if(!g)return 'no webgl2';const e=g.getExtension('WEBGL_debug_renderer_info');return (e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER))+' samples '+g.getParameter(g.MAX_SAMPLES)})()})", lambda r: (say('open:', r), step(0)))
        else: GLib.timeout_add(500, poll)
    js("String(!!(window.ready||window.fail||(document.body&&document.body.classList.contains('is-flat'))))", seen); return False


def loaded(v, e):
    if e == WebKit2.LoadEvent.FINISHED: say('loaded'); GLib.timeout_add(300, poll)


view.connect('load-changed', loaded); view.connect('web-process-terminated', lambda v, r: (say('the page process ended:', r), Gtk.main_quit())); view.load_uri(url)
GLib.timeout_add(280000, Gtk.main_quit); Gtk.main()
