#!/usr/bin/env python3
"""Darija Translator: desktop app (Tkinter).

A login window that, once the credentials are accepted by the API,
switches to the translation window.

    python main.py

Settings (optional environment variables):
    DARIJA_BASE_URL   API base URL
    DARIJA_USER      pre-fills the username field

The command-line version lives in cli.py.
"""

from __future__ import annotations

import math
import os
import queue
import sys
import threading
import tkinter as tk
from tkinter import font as tkfont

from client import (
    MAX_TEXT_LENGTH,
    Client,
    AuthenticationError
)
from dotenv import load_dotenv

load_dotenv()
BASE_URL = os.getenv("BASE_URL", "http://localhost:8080")

# ---------- Moroccan palette ----------
RED = "#c1272d"
GREEN = "#006233"
GREEN_DEEP = "#004b27"
GREEN_DISABLED = "#6f9f85"
GOLD = "#c9a227"
GOLD_LIGHT = "#f2d675"
GOLD_WASH = "#f7edc8"
BLACK = "#16120f"
SOFT = "#5a5148"
WHITE = "#ffffff"
IVORY = "#fbf8f1"
LINE = "#e7dfcb"
RESULT_BG = "#fffdf6"

MESSAGE_STYLES = {
    "info": (GOLD_WASH, BLACK),
    "success": ("#e4f4ec", GREEN_DEEP),
    "error": ("#fdecea", "#9b1c22"),
}

FONT_FAMILY = "Segoe UI"

# ---------- Arabic display ----------
# Tk (outside macOS) does not shape or reorder Arabic text by itself.
# With the optional packages arabic-reshaper and python-bidi, text is converted
# to its visual form for display only; copying always uses the original text.
try:
    import arabic_reshaper

    try:
        from bidi import get_display
    except ImportError:
        from bidi.algorithm import get_display

    _NEEDS_BIDI_FIX = sys.platform != "darwin"
except ImportError:
    _NEEDS_BIDI_FIX = False


def visual(text: str) -> str:
    """Text as it should be drawn by Tk."""
    if not _NEEDS_BIDI_FIX:
        return text
    return "\n".join(get_display(arabic_reshaper.reshape(line)) for line in text.split("\n"))


def wrap_for_width(text: str, font: tkfont.Font, width: int) -> list[str]:
    """Split text into lines that fit `width` pixels once converted for display."""
    lines: list[str] = []
    for paragraph in text.split("\n"):
        current = ""
        for word in paragraph.split(" "):
            trial = f"{current} {word}".strip()
            if current and font.measure(visual(trial)) > width:
                lines.append(current)
                current = word
            else:
                current = trial
        lines.append(current)
    return lines


# ---------- Small custom widgets ----------
class FlatButton(tk.Label):
    """A flat button that looks the same on Windows, macOS and Linux."""

    def __init__(self, master, text, command, bg=GREEN, fg=WHITE, hover=GREEN_DEEP,
                 disabled=GREEN_DISABLED, font=None, padx=14, pady=9):
        super().__init__(master, text=text, bg=bg, fg=fg, font=font, padx=padx,
                         pady=pady, cursor="hand2")
        self._colors = (bg, hover, disabled)
        self._command = command
        self._enabled = True

        self.bind("<Enter>", lambda _e: self._enabled and self.config(bg=self._colors[1]))
        self.bind("<Leave>", lambda _e: self._enabled and self.config(bg=self._colors[0]))
        self.bind("<ButtonRelease-1>", self._on_click)

    def _on_click(self, event):
        inside = 0 <= event.x <= self.winfo_width() and 0 <= event.y <= self.winfo_height()
        if self._enabled and inside:
            self._command()

    def set_enabled(self, enabled: bool) -> None:
        self._enabled = enabled
        self.config(bg=self._colors[0] if enabled else self._colors[2],
                    cursor="hand2" if enabled else "arrow")


