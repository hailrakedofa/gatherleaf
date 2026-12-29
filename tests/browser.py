"""Optional UI QA: pip install playwright; playwright install chromium.
Set CHROME_BIN to an existing Chromium executable and QA_DIR for PNGs (optional)."""
import json, os, sys, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
OUT=Path(os.environ.get("QA_DIR", tempfile.mkdtemp(prefix="gatherleaf-browser-")))
OUT.mkdir(parents=True,exist_ok=True)
URL=(ROOT/"Gatherleaf.html").as_uri()
def test(pw):
    opts={"headless":True}
    if os.getenv("CHROME_BIN"):opts["executable_path"]=os.environ["CHROME_BIN"]
    b=pw.chromium.launch(**opts); ctx=b.new_context(viewport={"width":1280,"height":850},accept_downloads=True)
    p=ctx.new_page();errors=[];net=[]
    p.on("pageerror",lambda error:errors.append(str(error)))
    p.on("request",lambda x:net.append(x.url) if x.url.startswith(("http:", "https:")) else None)
    p.goto(URL)
    expect(p.locator("#title")).to_have_text("First-week field guide")
    expect(p.locator(".reading")).to_contain_text("Pair with the person")
    p.screenshot(path=str(OUT/"01-assemble-desktop.png"),full_page=True)
    p.get_by_role("link",name="§ 3 · Before handoff").click()
    expect(p.locator(".paper h2")).to_have_text("Before handoff")
    p.get_by_role("button",name="Move up").click()
    expect(p.locator(".folio")).to_contain_text("02")
    p.locator("#reviewTab").click()
    expect(p.locator(".diff .remove")).to_contain_text("Send a short summary")
    p.screenshot(path=str(OUT/"02-review-desktop.png"),full_page=True)
    p.get_by_role("button",name="Accept source revision").click()
    expect(p.get_by_text("The accepted text matches the current source.")).to_be_visible()
    p.locator("#exportTab").click();expect(p.get_by_role("button",name="Download print HTML")).to_be_disabled()
    p.locator("#reviewTab").click();p.locator("#note-0").check()
    p.locator("#exportTab").click();expect(p.get_by_role("button",name="Download print HTML")).to_be_enabled()
    with p.expect_download() as d:p.get_by_role("button",name="Download print HTML").click()
    pagehtml=Path(d.value.path()).read_text()
    assert "incoming" not in pagehtml and "NOT A FINAL EDITION" not in pagehtml and "clean checkout" in pagehtml
    expect(p.frame_locator("#proof").get_by_role("heading",name="First-week field guide")).to_be_visible()
    with p.expect_download() as d:p.get_by_role("button",name="Save workspace").click()
    workspace=Path(d.value.path()).read_text(); assert json.loads(workspace)["outline"][1]["key"]=="checklist"
    p.reload();expect(p.locator(".rail ol li").nth(1)).to_contain_text("Before handoff")
    p.locator("#sourcesTab").click();p.locator("#filter").fill("inexistent");expect(p.locator("#sourceRows")).to_contain_text("No matching")
    p.locator("#filter").fill("");expect(p.locator("#sourceRows .itemline")).to_have_count(2)
    p.get_by_role("button",name="Import file").click()
    p.locator("#sourceFile").set_input_files({"name":"Café notes.md","mimeType":"text/plain","buffer":b"## Pilot {#pilot}\nTrack this handoff."})
    expect(p.locator("#sourceID")).to_have_value("cafe-notes")
    p.get_by_role("button",name="Import source",exact=True).click();expect(p.locator(".paper h2")).to_have_text("Café notes.md")
    p.get_by_role("button",name="Add to outline",exact=True).click();expect(p.get_by_role("button",name="In outline",exact=True)).to_be_disabled()
    p.get_by_role("button",name="Refresh from file").click();p.locator("#sourceFile").set_input_files({"name":"new.md","mimeType":"text/plain","buffer":b"## Moved {#moved}\nOld section is gone."})
    p.get_by_role("button",name="Review refreshed source").click();expect(p.get_by_role("dialog")).to_have_count(0)
    p.locator("#reviewTab").click();expect(p.locator(".paper")).to_contain_text("absent from the latest source")
    p.get_by_role("button",name="Pin accepted copy").click();expect(p.locator(".state.pinned")).to_be_visible()
    p.locator("#exportTab").click();expect(p.get_by_role("button",name="Download Markdown")).to_be_enabled()
    p.locator("#files").click();p.get_by_role("button",name="New edition").click()
    p.locator("#newTitle").fill("A"*160);p.get_by_role("button",name="Create new edition").click()
    expect(p.locator(".paper")).to_contain_text("Start with a source")
    for width in (320,390,760,768,1280):
        p.set_viewport_size({"width":width,"height":820})
        for tab in ("outline","sources","review","export"):
            p.locator("#"+tab+"Tab").click();assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"),(width,tab)
    p.locator("#files").click()
    p.locator("#workspaceFile").set_input_files({"name":"bad.json","mimeType":"application/json","buffer":b'{"format":"future"}'})
    p.get_by_role("button",name="Replace with selected file").click();expect(p.locator("#dialogError")).to_contain_text("Not a Gatherleaf")
    p.locator("#workspaceFile").set_input_files({"name":"work.json","mimeType":"application/json","buffer":workspace.encode()})
    p.get_by_role("button",name="Replace with selected file").click();expect(p.locator("#title")).to_have_text("First-week field guide")
    p.set_viewport_size({"width":390,"height":844});p.screenshot(path=str(OUT/"03-assemble-mobile.png"),full_page=True)
    p.locator("#exportTab").click();expect(p.frame_locator("#proof").get_by_role("heading",name="First-week field guide")).to_be_visible()
    p.screenshot(path=str(OUT/"04-output-mobile.png"),full_page=True)
    for width in (320,390,760,768,1280):
        p.set_viewport_size({"width":width,"height":820})
        for tab in ("outline","sources","review","export"):
            p.locator("#"+tab+"Tab").click();assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"),(width,tab)
    keypage=ctx.new_page();keypage.goto(URL);expect(keypage.locator("#title")).to_have_text("First-week field guide");keypage.keyboard.press("Tab");expect(keypage.locator(".skip")).to_be_focused()
    keypage.keyboard.press("Enter");expect(keypage.locator("#workspace")).to_be_focused();keypage.close()
    p2=ctx.new_page();p2.goto(URL);expect(p2.locator("#title")).to_have_text("First-week field guide")
    p.locator("#files").click();p.get_by_role("button",name="Rename edition").click();p.locator("#newTitle").fill("Saved from tab A");p.get_by_role("button",name="Save title").click();expect(p.locator("#title")).to_have_text("Saved from tab A")
    p2.locator("#files").click();p2.get_by_role("button",name="Rename edition").click();p2.locator("#newTitle").fill("Silent overwrite");p2.get_by_role("button",name="Save title").click();expect(p2.locator("#dialogError")).to_contain_text("Another tab")
    p2.reload();expect(p2.locator("#title")).to_have_text("Saved from tab A")
    assert not errors,errors;assert not net,net
    print("PASS: actual standalone file. 40 viewport/mode checks, navigation, reordering, import/refresh, conflict, review, final output, backup/restore, keyboard. Browser",b.version)
    ctx.close();b.close()
if __name__=="__main__":
    with sync_playwright() as pw:test(pw)
