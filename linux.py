#!/usr/bin/python3
"""Linux desktop host using the distribution's WebKitGTK installation."""
from pathlib import Path
import json
import os
import re
import shutil
import subprocess

# An editor launched via Snap can pass its incompatible GTK modules to child processes.
for key in ("GTK_PATH", "GTK_EXE_PREFIX", "GTK_IM_MODULE_FILE",
            "GDK_PIXBUF_MODULE_FILE", "GIO_MODULE_DIR"):
    if "/snap/" in os.environ.get(key, ""):
        del os.environ[key]

import gi

gi.require_version("Gtk", "3.0")
try:
    gi.require_version("WebKit2", "4.1")
except ValueError:
    gi.require_version("WebKit2", "4.0")
from gi.repository import Gio, GLib, Gtk, WebKit2

ROOT = Path(__file__).resolve().parent / "app"
HOME = (ROOT / "index.html").as_uri()


def navigate(view, decision, kind):
    if kind not in (WebKit2.PolicyDecisionType.NAVIGATION_ACTION,
                    WebKit2.PolicyDecisionType.NEW_WINDOW_ACTION):
        return False
    uri = decision.get_navigation_action().get_request().get_uri()
    if uri == HOME:
        return False
    if uri.startswith("https://"):
        Gio.AppInfo.launch_default_for_uri(uri, None)
    if any(uri.startswith((ROOT / folder).as_uri() + "/") for folder in ("packs", "sources")):
        return False
    decision.ignore()
    return True


SPD_SAY = shutil.which("spd-say")


def speech(_manager, result):
    """Speaks with speech-dispatcher for the page's listen buttons (speech.js)."""
    try:
        value = result.get_js_value() if hasattr(result, "get_js_value") else result
        message = json.loads(json.loads(value.to_json(0)))
    except (ValueError, TypeError, AttributeError):
        return
    subprocess.run([SPD_SAY, "--cancel"], check=False, timeout=5)
    if message.get("action") != "speak":
        return
    text, lang = str(message.get("text", ""))[:5000], str(message.get("lang", ""))
    if text.strip() and re.fullmatch(r"[a-z]{2,3}", lang):
        subprocess.Popen([SPD_SAY, "--language", lang, "--", text])


def permission(_view, request):
    """Allows the microphone for voice input; refuses everything else."""
    if isinstance(request, WebKit2.UserMediaPermissionRequest) and request.props.is_for_audio_device \
            and not request.props.is_for_video_device:
        request.allow()
    else:
        request.deny()
    return True


def destination(download, filename, window):
    dialog = Gtk.FileChooserDialog(title="Export dictionary", transient_for=window,
                                   action=Gtk.FileChooserAction.SAVE)
    dialog.add_buttons("Cancel", Gtk.ResponseType.CANCEL, "Save", Gtk.ResponseType.OK)
    dialog.set_current_name(filename)
    dialog.set_do_overwrite_confirmation(True)
    if dialog.run() == Gtk.ResponseType.OK:
        download.set_allow_overwrite(True)
        download.set_destination(dialog.get_uri())
    else:
        download.cancel()
    dialog.destroy()
    return True


def create_window():
    GLib.set_prgname("lexicache")
    GLib.set_application_name("LexiCache")
    window = Gtk.Window(title="LexiCache")
    window.set_default_size(1120, 850)
    window.set_icon_from_file(str(ROOT / "icon-192.png"))
    window.connect("destroy", Gtk.main_quit)
    options = dict(
        base_data_directory=str(Path(GLib.get_user_data_dir()) / "folio"),
        base_cache_directory=str(Path(GLib.get_user_cache_dir()) / "folio"),
    )
    # WebKit's default limit of about 1 GB per origin is too small for the optional desktop
    # translation models (Translate page). WebKitGTK 2.42+ accepts a share of the disk instead.
    if WebKit2.WebsiteDataManager.find_property("origin-storage-ratio"):
        options.update(origin_storage_ratio=0.25, total_storage_ratio=0.5)
    manager = WebKit2.WebsiteDataManager(**options)
    context = WebKit2.WebContext.new_with_website_data_manager(manager)
    content = WebKit2.UserContentManager()
    if SPD_SAY:
        content.connect("script-message-received::lexicacheSpeech", speech)
        content.register_script_message_handler("lexicacheSpeech")
    view = WebKit2.WebView(web_context=context, user_content_manager=content)
    # Voice input (speech.js) records from the microphone after asking permission().
    view.get_settings().set_enable_media_stream(True)
    view.connect("permission-request", permission)
    view.get_settings().set_allow_file_access_from_file_urls(True)
    # Downloads from free sources (formats.js fetchRemote). Only local app pages run here;
    # navigation to other sites opens the system browser instead.
    view.get_settings().set_allow_universal_access_from_file_urls(True)
    view.connect("decide-policy", navigate)
    view.get_context().connect("download-started",
                               lambda _, d: d.connect("decide-destination", destination, window))
    window.add(view)
    view.load_uri(HOME)
    return window, view


if __name__ == "__main__":
    window, view = create_window()
    window.show_all()
    Gtk.main()