class PrimaryButton(tk.Frame):
    """Green button with a gold underline."""

    def __init__(self, master, text, command, font):
        super().__init__(master, bg=GOLD)
        self.button = FlatButton(self, text, command, font=font, pady=10)
        self.button.pack(fill="x", pady=(0, 3))

    def set_enabled(self, enabled: bool) -> None:
        self.button.set_enabled(enabled)

    def set_text(self, text: str) -> None:
        self.button.config(text=text)


class MessageBar(tk.Label):
    """Status line: hidden when empty, coloured by kind."""

    def __init__(self, master):
        super().__init__(master, anchor="w", justify="left", padx=12, pady=8,
                         font=(FONT_FAMILY, 10), highlightthickness=1)
        self.bind("<Configure>", lambda e: self.config(wraplength=max(e.width - 24, 100)))
        self.before: tk.Widget | None = None  # set to the frame's body widget
        self._visible = False

    def show(self, text: str, kind: str = "info") -> None:
        if not text:
            self.clear()
            return
        bg, fg = MESSAGE_STYLES[kind]
        self.config(text=text, bg=bg, fg=fg, highlightbackground=LINE)
        if not self._visible:
            options = {"side": "bottom", "fill": "x", "padx": 18, "pady": (0, 16)}
            if self.before is not None:
                options["before"] = self.before
            self.pack(**options)
            self._visible = True

    def clear(self) -> None:
        self.pack_forget()
        self._visible = False


class Badge(tk.Canvas):
    """White medallion with a gold ring and the green five-pointed star."""

    def __init__(self, master, size=56, bg=RED):
        super().__init__(master, width=size, height=size, bg=bg, highlightthickness=0)
        c, ring = size / 2, 3
        self.create_oval(ring, ring, size - ring, size - ring, fill=WHITE, outline=GOLD, width=ring)

        r = size * 0.27
        p = [(c + r * math.cos(math.radians(-90 + 72 * i)),
              c + r * math.sin(math.radians(-90 + 72 * i))) for i in range(5)]
        star = [p[0], p[2], p[4], p[1], p[3], p[0]]
        self.create_line([v for point in star for v in point], fill=GREEN, width=2,
                         joinstyle="miter")


class Scallops(tk.Canvas):
    """Gold-edged arches hanging under the red header."""

    RADIUS = 10

    def __init__(self, master, below_bg):
        super().__init__(master, height=self.RADIUS + 2, bg=below_bg, highlightthickness=0)
        self.bind("<Configure>", self._draw)

    def _draw(self, event):
        r = self.RADIUS
        self.delete("all")
        self.create_rectangle(0, 0, event.width, 1, fill=RED, outline=RED)
        for x in range(0, event.width + 2 * r, 2 * r):
            box = (x, -r, x + 2 * r, r)
            self.create_arc(*box, start=180, extent=180, style="chord", fill=RED, outline="")
            self.create_arc(*box, start=180, extent=180, style="arc", outline=GOLD, width=2)


def make_band(master, title: str, tall: bool, below_bg: str):
    """Red header with badge and titles. Returns (band_frame, right_slot)."""
    wrapper = tk.Frame(master, bg=below_bg)
    band = tk.Frame(wrapper, bg=RED)
    band.pack(fill="x")

    title_font = (FONT_FAMILY, 19 if tall else 15, "bold")
    arabic_font = (FONT_FAMILY, 13 if tall else 11)
    arabic = visual("مترجم الدارجة المغربية")

    if tall:
        inner = tk.Frame(band, bg=RED)
        inner.pack(pady=(26, 22))
        Badge(inner, 64).pack()
        tk.Label(inner, text=title, bg=RED, fg=WHITE, font=title_font).pack(pady=(10, 0))
        tk.Label(inner, text=arabic, bg=RED, fg=GOLD_LIGHT, font=arabic_font).pack()
        slot = None
    else:
        inner = tk.Frame(band, bg=RED)
        inner.pack(fill="x", padx=18, pady=14)
        Badge(inner, 46).pack(side="left")
        texts = tk.Frame(inner, bg=RED)
        texts.pack(side="left", padx=12)
        tk.Label(texts, text=title, bg=RED, fg=WHITE, font=title_font, anchor="w").pack(anchor="w")
        tk.Label(texts, text=arabic, bg=RED, fg=GOLD_LIGHT, font=arabic_font, anchor="w").pack(anchor="w")
        slot = tk.Frame(inner, bg=RED)
        slot.pack(side="right")

    Scallops(wrapper, below_bg).pack(fill="x")
    return wrapper, slot


def entry_field(master, label: str, show: str = "") -> tk.Entry:
    tk.Label(master, text=label, bg=IVORY, fg=SOFT, font=(FONT_FAMILY, 10, "bold"),
             anchor="w").pack(fill="x", pady=(0, 4))
    entry = tk.Entry(master, show=show, font=(FONT_FAMILY, 12), relief="flat", bg=WHITE,
                     fg=BLACK, insertbackground=BLACK, highlightthickness=1,
                     highlightbackground=LINE, highlightcolor=GREEN)
    entry.pack(fill="x", ipady=7, pady=(0, 14))
    return entry


# ---------- Screens ----------
class LoginFrame(tk.Frame):
    def __init__(self, app: App):
        super().__init__(app, bg=IVORY)
        self.app = app

        band, _ = make_band(self, "Moroccan Darija Translator", tall=True, below_bg=IVORY)
        band.pack(fill="x")

        self.message = MessageBar(self)

        body = tk.Frame(self, bg=IVORY)
        body.pack(fill="x", padx=26, pady=(22, 0))
        self.message.before = body

        tk.Label(body, text="Sign in to start translating.", bg=IVORY, fg=SOFT,
                 font=(FONT_FAMILY, 11), anchor="w").pack(fill="x", pady=(0, 16))

        self.username = entry_field(body, "Username")
        self.password = entry_field(body, "Password", show="•")
        self.username.insert(0, os.getenv("DARIJA_USER", ""))

        self.button = PrimaryButton(body, "Sign in", self.submit, (FONT_FAMILY, 11, "bold"))
        self.button.pack(fill="x", pady=(4, 0))

        for entry in (self.username, self.password):
            entry.bind("<Return>", lambda _e: self.submit())

    def reset(self, message: str = "", kind: str = "info") -> None:
        self.password.delete(0, "end")
        self.button.set_enabled(True)
        self.message.show(message, kind)
        (self.password if self.username.get() else self.username).focus_set()

    def submit(self) -> None:
        username = self.username.get().strip()
        password = self.password.get()

        if not username or not password:
            self.message.show("Enter your username and password.", "error")
            return

        self.button.set_enabled(False)
        self.message.show("Signing in…")

        client = Client(username, password, base_url=BASE_URL)

        def on_ok(user: dict) -> None:
            self.button.set_enabled(True)
            self.app.show_translator(client, user.get("username") or username)

        def on_error(error: Exception) -> None:
            self.button.set_enabled(True)
            self.message.show(str(error), "error")

        self.app.run_async(client.me, on_ok, on_error)


class TranslatorFrame(tk.Frame):
    def __init__(self, app: App):
        super().__init__(app, bg=IVORY)
        self.app = app
        self.raw_translation = ""

        band, slot = make_band(self, "Darija Translator", tall=False, below_bg=IVORY)
        band.pack(fill="x")
        FlatButton(slot, "Log out", self.logout, bg=RED, fg=WHITE, hover="#a01f25",
                   disabled=RED, font=(FONT_FAMILY, 10), padx=10, pady=5).pack()

        self.message = MessageBar(self)

        body = tk.Frame(self, bg=IVORY)
        body.pack(fill="both", expand=True, padx=18, pady=(14, 0))
        self.message.before = body

        # Source
        head = tk.Frame(body, bg=IVORY)
        head.pack(fill="x", pady=(0, 6))
        tk.Label(head, text="Original text", bg=IVORY, fg=SOFT,
                 font=(FONT_FAMILY, 10, "bold")).pack(side="left")
        self.counter = tk.Label(head, text=f"0 / {MAX_TEXT_LENGTH}", bg=IVORY, fg=SOFT,
                                font=(FONT_FAMILY, 9))
        self.counter.pack(side="right")

        source_card = tk.Frame(body, bg=WHITE, highlightthickness=1,
                               highlightbackground=LINE, highlightcolor=GREEN)
        source_card.pack(fill="x")
        self.source = tk.Text(source_card, height=6, wrap="word", bd=0, padx=10, pady=8,
                              font=(FONT_FAMILY, 12), bg=WHITE, fg=BLACK,
                              insertbackground=BLACK, undo=True, highlightthickness=0)
        self.source.pack(fill="x")
        self.source.bind("<<Modified>>", self._on_modified)
        self.source.bind("<Control-Return>", self._translate_shortcut)
        self.source.bind("<Command-Return>", self._translate_shortcut)

        self.translate_button = PrimaryButton(body, "Translate to Darija", self.translate,
                                              (FONT_FAMILY, 11, "bold"))
        self.translate_button.pack(fill="x", pady=14)

        # Result
        result_head = tk.Frame(body, bg=IVORY)
        result_head.pack(fill="x", pady=(0, 6))
        tk.Label(result_head, text="Darija translation", bg=IVORY, fg=SOFT,
                 font=(FONT_FAMILY, 10, "bold")).pack(side="left")
        self.copy_button = FlatButton(result_head, "Copy", self.copy, bg=GOLD_WASH, fg=BLACK,
                                      hover=GOLD_LIGHT, font=(FONT_FAMILY, 9, "bold"),
                                      padx=10, pady=3)

        result_card = tk.Frame(body, bg=RESULT_BG, highlightthickness=2,
                               highlightbackground=GOLD, highlightcolor=GOLD)
        result_card.pack(fill="both", expand=True, pady=(0, 14))
        self.result = tk.Text(result_card, height=5, wrap="word", bd=0, padx=12, pady=10,
                              font=(FONT_FAMILY, 15), bg=RESULT_BG, fg=BLACK,
                              highlightthickness=0, state="disabled", cursor="arrow")
        self.result.pack(fill="both", expand=True)
        self.result.tag_configure("rtl", justify="right")
        self._result_width = 0
        self.result.bind("<Configure>", self._on_result_resize)

    # -- helpers
    def _on_modified(self, _event) -> None:
        if not self.source.edit_modified():
            return
        text = self.source.get("1.0", "end-1c")
        if len(text) > MAX_TEXT_LENGTH:
            self.source.delete(f"1.0+{MAX_TEXT_LENGTH}c", "end")
            text = self.source.get("1.0", "end-1c")
        self.counter.config(text=f"{len(text)} / {MAX_TEXT_LENGTH}")
        self.source.edit_modified(False)

    def _translate_shortcut(self, _event) -> str:
        self.translate()
        return "break"  # do not insert a newline

    def _set_result(self, text: str) -> None:
        self.raw_translation = text
        self._render_result()

        if text:
            self.copy_button.pack(side="right")
        else:
            self.copy_button.pack_forget()

    def _render_result(self) -> None:
        """Draw the translation. Where Tk cannot do Arabic layout itself, wrap the
        text in reading order first and only then convert each line to visual order."""
        text = self.raw_translation
        self.result.config(state="normal")
        self.result.delete("1.0", "end")

        if _NEEDS_BIDI_FIX and text:
            width = max(self.result.winfo_width() - 30, 120)
            font = tkfont.Font(font=self.result.cget("font"))
            lines = wrap_for_width(text, font, width)
            has_arabic = any("\u0600" <= ch <= "\u06ff" for ch in text)
            self.result.config(wrap="none")
            self.result.insert("1.0", "\n".join(visual(line) for line in lines),
                               "rtl" if has_arabic else "")
        else:
            self.result.config(wrap="word")
            self.result.insert("1.0", text)

        self.result.config(state="disabled")

    def _on_result_resize(self, event) -> None:
        if _NEEDS_BIDI_FIX and event.width != self._result_width:
            self._result_width = event.width
            self._render_result()

    # -- actions
    def reset(self) -> None:
        self.source.delete("1.0", "end")
        self._set_result("")
        self.message.clear()
        self.translate_button.set_enabled(True)
        self.source.focus_set()

    def translate(self) -> None:
        text = self.source.get("1.0", "end").strip()

        if not text:
            self.message.show("Type or paste some text first.", "error")
            return

        client = self.app.client
        if client is None:
            self.app.show_login("Please sign in first.", "error")
            return

        self.translate_button.set_enabled(False)
        self.translate_button.set_text("Translating…")
        self._set_result("")
        self.message.clear()

        def finish() -> None:
            self.translate_button.set_enabled(True)
            self.translate_button.set_text("Translate to Darija")

        def on_ok(output: str) -> None:
            finish()
            self._set_result(output)
            self.message.show("Translation ready.", "success")

        def on_error(error: Exception) -> None:
            finish()
            if isinstance(error, AuthenticationError):
                self.app.show_login("Session expired. Please sign in again.", "error")
            else:
                self.message.show(str(error), "error")

        self.app.run_async(lambda: client.translate(text), on_ok, on_error)

    def copy(self) -> None:
        if not self.raw_translation:
            return
        self.clipboard_clear()
        self.clipboard_append(self.raw_translation)
        self.copy_button.config(text="Copied")
        self.after(1500, lambda: self.copy_button.config(text="Copy"))

    def logout(self) -> None:
        self.app.client = None
        self.app.show_login("Logged out.")


# ---------- Application ----------
class App(tk.Tk):
    def __init__(self) -> None:
        super().__init__()
        self.title("Darija Translator")
        self.geometry("480x680")
        self.minsize(420, 600)
        self.configure(bg=IVORY)

        # Use the system font if Segoe UI is not installed.
        global FONT_FAMILY
        if FONT_FAMILY not in tkfont.families():
            FONT_FAMILY = tkfont.nametofont("TkDefaultFont").actual("family")

        self.client: Client | None = None
        self._results: queue.Queue = queue.Queue()

        self.login_frame = LoginFrame(self)
        self.translator_frame = TranslatorFrame(self)

        self.show_login()
        self.after(50, self._poll)

    # Screen switching
    def _show(self, frame: tk.Frame) -> None:
        for other in (self.login_frame, self.translator_frame):
            if other is not frame:
                other.pack_forget()
        frame.pack(fill="both", expand=True)

    def show_login(self, message: str = "", kind: str = "info") -> None:
        self._show(self.login_frame)
        self.login_frame.reset(message, kind)

    def show_translator(self, client: Client, username: str) -> None:
        self.client = client
        self._show(self.translator_frame)
        self.translator_frame.reset()
        self.translator_frame.message.show(f"Welcome, {username}!", "success")

    # Run network calls off the UI thread
    def run_async(self, func, on_ok, on_error) -> None:
        def worker() -> None:
            try:
                result = func()
            except Exception as exc:  # reported to the UI thread
                self._results.put((on_error, exc))
            else:
                self._results.put((on_ok, result))

        threading.Thread(target=worker, daemon=True).start()

    def _poll(self) -> None:
        try:
            while True:
                callback, value = self._results.get_nowait()
                callback(value)
        except queue.Empty:
            pass
        self.after(50, self._poll)


def main() -> None:
    App().mainloop()


if __name__ == "__main__":
    main()